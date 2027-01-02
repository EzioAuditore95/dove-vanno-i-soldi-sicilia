// I dati estratti, letti solo dal server. Le pagine prendono tutto da qui.
import arsJson from "@/data/ars.json";
import comuniJson from "@/data/comuni.json";
import confiniJson from "@/data/confini.json";
import popolazioneJson from "@/data/popolazione.json";
import pnrrJson from "@/data/pnrr.json";
import recapitiJson from "@/data/recapiti.json";
import regioneJson from "@/data/regione.json";
import entrateJson from "@/data/entrate-regione.json";
import rendicontiJson from "@/data/rendiconti.json";
import type { DatiArs } from "@/lib/ars";
import { mediana, presenti, somma } from "@/lib/calcoli";
import { ANNO_CASSA, creaContesti, insightsDi, REGOLE, valore, type Insight } from "@/lib/insights";
import type { ComuneMappa, Confini, Indicatore } from "@/lib/mappa";
import { quotaRiscossa } from "@/lib/rendiconti";
import { giovani, saldoComuni } from "@/lib/popolazione";
import { baseScenari } from "@/lib/scenari";
import { servizioPerAbitante } from "@/lib/servizi";
import type { Comune, DatiComuni, DatiEntrateRegione, DatiPnrr, DatiPopolazione, DatiRegione, DatiRendiconti } from "@/lib/tipi";

export const dati = comuniJson as unknown as DatiComuni;
export const comuni: Comune[] = dati.comuni;
export const pnrr = pnrrJson as unknown as DatiPnrr;
export const regione = regioneJson as unknown as DatiRegione;
export const entrateRegione = entrateJson as unknown as DatiEntrateRegione;
export const ars = arsJson as unknown as DatiArs;
export const rendiconti = rendicontiJson as unknown as DatiRendiconti;
export const popolazione = popolazioneJson as unknown as DatiPopolazione;
/** La PEC del Comune, null se l'Indice PA non ce l'ha. */
export const pecDi = (c: Comune) => (recapitiJson.pec as Record<string, string | null>)[c.istat] ?? null;
export const confini = confiniJson as unknown as Confini;

const perSlug = new Map(comuni.map((c) => [c.slug, c]));
export const comuneDaSlug = (slug: string) => perSlug.get(slug);
export const contesto = creaContesti(dati, rendiconti, popolazione);
const insights = new Map(comuni.map((c) => [c.istat, insightsDi(c, contesto(c))]));
export const insightsDelComune = (c: Comune): Insight[] => insights.get(c.istat)!;
/** Il punto di partenza del simulatore, null senza un rendiconto recente. */
export const scenariDi = (c: Comune) => baseScenari(c, contesto(c).simili, rendiconti);
export const nomeProvincia = (sigla: string) => dati.province.find((p) => p.sigla === sigla)!.nome;
export const v = (c: Comune, id: string, anno?: number, per = false) => valore(c, dati, id, anno, per);

/** Per ogni regola, i Comuni in cui scatta. */
export const emerge = REGOLE.map((r) => ({
  regola: r,
  comuni: comuni.flatMap((c) => insightsDelComune(c).filter((i) => i.regola === r.id).map((i) => ({ comune: c, insight: i }))),
}));

/** Totali e mediane di un gruppo di Comuni (la regione o una provincia). */
export function riepilogo(gruppo: Comune[]) {
  const abitanti = somma(gruppo.map((c) => c.abitanti));
  const tot = (id: string, anno?: number) => somma(presenti(gruppo.map((c) => v(c, id, anno))));
  const med = (id: string, anno?: number) => mediana(presenti(gruppo.map((c) => v(c, id, anno))));
  return {
    comuni: gruppo.length,
    abitanti,
    correnti: tot("correnti", ANNO_CASSA),
    investimenti: tot("investimenti", ANNO_CASSA),
    pnrr: tot("pnrrEuro"),
    ritardo: med("ritardo", 2025),
    differenziata: med("differenziata"),
    reddito: med("reddito"),
    dissesti: gruppo.filter((c) => c.crisi?.some((k) => k[0] === "D")).length,
    riequilibri: gruppo.filter((c) => c.crisi && !c.crisi.some((k) => k[0] === "D")).length,
    abitantiInCrisi: somma(gruppo.filter((c) => c.crisi).map((c) => c.abitanti)),
  };
}
export const riepilogoRegione = riepilogo(comuni);
export const riepilogoProvince = dati.province.map((p) => ({ ...p, ...riepilogo(comuni.filter((c) => c.provincia === p.sigla)) }));

const ANNO_RENDICONTI = rendiconti.anni.at(-1)!;
type Def = Omit<Indicatore, "anno" | "conDato"> & { serie: string; per?: boolean; annoFisso?: number; leggi?: (c: Comune) => number | null };
const DEFINIZIONI: Def[] = [
  { id: "correnti", serie: "correnti", per: true, annoFisso: ANNO_CASSA, nome: "Spesa corrente per abitante", unita: "euro", ente: "SIOPE", spiegazione: "Stipendi, servizi, acquisti e contributi pagati nell'anno, diviso per gli abitanti." },
  { id: "investimenti", serie: "investimenti", per: true, annoFisso: ANNO_CASSA, nome: "Investimenti per abitante", unita: "euro", ente: "SIOPE", spiegazione: "Opere pubbliche e altri beni durevoli pagati nell'anno. Un'opera grande può far salire molto un solo anno." },
  { id: "autonomia", serie: "autonomia", annoFisso: ANNO_CASSA, nome: "Quota di entrate proprie", unita: "percento", ente: "SIOPE", spiegazione: "Quanta parte delle entrate correnti viene da tributi, fondo di solidarietà, tariffe e multe, e non da trasferimenti." },
  { id: "ritardo", serie: "ritardo", nome: "Ritardo nei pagamenti ai fornitori", unita: "giorni", ente: "Ragioneria Generale dello Stato", spiegazione: "Giorni medi di ritardo rispetto alla scadenza delle fatture. Sotto zero il Comune paga in anticipo." },
  { id: "crisi", serie: "", nome: "Dissesti e piani di riequilibrio", unita: "stato", ente: "Corte dei conti", spiegazione: "Dissesto: il Comune non riesce più a garantire i servizi essenziali o a pagare i debiti. Riequilibrio: un piano di più anni per evitarlo." },
  { id: "tari", serie: "", annoFisso: ANNO_RENDICONTI, leggi: (c) => quotaRiscossa(rendiconti.comuni[c.istat]?.[ANNO_RENDICONTI], "tari"), nome: "TARI incassata entro l'anno", unita: "percento", ente: "Ragioneria Generale dello Stato (OpenBDAP)", spiegazione: "Parte della tassa sui rifiuti dell'anno arrivata entro dicembre. Il resto può arrivare dopo. Manca chi non ha ancora trasmesso il rendiconto." },
  { id: "senzaGara", serie: "senzaGara", nome: "Valore affidato senza gara aperta", unita: "percento", ente: "ANAC", spiegazione: "Parte del valore delle procedure da 40.000 euro in su affidata direttamente o senza bando. La legge lo consente in molti casi." },
  { id: "pnrr", serie: "pnrrEuro", per: true, nome: "Fondi PNRR per abitante", unita: "euro", ente: "Italia Domani (ReGiS)", spiegazione: "Finanziamenti PNRR dei progetti che si trovano nel Comune, chiunque li realizzi." },
  { id: "differenziata", serie: "differenziata", nome: "Raccolta differenziata", unita: "percento", ente: "ISPRA", spiegazione: "Parte dei rifiuti urbani raccolta in modo differenziato." },
  { id: "reddito", serie: "reddito", nome: "Reddito medio dichiarato", unita: "euro", ente: "MEF, Dipartimento delle Finanze", spiegazione: "Reddito complessivo diviso per le persone che lo dichiarano." },
  { id: "personale", serie: "personale", per: true, nome: "Dipendenti ogni 1.000 abitanti", unita: "decimale", ente: "Ragioneria Generale dello Stato", spiegazione: "Personale del Comune, contratti flessibili compresi." },
  { id: "vecchiaia", serie: "vecchiaia", nome: "Indice di vecchiaia", unita: "numero", ente: "ISTAT", spiegazione: "Persone di 65 anni e più ogni 100 ragazzi fino a 14 anni." },
  { id: "mensa", serie: "", annoFisso: ANNO_RENDICONTI, leggi: (c) => servizioPerAbitante(c, rendiconti.comuni[c.istat]?.[ANNO_RENDICONTI], "0406"), nome: "Mensa, scuolabus e aiuti agli alunni, per abitante", unita: "euro", ente: "Ragioneria Generale dello Stato (OpenBDAP)", spiegazione: "Spesa corrente impegnata per i servizi che accompagnano la scuola. Manca chi non ha ancora trasmesso il rendiconto." },
  { id: "saldo", serie: "", annoFisso: popolazione.anni.at(-1)!, leggi: (c) => saldoComuni(c, popolazione).ogniMille, nome: "Arrivi meno partenze ogni 1.000 residenti, in tre anni", unita: "decimale", ente: "ISTAT", spiegazione: "Persone arrivate da altri Comuni italiani meno quelle partite, negli ultimi tre anni. Sotto zero il Comune perde residenti. L'estero è escluso." },
  { id: "giovani", serie: "", annoFisso: popolazione.date[1], leggi: (c) => giovani(c, popolazione).quota, nome: "Giovani tra 18 e 34 anni", unita: "percento", ente: "ISTAT", spiegazione: "Parte dei residenti che al 1° gennaio aveva tra 18 e 34 anni." },
];
const valoreIndicatore = (c: Comune, i: Def): number | null =>
  i.leggi ? i.leggi(c) : i.unita === "stato" ? (c.crisi?.some((k) => k[0] === "D") ? 2 : c.crisi ? 1 : 0) : v(c, i.serie, i.annoFisso, i.per);
export const indicatori: Indicatore[] = DEFINIZIONI.map((i) => ({
  id: i.id, nome: i.nome, unita: i.unita, ente: i.ente, spiegazione: i.spiegazione,
  anno: i.annoFisso ?? (i.serie ? dati.anni[i.serie].at(-1)! : 2025),
  conDato: comuni.filter((c) => valoreIndicatore(c, i) !== null).length,
}));
export const comuniMappa: ComuneMappa[] = comuni.map((c) => ({
  istat: c.istat, nome: c.nome, slug: c.slug, provincia: c.provincia, abitanti: c.abitanti,
  valori: Object.fromEntries(DEFINIZIONI.map((i) => [i.id, valoreIndicatore(c, i)])),
}));
const mappaPerIstat = new Map(comuniMappa.map((c) => [c.istat, c]));
export const inMappa = (istat: string) => mappaPerIstat.get(istat)!;

/** Chi paga il Comune e chi viene pagato: i soldi di passaggio stanno a parte. */
const ENTRATE: Record<string, string> = {
  stato: "Stato", regione: "Regione", ue: "Unione europea ed estero", tributi: "Imposte e tasse comunali", tariffe: "Tariffe, multe e affitti", enti: "Altri enti locali e sanitari",
  privati: "Contributi di famiglie e imprese", patrimonio: "Vendite e permessi di costruire", prestiti: "Mutui e prestiti", altro: "Altro e da regolarizzare",
};
const USCITE: Record<string, string> = {
  fornitori: "Fornitori di beni e servizi", opere: "Opere, terreni e attrezzature", personale: "Personale", famiglie: "Famiglie", imprese: "Imprese e partecipate", associazioni: "Associazioni e terzo settore",
  enti: "Altri enti locali e sanitari", stato: "Stato, con IVA e ritenute", regione: "Regione, con l'IRAP", banche: "Banche: rate e interessi", altro: "Altro e da regolarizzare",
};
export type VoceFlusso = { id: string; nome: string; euro: number; perAbitante: number; medianaSimili: number };
/** Gli abitanti con cui la fonte divide i dati di cassa: quelli del 2023. */
const abitantiCassa = (c: Comune) => v(c, "popolazione", 2023) ?? c.abitanti;
export function flussi(c: Comune, verso: "in" | "out", anno = ANNO_CASSA): VoceFlusso[] {
  const nomi = verso === "in" ? ENTRATE : USCITE;
  const simili = contesto(c).simili;
  return dati.gruppi[verso]
    .map((id, i) => ({ id, i }))
    .filter(({ id }) => id in nomi)
    .map(({ id, i }) => {
      const euro = c.flussi[anno]?.[verso]?.[i] ?? 0;
      return { id, nome: nomi[id], euro, perAbitante: euro / abitantiCassa(c), medianaSimili: mediana(presenti(simili.map((s) => { const x = s.flussi[anno]?.[verso]?.[i]; return x === undefined ? null : x / abitantiCassa(s); }))) };
    })
    .filter((f) => f.euro > 0)
    .sort((a, b) => Number(a.id === "altro") - Number(b.id === "altro") || b.euro - a.euro);
}

/** I cinque Comuni della stessa fascia più vicini per abitanti, prima quelli della stessa provincia. */
export function comuniVicini(c: Comune): Comune[] {
  return contesto(c).simili.filter((s) => s !== c)
    .sort((a, b) => Number(a.provincia !== c.provincia) - Number(b.provincia !== c.provincia) || Math.abs(a.abitanti - c.abitanti) - Math.abs(b.abitanti - c.abitanti))
    .slice(0, 5);
}
export const ultimoAggiornamento = [dati.generato, pnrr.generato, regione.generato, entrateRegione.generato, rendiconti.generato, popolazione.generato, ars.generato].sort().at(-1)!;
