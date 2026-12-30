#!/usr/bin/env node
// Dopo un'estrazione, rimette com'erano i file in cui sono cambiati solo la data di
// estrazione e la versione della fonte: così si pubblica solo quando cambiano i numeri.
// Scrive "si" o "no" sull'uscita standard.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const git = (...a) => execFileSync("git", a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const contenuto = (testo) => JSON.stringify({ ...JSON.parse(testo), generato: null, estratto: null });

let cambiati = false;
for (const f of git("diff", "--name-only", "--", "src/data").split("\n").filter(Boolean)) {
  if (contenuto(git("show", `HEAD:${f}`)) === contenuto(readFileSync(f, "utf8"))) git("checkout", "--", f);
  else cambiati = true;
}
console.log(cambiati ? "si" : "no");
