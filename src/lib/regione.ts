// La Regione scelta in scripts/regione.config.json, l'indirizzo e il nome del sito.
import config from "../../scripts/regione.config.json";

export const REGIONE = config.regione;
export const NOME_SITO = `Dove vanno i soldi ${REGIONE.deiAbitanti}`;
export const REPOSITORY: string | null = config.sito.repository;
const produzione = (config.sito.dominio as string | null) ?? process.env.VERCEL_PROJECT_PRODUCTION_URL ?? null;
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? (process.env.NODE_ENV === "production" && produzione ? `https://${produzione}` : "http://localhost:3000")
).replace(/\/$/, "");
export const PAGINE = ["/", "/regione", "/comuni", "/mappa", "/cosa-emerge", "/scenari", "/fonti", "/dati", "/feedback"] as const;
