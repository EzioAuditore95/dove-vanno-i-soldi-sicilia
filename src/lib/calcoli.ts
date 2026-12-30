// Calcoli di base, senza React: i test li eseguono con Node.

export function mediana(valori: readonly number[]): number {
  if (valori.length === 0) return Number.NaN;
  const v = [...valori].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/** Solo i valori presenti: un dato assente non è mai uno zero. */
export const presenti = (valori: readonly (number | null | undefined)[]): number[] => valori.filter((v): v is number => v !== null && v !== undefined);

export const somma = (valori: readonly number[]): number => valori.reduce((t, v) => t + v, 0);
