// La scelta sulla mappa si legge e si scrive nell'indirizzo.
import assert from "node:assert/strict";
import { test } from "node:test";
import { indirizzoDaScelta, sceltaDaIndirizzo } from "../src/lib/mappa.ts";

const comuni = [["082053", "palermo"], ["088006", "modica"], ["088011", "scicli"]].map(([istat, slug]) => ({ istat, slug, nome: slug, provincia: "", abitanti: 1, valori: {} }));
const indicatori = [{ id: "correnti" }, { id: "ritardo" }];
const predefinita = { citta: "082053", dato: "correnti" };

test("andata e ritorno", () => {
  const scelta = { citta: "088006", altro: "088011", dato: "ritardo" };
  const q = indirizzoDaScelta(scelta, predefinita, comuni);
  assert.equal(q, "?comune=modica&con=scicli&dato=ritardo");
  assert.deepEqual(sceltaDaIndirizzo(q, comuni, indicatori), scelta);
});

test("la scelta predefinita lascia l'indirizzo pulito", () => {
  assert.equal(indirizzoDaScelta({ ...predefinita, altro: "" }, predefinita, comuni), "");
});

test("nomi inesistenti e confronto con se stesso si ignorano", () => {
  assert.deepEqual(sceltaDaIndirizzo("?comune=atlantide&dato=boh", comuni, indicatori), {});
  assert.deepEqual(sceltaDaIndirizzo("?comune=modica&con=modica", comuni, indicatori), { citta: "088006" });
});
