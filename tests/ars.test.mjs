// I costi dell'Assemblea Regionale: somme giuste e uguali a quelle viste dalla Regione.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { assegniArs } from "../src/lib/ars.ts";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const ars = leggi("ars");
const regione = leggi("regione");
const somma = (x) => x.reduce((a, b) => a + b, 0);
const vicini = (a, b, cosa, scarto = 0.02) => assert.ok(Math.abs(a - b) <= scarto, `${cosa}: ${a} contro ${b}`);

test("quello che l'ARS dichiara di ricevere è quello che la Regione paga", () => {
  const comuni = ars.anni.filter((a) => regione.anni.some((r) => r.anno === a.anno && r.completo));
  assert.ok(comuni.length >= 2);
  for (const a of comuni) vicini(regione.anni.find((r) => r.anno === a.anno).gruppi.ars, a.dotazione, a.anno, 1);
});

test("le voci dell'ARS sommano al totale dell'anno", () => {
  for (const a of ars.anni) vicini(somma(Object.values(a.voci)), a.totale, a.anno);
});

test("gruppi parlamentari: entrate meno uscite fa la cassa finale", () => {
  assert.equal(ars.gruppi.elenco.length, 9);
  for (const g of ars.gruppi.elenco) {
    vicini(g.ricevuti + g.altreEntrate + g.cassaIniziale - g.speso, g.cassaFinale, g.nome);
    vicini(g.personale + g.consulenze + g.altreSpese, g.speso, g.nome);
  }
});

test("missioni: ogni deputato compare una volta e i totali tornano", () => {
  const { deputati, totale, numero } = ars.missioni;
  assert.equal(new Set(deputati.map((d) => d.nome)).size, deputati.length);
  vicini(somma(deputati.map((d) => d.euro)), totale, "totale");
  assert.equal(somma(deputati.map((d) => d.missioni)), numero);
  for (const d of deputati) {
    assert.ok(somma(Object.values(d.anni)) <= d.euro + 0.02, d.nome);
    for (const a of Object.keys(d.anni)) assert.ok(a >= "2022" && a <= "2026", `${d.nome}: ${a}`);
  }
});

test("assegni agli ex deputati: somma di tutti i tipi", () => {
  const x = assegniArs(ars);
  assert.equal(x.numero, 324);
  vicini(x.mensile, 1510105.1, "mensile", 0.05);
});
