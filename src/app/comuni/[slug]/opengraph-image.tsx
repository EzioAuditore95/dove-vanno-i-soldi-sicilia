import { comuneDaSlug } from "@/lib/dati";
import { immagineCartolina, ORIZZONTALE } from "@/lib/immagine-cartolina";

// L'anteprima che WhatsApp e i social mostrano accanto al link della scheda.
export const alt = "Cartolina con i numeri chiave del Comune";
export const size = ORIZZONTALE;
export const contentType = "image/png";
export const dynamicParams = true;
// Si disegna alla prima richiesta e poi resta in memoria: 782 immagini a ogni build costerebbero due minuti.
export const generateStaticParams = () => [];

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const c = comuneDaSlug((await params).slug);
  return c ? immagineCartolina(c, ORIZZONTALE) : new Response("Comune non trovato", { status: 404 });
}
