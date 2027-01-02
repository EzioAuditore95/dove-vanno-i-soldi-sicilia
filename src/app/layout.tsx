import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed, IBM_Plex_Mono } from "next/font/google";
import Link from "next/link";
import { CercaTestata } from "@/components/cerca-testata";
import { LinkFeedback } from "@/components/link-feedback";
import { LogoGitHub } from "@/components/logo-github";
import { Marchio } from "@/components/marchio";
import { Nav } from "@/components/nav";
import { Statistiche } from "@/components/statistiche";
import { TornaSu } from "@/components/torna-su";
import { NOME_SITO, REGIONE, REPOSITORY, SITE_URL } from "@/lib/regione";
import "./globals.css";

const barlow = Barlow({ variable: "--font-barlow", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const barlowCondensed = Barlow_Condensed({ variable: "--font-barlow-condensed", subsets: ["latin"], weight: ["600", "700", "800"] });
const plexMono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: { locale: "it_IT", siteName: NOME_SITO, type: "website" },
  title: { default: NOME_SITO, template: `%s · ${NOME_SITO}` },
  description: "Come spendono la Regione Siciliana e tutti i 391 Comuni dell'isola: dati ufficiali, ogni numero con fonte e data.",
};
export const viewport: Viewport = { themeColor: "#b01c10" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${barlow.variable} ${barlowCondensed.variable} ${plexMono.variable}`}>
      <body>
        <a className="skip" href="#contenuto">
          Vai al contenuto
        </a>
        <p className="avviso-non-ufficiale">
          <strong>Sito non ufficiale</strong>
          <span className="avviso-lungo">: non è il sito della {REGIONE.ente} né di un Comune. Progetto civico indipendente su dati pubblici.</span>
          <span className="avviso-corto"> ·</span> <Link href="/fonti">Fonti e metodo</Link>
        </p>
        <header className="site-header">
          <div className="wrap">
            <Link className="brand" href="/">
              <Marchio className="brand-mark" />
              <span className="brand-text">
                <strong>Dove vanno i soldi</strong>
                <span className="brand-sub">{REGIONE.deiAbitanti}</span>
              </span>
              <span className="sr-only">: pagina iniziale</span>
            </Link>
            <CercaTestata />
            <Nav />
          </div>
        </header>
        <main id="contenuto" tabIndex={-1}>
          {children}
        </main>
        <TornaSu />
        <footer className="site-footer">
          <div className="wrap">
            <div className="footer-testa">
              <p className="footer-brand">{NOME_SITO}</p>
              {REPOSITORY && (
                <a className="footer-github" href={REPOSITORY} title="Codice del sito su GitHub">
                  <LogoGitHub />
                  <span className="sr-only">Codice del sito su GitHub</span>
                </a>
              )}
            </div>
            <p>
              Hai trovato un dato che non torna o hai un&apos;idea per il sito? <LinkFeedback />: non serve registrarsi.
            </p>
            <p>Progetto civico indipendente. Un dato insolito dice dove guardare; per accertare sprechi o illeciti servono gli atti.</p>
            <p>
              Nasce da <a href="https://dovevannoisoldideicaltagironesi.it">Dove vanno i soldi dei caltagironesi</a> e usa i dati già verificati da{" "}
              <a href="https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi">DoveVannoINostriSoldi</a>. Codice con licenza{" "}
              <a href="https://www.gnu.org/licenses/agpl-3.0.html">GNU AGPL v3</a>; per i dati valgono le licenze dei singoli enti.
            </p>
          </div>
        </footer>
        {process.env.VERCEL === "1" && <Statistiche />}
      </body>
    </html>
  );
}
