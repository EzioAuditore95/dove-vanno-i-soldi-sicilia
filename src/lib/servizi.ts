// I servizi pagati dal Comune, dai programmi di bilancio del rendiconto (OpenBDAP).
// Funzioni pure, usate dalle regole degli insights, dalle pagine e dai test.
import { medianaRendiconti } from "./rendiconti.ts";
import type { Comune, DatiRendiconti, Rendiconto } from "./tipi.ts";

/** Codice del programma (missione e programma) → nome semplice, divisi per ambito. */
export const AMBITI: readonly { nome: string; servizi: Record<string, string> }[] = [
  { nome: "Scuola", servizi: { "0406": "Mensa, scuolabus e assistenza agli alunni", "0401": "Scuole dell'infanzia", "0402": "Scuole primarie, medie e superiori", "0407": "Borse di studio e libri" } },
  { nome: "Bambini, famiglie e sociale", servizi: { "1201": "Bambini, minori e asili nido", "1202": "Persone con disabilità", "1203": "Anziani", "1204": "Persone a rischio di esclusione", "1205": "Famiglie" } },
  { nome: "Trasporti e strade", servizi: { "1002": "Trasporto pubblico locale", "1005": "Strade e illuminazione" } },
  { nome: "Giovani e sport", servizi: { "0602": "Giovani", "0601": "Sport e tempo libero" } },
  { nome: "Turismo e cultura", servizi: { "0701": "Turismo", "0502": "Attività culturali" } },
  { nome: "Rifiuti e acqua", servizi: { "0903": "Rifiuti", "0904": "Acqua e fognature" } },
];

/** Spesa corrente e investimenti di un servizio. Null se manca la spesa del rendiconto; zero se c'è ma il servizio non compare. */
export function spesaServizio(x: Rendiconto | undefined, codice: string): readonly [corrente: number, investimenti: number] | null {
  return x?.programmi ? (x.programmi[codice] ?? [0, 0]) : null;
}

/** Spesa corrente per abitante di un servizio. */
export function servizioPerAbitante(c: Comune, x: Rendiconto | undefined, codice: string): number | null {
  const s = spesaServizio(x, codice);
  return s && s[0] / c.abitanti;
}

export type Servizio = { codice: string; nome: string; corrente: number; investimenti: number; perAbitante: number; medianaSimili: number };
export type Ambito = { nome: string; servizi: Servizio[] };
/** Gli ambiti con i servizi per cui il Comune spende, e i nomi di quelli senza spesa. Un Comune simile che non spende conta come zero. */
export function serviziDi(c: Comune, simili: Comune[], r: DatiRendiconti, anno: number): { ambiti: Ambito[]; senzaSpesa: string[] } | null {
  const x = r.comuni[c.istat]?.[anno];
  if (!x?.programmi) return null;
  const senzaSpesa: string[] = [];
  const ambiti = AMBITI.map(({ nome, servizi }) => ({
    nome,
    servizi: Object.entries(servizi).flatMap(([codice, etichetta]) => {
      const [corrente, investimenti] = spesaServizio(x, codice)!;
      if (corrente <= 0 && investimenti <= 0) {
        senzaSpesa.push(etichetta);
        return [];
      }
      return [{ codice, nome: etichetta, corrente, investimenti, perAbitante: corrente / c.abitanti, medianaSimili: medianaRendiconti(simili, r, anno, (y, s) => servizioPerAbitante(s, y, codice)) }];
    }).sort((a, b) => b.corrente - a.corrente),
  })).filter((a) => a.servizi.length > 0);
  return { ambiti, senzaSpesa };
}

/** L'imposta di soggiorno dell'anno accanto a quanto il Comune ha impegnato per il turismo, investimenti compresi. */
export function soggiornoETurismo(x: Rendiconto | undefined): { imposta: number; turismo: number } | null {
  const imposta = x?.riscossione.soggiorno?.[0];
  const spesa = spesaServizio(x, "0701");
  return imposta && spesa ? { imposta, turismo: spesa[0] + spesa[1] } : null;
}
