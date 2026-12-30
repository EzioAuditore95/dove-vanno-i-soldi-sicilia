import Link from "next/link";
import { FONTI, type ChiaveFonte } from "@/lib/fonti";

/** Da dove viene il numero: va sotto ogni gruppo di dati. */
export function Fonte({ di, limiti = true }: { di: ChiaveFonte | ChiaveFonte[]; limiti?: boolean }) {
  return (
    <div className="source">
      {[di].flat().map((k) => {
        const f = FONTI[k];
        return (
          <div key={k}>
            <p>
              <strong>Fonte:</strong> <a href={f.url}>{f.ente}</a> · {f.periodo} · licenza: {f.licenza} · <Link href={`/fonti#${k}`}>dettagli</Link>
            </p>
            {limiti && (
              <ul>
                {f.limiti.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
