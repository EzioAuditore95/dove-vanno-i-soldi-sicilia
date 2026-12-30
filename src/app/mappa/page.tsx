import type { Metadata } from "next";
import { Fonte } from "@/components/fonte";
import { MappaComuni } from "@/components/mappa-comuni";
import { comuneDaSlug, comuniMappa, confini, indicatori } from "@/lib/dati";
import { numero } from "@/lib/format";

export const metadata: Metadata = { title: "La mappa dei Comuni siciliani", description: "I 391 Comuni della Sicilia colorati per spesa, investimenti, ritardi, dissesti, PNRR, rifiuti e redditi. Confrontane due." };

export default function MappaPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Sicilia</p>
        <h1>La mappa dei Comuni</h1>
        <p className="lead">I {numero(comuniMappa.length)} Comuni colorati secondo un indicatore alla volta. Scegli il tuo e tocca un altro Comune per confrontarli.</p>
      </section>
      <section className="section" id="mappa">
        <MappaComuni indicatori={indicatori} comuni={comuniMappa} confini={confini} iniziale={comuneDaSlug("palermo")!.istat} regione="Sicilia" />
        <p className="note">Un valore alto o basso non dice da solo se un Comune è gestito bene: contano la dimensione, la posizione e i servizi che offre. Confini: ISTAT, 1° gennaio 2026.</p>
        <Fonte di={["siope", "ritardi", "crisi", "anac", "pnrr", "rifiuti", "redditi", "personale", "popolazione", "rendiconti", "movimenti"]} limiti={false} />
      </section>
    </div>
  );
}
