import type { Metadata } from "next";
import { Suspense } from "react";
import { Fonte } from "@/components/fonte";
import { TabellaCercabile } from "@/components/tabella-cercabile";
import { comuni, insightsDelComune, nomeProvincia, v } from "@/lib/dati";
import { euro, numero, percentuale } from "@/lib/format";
import { ANNO_CASSA, descriviRitardo, fascia, nomeFascia } from "@/lib/insights";
import type { Cella, Riga } from "@/lib/tabella";

export const metadata: Metadata = { title: "Tutti i Comuni della Sicilia", description: "Spesa, investimenti, tempi di pagamento e insights di ognuno dei 391 Comuni siciliani, con ricerca e filtri." };

const cella = (x: number | null, scrivi: (n: number) => string): Cella => (x === null ? { t: "dato assente" } : { t: scrivi(x), v: x });

export default function ComuniPage() {
  const righe: Riga[] = comuni.map((c) => {
    const daGuardare = insightsDelComune(c).filter((i) => i.tono === "attenzione").length;
    return {
      id: c.istat,
      celle: [
        { t: c.nome, href: `/comuni/${c.slug}`, nota: nomeProvincia(c.provincia) },
        { t: numero(c.abitanti), v: c.abitanti },
        cella(v(c, "correnti", ANNO_CASSA, true), euro),
        cella(v(c, "investimenti", ANNO_CASSA, true), euro),
        cella(v(c, "ritardo", 2025), descriviRitardo),
        cella(v(c, "differenziata"), (n) => percentuale(n, 1)),
        { t: numero(daGuardare), v: daGuardare },
      ],
      filtri: {
        provincia: nomeProvincia(c.provincia),
        abitanti: nomeFascia(fascia(c.abitanti)),
        conti: c.crisi?.some((k) => k[0] === "D") ? "In dissesto" : c.crisi ? "In riequilibrio" : "Nessuna procedura",
      },
    };
  });
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Sicilia</p>
        <h1>Tutti i {numero(comuni.length)} Comuni</h1>
        <p className="lead">Cerca il tuo, filtra per provincia o dimensione, ordina per la colonna che ti interessa. Il nome apre la scheda completa.</p>
      </section>
      <section className="section" id="elenco">
        <h2 className="sr-only">Elenco</h2>
        <Suspense>
          <TabellaCercabile
            colonne={[
              { titolo: "Comune", nome: "Comune", principale: true },
              { titolo: "Abitanti", nome: "Abitanti", numerica: true },
              { titolo: "Spesa corrente", nome: "Spesa corrente per abitante", numerica: true },
              { titolo: "Investimenti", nome: "Investimenti per abitante", numerica: true },
              { titolo: "Fornitori", nome: "Pagamento dei fornitori", numerica: true },
              { titolo: "Differenziata", nome: "Raccolta differenziata", numerica: true },
              { titolo: "Da guardare", nome: "Punti da guardare", numerica: true },
            ]}
            righe={righe}
            filtri={[
              { chiave: "provincia", titolo: "Provincia", tutti: "Tutte" },
              { chiave: "abitanti", titolo: "Dimensione", tutti: "Tutte" },
              { chiave: "conti", titolo: "Conti", tutti: "Tutti" },
            ]}
            ordine={{ col: 1, dir: -1 }}
            nomeRighe={["Comune", "Comuni"]}
            nessuna="Nessun Comune trovato."
            segnaposto="Nome del Comune"
          />
        </Suspense>
        <p className="note">Spesa corrente e investimenti sono per abitante, {ANNO_CASSA}. I punti da guardare contano le regole di «Cosa emerge»: averne di più non vuol dire essere amministrati peggio, perché dove mancano i dati le regole non scattano.</p>
        <Fonte di={["siope", "ritardi", "rifiuti"]} />
      </section>
    </div>
  );
}
