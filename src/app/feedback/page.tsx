import type { Metadata } from "next";
import Link from "next/link";
import { ModuloFeedback } from "@/components/modulo-feedback";
import { REGIONE, REPOSITORY } from "@/lib/regione";

export const metadata: Metadata = {
  title: "Scrivici: segnala un errore o proponi un'idea",
  description: "Hai trovato un dato che non torna o vuoi proporre qualcosa per il sito? Scrivici, senza registrarti.",
};

export default function FeedbackPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Il tuo parere</p>
        <h1>Scrivici</h1>
        <p className="lead">Un numero che non torna, una pagina che non si capisce, un dato che manca o un&apos;idea: dicci che cosa ne pensi. Non serve registrarsi.</p>
      </section>
      <section className="section" id="modulo">
        <ModuloFeedback repository={REPOSITORY} />
      </section>
      <section className="section" id="altro">
        <div className="section-head">
          <h2>Prima di scrivere</h2>
        </div>
        <ul>
          <li>Questo non è il sito della {REGIONE.ente} né di un Comune: per una pratica, un reclamo o una domanda a un ufficio scrivi all&apos;ente.</li>
          <li>
            Per chiedere atti e documenti a un Comune cerca la sua <Link href="/comuni">scheda</Link>: dove c&apos;è qualcosa da chiarire trovi la richiesta di accesso civico già scritta.
          </li>
          <li>
            Da dove vengono i numeri, e con quali limiti, è spiegato in <Link href="/fonti">Fonti e metodo</Link>.
          </li>
        </ul>
      </section>
    </div>
  );
}
