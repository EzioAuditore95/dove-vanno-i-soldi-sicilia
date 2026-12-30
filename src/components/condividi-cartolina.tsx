"use client";

import { useRef, useState, useSyncExternalStore } from "react";

const mai = () => () => {};
/** Il browser sa passare un'immagine alle altre app (quasi tutti i telefoni). */
const condivideFile = () => typeof navigator.canShare === "function" && navigator.canShare({ files: [new File([""], "prova.png", { type: "image/png" })] });

export function CondividiCartolina({ nome, immagine, file, link }: { nome: string; immagine: string; file: string; link: string }) {
  const puoCondividere = useSyncExternalStore(mai, condivideFile, () => false);
  const pronta = useRef<File | null>(null);
  const [esito, setEsito] = useState("");
  const testo = `${nome}: dove vanno i soldi`;

  async function condividi() {
    try {
      if (!pronta.current) {
        const r = await fetch(immagine);
        if (!r.ok) throw new Error(`risposta ${r.status}`);
        pronta.current = new File([await r.blob()], file, { type: "image/png" });
      }
      await navigator.share({ files: [pronta.current], text: `${testo}\n${link}` });
      setEsito("");
    } catch (e) {
      const errore = e instanceof Error ? e.name : "";
      if (errore === "AbortError") return; // la persona ha chiuso il pannello
      // Se l'immagine arriva tardi, il telefono chiede un nuovo tocco prima di aprire il pannello.
      setEsito(errore === "NotAllowedError" ? "L'immagine è pronta: tocca di nuovo «Condividi»." : "Condivisione non riuscita: scarica l'immagine e inviala a mano.");
    }
  }
  async function copia() {
    try {
      await navigator.clipboard.writeText(link);
      setEsito("Link copiato.");
    } catch {
      setEsito(`Copia non riuscita. Il link è ${link}`);
    }
  }
  return (
    <>
      <div className="share">
        {puoCondividere && <button type="button" onClick={condividi}>Condividi</button>}
        <a className="button" href={immagine} download={file}>Scarica l&apos;immagine</a>
        <a className="button" href={`https://wa.me/?text=${encodeURIComponent(`${testo}\n${link}`)}`} target="_blank" rel="noopener noreferrer">Manda il link su WhatsApp</a>
        <button type="button" onClick={copia}>Copia il link</button>
      </div>
      <p role="status" className="note">{esito}</p>
    </>
  );
}
