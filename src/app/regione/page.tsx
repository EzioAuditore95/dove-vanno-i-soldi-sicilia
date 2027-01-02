import type { Metadata } from "next";
import { BarList } from "@/components/bar-list";
import { CostiArs } from "@/components/costi-ars";
import { Fonte } from "@/components/fonte";
import { IndicePagina } from "@/components/indice-pagina";
import { entrateRegione, regione, riepilogoRegione } from "@/lib/dati";
import { euro, euroCompatto, euroMln, nomeMese, percentuale } from "@/lib/format";
import { REGIONE } from "@/lib/regione";

export const metadata: Metadata = { title: `I soldi della ${REGIONE.ente}`, description: "Incassi e pagamenti della Regione Siciliana voce per voce, e i pagamenti di aziende sanitarie, Città metropolitane e Liberi consorzi." };

/** Importo in milioni. Sul telefono senza unità, scritta sopra la tabella: così le tre colonne stanno nello schermo. */
function Milioni({ x }: { x: number }) {
  const testo = euroMln(x);
  return (
    <>
      <span className="solo-largo">{testo}</span>
      <span className="solo-stretto">{testo.replace(/\smln\s€$/, "")}</span>
    </>
  );
}

export default function RegionePage() {
  const chiusi = regione.anni.filter((a) => a.completo);
  const a = chiusi.at(-1)!;
  const prima = chiusi.at(-2);
  const inCorso = regione.anni.find((x) => !x.completo);
  const nomi = new Map(regione.gruppi.map((g) => [g.id, g.nome]));
  const gruppi = Object.entries(a.gruppi).sort((x, y) => Number(x[0] === "altro") - Number(y[0] === "altro") || y[1] - x[1]);
  // Dove manca il giro dal conto della sanità il totale non è confrontabile: vedi lo script.
  const anniEntrate = entrateRegione.anni.filter((x) => x.completo && x.contoSanita > 0);
  const entrate = anniEntrate.at(-1)!;
  const nomiEntrate = new Map(entrateRegione.gruppi.map((g) => [g.id, g.nome]));
  const gruppiEntrate = Object.entries(entrate.gruppi).filter(([id]) => anniEntrate.some((x) => x.gruppi[id] > 0)).sort((x, y) => y[1] - x[1]);
  const tipi = [...new Set(regione.enti.map((e) => e.tipo))];
  const anni = regione.anni.map((x) => x.anno);
  const etichetta = (x: number) => (x === inCorso?.anno ? `${x}, fino a ${nomeMese(inCorso.ultimoMese)}` : String(x));
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">{REGIONE.ente}</p>
        <h1>
          {euroCompatto(a.totale)} pagati <em>nel {a.anno}</em>
        </h1>
        <p className="lead">
          Sono {euro(a.totale / riepilogoRegione.abitanti)} per ogni siciliano{prima && <>. Nel {prima.anno} erano {euroCompatto(prima.totale)}</>}. A parte, la Regione ha girato {euroCompatto(a.contoSanita)} al suo conto separato per la sanità.
        </p>
      </section>
      <IndicePagina voci={[["entrate", "Da dove arrivano"], ["voci", "Per che cosa"], ["anni", "Anno per anno"], ["dettaglio", "I pagamenti più grandi"], ["ars", "Il costo dell'ARS"], ["enti", "Sanità e altri enti"]]} />

      <section className="section" id="entrate">
        <div className="section-head">
          <h2>Da dove arrivano i soldi</h2>
          <p>
            Nel {entrate.anno} la Regione ha incassato <strong>{euroCompatto(entrate.totale)}</strong>, {euro(entrate.totale / riepilogoRegione.abitanti)} per ogni siciliano. Una parte dei tributi va invece a un conto separato per la sanità, che qui non è contato.
          </p>
        </div>
        <div className="panel">
          <BarList label={`Incassi del ${entrate.anno} per provenienza`} items={gruppiEntrate.filter(([, x]) => x > 0).map(([id, x]) => ({ id, label: nomiEntrate.get(id), value: x, display: euroCompatto(x), sub: `${percentuale((100 * x) / entrate.totale, 1)} del totale` }))} />
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <caption>Gli incassi anno per anno.</caption>
            <thead>
              <tr>
                <th scope="col">Provenienza</th>
                {anniEntrate.map((x) => <th key={x.anno} scope="col" className="n">{x.anno}</th>)}
              </tr>
            </thead>
            <tbody>
              {gruppiEntrate.map(([id]) => (
                <tr key={id}>
                  <td>{nomiEntrate.get(id)}</td>
                  {anniEntrate.map((x) => <td key={x.anno} className="n">{euroMln(x.gruppi[id])}</td>)}
                </tr>
              ))}
              <tr className="me">
                <td>Totale</td>
                {anniEntrate.map((x) => <td key={x.anno} className="n">{euroMln(x.totale)}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <caption>Le quindici voci più alte del {entrate.anno}, con il nome della classificazione ufficiale, accorciato.</caption>
            <thead>
              <tr>
                <th scope="col">Voce ufficiale</th>
                <th scope="col">Provenienza</th>
                <th scope="col" className="n">Importo</th>
              </tr>
            </thead>
            <tbody>
              {entrate.voci.slice(0, 15).map((x) => (
                <tr key={x.codice}>
                  <td>
                    {x.nome.replace(/ riscoss[aei] a seguito dell'attivita' ordinaria di gestione$/, "").replace(/ n\.\s?a\.\s?[cf]\.$/, "")} <span className="muted">{x.codice}</span>
                  </td>
                  <td>{nomiEntrate.get(x.gruppo)}</td>
                  <td className="n">{euroMln(x.euro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Fonte di="entrateRegione" />
      </section>

      <section className="section" id="voci">
        <h2>Per che cosa paga</h2>
        <div className="panel">
          <BarList label={`Pagamenti del ${a.anno} per destinazione`} items={gruppi.map(([id, x]) => ({ id, label: nomi.get(id), value: x, display: euroCompatto(x), sub: `${percentuale((100 * x) / a.totale, 1)} del totale`, alt: id === "altro" }))} />
        </div>
        <Fonte di="regione" />
      </section>

      <section className="section" id="anni">
        <h2>Anno per anno</h2>
        <p className="note solo-stretto">Importi in milioni di euro.</p>
        <div className="table-wrap fitta" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Destinazione</th>
                {anni.map((x) => <th key={x} scope="col" className="n">{etichetta(x)}</th>)}
              </tr>
            </thead>
            <tbody>
              {gruppi.map(([id]) => (
                <tr key={id}>
                  <td>{nomi.get(id)}</td>
                  {regione.anni.map((x) => <td key={x.anno} className="n"><Milioni x={x.gruppi[id]} /></td>)}
                </tr>
              ))}
              <tr className="me">
                <td>Totale</td>
                {regione.anni.map((x) => <td key={x.anno} className="n"><Milioni x={x.totale} /></td>)}
              </tr>
              <tr>
                <td>A parte: girati al conto della sanità</td>
                {regione.anni.map((x) => <td key={x.anno} className="n">{x.contoSanita ? <Milioni x={x.contoSanita} /> : "non registrato"}</td>)}
              </tr>
            </tbody>
          </table>
        </div>
        {inCorso && <p className="note">Il {inCorso.anno} non è chiuso: non va confrontato con gli anni interi.</p>}
      </section>

      <section className="section" id="dettaglio">
        <div className="section-head">
          <h2>I pagamenti più grandi del {a.anno}</h2>
          <p>Le venti voci più alte, con il nome usato nella classificazione ufficiale.</p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="schede">
            <thead>
              <tr>
                <th scope="col">Voce ufficiale</th>
                <th scope="col">Destinazione</th>
                <th scope="col" className="n">Importo</th>
              </tr>
            </thead>
            <tbody>
              {a.voci.slice(0, 20).map((x) => (
                <tr key={x.codice}>
                  <td>
                    {x.nome.replace(/ n\.\s?a\.\s?[cf]\.$/, "")} <span className="muted">{x.codice}</span>
                  </td>
                  <td data-label="Destinazione">{nomi.get(x.gruppo)}</td>
                  <td className="n" data-label="Importo">{euroMln(x.euro)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <CostiArs />

      <section className="section" id="enti">
        <div className="section-head">
          <h2>Sanità e altri enti del territorio</h2>
          <p>Pagamenti totali di ogni ente. Non si sommano a quelli della Regione: in buona parte sono gli stessi soldi, un passaggio dopo.</p>
        </div>
        <p className="note solo-stretto">Importi in milioni di euro.</p>
        {tipi.map((t) => (
          <div key={t} className="table-wrap fitta" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t}</th>
                  {anni.map((x) => <th key={x} scope="col" className="n">{etichetta(x)}</th>)}
                </tr>
              </thead>
              <tbody>
                {regione.enti.filter((e) => e.tipo === t).map((e) => (
                  <tr key={e.nome}>
                    <td>{e.nome}</td>
                    {anni.map((x) => <td key={x} className="n">{e.anni[x] === undefined ? "dato assente" : <Milioni x={e.anni[x]} />}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
        <p className="note">Per Città metropolitane e Liberi consorzi sono escluse le partite di giro. Per le aziende sanitarie la fonte usa una classificazione diversa: il totale le può comprendere. Mancano le aziende ospedaliere.</p>
      </section>
    </div>
  );
}
