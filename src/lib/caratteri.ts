// I caratteri delle immagini da condividere, letti una volta sola.
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const carattere = (file: string) => readFile(join(process.cwd(), "assets/caratteri", file));
export const caratteri = Promise.all([
  carattere("barlow-latin-500-normal.woff").then((data) => ({ name: "Barlow", data, weight: 500 as const, style: "normal" as const })),
  carattere("barlow-latin-700-normal.woff").then((data) => ({ name: "Barlow", data, weight: 700 as const, style: "normal" as const })),
  carattere("barlow-condensed-latin-800-normal.woff").then((data) => ({ name: "Barlow Condensed", data, weight: 800 as const, style: "normal" as const })),
]);
