// «E se…?»: quanto cambierebbero i conti di un Comune muovendo poche leve. Sono ipotesi, non previsioni.
// Regole uguali per tutti i Comuni. Funzioni pure: le usano la scheda, la pagina /scenari, il browser e i test.
import { mediana } from "./calcoli.ts";
import { quotaRiscossa, ultimoRendiconto } from "./rendiconti.ts";
import type { Comune, DatiRendiconti } from "./tipi.ts";

/** Le leve arrivano a regime in tre anni: un terzo dell'effetto il primo, due terzi il secondo, poi tutto. */
export const ANNI_A_REGIME = 3;
/** Durata massima di un piano di riequilibrio (art. 243-bis del TUEL): è anche l'orizzonte del grafico. */
export const ANNI_PIANO = 20;
/** Oltre questo numero di anni il risultato non dice più nulla di utile. */
export const ANNI_MASSIMI = 50;
/** Nessun Comune incassa tutto entro dicembre: la leva si ferma qui. */
export const QUOTA_MASSIMA = 95;
/** Chi è quasi al 100% di solito registra solo quello che incassa: non può fare da modello. */
const QUOTA_SOLO_INCASSATO = 99;
/** Taglio massimo della spesa per gli uffici, in percentuale. */
export const TAGLIO_MASSIMO = 10;

export type Tributo = {
  /** Quanto spettava al Comune per l'anno, in euro. */
  dovuto: number;
  /** Percentuale incassata entro dicembre, arrotondata: il punto di partenza della leva. */
  oggi: number;
  /** Parte (da 0 a 1) di ciò che manca a dicembre che di solito arriva negli anni dopo. */
  tardivo: number;
  /** Quota a metà classifica e quota del quarto migliore dei Comuni simili; null se nessuno fa da modello. */
  simili: number | null;
  migliori: number | null;
};
export type Base = {
  anno: number;
  disavanzo: number;
  tari: Tributo | null;
  imu: Tributo | null;
  /** Spesa corrente per il funzionamento del Comune (missione 1) e taglio che la porta al livello dei simili. */
  uffici: { spesa: number; versoSimili: number } | null;
};
export type Scelte = { tari: number; imu: number; uffici: number };
export type Leva = keyof Scelte;

/** Il valore sotto cui sta la quota `q` (da 0 a 1) dei valori, scelto tra quelli esistenti. */
export function quantile(valori: readonly number[], q: number): number {
  return [...valori].sort((a, b) => a - b)[Math.ceil(q * valori.length) - 1];
}

function tributo(c: Comune, simili: Comune[], r: DatiRendiconti, anno: number, voce: "tari" | "imu"): Tributo | null {
  const x = r.comuni[c.istat][anno];
  const quota = quotaRiscossa(x, voce);
  if (quota === null) return null;
  // Tutti gli anni pubblicati: un solo anno di recuperi può essere eccezionale.
  let mancato = 0;
  let recuperato = 0;
  for (const y of Object.values(r.comuni[c.istat])) {
    const v = y.riscossione[voce];
    if (!v) continue;
    mancato += v[0] - v[1];
    recuperato += v[2];
  }
  const modelli = simili.flatMap((s) => {
    const q = quotaRiscossa(r.comuni[s.istat]?.[anno], voce);
    return q === null || q >= QUOTA_SOLO_INCASSATO ? [] : [q];
  });
  return {
    dovuto: x.riscossione[voce]![0],
    oggi: Math.round(quota),
    tardivo: mancato > 0 ? Math.min(1, Math.max(0, recuperato / mancato)) : 0,
    simili: modelli.length ? Math.round(mediana(modelli)) : null,
    migliori: modelli.length ? Math.round(quantile(modelli, 0.75)) : null,
  };
}

/** I numeri di partenza dall'ultimo rendiconto; null se manca o se non dice com'è finito l'anno. */
export function baseScenari(c: Comune, simili: Comune[], r: DatiRendiconti): Base | null {
  const u = ultimoRendiconto(c, r);
  if (!u || u.dati.disponibile === null) return null;
  const spesa = u.dati.settori?.["01"]?.[0] ?? 0;
  const spese = simili.flatMap((s) => { const x = r.comuni[s.istat]?.[u.anno]?.settori?.["01"]; return x ? [x[0] / s.abitanti] : []; });
  return {
    anno: u.anno,
    disavanzo: Math.max(0, -u.dati.disponibile),
    tari: tributo(c, simili, r, u.anno, "tari"),
    imu: tributo(c, simili, r, u.anno, "imu"),
    uffici: spesa > 0 ? { spesa, versoSimili: Math.min(TAGLIO_MASSIMO, Math.max(0, Math.round(100 * (1 - (mediana(spese) * c.abitanti) / spesa)))) } : null,
  };
}

export const COME_OGGI = (b: Base): Scelte => ({ tari: b.tari?.oggi ?? 0, imu: b.imu?.oggi ?? 0, uffici: 0 });

export const SCENARI = [
  { id: "simili", nome: "Incassare come i simili", spiegazione: "TARI e IMU incassate entro l'anno come nel Comune simile a metà classifica." },
  { id: "migliori", nome: "Incassare come i migliori", spiegazione: "TARI e IMU incassate entro l'anno quanto basta per entrare nel quarto migliore dei Comuni simili." },
  { id: "uffici", nome: "Uffici meno costosi", spiegazione: `Spesa per uffici e funzionamento portata al livello dei Comuni simili, con un taglio del ${TAGLIO_MASSIMO}% al massimo.` },
  { id: "tutto", nome: "Tutto insieme", spiegazione: "Incassi come i migliori e uffici meno costosi." },
] as const;
export type IdScenario = (typeof SCENARI)[number]["id"];

/** Le leve di uno scenario pronto. Chi fa già meglio del modello resta dov'è: uno scenario non peggiora mai un incasso. */
export function scelteDi(b: Base, id: IdScenario): Scelte {
  const oggi = COME_OGGI(b);
  const verso = (t: Tributo | null, modello: number | null | undefined) => (t ? Math.max(t.oggi, Math.min(QUOTA_MASSIMA, modello ?? 0)) : 0);
  const incassi = (m: "simili" | "migliori") => ({ tari: verso(b.tari, b.tari?.[m]), imu: verso(b.imu, b.imu?.[m]) });
  const uffici = b.uffici?.versoSimili ?? 0;
  if (id === "simili") return { ...oggi, ...incassi("simili") };
  if (id === "migliori") return { ...oggi, ...incassi("migliori") };
  if (id === "uffici") return { ...oggi, uffici };
  return { ...incassi("migliori"), uffici };
}

export type Effetti = { perLeva: Record<Leva, number>; totale: number; /** Soldi che arrivano solo prima, senza essere di più. */ anticipati: number };
/** Euro in più ogni anno, a regime. Degli incassi in più conta solo la parte che altrimenti non arriverebbe nemmeno dopo. */
export function effetti(b: Base, s: Scelte): Effetti {
  const entroAnno = (t: Tributo | null, quota: number) => (t ? (t.dovuto * (quota - t.oggi)) / 100 : 0);
  const [tari, imu] = [entroAnno(b.tari, s.tari), entroAnno(b.imu, s.imu)];
  const perLeva = { tari: tari * (1 - (b.tari?.tardivo ?? 0)), imu: imu * (1 - (b.imu?.tardivo ?? 0)), uffici: ((b.uffici?.spesa ?? 0) * s.uffici) / 100 };
  return { perLeva, totale: perLeva.tari + perLeva.imu + perLeva.uffici, anticipati: tari + imu - perLeva.tari - perLeva.imu };
}

/** Disavanzo che resta alla fine di ogni anno, partendo da oggi (posizione 0), se tutto va a ridurlo. */
export function percorso(disavanzo: number, allAnno: number, anni = ANNI_PIANO): number[] {
  const resta = [disavanzo];
  for (let a = 1; a <= anni; a++) resta.push(Math.max(0, resta[a - 1] - allAnno * Math.min(1, a / ANNI_A_REGIME)));
  return resta;
}

/** Il primo anno in cui il disavanzo è chiuso; null se non succede entro ANNI_MASSIMI. */
export function anniPerChiudere(disavanzo: number, allAnno: number): number | null {
  // Mezzo euro di tolleranza: gli importi di partenza sono arrotondati all'euro.
  const i = percorso(disavanzo, allAnno, ANNI_MASSIMI).findIndex((x) => x < 0.5);
  return i < 0 ? null : i;
}

/** Quanto servirebbe ogni anno, a regime, per chiudere in `anni` anni (almeno tre) con la stessa partenza graduale. */
export const serveAllAnno = (disavanzo: number, anni: number): number => disavanzo / (anni - (ANNI_A_REGIME - 1) / 2);
