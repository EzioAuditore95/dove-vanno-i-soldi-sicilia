"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

type Voce = readonly [href: string, label: string];
type Gruppo = { titolo: string; voci: readonly Voce[] };

/** Voci sempre in vista. */
const PRINCIPALI: readonly Voce[] = [
  ["/", "Inizio"],
  ["/regione", "La Regione"],
  ["/comuni", "I Comuni"],
  ["/mappa", "Mappa"],
  ["/cosa-emerge", "Cosa emerge"],
  ["/scenari", "E se…?"],
];

/** Voci raccolte in gruppi: a tendina sul computer, con il titolo del gruppo sul telefono. */
const GRUPPI: readonly Gruppo[] = [
  {
    titolo: "Info",
    voci: [
      ["/fonti", "Fonti e metodo"],
      ["/dati", "Scarica i dati"],
      ["/feedback", "Scrivici"],
    ],
  },
];

/**
 * Menu. Sul computer: le voci in linea e un gruppo a tendina (pulsante con aria-expanded).
 * Sul telefono: pulsante "Menu" che apre tutte le voci.
 */
export function Nav() {
  const path = usePathname();
  const id = useId();
  const nav = useRef<HTMLElement>(null);
  const [aperto, setAperto] = useState(false);
  const [tendina, setTendina] = useState<string | null>(null);

  // Si chiude da solo quando si cambia pagina.
  const [pathPrecedente, setPathPrecedente] = useState(path);
  if (path !== pathPrecedente) {
    setPathPrecedente(path);
    setAperto(false);
    setTendina(null);
  }

  // Esc chiude tutto; un clic fuori dal menu chiude la tendina.
  useEffect(() => {
    if (!aperto && !tendina) return;
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAperto(false);
        setTendina(null);
      }
    };
    const fuori = (e: PointerEvent) => {
      if (nav.current && !nav.current.contains(e.target as Node)) setTendina(null);
    };
    window.addEventListener("keydown", esc);
    window.addEventListener("pointerdown", fuori);
    return () => {
      window.removeEventListener("keydown", esc);
      window.removeEventListener("pointerdown", fuori);
    };
  }, [aperto, tendina]);

  const attivo = (href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

  return (
    <>
      <button type="button" className="menu-button" aria-expanded={aperto} aria-controls={id} onClick={() => setAperto((v) => !v)}>
        <span className="menu-icon" aria-hidden="true">
          <i />
        </span>
        <span className="menu-label">Menu</span>
      </button>
      <nav ref={nav} id={id} className={`nav${aperto ? " open" : ""}`} aria-label="Sezioni">
        {PRINCIPALI.map(([href, label]) => (
          <Link key={href} href={href} aria-current={attivo(href) ? "page" : undefined}>
            {label}
          </Link>
        ))}
        {GRUPPI.map((g) => {
          const idGruppo = `${id}-${g.titolo.replace(/\W+/g, "-")}`;
          const dentro = g.voci.some(([href]) => attivo(href));
          const espanso = tendina === g.titolo;
          return (
            <div key={g.titolo} className="nav-gruppo">
              <button
                type="button"
                className={`nav-tendina${dentro ? " dentro" : ""}`}
                aria-expanded={espanso}
                aria-controls={idGruppo}
                onClick={() => setTendina(espanso ? null : g.titolo)}
              >
                {g.titolo}
                <span className="nav-freccia" aria-hidden="true" />
              </button>
              <span className="nav-titolo" aria-hidden="true">
                {g.titolo}
              </span>
              <ul id={idGruppo} className={`nav-sotto${espanso ? " aperta" : ""}`} aria-label={g.titolo}>
                {g.voci.map(([href, label]) => (
                  <li key={href}>
                    <Link href={href} aria-current={attivo(href) ? "page" : undefined}>
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </nav>
    </>
  );
}
