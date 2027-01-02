// L'articolo italiano davanti alle percentuali.
import assert from "node:assert/strict";
import { test } from "node:test";
import { articolo, percentuale } from "../src/lib/format.ts";

test("il 40%, l'8%, l'11%, l'83,5%, lo 0%", () => {
  const frase = (n, d) => articolo("il", percentuale(n, d)) + percentuale(n, d);
  assert.equal(frase(40), "il 40%");
  assert.equal(frase(8), "l'8%");
  assert.equal(frase(11), "l'11%");
  assert.equal(frase(83.5, 1), "l'83,5%");
  assert.equal(frase(0.2), "lo 0%");
  assert.equal(frase(18), "il 18%");
  assert.equal(articolo("al", "8,5%"), "all'");
});

test("al plurale: «con gli 8 Comuni», «con i 60 Comuni»", () => {
  const frase = (n) => articolo("con i", String(n)) + n;
  assert.equal(frase(8), "con gli 8");
  assert.equal(frase(11), "con gli 11");
  assert.equal(frase(80), "con gli 80");
  assert.equal(frase(60), "con i 60");
});
