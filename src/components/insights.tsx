import type { Insight, Tono } from "@/lib/insights";

const NOMI: Record<Tono, string> = { attenzione: "Da guardare", positivo: "Punto a favore", contesto: "Contesto" };

export function ElencoInsights({ insights }: { insights: Insight[] }) {
  return (
    <ul className="insights">
      {insights.map((i) => (
        <li key={i.regola} className="insight">
          <span className={`tag ${i.tono}`}>{NOMI[i.tono]}</span>
          <h3>{i.titolo}</h3>
          <p>{i.testo}</p>
          {i.domanda && <p className="domanda">Da chiedere al Comune: {i.domanda}</p>}
        </li>
      ))}
    </ul>
  );
}
