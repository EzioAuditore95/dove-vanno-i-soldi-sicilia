// Forma dei file scritti dagli estrattori in src/data/.

/** Valori anno per anno; il secondo elenco, quando c'è, è per abitante (o ogni 1.000 abitanti). */
export type Serie = readonly [(number | null)[], (number | null)[]?];
export type Sedi = { contratti: number; localizzato: number; inComune: number | null; sconosciuta: number; luoghi: [string, number, number][] };
export type Comune = {
  istat: string;
  nome: string;
  slug: string;
  provincia: string;
  abitanti: number;
  superficie: number;
  v: Record<string, Serie>;
  fasce: (number | null)[] | null;
  /** Procedure della Corte dei conti: D dissesto, R riequilibrio; anni di avvio; stato. */
  crisi: [string, number[], string][] | null;
  flussi: Record<string, { in: number[] | null; out: number[] | null }>;
  sedi: Record<string, Sedi | null>;
};
export type DatiComuni = {
  osservato: { siopeChiuso: string; siopeInCorso: string };
  lacuneCrisi: string[];
  anni: Record<string, number[]>;
  gruppi: { in: string[]; out: string[] };
  province: { sigla: string; nome: string }[];
  comuni: Comune[];
  generato: string;
};
export type AnnoRegione = {
  anno: number;
  ultimoMese: number;
  completo: boolean;
  totale: number;
  contoSanita: number;
  gruppi: Record<string, number>;
  voci: { codice: string; nome: string; euro: number; gruppo: string }[];
};
export type DatiRegione = { gruppi: { id: string; nome: string }[]; anni: AnnoRegione[]; enti: { tipo: string; nome: string; anni: Record<string, number> }[]; generato: string };
export type PnrrComune = {
  progetti: number;
  euro: number;
  conclusi: number;
  missioni: Record<string, number>;
  principali: { cup: string; titolo: string; attuatore: string; stato: string; euro: number; quota: boolean; fine: string }[];
};
export type DatiPnrr = { dataEstrazione: string; missioni: Record<string, string>; comuni: Record<string, PnrrComune>; generato: string };
export type VoceRiscossa = "imu" | "tari" | "multe";
/** Un rendiconto in euro. Una voce senza dato è `null` o manca: non è zero. */
export type Rendiconto = {
  risultato: number | null;
  disponibile: number | null;
  cassa: number | null;
  creditiDubbi: number | null;
  /** Parametri di deficitarietà fuori soglia (da 1 a 8). */
  parametri: { fuori: number[]; deficitario: boolean } | null;
  /** Accertato, incassato nell'anno, incassato di anni precedenti. */
  riscossione: Partial<Record<VoceRiscossa, readonly [number, number, number]>>;
  /** Missione di bilancio → spesa corrente e investimenti impegnati. */
  settori: Record<string, readonly [number, number]> | null;
};
export type DatiRendiconti = { anni: number[]; missioni: Record<string, string>; comuni: Record<string, Record<string, Rendiconto>>; generato: string };
export type DatiEntrateRegione = { gruppi: { id: string; nome: string }[]; anni: Omit<AnnoRegione, "contoSanita">[]; generato: string };
