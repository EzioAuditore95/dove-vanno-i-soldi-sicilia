// Chi nasce, chi arriva e chi parte (ISTAT): somme e tassi sui tre anni pubblicati.
// Funzioni pure, usate dalle regole degli insights, dalle pagine e dai test.
import { somma } from "./calcoli.ts";
import type { Comune, DatiPopolazione, Flussi } from "./tipi.ts";

/** Un movimento sommato su tutti gli anni pubblicati. */
export const totale = (c: Comune, p: DatiPopolazione, voce: keyof Flussi): number => somma(p.anni.map((a) => p.comuni[c.istat].flussi[a][voce]));

/** Arrivi meno partenze negli scambi con gli altri Comuni, ogni 1.000 residenti di inizio periodo. L'estero resta fuori: nei paesi piccoli è gonfiato da chi si iscrive per poco tempo. */
export function saldoComuni(c: Comune, p: DatiPopolazione): { persone: number; ogniMille: number } {
  const persone = totale(c, p, "daComuni") - totale(c, p, "versoComuni");
  return { persone, ogniMille: (1_000 * persone) / p.comuni[c.istat].flussi[p.anni[0]].inizio };
}

/** Residenti tra 18 e 34 anni: quanti all'inizio e alla fine del periodo, e che parte dei residenti sono oggi. */
export function giovani(c: Comune, p: DatiPopolazione): { prima: number; dopo: number; quota: number; variazione: number } {
  const [da, a] = p.date.map((d) => p.comuni[c.istat].eta[d]);
  return { prima: da.giovani, dopo: a.giovani, quota: (100 * a.giovani) / a.totale, variazione: da.giovani ? 100 * (a.giovani / da.giovani - 1) : 0 };
}
