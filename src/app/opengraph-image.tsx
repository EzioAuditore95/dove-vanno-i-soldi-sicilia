import { immagineSito } from "@/lib/immagine-sito";
import { NOME_SITO } from "@/lib/regione";

// L'anteprima che WhatsApp e i social mostrano accanto al link della home e delle pagine senza
// un'immagine propria. Le schede dei Comuni hanno la loro.
export const alt = `${NOME_SITO}: i Comuni dell'isola come bolle sulla mappa, grandi quanto i loro abitanti`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return immagineSito(size);
}
