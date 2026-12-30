import type { Metadata } from "next";
import Link from "next/link";
import { BarList } from "@/components/bar-list";
import { CercaComune } from "@/components/cerca-comune";
import { Fonte } from "@/components/fonte";
import { comuni, scenariDi } from "@/lib/dati";
import { euroCompatto, numero } from "@/lib/format";
import { ANNI_A_REGIME, ANNI_PIANO, anniPerChiudere, effetti, QUOTA_MASSIMA, SCENARI, scelteDi } from "@/lib/scenari";
import { somma } from "@/lib/calcoli";

export const metadata: Metadata = { title: "E se…? Scenari per i conti dei Comuni", description: "Che cosa cambierebbe se i Comuni siciliani incassassero meglio TARI e IMU o spendessero meno per gli uffici: ipotesi con regole uguali per tutti." };

const conBase = comuni.flatMap((c) => { const base = scenariDi(c); return base ? [{ c, base }] : []; });
const inDisavanzo = conBase.filter((x) => x.base.disavanzo > 0);
const esiti = SCENARI.map((s) => {
  const righe = inDisavanzo.map(({ c, base }) => { const e = effetti(base, scelteDi(base, s.id)); return { c, totale: e.totale, anni: anniPerChiudere(base.disavanzo, e.totale) }; });
  const entro = (da: number, a: number) => righe.filter((r) => r.anni !== null && r.anni > da && r.anni <= a).length;
  return {
    ...s,
    totale: somma(righe.map((r) => r.totale)),
    entroPiano: entro(0, ANNI_PIANO),
    fasce: [["Entro 4 anni", entro(0, 4)], ["Da 5 a 10 anni", entro(4, 10)], [`Da 11 a ${ANNI_PIANO} anni`, entro(10, ANNI_PIANO)], [`Non bastano ${ANNI_PIANO} anni`, righe.length - entro(0, ANNI_PIANO)]] as const,
    difficili: righe.filter((r) => r.anni === null || r.anni > ANNI_PIANO).map((r) => r.c),
  };
});
const tutto = esiti.at(-1)!;

export default function ScenariPage() {
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">Ipotesi, non previsioni</p>
        <h1>E se i Comuni incassassero meglio?</h1>
        <p className="lead">
          {numero(inDisavanzo.length)} Comuni siciliani su {numero(conBase.length)} con un rendiconto recente hanno un disavanzo. Con incassi come i migliori tra i simili e uffici meno costosi, <strong>{numero(tutto.entroPiano)} potrebbero chiuderlo entro {ANNI_PIANO} anni</strong>.
        </p>
        <CercaComune comuni={comuni.map(({ slug, nome, provincia, abitanti }) => ({ slug, nome, provincia, abitanti }))} etichetta="Prova le leve sul tuo Comune" sezione="scenari" />
      </section>

      <section className="section" id="esiti">
        <div className="section-head">
          <h2>Quattro scenari, stesse regole per tutti</h2>
          <p>In quanti anni si chiuderebbe il disavanzo, contando i Comuni. {ANNI_PIANO} anni sono la durata massima di un <a href="https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2000-08-18;267~art243bis">piano di riequilibrio</a>.</p>
        </div>
        <div className="grid-2">
          {esiti.map((s) => (
            <div key={s.id} className="panel">
              <h3>{s.nome}</h3>
              <p>{s.spiegazione}</p>
              <BarList label={`${s.nome}: Comuni per anni necessari`} max={inDisavanzo.length} items={s.fasce.map(([nome, n], i) => ({ id: nome, label: nome, value: n, display: n === 1 ? "1 Comune" : `${numero(n)} Comuni`, alt: i === 3 }))} />
              <p className="note">In tutto varrebbe {euroCompatto(s.totale)} all&apos;anno a regime, nei {numero(inDisavanzo.length)} Comuni in disavanzo.</p>
            </div>
          ))}
        </div>
        <Fonte di="rendiconti" />
      </section>

      <section className="section" id="non-basta">
        <div className="section-head">
          <h2>Dove non basterebbe</h2>
          <p>In questi {numero(tutto.difficili.length)} Comuni anche tutte le leve insieme non chiuderebbero il disavanzo in {ANNI_PIANO} anni. Servirebbe altro: più entrate, spese riviste anche altrove, o un aiuto esterno.</p>
        </div>
        <ul className="elenco-comuni">
          {tutto.difficili.map((c) => <li key={c.istat}><Link href={`/comuni/${c.slug}#scenari`} prefetch={false}>{c.nome} ({c.provincia})</Link></li>)}
        </ul>
      </section>

      <section className="section" id="metodo">
        <h2>Come si calcola</h2>
        <div className="panel">
          <ul>
            <li><strong>Punto di partenza:</strong> l&apos;ultimo rendiconto del Comune, 2025 o 2024. Il disavanzo è la parte disponibile del risultato di amministrazione, quando è sotto zero.</li>
            <li><strong>Incassi:</strong> si alza la quota di TARI e IMU incassata entro l&apos;anno, fino al {QUOTA_MASSIMA}% al massimo. Una parte di quei soldi arriverebbe comunque negli anni dopo: la stimiamo dagli arretrati che il Comune ha incassato nei rendiconti pubblicati, e la togliamo.</li>
            <li><strong>Modelli:</strong> i Comuni siciliani della stessa fascia di abitanti, nello stesso anno. Chi risulta al 99% o più non fa da modello, perché di solito registra solo quello che incassa.</li>
            <li><strong>Uffici:</strong> è la spesa corrente della missione 1 del bilancio: organi istituzionali, segreteria, tributi, ufficio tecnico, anagrafe. Comprende stipendi, che non si riducono da un giorno all&apos;altro.</li>
            <li><strong>Tempi:</strong> l&apos;effetto arriva un terzo il primo anno, due terzi il secondo, tutto dal terzo (in {ANNI_A_REGIME} anni). Tutto quello che si ricava va a ridurre il disavanzo.</li>
          </ul>
          <h3>Che cosa resta fuori</h3>
          <ul>
            <li>Il disavanzo potrebbe crescere o calare anche per altri motivi, e molti Comuni hanno già un piano di rientro: qui non si vede.</li>
            <li>Nei conti l&apos;effetto di un incasso migliore passa dal fondo per i crediti dubbi, e può essere più lento o più piccolo. La stima è verso l&apos;alto.</li>
            <li>La TARI può pagare solo il servizio rifiuti. Incassarla meglio libera i soldi che il Comune deve mettere da parte per chi non paga, non dà nuove entrate da spendere altrove.</li>
            <li>Nei Comuni in dissesto i debiti vecchi li gestisce una commissione a parte.</li>
            <li>Non proponiamo aumenti di tasse: manca un dato confrontabile sulle aliquote di ogni Comune. E incassare meglio ha un costo, che qui non c&apos;è.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
