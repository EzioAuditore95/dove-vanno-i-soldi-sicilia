// Il CSV si apre bene nei fogli di calcolo italiani e non esegue formule.
import assert from "node:assert/strict";
import { test } from "node:test";
import { toCsv } from "../src/lib/csv.ts";

test("separatore, decimali e celle vuote", () => {
  const csv = toCsv({ colonne: ["Nome", "Valore"], righe: [["Aci; Catena", 1.5], ["Modica", null]] });
  assert.match(csv, /"Aci; Catena";1,5/);
  assert.match(csv, /Modica;(\r?\n|$)/);
});
