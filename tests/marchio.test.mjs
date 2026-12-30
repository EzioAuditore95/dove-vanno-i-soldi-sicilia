// L'icona della scheda del browser e il segno nella testata sono lo stesso disegno, con i colori della palette.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const leggi = (f) => readFileSync(new URL(`../src/${f}`, import.meta.url), "utf8");
const icona = leggi("app/icon.svg");
const marchio = leggi("components/marchio.tsx");
const css = leggi("app/globals.css");
const variabile = (nome) => css.match(new RegExp(`--${nome}: (#[0-9a-f]{6})`))[1];

test("icona e marchio hanno lo stesso disegno", () => {
  const gamba = icona.match(/<path d="([^"]+)"/)[1];
  assert.ok(marchio.includes(gamba));
  for (const [t] of icona.matchAll(/transform="[^"]+"/g)) assert.ok(marchio.includes(t), t);
});

test("icona, marchio e barra del browser usano i colori della palette", () => {
  const attesi = [variabile("accent"), variabile("brand")].sort();
  for (const f of [icona, marchio]) assert.deepEqual([...new Set(f.match(/#[0-9a-f]{6}/g))].sort(), attesi);
  assert.ok(leggi("app/layout.tsx").includes(`themeColor: "${variabile("brand")}"`));
});
