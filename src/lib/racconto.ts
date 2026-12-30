// Che cosa mostra ogni passo del racconto in home: valori, posizioni e numeri dei testi.
// Tutto nasce dai dati: se cambiano, cambiano anche le frasi.
import { ALTEZZA, centro, cima, LARGHEZZA, mucchio, RAGGIO_MASSIMO, RAGGIO_MINIMO, raggio, sciame, sullaMappa, type Cerchio, type Posizioni, type Punto } from "./bolle.ts";
import { mediana, presenti, somma } from "./calcoli.ts";
import { numero, percentuale } from "./format.ts";
import type { Confini } from "./mappa.ts";
import { disavanzoPerAbitante, quotaRiscossa } from "./rendiconti.ts";
import type { Comune, DatiRendiconti } from "./tipi.ts";

export const PASSI = ["mappa", "crisi", "rendiconti", "tari", "disavanzo", "tuo"] as const;
export type Passo = (typeof PASSI)[number];
/** 0 nessuna procedura, 1 riequilibrio, 2 dissesto: come in STATI. */
export type Stato = 0 | 1 | 2;
export type Bolla = {
  slug: string; nome: string; provincia: string; abitanti: number; r: number; stato: Stato;
  /** C'è il rendiconto dell'ultimo anno. */
  rendiconto: boolean;
  tari: number | null; disavanzo: number | null;
  /** Posizione in ogni passo, nell'ordine di PASSI (l'ultimo torna alla mappa). */
  p: number[];
};
export type Scritta = { x: number; y: number; testo: string; sotto?: string };
export type Asse = { y: number; alto: number; tacche: { x: number; testo: string }[]; mezzo?: { x: number; testo: string }; nome: string };
export type Scena = { scritte: Scritta[]; asse?: Asse };

export const SCALA_MAPPA = 0.69;
export const ORIGINE_MAPPA: Punto = [17, 80];
const ASSE_TARI = { da: 70, a: 930 } as const;
const ASSE_DISAVANZO = { da: 440, a: 970 } as const;
const CENTRO_SCIAME = 335;
const FONDO_ASSE = 670;
/** Lungo un asse le bolle si accalcano: si rimpiccioliscono tutte allo stesso modo, così le proporzioni restano. */
export const SCALA_ASSE = 0.72;
export const scalaDi = (passo: Passo): number => (passo === "tari" || passo === "disavanzo" ? SCALA_ASSE : 1);

export const statoDi = (c: Comune): Stato => (c.crisi?.some((k) => k[0] === "D") ? 2 : c.crisi ? 1 : 0);
const quanti = (n: number) => (n === 1 ? "1 Comune" : `${numero(n)} Comuni`);

export function creaRacconto(comuni: Comune[], rendiconti: DatiRendiconti, confini: Confini) {
  const anno = rendiconti.anni.at(-1)!;
  const massimo = Math.max(...comuni.map((c) => c.abitanti));
  const totale = somma(comuni.map((c) => c.abitanti));
  const base = comuni.map((c) => {
    const x = rendiconti.comuni[c.istat]?.[anno];
    return { id: c.istat, comune: c, r: Math.round(raggio(c.abitanti, massimo) * 10) / 10, stato: statoDi(c), rendiconto: Boolean(x), tari: quotaRiscossa(x, "tari"), disavanzo: x ? disavanzoPerAbitante(c, x) : null };
  });
  const abitanti = (g: typeof base) => somma(g.map((b) => b.comune.abitanti));
  const quota = (g: typeof base) => percentuale((100 * abitanti(g)) / totale);
  const titolo = (testo: string, g: Cerchio[], pos: Posizioni, sotto: string): Scritta => {
    const [x, y] = cima(g, pos);
    return { x: Math.round(x), y: Math.round(y) - 52, testo, sotto };
  };

  const mappa = sullaMappa(base.map((b) => {
    const [x, y] = centro(confini.comuni[b.id]);
    return { id: b.id, r: b.r, x: ORIGINE_MAPPA[0] + SCALA_MAPPA * x, y: ORIGINE_MAPPA[1] + SCALA_MAPPA * y };
  }));

  const gruppi = ([0, 1, 2] as const).map((s) => base.filter((b) => b.stato === s));
  const [nessuna, riequilibrio, dissesto] = gruppi;
  const crisi: Posizioni = new Map([...mucchio(nessuna, [265, 480]), ...mucchio(riequilibrio, [755, 250]), ...mucchio(dissesto, [755, 690])]);

  const con = base.filter((b) => b.rendiconto);
  const senza = base.filter((b) => !b.rendiconto);
  const conti: Posizioni = new Map([...mucchio(con, [320, 490]), ...mucchio(senza, [815, 490])]);

  /** Chi non ha il dato sta in basso, fuori dall'asse: assente non è zero. */
  const piccole = <T extends Cerchio>(g: T[]) => g.map((b) => ({ ...b, r: b.r * SCALA_ASSE }));
  const assenti = (g: Cerchio[]) => mucchio(piccole(g), [LARGHEZZA / 2, 850], 7);
  const conTari = base.flatMap((b) => (b.tari === null ? [] : [{ ...b, tari: b.tari }]));
  const senzaTari = base.filter((b) => b.tari === null);
  const xTari = (v: number) => ASSE_TARI.da + ((ASSE_TARI.a - ASSE_TARI.da) * v) / 100;
  const tari: Posizioni = new Map([...sciame(conTari.map((b) => ({ id: b.id, r: b.r * SCALA_ASSE, x: xTari(b.tari) })), CENTRO_SCIAME), ...assenti(senzaTari)]);
  const mezzoTari = mediana(conTari.map((b) => b.tari));

  const inDisavanzo = base.flatMap((b) => (b.disavanzo ? [{ ...b, disavanzo: b.disavanzo }] : []));
  const inPari = base.filter((b) => b.disavanzo === 0);
  const senzaDisavanzo = base.filter((b) => b.disavanzo === null);
  const tettoDisavanzo = Math.max(500, Math.ceil(Math.max(...inDisavanzo.map((b) => b.disavanzo)) / 500) * 500);
  const xDisavanzo = (v: number) => ASSE_DISAVANZO.da + ((ASSE_DISAVANZO.a - ASSE_DISAVANZO.da) * v) / tettoDisavanzo;
  const disavanzo: Posizioni = new Map([
    ...mucchio(piccole(inPari), [185, CENTRO_SCIAME + 30]),
    ...sciame(inDisavanzo.map((b) => ({ id: b.id, r: b.r * SCALA_ASSE, x: xDisavanzo(b.disavanzo) })), CENTRO_SCIAME),
    ...assenti(senzaDisavanzo),
  ]);

  const fuori = (g: typeof base): Scritta => ({ x: 115, y: 838, testo: "Senza dato", sotto: quanti(g.length) });
  const scene: Record<Passo, Scena> = {
    mappa: { scritte: [] },
    tuo: { scritte: [] },
    crisi: { scritte: [titolo("Nessuna procedura", nessuna, crisi, quanti(nessuna.length)), titolo("Riequilibrio", riequilibrio, crisi, quanti(riequilibrio.length)), titolo("Dissesto", dissesto, crisi, quanti(dissesto.length))] },
    rendiconti: { scritte: [titolo(`Rendiconto ${anno} presente`, con, conti, quanti(con.length)), titolo("Non risulta", senza, conti, quanti(senza.length))] },
    tari: {
      scritte: [fuori(senzaTari)],
      asse: { y: FONDO_ASSE, alto: 40, nome: "TARI incassata entro dicembre", tacche: [0, 25, 50, 75, 100].map((v) => ({ x: xTari(v), testo: percentuale(v) })), mezzo: { x: xTari(mezzoTari), testo: `valore di mezzo ${percentuale(mezzoTari)}` } },
    },
    disavanzo: {
      scritte: [titolo("Nessun disavanzo", piccole(inPari), disavanzo, quanti(inPari.length)), fuori(senzaDisavanzo)],
      asse: { y: FONDO_ASSE, alto: 40, nome: "Disavanzo in euro per abitante", tacche: Array.from({ length: 6 }, (_, i) => (tettoDisavanzo * i) / 5).map((v) => ({ x: xDisavanzo(v), testo: numero(v) })) },
    },
  };

  const viste = [mappa, crisi, conti, tari, disavanzo];
  const bolle: Bolla[] = base
    .map((b) => ({
      slug: b.comune.slug, nome: b.comune.nome, provincia: b.comune.provincia, abitanti: b.comune.abitanti, r: b.r, stato: b.stato, rendiconto: b.rendiconto,
      tari: b.tari === null ? null : Math.round(b.tari * 10) / 10, disavanzo: b.disavanzo === null ? null : Math.round(b.disavanzo),
      p: viste.flatMap((v) => v.get(b.id)!.map((k) => Math.round(k * 10) / 10)),
    }))
    .sort((a, b) => b.abitanti - a.abitanti || a.slug.localeCompare(b.slug));

  // I numeri dei testi.
  let cumulati = 0;
  const meta = bolle.findIndex((b) => (cumulati += b.abitanti) >= totale / 2) + 1;
  const tariEuro = conTari.map((b) => rendiconti.comuni[b.id][anno].riscossione.tari!);
  const mezzoPer = (s: Stato) => { const v = conTari.filter((b) => b.stato === s).map((b) => b.tari); return { quanti: v.length, valore: mediana(v) }; };
  return {
    bolle,
    scene,
    numeri: {
      anno, totale, comuni: comuni.length, meta,
      /** Sotto questi abitanti la bolla ha la misura minima. */
      minimo: Math.round((massimo * (RAGGIO_MINIMO / RAGGIO_MASSIMO) ** 2) / 100) * 100,
      crisi: { comuni: riequilibrio.length + dissesto.length, quota: quota([...riequilibrio, ...dissesto]), dissesto: dissesto.length, riequilibrio: riequilibrio.length },
      rendiconti: { con: con.length, senza: senza.length, abitanti: abitanti(senza), dissestoSenza: senza.filter((b) => b.stato === 2).length },
      tari: { comuni: conTari.length, su100: Math.round((100 * somma(tariEuro.map((t) => t[1]))) / somma(tariEuro.map((t) => t[0]))), mezzo: mezzoTari, perStato: ([0, 1, 2] as const).map(mezzoPer) },
      disavanzo: { comuni: inDisavanzo.length, su: con.length, euro: -somma(presenti(inDisavanzo.map((b) => rendiconti.comuni[b.id][anno].disponibile))) },
    },
  };
}
export type Racconto = ReturnType<typeof creaRacconto>;
export const RIQUADRO = `0 0 ${LARGHEZZA} ${ALTEZZA}`;
