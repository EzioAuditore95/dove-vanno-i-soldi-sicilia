"use client";

import { useState } from "react";
import { richiestaAccesso, type VoceRichiesta } from "@/lib/accesso-civico";

/** Si scelgono gli insights, il testo si compone da sé: si copia o si apre nella posta. Il sito non invia nulla. */
export function RichiestaAccesso({ comune, pec, voci }: { comune: string; pec: string | null; voci: VoceRichiesta[] }) {
  const [scelte, setScelte] = useState<string[]>([voci[0].regola]);
  const [esito, setEsito] = useState("");
  const richiesta = richiestaAccesso(comune, pec, voci.filter((v) => scelte.includes(v.regola)));
  const vuota = scelte.length === 0;
  return (
    <div className="panel richiesta">
      <fieldset>
        <legend>Di che cosa vuoi chiedere?</legend>
        {voci.map((v) => (
          <label key={v.regola}>
            <input
              type="checkbox"
              checked={scelte.includes(v.regola)}
              onChange={(e) => {
                setScelte(e.target.checked ? [...scelte, v.regola] : scelte.filter((r) => r !== v.regola));
                setEsito("");
              }}
            />
            <span>{v.titolo}</span>
          </label>
        ))}
      </fieldset>
      {vuota ? (
        <p>Scegli almeno un punto per preparare il testo.</p>
      ) : (
        <>
          <textarea readOnly value={richiesta.testo} rows={16} aria-label="Testo della richiesta di accesso civico" />
          <div className="azioni">
            <button
              type="button"
              className="btn btn-primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(richiesta.testo);
                  setEsito("Testo copiato.");
                } catch {
                  setEsito("Copia non riuscita: seleziona il testo e copialo a mano.");
                }
              }}
            >
              Copia il testo
            </button>
            <a href={richiesta.mailto}>Apri nella tua posta</a>
          </div>
        </>
      )}
      <p role="status" className="note">{esito}</p>
    </div>
  );
}
