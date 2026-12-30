import { comuni } from "@/lib/dati";

export const dynamic = "force-static";

/** Nomi dei Comuni per la ricerca nella testata: si scaricano solo quando qualcuno la apre. */
export function GET() {
  return Response.json(comuni.map(({ slug, nome, provincia, abitanti }) => ({ slug, nome, provincia, abitanti })));
}
