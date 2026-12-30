import { toCsv } from "@/lib/csv";
import { comuniMappa, indicatori, nomeProvincia } from "@/lib/dati";
import { STATI } from "@/lib/mappa";

export const dynamic = "force-static";

export function GET() {
  const csv = toCsv({
    colonne: ["Codice ISTAT", "Comune", "Provincia", "Abitanti", ...indicatori.map((i) => `${i.nome} (${i.anno})`)],
    righe: comuniMappa.map((c) => [
      c.istat, c.nome, nomeProvincia(c.provincia), c.abitanti,
      ...indicatori.map((i) => { const x = c.valori[i.id]; return i.unita === "stato" && x !== null ? STATI[x] : x; }),
    ]),
  });
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="comuni.csv"' } });
}
