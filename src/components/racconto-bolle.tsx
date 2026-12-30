"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { euro, numero, percentuale } from "@/lib/format";
import { STATI, type Confini } from "@/lib/mappa";
import { ORIGINE_MAPPA, PASSI, RIQUADRO, SCALA_MAPPA, scalaDi, type Bolla, type Passo, type Scena } from "@/lib/racconto";

export type TestoPasso = { id: Passo; breve: string; titolo: string; corpo: ReactNode };
const ID = (p: Passo) => `racconto-${p}`;

/** Il valore di un Comune nel passo mostrato, in una frase corta. */
function valoreNel(passo: Passo, b: Bolla, posto: number, anno: number): string {
  if (passo === "crisi") return STATI[b.stato].toLowerCase();
  if (passo === "rendiconti") return b.rendiconto ? `il rendiconto ${anno} c'è` : `il rendiconto ${anno} non risulta`;
  if (passo === "tari") return b.tari === null ? "dato assente" : `${percentuale(b.tari)} della TARI ${anno} entro dicembre`;
  if (passo === "disavanzo") return b.disavanzo === null ? "dato assente" : b.disavanzo === 0 ? "nessun disavanzo" : `disavanzo di ${euro(b.disavanzo)} per abitante`;
  return `${numero(b.abitanti)} abitanti, ${posto}° per popolazione`;
}

/**
 * Il racconto a scorrimento: il disegno resta fermo e le bolle, una per Comune, cambiano posto
 * a ogni passo del testo. Si può seguire un Comune scegliendolo dal menu o toccando la sua bolla.
 */
export function RaccontoBolle({ bolle, scene, passi, anno, contorni }: { bolle: Bolla[]; scene: Record<Passo, Scena>; passi: TestoPasso[]; anno: number; contorni: Pick<Confini, "province" | "riquadri"> }) {
  const id = useId();
  const [passo, setPasso] = useState<Passo>("mappa");
  const [scelto, setScelto] = useState("");
  const [sotto, setSotto] = useState<{ slug: string; x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const testi = useRef<HTMLDivElement>(null);

  // Vale il passo che attraversa una riga a sette decimi dello schermo: sul telefono è subito sotto il disegno.
  useEffect(() => {
    const oss = new IntersectionObserver(
      (voci) => {
        for (const v of voci) if (v.isIntersecting) setPasso((v.target as HTMLElement).dataset.passo as Passo);
      },
      { rootMargin: "-70% 0px -30% 0px" },
    );
    testi.current?.querySelectorAll("[data-passo]").forEach((e) => oss.observe(e));
    return () => oss.disconnect();
  }, []);

  const indice = useMemo(() => new Map(bolle.map((b, i) => [b.slug, i])), [bolle]);
  const inOrdine = useMemo(() => [...bolle].sort((a, b) => a.nome.localeCompare(b.nome, "it")), [bolle]);
  const vista = PASSI.indexOf(passo) % 5;
  const scala = scalaDi(passo);
  const scena = scene[passo];
  const suMappa = vista === 0;
  const mio = scelto ? bolle[indice.get(scelto)!] : undefined;
  const indicata = sotto ? bolle[indice.get(sotto.slug)!] : undefined;
  const dove = (b: Bolla) => [b.p[2 * vista], b.p[2 * vista + 1]] as const;
  const frase = (b: Bolla, p: Passo) => valoreNel(p, b, indice.get(b.slug)! + 1, anno);

  /** La bolla sotto il dito o il puntatore, o la più vicina entro pochi pixel: le più piccole sono difficili da centrare. */
  const vicina = (clientX: number, clientY: number, margine: number): Bolla | null => {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const x = (clientX - m.e) / m.a;
    const y = (clientY - m.f) / m.d;
    let migliore: Bolla | null = null;
    let minimo = margine / m.a;
    for (const b of bolle) {
      const [bx, by] = dove(b);
      const d = Math.hypot(bx - x, by - y) - b.r * scala;
      if (d < minimo) { minimo = d; migliore = b; }
    }
    return migliore;
  };
  const suMossa = (e: PointerEvent<SVGSVGElement>) => {
    if (e.pointerType === "touch") return;
    const b = vicina(e.clientX, e.clientY, 6);
    const r = e.currentTarget.parentElement!.getBoundingClientRect();
    setSotto(b && { slug: b.slug, x: Math.min(Math.max(e.clientX - r.left, 120), r.width - 120), y: e.clientY - r.top });
  };
  const etichetta = (b: Bolla) => {
    const [x, y] = dove(b);
    const r = b.r * scala;
    return { x, y: y - r - 14 < 34 ? y + r + 34 : y - r - 14, textAnchor: x < 140 ? "start" : x > 860 ? "end" : "middle" } as const;
  };

  return (
    <div className="racconto">
      <div className="racconto-palco">
        <div className="racconto-comandi">
          <label htmlFor={`${id}-scelto`}>Segui un Comune</label>
          <select id={`${id}-scelto`} className="input" value={scelto} onChange={(e) => setScelto(e.target.value)}>
            <option value="">Scegli, o tocca una bolla</option>
            {inOrdine.map((b) => (
              <option key={b.slug} value={b.slug}>
                {b.nome} ({b.provincia})
              </option>
            ))}
          </select>
        </div>
        <div className="racconto-disegno">
          <svg
            ref={svg}
            viewBox={RIQUADRO}
            role="img"
            aria-label={`Una bolla per ogni Comune, grande quanto i suoi abitanti. ${passi.find((p) => p.id === passo)!.titolo}`}
            onPointerMove={suMossa}
            onPointerLeave={() => setSotto(null)}
            onClick={(e) => {
              const b = vicina(e.clientX, e.clientY, 14);
              if (b) setScelto(b.slug === scelto ? "" : b.slug);
            }}
          >
            <g className={`bolle-contorni${suMappa ? "" : " via"}`} transform={`translate(${ORIGINE_MAPPA.join(" ")}) scale(${SCALA_MAPPA})`}>
              <path d={contorni.province} />
              {contorni.riquadri.map((r) => <rect key={r.x} x={r.x} y={r.y} width={r.w} height={r.h} rx={6} />)}
            </g>
            {scena.asse && (
              <g className="bolle-asse" key={passo}>
                <line x1={scena.asse.tacche[0].x} x2={scena.asse.tacche.at(-1)!.x} y1={scena.asse.y} y2={scena.asse.y} />
                {scena.asse.tacche.map((t) => (
                  <g key={t.x}>
                    <line x1={t.x} x2={t.x} y1={scena.asse!.y} y2={scena.asse!.y + 8} />
                    <text x={t.x} y={scena.asse!.y + 38} textAnchor="middle">{t.testo}</text>
                  </g>
                ))}
                <text className="forte" x={(scena.asse.tacche[0].x + scena.asse.tacche.at(-1)!.x) / 2} y={scena.asse.y + 74} textAnchor="middle">{scena.asse.nome}</text>
                {scena.asse.mezzo && (
                  <>
                    <line className="mezzo" x1={scena.asse.mezzo.x} x2={scena.asse.mezzo.x} y1={scena.asse.alto} y2={scena.asse.y} />
                    <text x={scena.asse.mezzo.x} y={scena.asse.alto - 10} textAnchor="middle">{scena.asse.mezzo.testo}</text>
                  </>
                )}
              </g>
            )}
            {bolle.map((b, i) => {
              const [x, y] = dove(b);
              return <circle key={b.slug} className={`bolla s${passo === "mappa" ? 0 : b.stato}`} r={b.r} style={{ transform: `translate(${x}px, ${y}px) scale(${scala})`, transitionDelay: `${i % 40 * 8}ms` }} />;
            })}
            <g className="bolle-scritte" key={`s-${passo}`}>
              {scena.scritte.map((s) => (
                <text key={s.testo} x={s.x} y={s.y} textAnchor="middle">
                  <tspan className="forte" x={s.x}>{s.testo}</tspan>
                  {s.sotto && <tspan x={s.x} dy="1.15em">{s.sotto}</tspan>}
                </text>
              ))}
              {suMappa && bolle.slice(0, 3).filter((b) => b.slug !== scelto).map((b) => <text key={b.slug} x={dove(b)[0]} y={dove(b)[1] + 8} textAnchor="middle">{b.nome}</text>)}
              {mio && <text className="forte" {...etichetta(mio)}>{mio.nome}</text>}
            </g>
            {mio && <circle className="bolla-scelta" r={mio.r * scala + 5} style={{ transform: `translate(${dove(mio)[0]}px, ${dove(mio)[1]}px)` }} />}
          </svg>
          {indicata && sotto && (
            <div className="mappa-tooltip" style={{ left: sotto.x, top: sotto.y }} aria-hidden="true">
              <strong>{indicata.nome} ({indicata.provincia})</strong>
              <span>{frase(indicata, passo)}</span>
            </div>
          )}
        </div>
        <ul className="racconto-legenda" aria-label="Colori delle bolle">
          {passo === "mappa" ? <li><span className="bolla-campione s0" aria-hidden="true" />un Comune: l&apos;area segue gli abitanti</li> : STATI.map((s, i) => <li key={s}><span className={`bolla-campione s${i}`} aria-hidden="true" />{s}</li>)}
        </ul>
        <nav className="racconto-passi" aria-label="Passi del racconto">
          {passi.map((p) => <a key={p.id} href={`#${ID(p.id)}`} aria-current={p.id === passo ? "step" : undefined}>{p.breve}</a>)}
        </nav>
      </div>

      <div className="racconto-testi" ref={testi}>
        {passi.map((p) => (
          <article key={p.id} id={ID(p.id)} data-passo={p.id} className={p.id === passo ? "attivo" : undefined}>
            <h3>{p.titolo}</h3>
            {p.corpo}
            {mio && (
              <p className="racconto-mio">
                <strong>{mio.nome}</strong>: {frase(mio, p.id)}
              </p>
            )}
            {p.id === "tuo" && (
              <p className="racconto-azioni">
                {mio && <Link className="btn btn-primary" href={`/comuni/${mio.slug}`} prefetch={false}>Apri la scheda di {mio.nome}</Link>}
                <Link href={mio ? `/mappa?comune=${mio.slug}` : "/mappa"} prefetch={false}>Guarda la mappa con tutti gli indicatori</Link>
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
