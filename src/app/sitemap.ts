import type { MetadataRoute } from "next";
import { comuni, ultimoAggiornamento } from "@/lib/dati";
import { PAGINE, SITE_URL } from "@/lib/regione";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(ultimoAggiornamento);
  return [...PAGINE.map((p) => (p === "/" ? "" : p)), ...comuni.map((c) => `/comuni/${c.slug}`)].map((p) => ({ url: `${SITE_URL}${p}`, lastModified }));
}
