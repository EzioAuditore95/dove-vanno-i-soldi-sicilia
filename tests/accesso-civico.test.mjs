// La richiesta di accesso civico: ogni regola «da guardare» ha i documenti da chiedere.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DOCUMENTI, richiestaAccesso } from "../src/lib/accesso-civico.ts";
import { REGOLE } from "../src/lib/insights.ts";

test("documenti per tutte e sole le regole da guardare", () => {
  assert.deepEqual(Object.keys(DOCUMENTI).sort(), REGOLE.filter((r) => r.tono === "attenzione").map((r) => r.id).sort());
});

test("il testo nomina il Comune, i dati scelti e ogni documento una volta sola", () => {
  const { testo, mailto } = richiestaAccesso("Modica", "protocollo@pec.it", [{ regola: "disavanzo", titolo: "Disavanzo di 300 €", fonte: "MEF" }, { regola: "deficitario", titolo: "4 parametri", fonte: "MEF" }]);
  assert.match(testo, /^Al Comune di Modica\nPEC: protocollo@pec\.it\n/);
  assert.match(testo, /- disavanzo di 300 €, fonte: MEF;/);
  assert.equal(testo.split("la relazione dell'organo di revisione sull'ultimo rendiconto").length, 2);
  assert.match(testo, /\n3\. .*\.\n/);
  assert.doesNotMatch(testo, /undefined|null/);
  assert.ok(mailto.startsWith("mailto:protocollo@pec.it?subject=") && decodeURIComponent(mailto).includes("CHIEDE"));
});

test("ogni PEC è un indirizzo valido e di un solo Comune; senza PEC il testo resta corretto", () => {
  const { pec } = JSON.parse(readFileSync(new URL("../src/data/recapiti.json", import.meta.url)));
  const indirizzi = Object.values(pec).filter(Boolean);
  assert.equal(Object.keys(pec).length, 391);
  assert.ok(indirizzi.length > 370);
  assert.equal(new Set(indirizzi).size, indirizzi.length);
  for (const p of indirizzi) assert.match(p, /^[\w.+-]+@[\w-]+(\.[\w-]+)+$/);
  assert.match(richiestaAccesso("Modica", null, [{ regola: "ritardo", titolo: "Paga tardi", fonte: "MEF" }]).testo, /^Al Comune di Modica\n\nOggetto/);
});
