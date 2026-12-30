import type { Metadata } from "next";
import Link from "next/link";
import { comuni } from "@/lib/dati";
import { numero } from "@/lib/format";

export const metadata: Metadata = { title: "Scarica i dati", description: "Gli indicatori dei 391 Comuni siciliani in un file CSV." };

export default function DatiPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Dati aperti</p>
        <h1>Scarica i dati</h1>
        <p className="lead">Un file con {numero(comuni.length)} righe, una per Comune, e gli indicatori della mappa. Si apre con Excel, LibreOffice e Fogli Google.</p>
        <div className="hero-actions">
          <a className="btn btn-primary" href="/dati/comuni.csv" download>
            Scarica comuni.csv
          </a>
        </div>
      </section>
      <section className="section" id="note">
        <h2>Prima di usarli</h2>
        <div className="panel">
          <p>Separatore punto e virgola, decimali con la virgola. Il titolo di ogni colonna ha l&apos;anno del dato. Una cella vuota vuol dire dato assente, non zero.</p>
          <p>
            Per ogni fonte valgono la sua licenza e i suoi limiti: sono nella pagina <Link href="/fonti">Fonti e metodo</Link>.
          </p>
        </div>
      </section>
    </div>
  );
}
