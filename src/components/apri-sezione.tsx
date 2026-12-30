"use client";

import { useEffect } from "react";

/** Apre il riquadro richiudibile indicato dall'indirizzo (#id): il browser da solo ci arriva ma lo lascia chiuso. */
export function ApriSezione() {
  useEffect(() => {
    const apri = () => {
      const e = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (e instanceof HTMLDetailsElement) {
        e.open = true;
        e.scrollIntoView();
      }
    };
    apri();
    window.addEventListener("hashchange", apri);
    return () => window.removeEventListener("hashchange", apri);
  }, []);
  return null;
}
