// I rendiconti dei Comuni (OpenBDAP): che cosa si legge e quale anno vale per ognuno.
// Funzioni pure, usate dalle regole degli insights, dalle pagine e dai test.
import { mediana, presenti, somma } from "./calcoli.ts";
import type { Comune, DatiRendiconti, Rendiconto, VoceRiscossa } from "./tipi.ts";

/** Si guardano gli ultimi due anni pubblicati: chi non ha trasmesso l'ultimo si legge su quello prima. */
export const ANNI_GUARDATI = 2;
export const anniGuardati = (r: DatiRendiconti): number[] => r.anni.slice(-ANNI_GUARDATI);

/** Il rendiconto più recente del Comune tra gli anni guardati. */
export function ultimoRendiconto(c: Comune, r: DatiRendiconti): { anno: number; dati: Rendiconto } | null {
  for (const anno of anniGuardati(r).reverse()) {
    const dati = r.comuni[c.istat]?.[anno];
    if (dati) return { anno, dati };
  }
  return null;
}

/** Quanto è entrato entro il 31 dicembre di ciò che il Comune doveva incassare per l'anno, in percentuale. */
export function quotaRiscossa(x: Rendiconto | undefined, voce: VoceRiscossa): number | null {
  const v = x?.riscossione[voce];
  return v ? (100 * v[1]) / v[0] : null;
}

/** Sotto questa quota (in %) le bollette possono essere partite l'anno dopo: il numero da solo non dice quanti pagano. */
export const QUOTA_TARI_LEGGIBILE = 5;
/** La quota di TARI da mostrare da sola, senza la sua spiegazione accanto: null se l'anno non è stato davvero messo in riscossione. */
export function tariLeggibile(x: Rendiconto | undefined): number | null {
  const v = quotaRiscossa(x, "tari");
  return v !== null && v >= QUOTA_TARI_LEGGIBILE ? v : null;
}

/** Disavanzo: la parte disponibile del risultato di amministrazione quando è sotto zero, in euro per abitante. */
export function disavanzoPerAbitante(c: Comune, x: Rendiconto): number | null {
  return x.disponibile === null ? null : Math.max(0, -x.disponibile) / c.abitanti;
}

/** Il disavanzo per abitante nel primo rendiconto pubblicato e nel più recente; null se ne manca uno. */
export function variazioneDisavanzo(c: Comune, r: DatiRendiconti): { daAnno: number; aAnno: number; prima: number; dopo: number } | null {
  const daAnno = r.anni[0];
  const primo = r.comuni[c.istat]?.[daAnno];
  const ultimo = ultimoRendiconto(c, r);
  if (!primo || !ultimo || ultimo.anno === daAnno) return null;
  const prima = disavanzoPerAbitante(c, primo);
  const dopo = disavanzoPerAbitante(c, ultimo.dati);
  return prima === null || dopo === null ? null : { daAnno, aAnno: ultimo.anno, prima, dopo };
}

/** La mediana dei Comuni simili che hanno il dato, tutti nello stesso anno. */
export function medianaRendiconti(simili: Comune[], r: DatiRendiconti, anno: number, leggi: (x: Rendiconto, c: Comune) => number | null): number {
  return mediana(presenti(simili.map((c) => { const x = r.comuni[c.istat]?.[anno]; return x ? leggi(x, c) : null; })));
}

/** Le missioni di bilancio più comuni in parole semplici; le altre tengono il nome ufficiale. */
const NOMI_SETTORI: Record<string, string> = {
  "01": "Uffici e funzionamento del Comune", "03": "Polizia locale e sicurezza", "04": "Scuole e diritto allo studio", "05": "Cultura e beni culturali", "06": "Giovani, sport e tempo libero",
  "08": "Urbanistica e case popolari", "09": "Rifiuti, acqua e ambiente", "10": "Strade e trasporti", "11": "Protezione civile", "12": "Servizi sociali, asili nido e cimiteri", "14": "Commercio e attività produttive",
};

export type Settore = { codice: string; nome: string; corrente: number; investimenti: number; perAbitante: number; medianaSimili: number };
/** Spesa per settore. Un Comune simile che non spende in un settore conta come zero: ha il rendiconto, e lì non c'è nulla. */
export function settoriDi(c: Comune, simili: Comune[], r: DatiRendiconti, anno: number): Settore[] {
  return Object.entries(r.comuni[c.istat]?.[anno]?.settori ?? {})
    .map(([codice, [corrente, investimenti]]) => ({
      codice, nome: NOMI_SETTORI[codice] ?? r.missioni[codice], corrente, investimenti,
      perAbitante: corrente / c.abitanti,
      medianaSimili: medianaRendiconti(simili, r, anno, (x, s) => (x.settori ? (x.settori[codice]?.[0] ?? 0) / s.abitanti : null)),
    }))
    .sort((a, b) => b.corrente - a.corrente);
}

/** I gruppi delle «100 monete»: gli stessi per tutti i Comuni, così le schede si confrontano. */
const GRUPPI_MONETE: [nome: string, missioni: string[]][] = [
  ["Uffici e funzionamento del Comune", ["01"]], ["Rifiuti, acqua e ambiente", ["09"]], ["Servizi sociali, asili nido e cimiteri", ["12"]], ["Strade e trasporti", ["10"]],
  ["Scuole e diritto allo studio", ["04"]], ["Polizia locale e sicurezza", ["03"]], ["Cultura, sport e turismo", ["05", "06", "07"]],
];
const ALTRO_MONETE = "Tutto il resto";

/** Divide 100 monete intere secondo le quote: prima le parti intere, poi le monete rimaste a chi ha il resto più grande. */
export function centoMonete(quote: readonly number[]): number[] {
  const totale = somma(quote);
  const esatte = quote.map((q) => (100 * q) / totale);
  const monete = esatte.map(Math.floor);
  const resti = esatte.map((e, i) => ({ i, resto: e - monete[i] })).sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const { i } of resti.slice(0, 100 - somma(monete))) monete[i]++;
  return monete;
}

const quoteMonete = (x: Rendiconto | undefined): number[] | null => {
  if (!x?.settori) return null;
  const totale = somma(Object.values(x.settori).map(([corrente]) => corrente));
  if (totale <= 0) return null;
  const gruppi = GRUPPI_MONETE.map(([, missioni]) => somma(missioni.map((m) => x.settori![m]?.[0] ?? 0)) / totale);
  return [...gruppi, Math.max(0, 1 - somma(gruppi))];
};

export type Monete = { nome: string; monete: number; simili: number };
/** Ogni 100 euro di spesa corrente, quanti vanno a ogni gruppo di settori: nel Comune e nella media dei simili (ognuno pesa uguale, stesso anno). */
export function moneteDi(c: Comune, simili: Comune[], r: DatiRendiconti, anno: number): { voci: Monete[]; simili: number } | null {
  const mie = quoteMonete(r.comuni[c.istat]?.[anno]);
  if (!mie) return null;
  const altre = simili.filter((s) => s !== c).flatMap((s) => { const q = quoteMonete(r.comuni[s.istat]?.[anno]); return q ? [q] : []; });
  if (altre.length === 0) return null;
  const monete = centoMonete(mie);
  const medie = centoMonete(mie.map((_, i) => somma(altre.map((q) => q[i])) / altre.length));
  const voci = monete.map((m, i) => ({ nome: GRUPPI_MONETE[i]?.[0] ?? ALTRO_MONETE, monete: m, simili: medie[i] }));
  return { voci: [...voci.slice(0, -1).sort((a, b) => b.monete - a.monete || b.simili - a.simili), voci.at(-1)!], simili: altre.length };
}

/** Gli otto parametri di legge (decreto del Ministero dell'Interno del 4 agosto 2023), detti in parole semplici. */
export const PARAMETRI: Record<number, string> = {
  1: "Personale, debiti e ripiano del disavanzo assorbono oltre il 48% delle entrate correnti",
  2: "Tributi e tariffe incassati sono meno del 22% di quanto previsto in cassa",
  3: "A fine anno restavano da restituire anticipi della banca tesoriera",
  4: "Rate e interessi sui debiti superano il 16% delle entrate correnti",
  5: "Il disavanzo a carico dell'anno supera l'1,2% delle entrate correnti",
  6: "I debiti fuori bilancio riconosciuti nell'anno superano l'1% della spesa",
  7: "I debiti fuori bilancio ancora da riconoscere o da coprire superano lo 0,6% delle entrate correnti",
  8: "Si incassa meno del 47% di tutto il dovuto, arretrati compresi",
};
