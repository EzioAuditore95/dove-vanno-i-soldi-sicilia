// Le regole degli insights, eseguite sui dati reali e su casi noti.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { creaContesti, descriviRitardo, fascia, insightsDi, REGOLE, valore } from "../src/lib/insights.ts";

const dati = JSON.parse(readFileSync(new URL("../src/data/comuni.json", import.meta.url)));
const rendiconti = JSON.parse(readFileSync(new URL("../src/data/rendiconti.json", import.meta.url)));
const popolazione = JSON.parse(readFileSync(new URL("../src/data/popolazione.json", import.meta.url)));
const contesto = creaContesti(dati, rendiconti, popolazione);
const tutti = dati.comuni.map((c) => ({ c, trovati: insightsDi(c, contesto(c)) }));
const conRegola = (id) => tutti.filter((t) => t.trovati.some((i) => i.regola === id)).map((t) => t.c);

test("ogni regola ha id unico, soglia scritta e scatta per qualcuno ma non per tutti", () => {
  assert.equal(new Set(REGOLE.map((r) => r.id)).size, REGOLE.length);
  for (const r of REGOLE) {
    assert.ok(r.soglia.length > 10, r.id);
    const n = conRegola(r.id).length;
    assert.ok(n > 0 && n < dati.comuni.length / 2, `${r.id}: ${n} Comuni`);
  }
});

test("nessun testo con valori mancanti; chi è da guardare ha una domanda", () => {
  for (const { c, trovati } of tutti) {
    for (const i of trovati) {
      assert.doesNotMatch(`${i.titolo} ${i.testo} ${i.domanda ?? ""}`, /undefined|null|NaN|Infinity/, `${c.nome}, ${i.regola}`);
      if (i.tono === "attenzione") assert.ok(i.domanda, `${i.regola} senza domanda`);
    }
  }
});

test("le regole opposte non scattano insieme", () => {
  for (const [a, b] of [["ritardo", "puntuale"], ["differenziata-bassa", "differenziata-alta"], ["pnrr-basso", "pnrr-alto"], ["investimenti-bassi", "investimenti-alti"], ["dissesto", "riequilibrio"], ["tari-bassa", "tari-alta"], ["disavanzo-cresce", "disavanzo-cala"], ["partenze", "arrivi"], ["rendiconto-assente", "disavanzo"], ["rendiconto-assente", "tari-bassa"], ["rendiconto-assente", "deficitario"], ["rendiconto-assente", "asili-assenti"], ["rendiconto-assente", "soggiorno"]]) {
    const primi = new Set(conRegola(a));
    assert.deepEqual(conRegola(b).filter((c) => primi.has(c)).map((c) => c.nome), [], `${a} e ${b}`);
  }
});

test("la soglia di legge della differenziata corrisponde ai dati", () => {
  const attesi = dati.comuni.filter((c) => { const v = valore(c, dati, "differenziata", 2023); return v !== null && v < 65; });
  assert.equal(conRegola("differenziata-bassa").length, attesi.length);
});

test("i Comuni simili sono della stessa fascia", () => {
  for (const c of dati.comuni) assert.ok(contesto(c).simili.every((s) => fascia(s.abitanti) === fascia(c.abitanti)), c.nome);
});

test("ritardi in parole", () => {
  assert.equal(descriviRitardo(0.3), "alla scadenza");
  assert.match(descriviRitardo(12), /12 giorni di ritardo/);
  assert.match(descriviRitardo(-3), /3 giorni di anticipo/);
});
