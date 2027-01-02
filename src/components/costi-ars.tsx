import { BarList } from "@/components/bar-list";
import { Fonte } from "@/components/fonte";
import { assegniArs } from "@/lib/ars";
import { ars, riepilogoRegione } from "@/lib/dati";
import { euro, euroCompatto, euroMln, numero, percentuale } from "@/lib/format";

/** Quanto costa l'Assemblea Regionale: totali, compensi, gruppi, vitalizi e missioni dei deputati. */
export function CostiArs() {
  const a = ars.anni.at(-1)!;
  const prima = ars.anni[0];
  const nomi = new Map(ars.voci.map((x) => [x.id, x.nome]));
  const { compenso, missioni, gruppi } = ars;
  const assegni = assegniArs(ars);
  const ricevuti = gruppi.elenco.reduce((s, g) => s + g.ricevuti, 0);
  const anniMissioni = [...new Set(missioni.deputati.flatMap((d) => Object.keys(d.anni)))].sort();
  return (
    <section className="section" id="ars">
      <div className="section-head">
        <h2>Quanto costa l&apos;Assemblea Regionale</h2>
        <p>
          Nel {a.anno} la Regione ha versato all&apos;ARS, il parlamento siciliano, <strong>{euroCompatto(a.dotazione)}</strong>: {euro(a.dotazione / riepilogoRegione.abitanti)} per ogni siciliano. I deputati sono 70.
        </p>
      </div>

      <div className="panel">
        <h3>Come li spende</h3>
        <BarList
          label={`Spese dell'ARS nel ${a.anno}`}
          items={Object.entries(a.voci).sort((x, y) => y[1] - x[1]).map(([id, x]) => ({ id, label: nomi.get(id), value: x, display: euroCompatto(x), sub: `${percentuale((100 * x) / a.totale, 1)} del totale; nel ${prima.anno} ${euroCompatto(prima.voci[id])}` }))}
        />
        <p className="note">
          Nel {a.anno} ha deciso spese per {euroCompatto(a.totale)}: oltre ai soldi della Regione usa interessi, rimborsi e avanzi degli anni prima. I rendiconti di oggi non separano indennità, rimborsi e vitalizi: le voci sono quelle dei programmi di bilancio.
        </p>
      </div>

      <div className="panel">
        <h3>Quanto riceve un deputato</h3>
        <p>
          L&apos;ultima scheda pubblicata riporta gli importi del {compenso.anno}: <strong>{euro(compenso.indennita + compenso.diaria)} lordi al mese</strong>, cioè {euro(compenso.indennita)} di indennità e {euro(compenso.diaria)} di diaria per le spese di soggiorno a Palermo. Chi ha un incarico, come il presidente o i questori, riceve una somma in più.
        </p>
        <p>
          La <a href={compenso.legge}>legge regionale 1/2014</a> adegua questi importi al costo della vita, quindi oggi sono probabilmente più alti. La <a href={compenso.url}>scheda dell&apos;ARS</a> non li aggiorna.
        </p>
        <p>
          <strong>La domanda da fare all&apos;ARS:</strong> quanto riceve oggi al mese ogni deputato, tra indennità, diaria, incarichi e rimborsi?
        </p>
      </div>

      <div className="panel">
        <h3>Vitalizi e pensioni degli ex deputati</h3>
        <p>
          A {ars.assegni.mese} erano {numero(assegni.numero)} assegni, per <strong>{euroCompatto(assegni.mensile)} al mese</strong>. Dal 2012 i nuovi deputati non maturano più il vitalizio, ma una pensione calcolata sui contributi.
        </p>
        <div className="table-wrap" tabIndex={0}>
          <table className="schede">
            <thead>
              <tr>
                <th scope="col">Tipo di assegno</th>
                <th scope="col" className="n">Persone</th>
                <th scope="col" className="n">Al mese</th>
              </tr>
            </thead>
            <tbody>
              {ars.assegni.tipi.map((t) => (
                <tr key={t.nome}>
                  <td>{t.nome}</td>
                  <td className="n" data-label="Persone">{numero(t.numero)}</td>
                  <td className="n" data-label="Al mese">{euro(t.mensile)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel">
        <h3>I gruppi parlamentari</h3>
        <p>
          Nel {gruppi.anno} i gruppi hanno ricevuto <strong>{euroCompatto(ricevuti)}</strong>, soprattutto per pagare il loro personale. I fondi dipendono anche dal numero di deputati: un gruppo più grande riceve di più.
        </p>
        <div className="table-wrap" tabIndex={0}>
          <table className="schede">
            <caption>In ordine di fondi ricevuti nel {gruppi.anno}. Quello che avanza resta in cassa per l&apos;anno dopo.</caption>
            <thead>
              <tr>
                <th scope="col">Gruppo</th>
                <th scope="col" className="n">Ricevuti</th>
                <th scope="col" className="n">Spesi</th>
                <th scope="col" className="n">di cui personale</th>
                <th scope="col" className="n">In cassa a fine anno</th>
              </tr>
            </thead>
            <tbody>
              {gruppi.elenco.map((g) => (
                <tr key={g.nome}>
                  <td>{g.nome}</td>
                  <td className="n" data-label="Ricevuti">{euro(g.ricevuti)}</td>
                  <td className="n" data-label="Spesi">{euro(g.speso)}</td>
                  <td className="n" data-label="Personale">{euro(g.personale)}</td>
                  <td className="n" data-label="In cassa">{euro(g.cassaFinale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel" id="missioni-ars">
        <h3>Le missioni dei singoli deputati</h3>
        <p>
          Da novembre 2022 a settembre 2026 l&apos;ARS ha pagato <strong>{euro(missioni.totale)}</strong> per {numero(missioni.numero)} missioni di {numero(missioni.deputati.length)} deputati, tra rimborsi e diarie. È una parte molto piccola dei costi: compensi e altri rimborsi non sono pubblicati deputato per deputato.
        </p>
        <p>
          Una cifra alta non è di per sé uno spreco: il presidente dell&apos;Assemblea, {missioni.presidente}, viaggia anche per rappresentarla. Chi non è in elenco non ha missioni pubblicate.
        </p>
        <details className="more">
          <summary>Vedi i {numero(missioni.deputati.length)} deputati</summary>
          <div>
            <div className="table-wrap" tabIndex={0}>
              <table className="schede">
                <caption>In ordine di importo.</caption>
                <thead>
                  <tr>
                    <th scope="col">Deputato</th>
                    <th scope="col" className="n">Missioni</th>
                    {anniMissioni.map((x) => <th key={x} scope="col" className="n">{x}</th>)}
                    <th scope="col" className="n">Totale</th>
                  </tr>
                </thead>
                <tbody>
                  {missioni.deputati.map((d) => (
                    <tr key={d.nome}>
                      <td>
                        {d.nome}
                        {d.nome === missioni.presidente && <span className="muted"> (presidente dell&apos;ARS)</span>}
                      </td>
                      <td className="n" data-label="Missioni">{numero(d.missioni)}</td>
                      {anniMissioni.map((x) => <td key={x} className={d.anni[x] === undefined ? "n vuota" : "n"} data-label={x}>{d.anni[x] === undefined ? "–" : euro(d.anni[x])}</td>)}
                      <td className="n" data-label="Totale">{euro(d.euro)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="note">
              Il totale comprende le spese di {numero(missioni.annullate)} viaggi annullati, senza data nel documento: per questo può superare la somma degli anni. <a href={missioni.url}>L&apos;elenco dell&apos;ARS</a>, con date, luoghi e motivi.
            </p>
          </div>
        </details>
      </div>
      <p className="note">Importi dei rendiconti: {ars.anni.map((x) => `${x.anno}, ${euroMln(x.totale)}`).join("; ")}. Deputati e senatori eletti in Sicilia non sono qui: li pagano Camera e Senato.</p>
      <Fonte di="ars" />
    </section>
  );
}
