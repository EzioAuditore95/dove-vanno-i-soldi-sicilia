import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarList } from "@/components/bar-list";
import { CentoMonete } from "@/components/cento-monete";
import { CondividiCartolina } from "@/components/condividi-cartolina";
import { Fonte } from "@/components/fonte";
import { IndicePagina } from "@/components/indice-pagina";
import { ElencoInsights } from "@/components/insights";
import { LineChart } from "@/components/line-chart";
import { RichiestaAccesso } from "@/components/richiesta-accesso";
import { Simulatore } from "@/components/simulatore";
import { cartolinaDi, chiaviFonti, descriviCartolina } from "@/lib/cartolina";
import { comuneDaSlug, comuni, comuniMappa, comuniVicini, contesto, dati, flussi, indicatori, inMappa, insightsDelComune, nomeProvincia, pecDi, pnrr, popolazione, rendiconti, scenariDi, v, type VoceFlusso } from "@/lib/dati";
import { FONTI } from "@/lib/fonti";
import { articolo, data, euro, euroCompatto, frase, numero, percentuale } from "@/lib/format";
import { ANNO_CASSA, fascia, nomeFascia, nonClassificati, QUOTA_NON_CLASSIFICATA, REGOLE } from "@/lib/insights";
import { formatta, medianaRegione } from "@/lib/mappa";
import { anniGuardati, medianaRendiconti, moneteDi, PARAMETRI, quotaRiscossa, settoriDi, ultimoRendiconto } from "@/lib/rendiconti";
import { SITE_URL } from "@/lib/regione";
import { giovani, saldoComuni, totale } from "@/lib/popolazione";
import { serviziDi, soggiornoETurismo } from "@/lib/servizi";
import type { Flussi, Rendiconto, VoceRiscossa } from "@/lib/tipi";

export const dynamicParams = false;
export const generateStaticParams = () => comuni.map((c) => ({ slug: c.slug }));

export async function generateMetadata({ params }: PageProps<"/comuni/[slug]">): Promise<Metadata> {
  const c = comuneDaSlug((await params).slug);
  if (!c) return {};
  return { title: `${c.nome}: dove vanno i soldi`, description: `Quanto spende il Comune di ${c.nome} (${c.provincia}), chi lo paga, appalti, PNRR e che cosa guardare. Dati ufficiali.` };
}

const conSegno = (n: number) => (n > 0 ? `+${numero(n)}` : numero(n).replace("-", "−"));

const barre = (voci: VoceFlusso[]) =>
  voci.map((x) => ({ id: x.id, label: x.nome, value: x.perAbitante, display: `${euro(x.perAbitante)} a testa`, ref: x.medianaSimili, sub: `${euroCompatto(x.euro)} in tutto`, alt: x.id === "altro" }));

export default async function ComunePage({ params }: PageProps<"/comuni/[slug]">) {
  const c = comuneDaSlug((await params).slug);
  if (!c) notFound();
  const insights = insightsDelComune(c);
  const simili = contesto(c).simili;
  const similiMappa = simili.map((s) => inMappa(s.istat));
  const mio = inMappa(c.istat);
  const q = nonClassificati(c, dati);
  const incompleto = Math.max(q.incassi, q.pagamenti) > QUOTA_NON_CLASSIFICATA;
  const correnti = v(c, "correnti", ANNO_CASSA, true);
  const progetti = pnrr.comuni[c.istat];
  const sede = c.sedi["2025"];
  const senzaGara = v(c, "senzaGara");
  const primo = v(c, "primoFornitore");
  const serie = (id: string) => dati.anni[id].flatMap((x, i) => { const y = c.v[id][0][i]; return y === null ? [] : [{ x, y, display: numero(Math.round(y)) }]; });
  const personale = serie("personale");
  const rend = ultimoRendiconto(c, rendiconti);
  const VOCI_RISCOSSE: [VoceRiscossa, string][] = [["imu", "IMU"], ["tari", "TARI"], ["multe", "Multe e sanzioni"]];
  const riscosse = rend ? VOCI_RISCOSSE.flatMap(([id, nome]) => {
    const quota = quotaRiscossa(rend.dati, id);
    const [accertato, incassato] = rend.dati.riscossione[id] ?? [0, 0];
    return quota === null ? [] : [{ id, label: nome, value: quota, display: percentuale(quota), ref: medianaRendiconti(simili, rendiconti, rend.anno, (x) => quotaRiscossa(x, id)), sub: `${euroCompatto(incassato)} su ${euroCompatto(accertato)}` }];
  }) : [];
  const settori = rend ? settoriDi(c, simili, rendiconti, rend.anno) : [];
  const servizi = rend && serviziDi(c, simili, rendiconti, rend.anno);
  const soggiorno = rend && soggiornoETurismo(rend.dati);
  const monete = rend && moneteDi(c, simili, rendiconti, rend.anno);
  const daChiedere = insights.filter((i) => i.tono === "attenzione").map((i) => ({ regola: i.regola, titolo: i.titolo, fonte: FONTI[REGOLE.find((x) => x.id === i.regola)!.fonte].ente }));
  const pec = pecDi(c);
  const base = scenariDi(c);
  const cartolina = cartolinaDi(c, contesto(c));
  const storico = rendiconti.anni.map((anno) => ({ anno, dati: rendiconti.comuni[c.istat][anno] }));
  const RIGHE_CONTI: [string, (x: Rendiconto) => string][] = [
    ["Avanzo libero (+) o disavanzo (−)", (x) => (x.disponibile !== null && x.disponibile > 0 ? "+" : "") + euro(x.disponibile).replace("-", "−")],
    ["In cassa a fine anno", (x) => euro(x.cassa)],
    ["IMU incassata entro l'anno", (x) => { const y = quotaRiscossa(x, "imu"); return y === null ? "dato assente" : percentuale(y); }],
    ["TARI incassata entro l'anno", (x) => { const y = quotaRiscossa(x, "tari"); return y === null ? "dato assente" : percentuale(y); }],
    ["Parametri di legge fuori soglia, su 8", (x) => (x.parametri ? numero(x.parametri.fuori.length) : "dato assente")],
  ];
  const flussiAnno = popolazione.comuni[c.istat].flussi;
  const eta = giovani(c, popolazione);
  const saldo = saldoComuni(c, popolazione).persone;
  const estero = { arrivi: totale(c, popolazione, "daEstero"), partenze: totale(c, popolazione, "versoEstero") };
  const [primoAnno, ultimoAnno] = [popolazione.anni[0], popolazione.anni.at(-1)!];
  const RIGHE_PERSONE: [string, keyof Flussi][] = [["Nati", "nati"], ["Morti", "morti"], ["Arrivati da altri Comuni", "daComuni"], ["Partiti per altri Comuni", "versoComuni"], ["Arrivati dall'estero", "daEstero"], ["Partiti per l'estero", "versoEstero"], ["Residenti a fine anno", "fine"]];
  const anniCassa = dati.anni.correnti;
  const RIGHE_CASSA = [["correnti", "Spese correnti"], ["investimenti", "Investimenti"], ["prestiti", "Rimborso di prestiti"], ["tributi", "Tributi e fondo di solidarietà"], ["trasferimenti", "Trasferimenti correnti"], ["extratributarie", "Tariffe, multe e affitti"], ["incassiCapitale", "Contributi per investimenti e vendite"], ["anticipazioni", "Anticipi della banca tesoriera"]] as const;
  return (
    <div className="wrap">
      <section className="hero">
        <p className="kicker">
          Provincia di {nomeProvincia(c.provincia)} · {numero(c.abitanti)} abitanti
        </p>
        <h1>{c.nome}</h1>
        <p className="lead">
          Nel {ANNO_CASSA} il Comune ha speso <strong>{euro(correnti)} per abitante</strong> per funzionare e <strong>{euro(v(c, "investimenti", ANNO_CASSA, true))}</strong> per opere e altri investimenti. Qui lo confrontiamo {articolo("con i", numero(simili.length))}
          {numero(simili.length)} Comuni siciliani {nomeFascia(fascia(c.abitanti))}.
        </p>
        <p><a className="btn btn-primary" href="#cartolina">Condividi la cartolina</a></p>
      </section>
      <IndicePagina voci={[["insights", "Cosa emerge"], ["soldi", "Entrate e uscite"], ["anni", "Anno per anno"], ["conti", "I conti"], ["servizi", "Servizi"], ["scenari", "E se…?"], ["confronto", "Confronto"], ["appalti", "Appalti"], ["pnrr", "PNRR"], ["movimenti", "Chi resta e chi parte"], ["persone", "Persone"], ...(daChiedere.length > 0 ? [["chiedi", "Chiedi"] as [string, string]] : []), ["cartolina", "Condividi"]]} />

      <section className="section" id="insights">
        <div className="section-head">
          <h2>Cosa emerge</h2>
          <p>
            Regole e soglie sono uguali per tutti i Comuni: <Link href="/cosa-emerge">ecco quali</Link>. Un dato insolito non è un&apos;accusa.
          </p>
        </div>
        {insights.length ? <ElencoInsights insights={insights} /> : <p className="callout">Nessuna delle nostre regole scatta per {c.nome}: i valori sono vicini a quelli dei Comuni simili, oppure manca il dato.</p>}
        {incompleto && (
          <p className="callout warn">
            <strong>Dati di cassa incompleti.</strong> Nel {ANNO_CASSA} una parte dei movimenti ({articolo("il", percentuale(q.incassi))}{percentuale(q.incassi)} degli incassi e {articolo("il", percentuale(q.pagamenti))}{percentuale(q.pagamenti)} dei pagamenti) non è attribuita a una voce precisa: le singole voci qui sotto possono essere più basse del vero.
          </p>
        )}
      </section>

      <section className="section" id="soldi">
        <div className="section-head">
          <h2>Da dove arrivano e dove vanno, {ANNO_CASSA}</h2>
          <p>
            Euro per abitante. La tacca <span className="legenda-tacca" aria-hidden="true" /> segna il valore di mezzo dei Comuni simili. Partite di giro e anticipi della banca sono esclusi.
          </p>
        </div>
        <div className="grid-2">
          <div className="panel">
            <h3>Chi paga il Comune</h3>
            <BarList label={`Incassi del ${ANNO_CASSA} per abitante`} items={barre(flussi(c, "in"))} />
          </div>
          <div className="panel">
            <h3>Chi viene pagato</h3>
            <BarList label={`Pagamenti del ${ANNO_CASSA} per abitante`} items={barre(flussi(c, "out"))} />
          </div>
        </div>
        <Fonte di="siope" />
      </section>

      <section className="section" id="anni">
        <h2>Anno per anno</h2>
        <div className="table-wrap fitta" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Voce</th>
                {anniCassa.map((a) => <th key={a} scope="col" className="n">{a === 2026 ? "2026, non chiuso" : a}</th>)}
              </tr>
            </thead>
            <tbody>
              {RIGHE_CASSA.map(([id, nome]) => (
                <tr key={id}>
                  <td>{nome}</td>
                  {anniCassa.map((a) => (
                    <td key={a} className="n">
                      <span className="solo-largo">{euro(v(c, id, a))}</span>
                      <span className="solo-stretto">{euroCompatto(v(c, id, a))}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <caption>Il 2026 arriva ai dati pubblicati il {data(dati.osservato.siopeInCorso)}.</caption>
          </table>
        </div>
      </section>

      <section className="section" id="conti">
        <div className="section-head">
          <h2>I conti{rend && `, rendiconto ${rend.anno}`}</h2>
          <p>Il rendiconto dice come si è chiuso l&apos;anno: quanto è stato incassato di ciò che spettava, che cosa resta e in quali settori si è speso.</p>
        </div>
        {rend ? (
          <>
            <div className="grid-2">
              <div className="panel">
                <h3>Quanto incassa entro l&apos;anno</h3>
                {riscosse.length > 0 ? <BarList label={`Quota incassata nel ${rend.anno}`} items={riscosse} max={100} /> : <p>Nel rendiconto non ci sono importi per IMU, TARI e multe.</p>}
                <p className="note">Quota incassata entro dicembre di ciò che spettava per il {rend.anno}. La tacca segna il valore di mezzo dei Comuni simili.</p>
              </div>
              <div className="panel">
                <h3>Che cosa resta a fine anno</h3>
                <dl className="conti">
                  <div><dt>In cassa</dt><dd>{euroCompatto(rend.dati.cassa)}</dd></div>
                  <div><dt>Messi da parte per crediti che forse non arriveranno</dt><dd>{euroCompatto(rend.dati.creditiDubbi)}</dd></div>
                  <div><dt>{(rend.dati.disponibile ?? 0) < 0 ? "Disavanzo da recuperare" : "Avanzo libero da usare"}</dt><dd>{euroCompatto(rend.dati.disponibile === null ? null : Math.abs(rend.dati.disponibile))}</dd></div>
                </dl>
                {rend.dati.parametri === null ? (
                  <p>I parametri di legge sulla salute dei conti mancano nella fonte.</p>
                ) : rend.dati.parametri.fuori.length === 0 ? (
                  <p>Tutti gli otto parametri di legge sulla salute dei conti sono nella norma.</p>
                ) : (
                  <>
                    <p><strong>Parametri di legge fuori soglia: {numero(rend.dati.parametri.fuori.length)} su 8.</strong> Con 4 o più il Comune è strutturalmente deficitario.</p>
                    <ul>{rend.dati.parametri.fuori.map((p) => <li key={p}>{PARAMETRI[p]}</li>)}</ul>
                  </>
                )}
              </div>
            </div>
            {monete && (
              <div className="panel" id="monete">
                <h3>Dove vanno 100 euro del Comune</h3>
                <p>Ogni moneta è un euro ogni cento di spesa corrente del {rend.anno}. A confronto, la media di {numero(monete.simili)} Comuni simili.</p>
                <CentoMonete voci={monete.voci} />
                <p className="note">Importi arrotondati all&apos;euro. Conta come si divide la spesa, non quanto è grande: gli euro per abitante sono qui sotto. Una quota diversa può dipendere da servizi gestiti insieme ad altri Comuni.</p>
              </div>
            )}
            <div className="panel">
              <h3>In quali settori spende</h3>
              <BarList label={`Spesa corrente ${rend.anno} per settore, per abitante`} items={settori.filter((x) => x.corrente > 0).map((x) => ({ id: x.codice, label: x.nome, value: x.perAbitante, display: `${euro(x.perAbitante)} a testa`, ref: x.medianaSimili, sub: `${euroCompatto(x.corrente)}${x.investimenti > 0 ? `, più ${euroCompatto(x.investimenti)} di investimenti` : ""}` }))} />
              <p className="note">Spesa corrente impegnata. Restano fuori rate dei prestiti, accantonamenti e partite di giro.</p>
            </div>
            <div className="table-wrap" tabIndex={0}>
              <table>
                <caption>I conti nei rendiconti degli ultimi tre anni.</caption>
                <thead>
                  <tr>
                    <th scope="col">Voce</th>
                    {storico.map((s) => <th key={s.anno} scope="col" className="n">{s.anno}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {RIGHE_CONTI.map(([nome, scrivi]) => (
                    <tr key={nome}>
                      <td>{nome}</td>
                      {storico.map((s) => <td key={s.anno} className="n">{s.dati ? scrivi(s.dati) : "manca"}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="callout warn">
            <strong>Nessun rendiconto.</strong> Nella banca dati dello Stato non risultano quelli del {anniGuardati(rendiconti).join(" e del ")}: disavanzo, riscossione e spesa per settore non si possono mostrare.
          </p>
        )}
        <Fonte di="rendiconti" />
      </section>

      <section className="section" id="servizi">
        <div className="section-head">
          <h2>Quanto spende per ogni servizio{servizi && `, ${rend.anno}`}</h2>
          <p>
            Dalla mensa agli autobus: euro per abitante di spesa corrente.
            {servizi && <> La tacca <span className="legenda-tacca" aria-hidden="true" /> segna il valore di mezzo dei Comuni simili.</>}
          </p>
        </div>
        {servizi ? (
          <>
            <div className="grid-2">
              {servizi.ambiti.map((a) => (
                <div key={a.nome} className="panel">
                  <h3>{a.nome}</h3>
                  <BarList label={`${a.nome}: spesa corrente ${rend.anno} per abitante`} items={a.servizi.map((s) => ({ id: s.codice, label: s.nome, value: s.perAbitante, display: `${euro(s.perAbitante, s.perAbitante < 1)} a testa`, ref: s.medianaSimili, sub: `${euroCompatto(s.corrente)}${s.investimenti > 0 ? `, più ${euroCompatto(s.investimenti)} di investimenti` : ""}` }))} />
                  {a.nome === "Turismo e cultura" && soggiorno && (
                    <p className="note">L&apos;imposta di soggiorno del {rend.anno} vale {euroCompatto(soggiorno.imposta)}; per il turismo risultano {euroCompatto(soggiorno.turismo)}, investimenti compresi. La legge consente anche altri usi, come beni culturali e servizi locali.</p>
                  )}
                </div>
              ))}
            </div>
            {servizi.senzaSpesa.length > 0 && (
              <p className="callout">
                <strong>Nessuna spesa registrata per:</strong> {servizi.senzaSpesa.map((s) => s.charAt(0).toLowerCase() + s.slice(1)).join("; ")}. Non vuol dire che il servizio manchi: può pagarlo un altro ente, oppure la spesa è scritta sotto un&apos;altra voce.
              </p>
            )}
          </>
        ) : (
          <p className="callout warn">Senza la spesa di un rendiconto recente non si può dire quanto va a ogni servizio.</p>
        )}
        <Fonte di="rendiconti" limiti={false} />
      </section>

      <section className="section" id="scenari">
        <div className="section-head">
          <h2>E se…?</h2>
          <p>
            <strong>Sono ipotesi, non previsioni.</strong> Muovi le leve e guarda che cosa cambierebbe nei conti di {c.nome}, se tutto il resto restasse com&apos;è nel rendiconto{base && ` ${base.anno}`}. <Link href="/scenari#metodo">Come si calcola</Link>
          </p>
        </div>
        {base ? (
          <>
            {c.crisi?.some((k) => k[0] === "D") && <p className="callout warn"><strong>Il Comune è in dissesto.</strong> I debiti vecchi li gestisce una commissione a parte e qui non ci sono: la strada vera è più lunga di quella simulata.</p>}
            <Simulatore base={base} abitanti={c.abitanti} settori={settori.filter((x) => ["04", "10", "12"].includes(x.codice) && x.corrente > 0).map((x) => ({ nome: x.nome, spesa: x.corrente }))} />
          </>
        ) : (
          <p className="callout warn">Senza un rendiconto recente manca il punto di partenza: per {c.nome} non si può simulare nulla.</p>
        )}
        <Fonte di="rendiconti" limiti={false} />
      </section>

      <section className="section" id="confronto">
        <div className="section-head">
          <h2>Il confronto</h2>
          <p>Accanto al valore di {c.nome}, il valore di mezzo dei Comuni simili e di tutta la Sicilia.</p>
        </div>
        <div className="table-wrap fitta" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th scope="col">Indicatore</th>
                <th scope="col" className="n">{c.nome}</th>
                <th scope="col" className="n">Comuni simili</th>
                <th scope="col" className="n">Sicilia</th>
              </tr>
            </thead>
            <tbody>
              {indicatori.map((i) => (
                <tr key={i.id}>
                  <td>
                    {i.nome} <span className="muted">{i.anno}</span>
                  </td>
                  <td className="n">{formatta(mio.valori[i.id], i.unita)}</td>
                  <td className="n">{i.unita === "stato" ? `${simili.filter((s) => s.crisi).length} su ${simili.length} in crisi` : formatta(medianaRegione(similiMappa, i.id), i.unita)}</td>
                  <td className="n">{i.unita === "stato" ? `${comuni.filter((s) => s.crisi).length} su ${comuni.length} in crisi` : formatta(medianaRegione(comuniMappa, i.id), i.unita)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Fonte di={["siope", "ritardi", "crisi", "rendiconti", "rifiuti", "movimenti"]} limiti={false} />
      </section>

      <section className="section" id="appalti">
        <h2>Gli appalti del 2025</h2>
        {sede ? (
          <div className="grid-2">
            <div className="panel">
              <p>
                <strong>{numero(sede.contratti)} contratti</strong>. {sede.inComune !== null && sede.localizzato > 0 && <>Alle imprese con sede a {c.nome} va {articolo("il", percentuale((100 * sede.inComune) / sede.localizzato))}<strong>{percentuale((100 * sede.inComune) / sede.localizzato)}</strong> del valore di cui si conosce la sede.</>}
              </p>
              <p>
                {senzaGara === null ? "Non ci sono abbastanza dati per calcolare la quota affidata senza gara aperta." : <>Tra le procedure da 40.000 euro in su, {articolo("il", percentuale(senzaGara))}<strong>{percentuale(senzaGara)}</strong> del valore è stato affidato senza gara aperta.</>}
                {primo !== null && <> L&apos;impresa con gli importi più alti pesa per {articolo("il", percentuale(primo))}<strong>{percentuale(primo)}</strong>, esclusi rifiuti, energia e acqua.</>}
              </p>
            </div>
            {sede.luoghi.length > 0 && (
              <div className="panel">
                <h3>Dove hanno sede le imprese</h3>
                <BarList label="Valore dei contratti per sede dell'impresa" items={sede.luoghi.map(([nome, e, n]) => ({ id: nome, label: nome, value: e, display: euroCompatto(e), sub: n === 1 ? "1 contratto" : `${numero(n)} contratti`, alt: nome !== c.nome }))} />
              </div>
            )}
          </div>
        ) : (
          <p className="callout">La fonte non ha contratti del 2025 per {c.nome}.</p>
        )}
        <Fonte di="anac" />
      </section>

      <section className="section" id="pnrr">
        <div className="section-head">
          <h2>Il PNRR sul territorio</h2>
          <p>
            {progetti.progetti === 1 ? "Un progetto" : `${numero(progetti.progetti)} progetti`} per {euroCompatto(progetti.euro)}, di chiunque li realizzi. Al {data(pnrr.dataEstrazione)} ne risultavano conclusi {numero(progetti.conclusi)}.
          </p>
        </div>
        <div className="panel">
          <h3>Per che cosa</h3>
          <BarList label="Fondi PNRR per missione" items={Object.entries(progetti.missioni).sort((a, b) => b[1] - a[1]).map(([m, e]) => ({ id: m, label: pnrr.missioni[m], value: e, display: euroCompatto(e) }))} />
        </div>
        <div className="table-wrap" tabIndex={0}>
          <table className="schede">
            <caption>I progetti più grandi. Dove il progetto riguarda più Comuni, l&apos;importo è la quota di {c.nome}.</caption>
            <thead>
              <tr>
                <th scope="col">Progetto</th>
                <th scope="col">Chi lo realizza</th>
                <th scope="col">Stato</th>
                <th scope="col" className="n">Fondi PNRR</th>
              </tr>
            </thead>
            <tbody>
              {progetti.principali.map((p, i) => (
                <tr key={`${p.cup}-${i}`}>
                  <td>{frase(p.titolo)}</td>
                  <td data-label="Chi lo realizza">{frase(p.attuatore)}</td>
                  <td data-label="Stato">{p.stato.charAt(0) + p.stato.slice(1).toLowerCase()}</td>
                  <td className="n" data-label="Fondi PNRR">
                    <div>
                      {euro(p.euro)}
                      {p.quota && <div className="note">quota</div>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Fonte di="pnrr" />
      </section>

      <section className="section" id="movimenti">
        <div className="section-head">
          <h2>Chi resta e chi parte</h2>
          <p>Meno residenti vuol dire meno persone a pagare gli stessi servizi. Qui nascite, arrivi e partenze dal {primoAnno} al {ultimoAnno}.</p>
        </div>
        <div className="grid-2">
          <div className="panel">
            <h3>In tre anni</h3>
            <dl className="conti">
              <div><dt>Nati meno morti</dt><dd>{conSegno(totale(c, popolazione, "nati") - totale(c, popolazione, "morti"))}</dd></div>
              <div><dt>Arrivi meno partenze con altri Comuni</dt><dd>{conSegno(saldo)}</dd></div>
              <div><dt>Arrivi meno partenze con l&apos;estero</dt><dd>{conSegno(estero.arrivi - estero.partenze)}</dd></div>
            </dl>
            <p className="note">Con l&apos;estero: {numero(estero.arrivi)} arrivi e {numero(estero.partenze)} partenze, di italiani e stranieri.</p>
          </div>
          <div className="panel">
            <h3>I giovani</h3>
            <p>
              Al 1° gennaio {popolazione.date[1]} i residenti tra 18 e 34 anni erano <strong>{numero(eta.dopo)}</strong>, {articolo("il", percentuale(eta.quota))}{percentuale(eta.quota)} del totale. Tre anni prima erano {numero(eta.prima)}.
            </p>
          </div>
        </div>
        <div className="table-wrap fitta" tabIndex={0}>
          <table>
            <caption>Le persone, anno per anno.</caption>
            <thead>
              <tr>
                <th scope="col">Voce</th>
                {popolazione.anni.map((a) => <th key={a} scope="col" className="n">{a}</th>)}
              </tr>
            </thead>
            <tbody>
              {RIGHE_PERSONE.map(([nome, id]) => (
                <tr key={id}>
                  <td>{nome}</td>
                  {popolazione.anni.map((a) => <td key={a} className="n">{numero(flussiAnno[a][id])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Fonte di="movimenti" />
      </section>

      <section className="section" id="persone">
        <h2>Le persone</h2>
        <div className="grid-2">
          <div className="panel">
            <h3>Chi vive a {c.nome}</h3>
            <p>
              Il reddito medio dichiarato è di <strong>{euro(v(c, "reddito"))}</strong>.
              {v(c, "redditiBassi") !== null && <> {articolo("Il", percentuale(v(c, "redditiBassi")!))}{percentuale(v(c, "redditiBassi")!)} di chi dichiara non supera 15.000 euro all&apos;anno.</>}
            </p>
            <p>
              Ci sono <strong>{numero(v(c, "vecchiaia"))} persone di 65 anni e più ogni 100 ragazzi</strong> fino a 14 anni; dieci anni prima erano {numero(v(c, "vecchiaia", 2014))}.
            </p>
          </div>
          <div className="panel">
            <h3>Chi lavora per il Comune</h3>
            {personale.length > 1 ? <LineChart punti={personale} label={`Dipendenti del Comune di ${c.nome}`} /> : <p>La fonte non ha abbastanza anni per questo Comune.</p>}
          </div>
        </div>
        <Fonte di={["redditi", "popolazione", "personale"]} />
      </section>

      {daChiedere.length > 0 && (
        <section className="section" id="chiedi">
          <div className="section-head">
            <h2>Chiedi i documenti</h2>
            <p>
              Chiunque può chiedere al Comune dati e documenti, senza dire perché: è l&apos;accesso civico generalizzato (<a href="https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2013-03-14;33~art5">art. 5 del D.Lgs. 33/2013</a>). Il Comune deve rispondere entro 30 giorni. Qui il testo è già pronto.
            </p>
          </div>
          <RichiestaAccesso comune={c.nome} pec={pec} voci={daChiedere} />
          <p className="note">
            Completa le parti tra parentesi quadre e invia il testo {pec ? <>alla PEC del Comune, <strong>{pec}</strong></> : "all'ufficio protocollo del Comune"} (fonte: <Link href="/fonti#recapiti">Indice delle pubbliche amministrazioni</Link>). Da una casella normale una PEC può non ricevere il messaggio: in quel caso usa la tua PEC o consegna la richiesta al protocollo. Se il Comune rifiuta o non risponde, puoi chiedere il riesame al suo Responsabile della prevenzione della corruzione e della trasparenza. Questo sito non invia e non conserva nulla.
          </p>
        </section>
      )}

      <section className="section" id="cartolina">
        <div className="section-head">
          <h2>La cartolina da condividere</h2>
          <p>I numeri chiave di {c.nome} in un&apos;immagine, pronta per WhatsApp e i social. Le voci sono le stesse per tutti i Comuni; se un dato manca, si passa al successivo dell&apos;elenco.</p>
        </div>
        <div className="cartolina">
          <Image src={`/comuni/${c.slug}/cartolina.png`} width={1080} height={1350} alt={descriviCartolina(c.nome, cartolina)} unoptimized />
          <div>
            <CondividiCartolina nome={c.nome} immagine={`/comuni/${c.slug}/cartolina.png`} file={`${c.slug}-dove-vanno-i-soldi.png`} link={`${SITE_URL}/comuni/${c.slug}`} />
            <p className="note">Il link mostra già un&apos;anteprima con i numeri. Se condividi l&apos;immagine da sola, aggiungi il link: lì ci sono fonti e limiti.</p>
            <Fonte di={chiaviFonti(cartolina)} limiti={false} />
          </div>
        </div>
      </section>

      <section className="section" id="vicini">
        <h2>Altri Comuni di dimensione simile</h2>
        <ul className="elenco-comuni">
          {comuniVicini(c).map((s) => (
            <li key={s.istat}>
              <Link href={`/comuni/${s.slug}`} prefetch={false}>
                {s.nome} ({s.provincia})
              </Link>
            </li>
          ))}
        </ul>
        <p>
          <Link href="/comuni">Tutti i Comuni</Link> · <Link href={`/mappa?comune=${c.slug}`}>Confronta {c.nome} con un altro Comune sulla mappa</Link>
        </p>
      </section>
    </div>
  );
}
