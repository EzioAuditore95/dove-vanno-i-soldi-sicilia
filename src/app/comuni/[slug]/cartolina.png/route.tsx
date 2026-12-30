import { comuneDaSlug } from "@/lib/dati";
import { immagineCartolina, VERTICALE } from "@/lib/immagine-cartolina";

export const dynamic = "force-static";
export const dynamicParams = true;
// Si disegna alla prima richiesta e poi resta in memoria: 782 immagini a ogni build costerebbero due minuti.
export const generateStaticParams = () => [];

/** La cartolina verticale da scaricare e condividere. */
export async function GET(_: Request, { params }: RouteContext<"/comuni/[slug]/cartolina.png">) {
  const c = comuneDaSlug((await params).slug);
  return c ? immagineCartolina(c, VERTICALE) : new Response("Comune non trovato", { status: 404 });
}
