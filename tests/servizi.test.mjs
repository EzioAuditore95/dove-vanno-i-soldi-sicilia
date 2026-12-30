// La spesa per servizio e i movimenti delle persone: dati coerenti e funzioni che li leggono.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { giovani, saldoComuni, totale } from "../src/lib/popolazione.ts";
import { AMBITI, serviziDi, soggiornoETurismo, spesaServizio } from "../src/lib/servizi.ts";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const { comuni } = leggi("comuni");
const r = leggi("rendiconti");
const p = leggi("popolazione");
const codici = AMBITI.flatMap((a) => Object.keys(a.servizi));

test("ogni servizio estratto ha un nome, e ogni nome ha dati", () => {
  const estratti = new Set(Object.values(r.comuni).flatMap((anni) => Object.values(anni).flatMap((x) => Object.keys(x.programmi ?? {}))));
  assert.deepEqual([...estratti].sort(), [...codici].sort());
});

test("i servizi non superano il settore di cui fanno parte", () => {
  for (const [istat, anni] of Object.entries(r.comuni)) {
    for (const [anno, x] of Object.entries(anni)) {
      assert.equal(x.programmi === null, x.settori === null, `${istat} ${anno}`);
      for (const m of new Set(codici.map((c) => c.slice(0, 2)))) {
        for (const i of [0, 1]) {
          const somma = Object.entries(x.programmi ?? {}).filter(([c]) => c.startsWith(m)).reduce((t, [, v]) => t + v[i], 0);
          assert.ok(somma <= (x.settori?.[m]?.[i] ?? 0) + 10, `${istat} ${anno} missione ${m}`);
        }
      }
    }
  }
});

test("senza spesa è zero, senza rendiconto è assente", () => {
  const c = { istat: "1", abitanti: 100 };
  const s = { istat: "2", abitanti: 100 };
  const x = { riscossione: { soggiorno: [500, 400, 0] }, programmi: { "0406": [1_000, 50], "0701": [100, 20] } };
  const finto = { anni: [2025], missioni: {}, comuni: { 1: { 2025: x }, 2: { 2025: { riscossione: {}, programmi: {} } } } };
  assert.deepEqual(spesaServizio(x, "1201"), [0, 0]);
  assert.equal(spesaServizio(undefined, "1201"), null);
  assert.equal(spesaServizio({ programmi: null }, "1201"), null);
  const { ambiti, senzaSpesa } = serviziDi(c, [c, s], finto, 2025);
  assert.deepEqual(ambiti.map((a) => a.nome), ["Scuola", "Turismo e cultura"]);
  assert.equal(ambiti[0].servizi[0].perAbitante, 10);
  assert.equal(ambiti[0].servizi[0].medianaSimili, 5);
  assert.equal(senzaSpesa.length, codici.length - 2);
  assert.equal(serviziDi({ istat: "3", abitanti: 1 }, [], { ...finto, comuni: { 3: {} } }, 2025), null);
  assert.deepEqual(soggiornoETurismo(x), { imposta: 500, turismo: 120 });
  assert.equal(soggiornoETurismo({ ...x, riscossione: {} }), null);
});

test("popolazione: tutti i Comuni, e ogni anno il conto torna e si aggancia al successivo", () => {
  assert.deepEqual(Object.keys(p.comuni).sort(), comuni.map((c) => c.istat).sort());
  assert.deepEqual(p.date, [p.anni[0], p.anni.at(-1) + 1]);
  for (const [istat, { flussi, eta }] of Object.entries(p.comuni)) {
    assert.deepEqual(Object.keys(flussi).map(Number), p.anni, istat);
    for (const f of Object.values(flussi)) {
      assert.ok(Math.abs(f.inizio + f.nati - f.morti + f.daComuni - f.versoComuni + f.daEstero - f.versoEstero - f.fine) <= 1, istat);
    }
    for (const e of Object.values(eta)) assert.ok(e.totale > 0 && e.ragazzi + e.giovani + e.anziani < e.totale, istat);
  }
});

test("i totali regionali stanno nell'ordine di grandezza noto: niente righe contate due volte", () => {
  const ultimo = p.anni.at(-1);
  const tot = (k) => Object.values(p.comuni).reduce((t, c) => t + c.flussi[ultimo][k], 0);
  assert.ok(tot("fine") > 4_500_000 && tot("fine") < 5_000_000);
  assert.ok(tot("nati") > 25_000 && tot("nati") < 45_000, `${tot("nati")} nati`);
});

test("saldi e giovani su un caso inventato", () => {
  const f = (daComuni, versoComuni) => ({ inizio: 1_000, daComuni, versoComuni });
  const finto = { anni: [2023, 2024], date: [2023, 2025], comuni: { 1: { flussi: { 2023: f(10, 30), 2024: f(5, 5) }, eta: { 2023: { totale: 1_000, giovani: 200 }, 2025: { totale: 900, giovani: 180 } } } } };
  const c = { istat: "1" };
  assert.equal(totale(c, finto, "versoComuni"), 35);
  assert.deepEqual(saldoComuni(c, finto), { persone: -20, ogniMille: -20 });
  const g = giovani(c, finto);
  assert.equal(g.quota, 20);
  assert.equal(Math.round(g.variazione), -10);
});
