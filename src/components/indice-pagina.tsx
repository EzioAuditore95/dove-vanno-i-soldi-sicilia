"use client";

import { useEffect, useRef, useState } from "react";

type Voce = readonly [id: string, titolo: string];

/** Distanza dall'alto entro cui una sezione conta come quella in lettura: testata, indice e un po' d'aria. */
const SOGLIA = 160;

/**
 * "In questa pagina": i titoli delle sezioni di una pagina lunga, come link alle
 * loro ancore. Resta sotto la testata mentre si scorre e segna la sezione in lettura.
 * Le voci le passa la pagina, con le stesse condizioni con cui mostra le sezioni;
 * ogni id deve esistere (lo controlla `npm run controlla:sito`).
 */
export function IndicePagina({ voci }: { voci: readonly (Voce | false | null | undefined)[] }) {
  const presenti = voci.filter((v): v is Voce => Boolean(v));
  const chiave = presenti.map(([id]) => id).join(" ");
  const elenco = useRef<HTMLUListElement>(null);
  const [attiva, setAttiva] = useState<string | null>(null);

  useEffect(() => {
    const sezioni = chiave.split(" ").flatMap((id) => document.getElementById(id) ?? []);
    let attesa = 0;
    const controlla = () => {
      attesa = 0;
      setAttiva(sezioni.findLast((s) => s.getBoundingClientRect().top <= SOGLIA)?.id ?? null);
    };
    const suScorrimento = () => {
      attesa ||= requestAnimationFrame(controlla);
    };
    suScorrimento();
    window.addEventListener("scroll", suScorrimento, { passive: true });
    window.addEventListener("resize", suScorrimento);
    return () => {
      cancelAnimationFrame(attesa);
      window.removeEventListener("scroll", suScorrimento);
      window.removeEventListener("resize", suScorrimento);
    };
  }, [chiave]);

  // Sul telefono l'indice scorre di lato: la voce attiva resta in vista.
  useEffect(() => {
    const ul = elenco.current;
    const li = ul?.querySelector<HTMLElement>("[aria-current]")?.parentElement;
    if (!ul) return;
    ul.scrollTo({ left: li ? li.offsetLeft - (ul.clientWidth - li.offsetWidth) / 2 : 0 });
  }, [attiva]);

  if (presenti.length < 2) return null;
  return (
    <nav className="indice-pagina" aria-label="In questa pagina">
      <ul ref={elenco}>
        {presenti.map(([id, titolo]) => (
          <li key={id}>
            <a href={`#${id}`} aria-current={attiva === id ? "location" : undefined}>
              {titolo}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
