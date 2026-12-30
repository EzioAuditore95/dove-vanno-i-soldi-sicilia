// Le bolle del racconto in home: una per Comune, con l'area proporzionale agli abitanti.
// Funzioni pure: le posizioni si calcolano una volta sola, quando si costruisce il sito.

export const LARGHEZZA = 1000;
export const ALTEZZA = 900;
export const RAGGIO_MASSIMO = 90;
/** Sotto questa misura una bolla non si vedrebbe: i Comuni più piccoli hanno tutti questa. */
export const RAGGIO_MINIMO = 3;
const SPAZIO = 1.5;

export type Punto = readonly [x: number, y: number];
export type Cerchio = { id: string; r: number };
export type Posizioni = Map<string, Punto>;

export const raggio = (abitanti: number, massimo: number): number => Math.max(RAGGIO_MINIMO, RAGGIO_MASSIMO * Math.sqrt(abitanti / massimo));

/** Centro del riquadro che contiene un confine: tracciati con soli comandi M, l e z. */
export function centro(d: string): Punto {
  let x = 0;
  let y = 0;
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [, comando, numeri] of d.matchAll(/([Ml])([^Mlz]*)/g)) {
    const n = (numeri.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
    for (let i = 0; i + 1 < n.length; i += 2) {
      [x, y] = comando === "M" && i === 0 ? [n[0], n[1]] : [x + n[i], y + n[i + 1]];
      b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
    }
  }
  return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
}

type Messo = { x: number; y: number; r: number };
const libero = (messi: Messo[], x: number, y: number, r: number) => messi.every((m) => (m.x - x) ** 2 + (m.y - y) ** 2 >= (m.r + r + SPAZIO) ** 2);
const dalPiuGrande = <T extends Cerchio>(c: readonly T[]): T[] => [...c].sort((a, b) => b.r - a.r || a.id.localeCompare(b.id));

/** Un mucchio di bolle attorno a un punto, la più grande al centro. Con `schiaccia` sopra 1 il mucchio è più largo che alto. */
export function mucchio(cerchi: readonly Cerchio[], [cx, cy]: Punto, schiaccia = 1): Posizioni {
  const messi: Messo[] = [];
  const pos: Posizioni = new Map();
  for (const c of dalPiuGrande(cerchi)) {
    for (let t = 0; ; t += 1.5 / Math.max(1.5, t)) {
      const d = 0.9 * t;
      const x = cx + schiaccia * d * Math.cos(t);
      const y = cy + d * Math.sin(t);
      if (!libero(messi, x, y, c.r)) continue;
      messi.push({ x, y, r: c.r });
      pos.set(c.id, [x, y]);
      break;
    }
  }
  return pos;
}

/** Le bolle lungo un asse: la x è esatta, la y serve solo a non sovrapporle. */
export function sciame(cerchi: readonly (Cerchio & { x: number })[], cy: number): Posizioni {
  const messi: Messo[] = [];
  const pos: Posizioni = new Map();
  for (const c of dalPiuGrande(cerchi)) {
    let y = cy;
    for (let k = 1; !libero(messi, c.x, y, c.r); k++) y = cy + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2;
    messi.push({ x: c.x, y, r: c.r });
    pos.set(c.id, [c.x, y]);
  }
  return pos;
}

/** Le bolle vicino al loro posto sulla mappa, spostate quanto basta per non coprirsi: le più grandi si muovono meno. */
export function sullaMappa(cerchi: readonly (Cerchio & { x: number; y: number })[], giri = 400): Posizioni {
  const p = cerchi.map((c) => ({ ...c, x0: c.x, y0: c.y }));
  for (let g = 0; g < giri; g++) {
    // Il richiamo verso il posto vero si spegne: gli ultimi giri servono solo a separare.
    const forza = 0.06 * Math.max(0, 1 - g / (0.7 * giri));
    for (const a of p) { a.x += (a.x0 - a.x) * forza; a.y += (a.y0 - a.y) * forza; }
    for (let i = 0; i < p.length; i++) {
      for (let j = i + 1; j < p.length; j++) {
        const a = p[i];
        const b = p[j];
        const dx = b.x - a.x || 0.01;
        const dy = b.y - a.y;
        const minimo = a.r + b.r + SPAZIO;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minimo * minimo) continue;
        const d = Math.sqrt(d2);
        const spinta = (minimo - d) / d;
        const quota = (b.r * b.r) / (a.r * a.r + b.r * b.r);
        a.x -= dx * spinta * quota; a.y -= dy * spinta * quota;
        b.x += dx * spinta * (1 - quota); b.y += dy * spinta * (1 - quota);
      }
    }
    for (const a of p) {
      a.x = Math.min(LARGHEZZA - a.r - 2, Math.max(a.r + 2, a.x));
      a.y = Math.min(ALTEZZA - a.r - 2, Math.max(a.r + 2, a.y));
    }
  }
  return new Map(p.map((a) => [a.id, [a.x, a.y]]));
}

/** Il bordo alto e il centro di un gruppo di bolle: lì sopra va il suo titolo. */
export function cima(cerchi: readonly Cerchio[], pos: Posizioni): Punto {
  const xs = cerchi.flatMap((c) => [pos.get(c.id)![0] - c.r, pos.get(c.id)![0] + c.r]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, Math.min(...cerchi.map((c) => pos.get(c.id)![1] - c.r))];
}
