// «E se…?»: i calcoli del simulatore, su casi inventati e su tutti i Comuni veri.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { creaContesti } from "../src/lib/insights.ts";
import { anniPerChiudere, baseScenari, COME_OGGI, effetti, percorso, quantile, QUOTA_MASSIMA, SCENARI, scelteDi, serveAllAnno, TAGLIO_MASSIMO } from "../src/lib/scenari.ts";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const dati = leggi("comuni");
const r = leggi("rendiconti");
const contesto = creaContesti(dati, r, leggi("popolazione"));
const basi = dati.comuni.flatMap((c) => { const b = baseScenari(c, contesto(c).simili, r); return b ? [{ c, b }] : []; });

test("degli incassi in più conta solo la parte che altrimenti non arriverebbe", () => {
  const b = { anno: 2025, disavanzo: 1_000, tari: { dovuto: 1_000, oggi: 40, tardivo: 0.25, simili: 60, migliori: 70 }, imu: null, uffici: { spesa: 2_000, versoSimili: 5 } };
  const e = effetti(b, { tari: 60, imu: 0, uffici: 10 });
  assert.deepEqual(e.perLeva, { tari: 150, imu: 0, uffici: 200 });
  assert.equal(e.totale, 350);
  assert.equal(e.anticipati, 50);
  assert.equal(effetti(b, COME_OGGI(b)).totale, 0);
});

test("il disavanzo scende un terzo, due terzi, poi a regime", () => {
  assert.deepEqual(percorso(1_000, 300, 5), [1_000, 900, 700, 400, 100, 0]);
  assert.equal(anniPerChiudere(1_000, 300), 5);
  assert.equal(anniPerChiudere(1_000, 0), null);
  assert.equal(anniPerChiudere(1_000, 1), null);
});

test("la somma che serve chiude proprio in quegli anni", () => {
  for (const anni of [4, 10, 20]) for (const d of [7_777, 269_263_953]) assert.equal(anniPerChiudere(d, serveAllAnno(d, anni)), anni);
});

test("base da un caso inventato: arretrati, modelli e spesa per gli uffici", () => {
  const c = (n) => ({ istat: String(n), abitanti: 100 });
  const y = (tari, uffici, disponibile = -500) => ({ disponibile, riscossione: { tari }, settori: { "01": [uffici, 0] } });
  const finto = { anni: [2023, 2024, 2025], missioni: {}, comuni: { 1: { 2024: y([100, 50, 10], 0), 2025: y([100, 50, 30], 1_000) }, 2: { 2025: y([100, 60, 0], 960) }, 3: { 2025: y([100, 80, 0], 940) }, 4: { 2025: y([100, 100, 0], 100) }, 5: {} } };
  const b = baseScenari(c(1), [1, 2, 3, 4, 5].map(c), finto);
  assert.equal(b.disavanzo, 500);
  assert.deepEqual(b.tari, { dovuto: 100, oggi: 50, tardivo: 0.4, simili: 60, migliori: 80 }); // il 100% non fa da modello
  assert.equal(b.imu, null);
  assert.deepEqual(b.uffici, { spesa: 1_000, versoSimili: 5 });
  assert.equal(baseScenari(c(5), [c(1)], finto), null);
});

test("quantile", () => {
  assert.equal(quantile([4, 1, 3, 2], 0.75), 3);
  assert.equal(quantile([5], 0.75), 5);
});

test("su tutti i Comuni gli scenari restano nei limiti e non peggiorano mai", () => {
  assert.ok(basi.length > 300);
  for (const { c, b } of basi) {
    const totali = {};
    for (const s of SCENARI) {
      const k = scelteDi(b, s.id);
      for (const v of ["tari", "imu"]) if (b[v]) assert.ok(k[v] >= b[v].oggi && k[v] <= Math.max(QUOTA_MASSIMA, b[v].oggi), `${c.nome} ${s.id} ${v}`);
      assert.ok(k.uffici >= 0 && k.uffici <= TAGLIO_MASSIMO, c.nome);
      const e = effetti(b, k);
      assert.ok(Number.isFinite(e.totale) && e.totale >= 0 && e.anticipati >= 0, `${c.nome} ${s.id}`);
      totali[s.id] = e.totale;
    }
    assert.ok(totali.simili <= totali.migliori && totali.migliori <= totali.tutto && totali.uffici <= totali.tutto, c.nome);
  }
});
