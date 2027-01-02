// La cartolina: stessi numeri per tutti, nessun dato assente travestito da numero.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { cartolinaDi, COLORI, corpoNome, descriviCartolina, forma, NUMERI_CARTOLINA, riquadro } from "../src/lib/cartolina.ts";
import { creaContesti } from "../src/lib/insights.ts";
import { QUOTA_TARI_LEGGIBILE, quotaRiscossa, ultimoRendiconto } from "../src/lib/rendiconti.ts";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const dati = leggi("comuni");
const rendiconti = leggi("rendiconti");
const confini = leggi("confini");
const contesto = creaContesti(dati, rendiconti);
const cartoline = dati.comuni.map((c) => ({ c, x: cartolinaDi(c, contesto(c)) }));
const ORDINE = ["spesa", "tari", "conti", "ritardo", "differenziata", "pnrr", "reddito"];

test("ogni Comune ha quattro numeri veri, nell'ordine fisso", () => {
  for (const { c, x } of cartoline) {
    assert.equal(x.numeri.length, NUMERI_CARTOLINA, c.nome);
    const posti = x.numeri.map((n) => ORDINE.indexOf(n.id));
    assert.deepEqual(posti, [...posti].sort((a, b) => a - b), c.nome);
    assert.doesNotMatch(descriviCartolina(c.nome, x), /NaN|undefined|null|Non disponibile|-\d/, c.nome);
  }
});

test("senza rendiconto non ci sono TARI e avanzo, e la cartolina lo dice", () => {
  const senza = cartoline.filter(({ c }) => !ultimoRendiconto(c, rendiconti));
  assert.ok(senza.length > 0);
  for (const { c, x } of cartoline) {
    const manca = !ultimoRendiconto(c, rendiconti);
    assert.equal(x.mancante !== null, manca, c.nome);
    if (manca) assert.ok(!x.numeri.some((n) => n.id === "tari" || n.id === "conti"), c.nome);
  }
});

test("dissesto e riequilibrio compaiono solo dove la Corte dei conti li segnala", () => {
  for (const { c, x } of cartoline) {
    if (!c.crisi) assert.equal(x.stato, null);
    else assert.match(x.stato, c.crisi.some((k) => k[0] === "D") ? /^In dissesto/ : /riequilibrio/);
  }
});

test("il riquadro segue tracciati assoluti e relativi, e ogni Comune ha una forma", () => {
  assert.deepEqual(riquadro("M10 10l5 0 0-4-5 0zM20 30l1 1z"), { x: 10, y: 6, w: 11, h: 25 });
  for (const c of dati.comuni) {
    const q = riquadro(confini.comuni[c.istat]);
    assert.ok(q.w > 0 && q.h > 0 && q.x >= 0 && q.x + q.w <= confini.larghezza && q.y + q.h <= confini.altezza, c.nome);
  }
});

test("solo le isole lontanissime lasciano il posto alla più grande", () => {
  const cambiati = dati.comuni.filter((c) => forma(confini.comuni[c.istat]) !== confini.comuni[c.istat]).map((c) => c.nome);
  assert.ok(cambiati.includes("Lampedusa e Linosa") && cambiati.length < 5, cambiati.join(", "));
});

test("il corpo del nome scende con le parole lunghe", () => {
  assert.equal(corpoNome("Noto", 670, 148), 148);
  assert.ok(corpoNome("Caltanissetta", 670, 148) < 148);
});

test("i colori sono quelli della palette", () => {
  const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
  for (const [nome, colore] of Object.entries(COLORI)) assert.equal(css.match(new RegExp(`--${nome}: (#[0-9a-f]{6})`))[1], colore, nome);
});

test("una TARI sotto il 5% non va sulla cartolina: il numero successivo prende il suo posto", () => {
  const basse = cartoline.filter(({ c }) => { const q = quotaRiscossa(ultimoRendiconto(c, rendiconti)?.dati, "tari"); return q !== null && q < QUOTA_TARI_LEGGIBILE; });
  assert.ok(basse.length > 0);
  for (const { c, x } of basse) assert.ok(!x.numeri.some((n) => n.id === "tari"), c.nome);
});
