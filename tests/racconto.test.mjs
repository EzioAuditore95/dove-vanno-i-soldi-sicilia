// Il racconto in home: ogni Comune ha una bolla, al posto giusto e senza coprire le altre.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { ALTEZZA, centro, LARGHEZZA } from "../src/lib/bolle.ts";
import { creaRacconto, PASSI, scalaDi } from "../src/lib/racconto.ts";

const leggi = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const { comuni } = leggi("comuni");
const { bolle, scene, numeri } = creaRacconto(comuni, leggi("rendiconti"), leggi("confini"));

test("una bolla per Comune, dentro il disegno e senza sovrapposizioni, in ogni passo", () => {
  assert.equal(bolle.length, comuni.length);
  PASSI.slice(0, 5).forEach((passo, v) => {
    const c = bolle.map((b) => ({ nome: b.nome, x: b.p[2 * v], y: b.p[2 * v + 1], r: b.r * scalaDi(passo) }));
    c.forEach((a, i) => {
      assert.ok(a.x - a.r >= 0 && a.x + a.r <= LARGHEZZA && a.y - a.r >= 0 && a.y + a.r <= ALTEZZA, `${passo}: ${a.nome} esce dal disegno`);
      for (const b of c.slice(0, i)) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r - 0.5, `${passo}: ${a.nome} copre ${b.nome}`);
    });
  });
});

test("lungo gli assi la posizione è il valore, e chi non ha il dato sta sotto l'asse", () => {
  for (const [passo, campo, v] of [["tari", "tari", 3], ["disavanzo", "disavanzo", 4]]) {
    const { tacche, y } = scene[passo].asse;
    const tetto = Number(tacche.at(-1).testo.replace(/[.%]/g, ""));
    for (const b of bolle) {
      if (b[campo] === null) assert.ok(b.p[2 * v + 1] > y, `${passo}: ${b.nome} senza dato è sull'asse`);
      else if (passo === "tari" || b[campo] > 0) assert.ok(Math.abs(tacche[0].x + ((tacche.at(-1).x - tacche[0].x) * b[campo]) / tetto - b.p[2 * v]) < 1, `${passo}: ${b.nome}`);
    }
  }
});

test("i numeri dei testi tornano con le bolle", () => {
  assert.equal(numeri.crisi.comuni, bolle.filter((b) => b.stato > 0).length);
  assert.equal(numeri.rendiconti.con + numeri.rendiconti.senza, comuni.length);
  assert.equal(numeri.disavanzo.comuni, bolle.filter((b) => b.disavanzo > 0).length);
  assert.ok(numeri.tari.su100 > 0 && numeri.tari.su100 < 100);
});

test("il centro di un confine con lati relativi", () => {
  assert.deepEqual(centro("M10 10l10 0 0 20-10 0z"), [15, 20]);
});
