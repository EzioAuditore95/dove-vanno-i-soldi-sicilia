"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useId, useMemo, useState } from "react";
import { numero } from "@/lib/format";
import { normalizza } from "@/lib/tabella";

export type VoceComune = { slug: string; nome: string; provincia: string; abitanti: number };

/** Ricerca del Comune per nome: chi inizia con le lettere scritte viene prima, poi il più grande. */
export function CercaComune({ comuni, etichetta = "Cerca il tuo Comune", sezione }: { comuni: VoceComune[]; etichetta?: string; /** Sezione della scheda da aprire. */ sezione?: string }) {
  const indirizzo = (slug: string) => `/comuni/${slug}${sezione ? `#${sezione}` : ""}`;
  const id = useId();
  const router = useRouter();
  const [q, setQ] = useState("");
  const cercati = useMemo(() => comuni.map((c) => ({ ...c, chiave: normalizza(c.nome) })), [comuni]);
  const testo = normalizza(q);
  const trovati = testo
    ? cercati
        .filter((c) => c.chiave.includes(testo))
        .sort((a, b) => Number(b.chiave === testo) - Number(a.chiave === testo) || Number(b.chiave.startsWith(testo)) - Number(a.chiave.startsWith(testo)) || b.abitanti - a.abitanti)
        .slice(0, 6)
    : [];
  return (
    <form
      className="cerca-comune"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (trovati[0]) router.push(indirizzo(trovati[0].slug));
      }}
    >
      <label htmlFor={id}>{etichetta}</label>
      <input id={id} className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Per esempio: Modica" autoComplete="off" />
      {testo && (
        <ul className="suggerimenti" aria-label="Comuni trovati">
          {trovati.map((c) => (
            <li key={c.slug}>
              <Link href={indirizzo(c.slug)} prefetch={false}>
                <strong>{c.nome}</strong>
                <small>
                  {c.provincia} · {numero(c.abitanti)} abitanti
                </small>
              </Link>
            </li>
          ))}
          {trovati.length === 0 && (
            <li>
              <span>Nessun Comune con questo nome.</span>
            </li>
          )}
        </ul>
      )}
    </form>
  );
}
