# Dove vanno i soldi dei siciliani

Sito civico (Next.js) sulla Regione Siciliana e i suoi 391 Comuni. Leggi anche `AGENTS.md` e `README.md`.

- Codice, commenti, commit e testi sono in italiano. Rispondi in italiano.
- Ogni numero mostrato ha fonte, periodo e limiti: `src/lib/fonti.ts` e `src/components/fonte.tsx`.
- Un dato insolito non è un'accusa: gli insights nascono solo dalle regole a soglia fissa in `src/lib/insights.ts`, uguali per tutti i Comuni, e quelli «da guardare» hanno la domanda da fare.
- I file in `src/data/` sono generati dagli script: non modificarli a mano, rilancia `npm run dati:aggiorna`.
- Un dato assente resta assente (`null`), mai zero. L'anno in corso non si confronta con un anno intero.
- Non sommare i pagamenti di enti diversi: gli stessi soldi passano dalla Regione ai Comuni.
- Prima di una modifica proposta: `npm test`, `typecheck`, `lint`, `build` e `controlla:sito` con il sito avviato.
- Si lavora su branch e si unisce in `main` con pull request. Fine riga LF.
