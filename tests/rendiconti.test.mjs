// I rendiconti OpenBDAP: coerenza dei dati e funzioni che li leggono.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { anniGuardati, centoMonete, disavanzoPerAbitante, medianaRendiconti, moneteDi, quotaRiscossa, settoriDi, ultimoRendiconto, variazioneDisavanzo } from "../src/lib/rendiconti.ts";

const url = (f) => new URL(`../src/data/${f}.json`, import.meta.url);
const leggi = (f) => JSON.parse(readFileSync(url(f)));
const { comuni } = leggi("comuni");
const r = leggi("rendiconti");
const tutti = Object.entries(r.comuni).flatMap(([istat, anni]) => Object.entries(anni).map(([anno, x]) => ({ istat, anno, x })));

test("tre anni e tutti i Comuni, anche quelli senza rendiconto", () => {
  assert.equal(r.anni.length, 3);
  assert.deepEqual(Object.keys(r.comuni).sort(), comuni.map((c) => c.istat).sort());
  for (const a of r.anni) assert.ok(tutti.filter((t) => t.anno === String(a)).length > 200, `${a}: troppi rendiconti assenti`);
});

test("deficitario vuol dire almeno 4 parametri su 8 fuori soglia", () => {
  for (const { istat, anno, x } of tutti) if (x.parametri) assert.equal(x.parametri.deficitario, x.parametri.fuori.length >= 4, `${istat} ${anno}`);
});

test("nell'anno non si incassa più dell'accertato, e senza accertato la voce manca", () => {
  for (const { istat, anno, x } of tutti) {
    for (const [voce, [accertato, incassato]] of Object.entries(x.riscossione)) {
      assert.ok(accertato >= 0 && incassato <= accertato + 1, `${istat} ${anno} ${voce}`);
    }
  }
});

test("vale il rendiconto più recente; chi non ne ha resta senza", () => {
  const [penultimo, ultimo] = anniGuardati(r);
  for (const c of comuni) {
    const u = ultimoRendiconto(c, r);
    const attesi = r.comuni[c.istat];
    assert.equal(u?.anno ?? null, attesi[ultimo] ? ultimo : attesi[penultimo] ? penultimo : null, c.nome);
  }
});

test("quote, disavanzi e settori su un caso inventato", () => {
  const c = { istat: "1", abitanti: 100 };
  const s = { istat: "2", abitanti: 200 };
  const x = { disponibile: -5_000, riscossione: { tari: [200, 50, 10] }, settori: { "04": [1_000, 0] } };
  const finto = { anni: [2024, 2025], missioni: { "04": "Istruzione" }, comuni: { 1: { 2025: x }, 2: { 2025: { ...x, settori: {} } }, 3: {} } };
  assert.equal(quotaRiscossa(x, "tari"), 25);
  assert.equal(quotaRiscossa(x, "imu"), null);
  assert.equal(disavanzoPerAbitante(c, x), 50);
  assert.equal(disavanzoPerAbitante(c, { ...x, disponibile: null }), null);
  assert.equal(disavanzoPerAbitante(c, { ...x, disponibile: 10 }), 0);
  assert.deepEqual(settoriDi(c, [c, s], finto, 2025), [{ codice: "04", nome: "Scuole e diritto allo studio", corrente: 1_000, investimenti: 0, perAbitante: 10, medianaSimili: 5 }]);
  assert.equal(medianaRendiconti([c, s, { istat: "3", abitanti: 1 }], finto, 2025, (k) => quotaRiscossa(k, "tari")), 25);
});

test("la variazione del disavanzo vuole il primo anno e uno più recente", () => {
  const c = { istat: "1", abitanti: 10 };
  const con = (anni) => ({ anni: [2023, 2024, 2025], missioni: {}, comuni: { 1: anni } });
  assert.deepEqual(variazioneDisavanzo(c, con({ 2023: { disponibile: 50 }, 2024: { disponibile: -3_000 } })), { daAnno: 2023, aAnno: 2024, prima: 0, dopo: 300 });
  assert.equal(variazioneDisavanzo(c, con({ 2023: { disponibile: -50 } })), null);
  assert.equal(variazioneDisavanzo(c, con({ 2025: { disponibile: -50 } })), null);
});

test("le monete sono sempre cento, nel Comune e nei simili", () => {
  assert.deepEqual(centoMonete([1, 1, 1]), [34, 33, 33]);
  assert.deepEqual(centoMonete([0, 5]), [0, 100]);
  for (const c of comuni) {
    const u = ultimoRendiconto(c, r);
    if (!u) continue;
    const m = moneteDi(c, comuni.slice(0, 40), r, u.anno);
    if (!m) { assert.ok(!u.dati.settori || Object.values(u.dati.settori).every(([x]) => x <= 0), c.nome); continue; }
    for (const k of ["monete", "simili"]) assert.equal(m.voci.reduce((t, v) => t + v[k], 0), 100, `${c.nome} ${k}`);
    assert.ok(m.voci.every((v) => v.monete >= 0 && v.simili >= 0), c.nome);
  }
});

test("senza rendiconto non ci sono monete", () => {
  const c = { istat: "1", abitanti: 1 };
  assert.equal(moneteDi(c, [c], { anni: [2025], missioni: {}, comuni: { 1: {} } }, 2025), null);
});

test("entrate della Regione: i gruppi sommano al totale dell'anno", { skip: !existsSync(url("entrate-regione")) }, () => {
  const e = leggi("entrate-regione");
  assert.ok(e.anni.some((a) => a.completo));
  for (const a of e.anni) {
    const somma = Object.values(a.gruppi).reduce((p, q) => p + q, 0);
    assert.ok(Math.abs(somma - a.totale) <= 20, `${a.anno}: ${somma} contro ${a.totale}`);
    assert.ok(a.totale > 1e9, `${a.anno}: totale troppo basso`);
  }
});
