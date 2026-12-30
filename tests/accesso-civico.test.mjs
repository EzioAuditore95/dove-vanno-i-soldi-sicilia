// La richiesta di accesso civico: ogni regola «da guardare» ha i documenti da chiedere.
import assert from "node:assert/strict";
import { test } from "node:test";
import { DOCUMENTI, richiestaAccesso } from "../src/lib/accesso-civico.ts";
import { REGOLE } from "../src/lib/insights.ts";

test("documenti per tutte e sole le regole da guardare", () => {
  assert.deepEqual(Object.keys(DOCUMENTI).sort(), REGOLE.filter((r) => r.tono === "attenzione").map((r) => r.id).sort());
});

test("il testo nomina il Comune, i dati scelti e ogni documento una volta sola", () => {
  const { testo, mailto } = richiestaAccesso("Modica", [{ regola: "disavanzo", titolo: "Disavanzo di 300 €", fonte: "MEF" }, { regola: "deficitario", titolo: "4 parametri", fonte: "MEF" }]);
  assert.match(testo, /^Al Comune di Modica\n/);
  assert.match(testo, /- disavanzo di 300 €, fonte: MEF;/);
  assert.equal(testo.split("la relazione dell'organo di revisione sull'ultimo rendiconto").length, 2);
  assert.match(testo, /\n3\. .*\.\n/);
  assert.doesNotMatch(testo, /undefined|null/);
  assert.ok(mailto.startsWith("mailto:?subject=") && decodeURIComponent(mailto).includes("CHIEDE"));
});
