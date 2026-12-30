"use client";

import { useId, useState } from "react";
import { useLarghezza } from "@/components/usa-larghezza";
import { ValoriGrafico } from "@/components/valori-grafico";
import { euro, euroCompatto, numero, percentuale } from "@/lib/format";
import { ANNI_MASSIMI, ANNI_PIANO, anniPerChiudere, COME_OGGI, effetti, percorso, QUOTA_MASSIMA, SCENARI, scelteDi, serveAllAnno, TAGLIO_MASSIMO, type Base, type Leva, type Scelte } from "@/lib/scenari";

const uguali = (a: Scelte, b: Scelte) => a.tari === b.tari && a.imu === b.imu && a.uffici === b.uffici;
const inAnni = (n: number) => (n === 1 ? "1 anno" : `${numero(n)} anni`);

/** Il lettore muove le leve e vede subito l'effetto stimato. Tutto il calcolo è in lib/scenari.ts. */
export function Simulatore({ base, abitanti, settori }: { base: Base; abitanti: number; /** Spese con cui rendere l'idea della somma, dove non c'è disavanzo. */ settori: { nome: string; spesa: number }[] }) {
  const oggi = COME_OGGI(base);
  const pronti = SCENARI.map((s) => ({ ...s, scelte: scelteDi(base, s.id) }));
  // Si apre sul primo scenario che cambia qualcosa: con le leve ferme il grafico non direbbe nulla.
  const [scelte, setScelte] = useState<Scelte>(() => pronti.find((s) => effetti(base, s.scelte).totale > 0)?.scelte ?? oggi);
  const e = effetti(base, scelte);
  const anni = anniPerChiudere(base.disavanzo, e.totale);
  const muovi = (leva: Leva) => (valore: number) => setScelte({ ...scelte, [leva]: valore });
  const fermo = uguali(scelte, oggi);
  // Due scenari possono coincidere: si accende solo il primo.
  const acceso = fermo ? null : pronti.find((s) => uguali(scelte, s.scelte))?.id;

  return (
    <div className="simulatore">
      <div className="sim-scenari" role="group" aria-label="Scenari pronti">
        <button type="button" aria-pressed={fermo} onClick={() => setScelte(oggi)}>Come oggi</button>
        {pronti.map((s) => {
          const nulla = uguali(s.scelte, oggi);
          return (
            <button key={s.id} type="button" title={s.spiegazione} disabled={nulla} aria-pressed={acceso === s.id} onClick={() => setScelte(s.scelte)}>
              {s.nome}
              {nulla && <small>già raggiunto</small>}
            </button>
          );
        })}
      </div>
      <div className="grid-2">
        <div className="panel">
          <h3>Muovi le leve</h3>
          {(["tari", "imu"] as const).map((k) => {
            const t = base[k];
            const nome = k.toUpperCase();
            if (!t || t.oggi >= QUOTA_MASSIMA) return <p key={k} className="note">{t ? `${nome}: ne incassa già quasi tutta entro l'anno.` : `${nome}: nel rendiconto non c'è l'importo.`}</p>;
            return (
              <Cursore key={k} nome={`${nome} incassata entro l'anno`} min={t.oggi} max={QUOTA_MASSIMA} valore={scelte[k]} suCambio={muovi(k)} testo={percentuale(scelte[k])}
                nota={`Oggi ${percentuale(t.oggi)}${t.simili === null ? "" : `; Comuni simili ${percentuale(t.simili)}`}. ${t.tardivo >= 0.995 ? "Quello che manca a dicembre di solito arriva dopo: incassare prima aiuta la cassa, ma non porta soldi in più." : `Di ciò che manca a dicembre, circa ${percentuale(100 * t.tardivo)} arriva comunque dopo: qui non conta come soldi in più.`}`} />
            );
          })}
          {base.uffici && (
            <Cursore nome="Taglio alla spesa per uffici e funzionamento" min={0} max={TAGLIO_MASSIMO} valore={scelte.uffici} suCambio={muovi("uffici")} testo={scelte.uffici === 0 ? "nessuno" : percentuale(scelte.uffici)}
              nota={`Oggi costano ${euroCompatto(base.uffici.spesa)} l'anno. ${base.uffici.versoSimili === 0 ? "Per abitante non è più che nei Comuni simili." : "Per abitante è più che nei Comuni simili."} Scuole, strade e servizi sociali non si toccano.`} />
          )}
        </div>
        <div className="panel">
          <h3>Che cosa succederebbe</h3>
          <div className="figure" role="status">
            {base.disavanzo > 0 ? (
              <>
                <span className="label">Disavanzo di {euroCompatto(base.disavanzo)} chiuso in</span>
                <span className="value">{e.totale <= 0 ? "—" : anni === null ? `oltre ${ANNI_MASSIMI} anni` : inAnni(anni)}</span>
                <span className="label">{e.totale > 0 ? <>con {euroCompatto(e.totale)} in più all&apos;anno, a regime dal terzo</> : e.anticipati > 0 ? "I soldi arrivano prima, ma non sono di più" : "Muovi una leva, o scegli uno scenario"}</span>
              </>
            ) : (
              <>
                <span className="label">Soldi in più ogni anno, dal terzo</span>
                <span className="value">{euroCompatto(e.totale)}</span>
                <span className="label">{e.totale > 0 ? `${euro(e.totale / abitanti)} per abitante` : e.anticipati > 0 ? "I soldi arrivano prima, ma non sono di più" : "Muovi una leva, o scegli uno scenario"}</span>
              </>
            )}
          </div>
          {e.totale > 0 && (
            <dl className="conti">
              {([["tari", "Dalla TARI"], ["imu", "Dall'IMU"], ["uffici", "Dagli uffici"]] as const).filter(([k]) => e.perLeva[k] > 0).map(([k, nome]) => <div key={k}><dt>{nome}</dt><dd>{euroCompatto(e.perLeva[k])}</dd></div>)}
            </dl>
          )}
          {base.disavanzo > 0 ? (
            <>
              <Discesa resta={percorso(base.disavanzo, e.totale)} />
              <p className="note">
                Per chiuderlo in 10 anni servono {euroCompatto(serveAllAnno(base.disavanzo, 10))} in più all&apos;anno a regime, in {ANNI_PIANO} anni {euroCompatto(serveAllAnno(base.disavanzo, ANNI_PIANO))}. {ANNI_PIANO} anni sono la durata massima di un <a href="https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legislativo:2000-08-18;267~art243bis">piano di riequilibrio</a>.
              </p>
            </>
          ) : (
            e.totale > 0 && settori.length > 0 && (
              <>
                <p>Il Comune non ha un disavanzo da recuperare. Per dare un&apos;idea, la somma vale:</p>
                <ul>{settori.map((s) => <li key={s.nome}>{percentuale((100 * e.totale) / s.spesa)} della spesa corrente per «{s.nome}»</li>)}</ul>
              </>
            )
          )}
        </div>
      </div>
    </div>
  );
}

function Cursore({ nome, min, max, valore, testo, nota, suCambio }: { nome: string; min: number; max: number; valore: number; testo: string; nota: string; suCambio: (v: number) => void }) {
  const id = useId();
  return (
    <div className="cursore">
      <div className="bar-head">
        <label htmlFor={id}>{nome}</label>
        <span className="v num">{testo}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={1} value={valore} aria-valuetext={testo} aria-describedby={`${id}-nota`} onChange={(e) => suCambio(Number(e.target.value))} />
      <p id={`${id}-nota`} className="note">{nota}</p>
    </div>
  );
}

/** Il disavanzo che resta, anno per anno: una colonna per anno, dal punto di partenza ai 20 anni. */
function Discesa({ resta }: { resta: number[] }) {
  const [attivo, setAttivo] = useState<number | null>(null);
  const [ref, W] = useLarghezza<HTMLElement>(460);
  const H = 190;
  const m = { t: 24, r: 4, b: 28, l: 4 };
  const passo = (W - m.l - m.r) / resta.length;
  const alto = (v: number) => (v / resta[0]) * (H - m.t - m.b);
  const chiuso = resta.findIndex((x) => x < 0.5);
  const centro = (i: number) => m.l + passo * (i + 0.5);
  const nomeAnno = (i: number) => (i === 0 ? "Oggi" : `Anno ${i}`);
  const titolo = "Ipotesi: disavanzo che resta a fine anno";
  return (
    <figure ref={ref} className="discesa">
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${titolo}. ${chiuso > 0 ? `Si azzera all'anno ${chiuso}` : `Dopo ${resta.length - 1} anni ${euroCompatto(resta.at(-1)!)}`}.`} onPointerLeave={() => setAttivo(null)}>
        {resta.map((v, i) => {
          const h = alto(v);
          const r = Math.min(4, h, passo / 3);
          const [x, w, y] = [m.l + passo * i + 1, Math.max(2, passo - 2), H - m.b - h];
          return h > 0 ? <path key={i} className={i === 0 ? "partenza" : "ipotesi"} opacity={attivo === null || attivo === i ? 1 : 0.55} d={`M${x},${H - m.b}V${y + r}q0,${-r} ${r},${-r}h${w - 2 * r}q${r},0 ${r},${r}V${H - m.b}Z`} /> : null;
        })}
        <line className="grid" x1={m.l} x2={W - m.r} y1={H - m.b} y2={H - m.b} />
        <text className="label" x={m.l + 1} y={H - m.b - alto(resta[0]) - 8}>{euroCompatto(resta[0])}</text>
        {chiuso > 0 && chiuso < resta.length && <text className="label" x={centro(chiuso)} y={H - m.b - 10} textAnchor={chiuso > resta.length - 4 ? "end" : "middle"}>chiuso</text>}
        {[0, 5, 10, 15, 20].map((i) => <text key={i} x={i === 0 ? m.l + 1 : i === 20 ? W - m.r : centro(i)} y={H - 8} textAnchor={i === 0 ? "start" : i === 20 ? "end" : "middle"}>{i === 0 ? "oggi" : i === 20 ? "20 anni" : i}</text>)}
        {resta.map((_, i) => <rect key={i} x={m.l + passo * i} y={0} width={passo} height={H} fill="transparent" onPointerEnter={() => setAttivo(i)} onPointerDown={() => setAttivo(i)} />)}
      </svg>
      <figcaption className="chart-tip">{attivo === null ? `${titolo}.` : <><strong>{nomeAnno(attivo)}</strong>: {euroCompatto(resta[attivo])}</>}</figcaption>
      <ValoriGrafico titolo={titolo} colonne={["Anno", "Disavanzo che resta"]} righe={resta.map((v, i) => [nomeAnno(i), euro(v)])} />
    </figure>
  );
}
