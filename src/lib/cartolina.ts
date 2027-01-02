// La cartolina da condividere: quali numeri mostra e la forma del Comune sul francobollo.
// Funzioni pure: i test le eseguono con Node sui dati reali.
import { mediana, presenti } from "./calcoli.ts";
import { euro, numero, percentuale } from "./format.ts";
import { ANNO_CASSA, descriviRitardo, fascia, nomeFascia, nonClassificati, QUOTA_NON_CLASSIFICATA, valore, type Contesto } from "./insights.ts";
import { anniGuardati, medianaRendiconti, tariLeggibile, ultimoRendiconto } from "./rendiconti.ts";
import type { Comune, Rendiconto } from "./tipi.ts";

/** I colori della palette (globals.css): nell'immagine le variabili CSS non esistono. */
export const COLORI = { brand: "#b01c10", accent: "#ffd02e", "on-brand": "#ffffff", "on-brand-2": "#fdeadf", raised: "#ffffff", text: "#1a1a1a", muted: "#525252", line: "#d4d4d4", data: "#1b4a8a" } as const;

export const NUMERI_CARTOLINA = 4;
/** Le fonti dei numeri mostrati, ognuna una volta. */
export const fontiDi = (numeri: readonly NumeroChiave[]) => `Fonti: ${[...new Set(numeri.map((n) => n.fonte))].join(", ")}.`;
export type NumeroChiave = { id: keyof typeof PAGINE_FONTI; nome: string; valore: string; simili: string; fonte: string };
export type Cartolina = { stato: string | null; numeri: NumeroChiave[]; confronto: string; mancante: string | null };

const giorni = (n: number) => (Math.round(n) === 1 ? "1 giorno" : `${numero(Math.round(n))} giorni`);
/** La parte libera del risultato di amministrazione per abitante: sotto zero è disavanzo. */
const disponibile = (x: Rendiconto, c: Comune) => (x.disponibile === null ? null : x.disponibile / c.abitanti);

/**
 * I primi quattro numeri disponibili di un elenco fisso, uguale per tutti: la scelta non dipende
 * da quanto un dato è buono o cattivo. Un dato assente lascia il posto al successivo.
 */
export function cartolinaDi(c: Comune, x: Contesto): Cartolina {
  const { dati, rendiconti, simili } = x;
  const r = ultimoRendiconto(c, rendiconti);
  const numeri: NumeroChiave[] = [];

  const spesa = valore(c, dati, "correnti", ANNO_CASSA, true);
  // Con molti pagamenti ancora senza voce la spesa corrente risulta più bassa del vero.
  if (spesa !== null && nonClassificati(c, dati).pagamenti <= QUOTA_NON_CLASSIFICATA)
    numeri.push({ id: "spesa", fonte: "SIOPE", nome: `Spesa per abitante per far funzionare il Comune, ${ANNO_CASSA}`, valore: euro(spesa), simili: euro(x.medianaSimili("correnti", ANNO_CASSA, true)) });

  // Sotto il 5% il dato chiede una spiegazione che sull'immagine non ci sta: resta nella scheda.
  const tari = tariLeggibile(r?.dati);
  if (r && tari !== null)
    numeri.push({ id: "tari", fonte: "OpenBDAP", nome: `TARI del ${r.anno} incassata entro l'anno`, valore: percentuale(tari), simili: percentuale(medianaRendiconti(simili, rendiconti, r.anno, tariLeggibile)) });

  const resto = r && disponibile(r.dati, c);
  if (r && resto !== null) {
    const m = medianaRendiconti(simili, rendiconti, r.anno, disponibile);
    numeri.push({ id: "conti", fonte: "OpenBDAP", nome: `${resto < 0 ? "Disavanzo da recuperare" : "Avanzo libero"} per abitante, ${r.anno}`, valore: euro(Math.abs(resto)), simili: `${m < 0 ? "disavanzo" : "avanzo"} di ${euro(Math.abs(m))}` });
  }

  const ritardo = valore(c, dati, "ritardo", 2025);
  if (ritardo !== null)
    numeri.push({ id: "ritardo", fonte: "Ragioneria dello Stato", nome: `${Math.round(ritardo) < 0 ? "Anticipo" : "Ritardo"} medio nel pagare i fornitori, 2025`, valore: giorni(Math.abs(ritardo)), simili: descriviRitardo(x.medianaSimili("ritardo", 2025)) });

  const differenziata = valore(c, dati, "differenziata", 2023);
  if (differenziata !== null) numeri.push({ id: "differenziata", fonte: "ISPRA", nome: "Raccolta differenziata, 2023", valore: percentuale(differenziata), simili: percentuale(x.medianaSimili("differenziata", 2023)) });

  const pnrr = valore(c, dati, "pnrrEuro", undefined, true);
  if (pnrr !== null) numeri.push({ id: "pnrr", fonte: "Italia Domani", nome: "Fondi PNRR per abitante sul territorio", valore: euro(pnrr), simili: euro(mediana(presenti(simili.map((k) => valore(k, dati, "pnrrEuro", undefined, true))))) });

  const reddito = valore(c, dati, "reddito");
  if (reddito !== null) numeri.push({ id: "reddito", fonte: "MEF", nome: `Reddito medio dichiarato, ${dati.anni.reddito.at(-1)}`, valore: euro(reddito), simili: euro(x.medianaSimili("reddito")) });

  const crisi = c.crisi?.find((k) => k[0] === "D") ?? c.crisi?.[0];
  return {
    stato: crisi ? `${crisi[0] === "D" ? "In dissesto" : "Con un piano di riequilibrio"} al 31 dicembre 2025` : null,
    numeri: numeri.slice(0, NUMERI_CARTOLINA),
    confronto: `Comuni simili: valore di mezzo dei Comuni siciliani ${nomeFascia(fascia(c.abitanti))}.`,
    mancante: r ? null : `Nella banca dati dello Stato mancano i rendiconti del ${anniGuardati(rendiconti).join(" e del ")}.`,
  };
}

const PAGINE_FONTI = { spesa: "siope", tari: "rendiconti", conti: "rendiconti", ritardo: "ritardi", differenziata: "rifiuti", pnrr: "pnrr", reddito: "redditi" } as const;
/** Le fonti da elencare accanto alla cartolina: solo quelle di ciò che mostra. */
export const chiaviFonti = (x: Cartolina) =>
  [...new Set([...(x.stato ? ["crisi" as const] : []), ...(x.mancante ? ["rendiconti" as const] : []), ...x.numeri.map((n) => PAGINE_FONTI[n.id])])];

/** La cartolina a parole: testo alternativo dell'immagine. */
export const descriviCartolina = (nome: string, x: Cartolina): string =>
  [`Cartolina di ${nome}.`, x.stato && `${x.stato}.`, ...x.numeri.map((n) => `${n.nome}: ${n.valore} (Comuni simili: ${n.simili}).`), x.mancante].filter(Boolean).join(" ");

/** Il rettangolo che contiene un tracciato dei confini (solo M assoluti, l relativi e z). */
export function riquadro(tracciato: string): { x: number; y: number; w: number; h: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  let x = 0;
  let y = 0;
  for (const [, comando, resto] of tracciato.matchAll(/([Ml])([^Mlz]*)/g)) {
    const n = (resto.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    for (let i = 0; i + 1 < n.length; i += 2) {
      x = comando === "M" ? n[i] : x + n[i];
      y = comando === "M" ? n[i + 1] : y + n[i + 1];
      xs.push(x);
      ys.push(y);
    }
  }
  const [x0, y0] = [Math.min(...xs), Math.min(...ys)];
  return { x: x0, y: y0, w: Math.max(...xs) - x0, h: Math.max(...ys) - y0 };
}

/** La forma da disegnare: se le isole di un Comune sono così lontane da ridursi a puntini, resta la più grande. */
export function forma(tracciato: string): string {
  const area = (t: string) => { const q = riquadro(t); return q.w * q.h; };
  const maggiore = tracciato.split(/(?=M)/).reduce((a, b) => (area(b) > area(a) ? b : a));
  return area(maggiore) < 0.1 * area(tracciato) ? maggiore : tracciato;
}

/** Quanto grande può essere il nome senza che la parola più lunga esca dalla larghezza. */
export function corpoNome(nome: string, larghezza: number, massimo: number): number {
  const parola = Math.max(...nome.split(/[\s-]+/).map((p) => p.length));
  return Math.floor(Math.min(massimo, larghezza / (0.5 * parola), nome.length > 18 ? massimo * 0.72 : massimo));
}
