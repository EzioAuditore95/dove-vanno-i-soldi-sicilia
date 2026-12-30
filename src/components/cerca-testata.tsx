"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { CercaComune, type VoceComune } from "@/components/cerca-comune";

/**
 * Pulsante "Cerca Comune" nella testata di ogni pagina: apre la ricerca in un riquadro.
 * L'elenco dei nomi si scarica alla prima apertura, così le pagine non pesano di più.
 * <dialog> dà da solo fuoco, tasto Esc e ritorno del fuoco al pulsante.
 */
export function CercaTestata() {
  const path = usePathname();
  const riquadro = useRef<HTMLDialogElement>(null);
  const [comuni, setComuni] = useState<VoceComune[] | null>(null);
  const [errore, setErrore] = useState(false);
  const [aperture, setAperture] = useState(0);

  // Si chiude da solo quando si cambia pagina.
  useEffect(() => riquadro.current?.close(), [path]);
  // Il campo compare quando l'elenco è arrivato: il fuoco va messo allora.
  useEffect(() => {
    if (aperture && comuni) riquadro.current?.querySelector("input")?.focus();
  }, [aperture, comuni]);

  const apri = () => {
    riquadro.current?.showModal();
    setAperture((n) => n + 1);
    if (comuni) return;
    setErrore(false);
    fetch("/comuni.json")
      .then((r) => (r.ok ? (r.json() as Promise<VoceComune[]>) : Promise.reject(new Error(String(r.status)))))
      .then(setComuni)
      .catch(() => setErrore(true));
  };

  return (
    <>
      <button type="button" className="cerca-link" aria-haspopup="dialog" onClick={apri}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 5 5" />
        </svg>
        <span className="cerca-testo">Cerca Comune</span>
      </button>
      <dialog
        ref={riquadro}
        className="cerca-riquadro"
        aria-label="Cerca un Comune"
        onClick={(e) => {
          // Un clic sullo sfondo, o sul Comune della pagina già aperta, chiude il riquadro.
          if (e.target === riquadro.current || (e.target as Element).closest("a")) riquadro.current?.close();
        }}
      >
        <div className="cerca-dentro">
          <button type="button" className="cerca-chiudi" onClick={() => riquadro.current?.close()}>
            Chiudi
          </button>
          {comuni ? (
            <CercaComune key={aperture} comuni={comuni} />
          ) : (
            <p role="status">{errore ? "Non riesco a scaricare l'elenco dei Comuni. Chiudi e riapri la ricerca per riprovare." : "Sto caricando l'elenco dei Comuni…"}</p>
          )}
        </div>
      </dialog>
    </>
  );
}
