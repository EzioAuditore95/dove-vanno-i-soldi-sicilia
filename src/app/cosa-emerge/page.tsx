import type { Metadata } from "next";
import Link from "next/link";
import { ApriSezione } from "@/components/apri-sezione";
import { comuni, emerge } from "@/lib/dati";
import { FONTI } from "@/lib/fonti";
import { numero, percentuale } from "@/lib/format";
import type { Tono } from "@/lib/insights";

export const metadata: Metadata = { title: "Cosa emerge dai dati", description: "Le regole, uguali per tutti, che segnalano che cosa guardare nei conti dei Comuni siciliani, e l'elenco dei Comuni in cui scattano." };

const GRUPPI: [Tono, string][] = [["attenzione", "Da guardare"], ["positivo", "Punti a favore"], ["contesto", "Contesto"]];

export default function CosaEmergePage() {
  return (
    <div className="wrap">
      <ApriSezione />
      <section className="hero">
        <p className="kicker">Regole uguali per {numero(comuni.length)} Comuni</p>
        <h1>Cosa emerge dai dati</h1>
        <p className="lead">Ogni regola ha una soglia fissa, scritta qui sotto. Un dato insolito non è un&apos;accusa: dice dove guardare e che cosa chiedere.</p>
      </section>
      {GRUPPI.map(([tono, titolo]) => (
        <section key={tono} className="section" id={tono}>
          <h2>{titolo}</h2>
          {emerge.filter((e) => e.regola.tono === tono).sort((a, b) => b.comuni.length - a.comuni.length).map(({ regola, comuni: trovati }) => (
            <details key={regola.id} id={regola.id} className="more regola">
              <summary>
                <span>{regola.nome}</span>
                <span className="conta">
                  {numero(trovati.length)} <span className="muted">({percentuale((100 * trovati.length) / comuni.length)})</span>
                </span>
              </summary>
              <div>
                <p>
                  <strong>Soglia:</strong> {regola.soglia}. <strong>Fonte:</strong> <Link href={`/fonti#${regola.fonte}`}>{FONTI[regola.fonte].ente}</Link>.
                </p>
                <ul className="elenco-comuni">
                  {trovati.map(({ comune }) => (
                    <li key={comune.istat}>
                      <Link href={`/comuni/${comune.slug}`} prefetch={false}>
                        {comune.nome} ({comune.provincia})
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            </details>
          ))}
        </section>
      ))}
      <section className="section" id="metodo">
        <h2>Come si leggono</h2>
        <div className="panel">
          <p>I Comuni simili sono quelli siciliani della stessa fascia di abitanti: sette fasce, da meno di 1.000 a oltre 60.000. La mediana è il valore del Comune di mezzo.</p>
          <p>Dove il dato manca, la regola non scatta. Se oltre il 10% dei movimenti di cassa non è ancora attribuito a una voce, il Comune è escluso dalle regole su investimenti bassi e dipendenza dai trasferimenti.</p>
        </div>
      </section>
    </div>
  );
}
