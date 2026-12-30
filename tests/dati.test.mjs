// I dati estratti: completi, coerenti tra loro e con i totali della fonte.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const dati = leggi("comuni");
const confini = leggi("confini");
const pnrr = leggi("pnrr");
const regione = leggi("regione");

test("391 Comuni in 9 province, con codice e indirizzo unici", () => {
  assert.equal(dati.comuni.length, 391);
  assert.equal(dati.province.length, 9);
  assert.equal(new Set(dati.comuni.map((c) => c.istat)).size, 391);
  assert.equal(new Set(dati.comuni.map((c) => c.slug)).size, 391);
  for (const c of dati.comuni) {
    assert.match(c.slug, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.ok(c.abitanti > 0, c.nome);
  }
});

test("ogni Comune ha confini e progetti PNRR", () => {
  for (const c of dati.comuni) {
    assert.ok(confini.comuni[c.istat], `confini di ${c.nome}`);
    assert.ok(pnrr.comuni[c.istat], `PNRR di ${c.nome}`);
  }
});

test("ogni serie ha un valore (o un'assenza dichiarata) per ogni anno", () => {
  for (const [id, anni] of Object.entries(dati.anni)) {
    for (const c of dati.comuni) {
      const s = c.v[id]?.[0];
      if (s) assert.equal(s.length, anni.length, `${c.nome}, ${id}`);
    }
  }
});

test("PNRR: le missioni sommano al totale del Comune", () => {
  for (const [istat, p] of Object.entries(pnrr.comuni)) {
    const somma = Object.values(p.missioni).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(somma - p.euro) <= 10, `${istat}: ${somma} contro ${p.euro}`);
    assert.ok(p.conclusi <= p.progetti);
  }
});

test("Regione: i gruppi sommano al totale dell'anno", () => {
  for (const a of regione.anni) {
    const somma = Object.values(a.gruppi).reduce((x, y) => x + y, 0);
    assert.ok(Math.abs(somma - a.totale) <= 20, `${a.anno}: ${somma} contro ${a.totale}`);
  }
});
