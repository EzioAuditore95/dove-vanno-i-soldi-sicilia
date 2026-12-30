"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { Monete } from "@/lib/rendiconti";

const euri = (n: number) => (n === 1 ? "1 euro" : `${n} euro`);
const confronto = ({ monete, simili }: Monete) => (monete === simili ? "come i Comuni simili" : `Comuni simili: ${euri(simili)}, ${Math.abs(monete - simili)} in ${monete > simili ? "meno" : "più"}`);

/** Cento monete divise tra i settori. Cadono al loro posto quando il riquadro entra nello schermo; senza JavaScript sono già lì. */
export function CentoMonete({ voci }: { voci: Monete[] }) {
  const ref = useRef<HTMLUListElement>(null);
  const [cadono, setCadono] = useState(false);
  useEffect(() => {
    const oss = new IntersectionObserver(([v]) => {
      if (!v.isIntersecting) return;
      setCadono(true);
      oss.disconnect();
    });
    oss.observe(ref.current!);
    return () => oss.disconnect();
  }, []);
  const prima = voci.map((_, i) => voci.slice(0, i).reduce((t, v) => t + v.monete, 0));
  return (
    <>
      <ul ref={ref} className={`monete${cadono ? " cadono" : ""}`} aria-label="Come si dividono 100 euro">
        {voci.map((v, k) => (
          <li key={v.nome}>
            <div className="bar-head">
              <span>{v.nome}</span>
              <span className="v num">{euri(v.monete)}</span>
            </div>
            <div className="monete-fila" aria-hidden="true">
              {Array.from({ length: Math.max(v.monete, v.simili) }, (_, i) => (
                <span key={i} className={`moneta${i < v.monete ? "" : " vuota"}`} style={{ "--i": prima[k] + i } as CSSProperties} />
              ))}
            </div>
            <div className="bar-sub">{confronto(v)}</div>
          </li>
        ))}
      </ul>
      <p className="monete-legenda" aria-hidden="true">
        <span><i className="moneta" />spesi dal Comune</span>
        <span><i className="moneta vuota" />spesi in più dai Comuni simili</span>
      </p>
    </>
  );
}
