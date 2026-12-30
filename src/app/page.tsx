import Link from "next/link";
import { BarList } from "@/components/bar-list";
import { CercaComune } from "@/components/cerca-comune";
import { Fonte } from "@/components/fonte";
import { Racconto } from "@/components/racconto";
import { comuni, emerge, regione, riepilogoProvince, riepilogoRegione } from "@/lib/dati";
import { articolo, euro, euroCompatto, numero, percentuale } from "@/lib/format";
import { ANNO_CASSA, descriviRitardo } from "@/lib/insights";

export default function Home() {
  const r = riepilogoRegione;
  const anno = regione.anni.filter((a) => a.completo).at(-1)!;
  const nomi = new Map(regione.gruppi.map((g) => [g.id, g.nome]));
  const inCrisi = r.dissesti + r.riequilibri;
  const conta = (id: string) => emerge.find((e) => e.regola.id === id)!.comuni.length;
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Regione e {numero(r.comuni)} Comuni</p>
        <h1>
          Dove vanno i soldi <em>dei siciliani</em>
        </h1>
        <p className="lead">Quanto spendono la Regione e il tuo Comune, per che cosa, e che cosa vale la pena di chiedere a chi amministra.</p>
        <CercaComune comuni={comuni.map(({ slug, nome, provincia, abitanti }) => ({ slug, nome, provincia, abitanti }))} />
      </section>

      <Racconto />

      <section className="section" id="numeri">
        <h2>La Sicilia in quattro numeri</h2>
        <div className="tiles">
          <Link className="tile" href="/regione">
            <span className="q">Pagati dalla Regione nel {anno.anno}</span>
            <span className="a">{euroCompatto(anno.totale)}</span>
            <span className="s">escluse le partite di giro e il conto della sanità</span>
            <span className="go">Vedi per che cosa</span>
          </Link>
          <Link className="tile" href="/comuni">
            <span className="q">Spesa corrente dei Comuni nel {ANNO_CASSA}</span>
            <span className="a">{euroCompatto(r.correnti)}</span>
            <span className="s">{euro(r.correnti / r.abitanti)} per abitante, più {euroCompatto(r.investimenti)} di investimenti</span>
            <span className="go">Trova il tuo Comune</span>
          </Link>
          <Link className="tile" href="/cosa-emerge#dissesto">
            <span className="q">Comuni in dissesto o riequilibrio</span>
            <span className="a">
              {inCrisi} su {r.comuni}
            </span>
            <span className="s">ci vive {articolo("il", percentuale((100 * r.abitantiInCrisi) / r.abitanti))}{percentuale((100 * r.abitantiInCrisi) / r.abitanti)} dei siciliani</span>
            <span className="go">Vedi quali sono</span>
          </Link>
          <Link className="tile" href="/cosa-emerge#differenziata-bassa">
            <span className="q">Comuni sotto il 65% di differenziata</span>
            <span className="a">{conta("differenziata-bassa")}</span>
            <span className="s">è l&apos;obiettivo di legge; dati del 2023</span>
            <span className="go">Vedi quali sono</span>
          </Link>
        </div>
        <Fonte di={["siope", "crisi", "rifiuti"]} limiti={false} />
      </section>

      <section className="section" id="regione">
        <div className="section-head">
          <h2>Per che cosa paga la Regione</h2>
          <p>
            Le sei voci più grandi del {anno.anno}. Un euro su {numero(Math.round(anno.totale / anno.gruppi.comuni))} va ai Comuni, che poi lo spendono a loro volta.
          </p>
        </div>
        <div className="panel">
          <BarList
            label={`Pagamenti della Regione nel ${anno.anno}`}
            items={Object.entries(anno.gruppi).filter(([id]) => id !== "altro").sort((a, b) => b[1] - a[1]).slice(0, 6)
              .map(([id, x]) => ({ id, label: nomi.get(id), value: x, display: euroCompatto(x), sub: `${percentuale((100 * x) / anno.totale)} del totale` }))}
          />
          <p>
            <Link href="/regione">Tutte le voci e gli altri enti</Link>
          </p>
        </div>
        <Fonte di="regione" limiti={false} />
      </section>

      <section className="section" id="province">
        <div className="section-head">
          <h2>I Comuni, provincia per provincia</h2>
          <p>Ritardo, differenziata e reddito sono il valore del Comune di mezzo: metà dei Comuni della provincia sta sopra, metà sotto.</p>
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Provincia</th>
                <th scope="col" className="n">Comuni</th>
                <th scope="col" className="n">In crisi</th>
                <th scope="col" className="n">Spesa corrente per abitante</th>
                <th scope="col" className="n">Pagamento fornitori</th>
                <th scope="col" className="n">Differenziata</th>
                <th scope="col" className="n">Reddito</th>
              </tr>
            </thead>
            <tbody>
              {riepilogoProvince.map((p) => (
                <tr key={p.sigla}>
                  <td>
                    <Link href={`/comuni?provincia=${encodeURIComponent(p.nome)}`}>{p.nome}</Link>
                  </td>
                  <td className="n">{p.comuni}</td>
                  <td className="n">{p.dissesti + p.riequilibri}</td>
                  <td className="n">{euro(p.correnti / p.abitanti)}</td>
                  <td className="n">{descriviRitardo(p.ritardo)}</td>
                  <td className="n">{percentuale(p.differenziata, 1)}</td>
                  <td className="n">{euro(p.reddito)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Fonte di={["siope", "crisi", "ritardi", "rifiuti", "redditi"]} limiti={false} />
      </section>
    </div>
  );
}
