import type { Metadata } from "next";
import Link from "next/link";
import { ultimoAggiornamento } from "@/lib/dati";
import { FONTI } from "@/lib/fonti";
import { data } from "@/lib/format";

export const metadata: Metadata = { title: "Fonti e metodo", description: "Da dove viene ogni numero del sito, a che periodo si riferisce e quali limiti ha." };

export default function FontiPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Dati estratti il {data(ultimoAggiornamento)}</p>
        <h1>Fonti e metodo</h1>
        <p className="lead">Solo dati pubblici ufficiali. Le copie già controllate vengono dal progetto nazionale DoveVannoINostriSoldi; ogni file scaricato è verificato con la sua impronta.</p>
      </section>
      <section className="section" id="fonti">
        <h2 className="sr-only">Le fonti</h2>
        {Object.entries(FONTI).map(([id, f]) => (
          <div key={id} id={id} className="panel">
            <h3>{f.nome}</h3>
            <p>
              <a href={f.url}>{f.ente}</a> · {f.periodo} · licenza: {f.licenza}
            </p>
            <ul>
              {f.limiti.map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      <section className="section" id="metodo">
        <h2>Scelte di metodo</h2>
        <div className="panel">
          <ul>
            <li>I confronti di cassa usano il 2025, l&apos;ultimo anno intero. Il 2026 si mostra, ma non si confronta.</li>
            <li>La spesa standard di OpenCivitas non copre la Sicilia, Regione a statuto speciale: al suo posto c&apos;è il confronto con i Comuni della stessa dimensione.</li>
            <li>
              Le regole degli insights sono in <Link href="/cosa-emerge">Cosa emerge</Link>, con la soglia di ognuna.
            </li>
            <li>Un dato assente resta assente: non diventa mai zero.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
