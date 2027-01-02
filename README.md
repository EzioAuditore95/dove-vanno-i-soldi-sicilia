# Dove vanno i soldi dei siciliani

Sito civico che mostra come spendono la Regione Siciliana e tutti i 391 Comuni dell'isola, con dati ufficiali, fonti e limiti di ogni numero. Per ogni Comune c'è una scheda con entrate, uscite, appalti, PNRR, personale, confronto con i Comuni della stessa dimensione e insights: che cosa guardare e che cosa chiedere.

Non è un sito della Regione né di un Comune. Nasce da [Dove vanno i soldi dei caltagironesi](https://github.com/EzioAuditore95/dove-vanno-i-soldi-caltagirone).

## Avvio

```bash
npm ci          # Node >= 22.19
npm run dev     # http://localhost:3000
```

## Pagine

| Pagina | Contenuto |
| --- | --- |
| `/` | Ricerca del Comune, numeri regionali, confronto tra province |
| `/regione` | Incassi e pagamenti della Regione, aziende sanitarie, Città metropolitane, Liberi consorzi |
| `/comuni` | Elenco con ricerca, filtri e ordinamento |
| `/comuni/[nome]` | Scheda del Comune |
| `/mappa` | Mappa per indicatore e confronto tra due Comuni |
| `/cosa-emerge` | Le regole degli insights, con soglie e Comuni in cui scattano |
| `/scenari` | «E se…?»: quattro scenari di risanamento con le stesse regole per tutti; le leve si muovono in ogni scheda |
| `/fonti`, `/dati` | Fonti e metodo; CSV da scaricare |
| `/feedback` | «Scrivici»: il messaggio diventa una issue pubblica su GitHub (per attivarlo: `docs/feedback.md`) |

## Dati

I dati vengono dal progetto nazionale [DoveVannoINostriSoldi](https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi), che raccoglie e verifica SIOPE, Corte dei conti, ANAC, Italia Domani, ISPRA, MEF, Ragioneria dello Stato e ISTAT.

```bash
npm run dati:aggiorna   # riscarica ed estrae tutto in src/data/
```

Quattro fonti si leggono direttamente: i rendiconti dei Comuni da OpenBDAP (`npm run dati:rendiconti`), le PEC dei Comuni dall'Indice PA (`npm run dati:recapiti`), nascite, arrivi, partenze ed età da ISTAT (`npm run dati:popolazione`) e gli incassi della Regione da SIOPE (`npm run dati:entrate`). Stanno fuori da `dati:aggiorna` perché a volte non rispondono.

I costi dell'Assemblea Regionale (sezione «ARS» di `/regione`) vengono da PDF dell'ARS, in parte scansioni. I numeri si trascrivono in `scripts/ars/`, poi `npm run dati:ars` rifà le somme e crea `src/data/ars.json`. Da aggiornare quando escono il rendiconto (di solito in estate) e gli elenchi di missioni e vitalizi.

Il workflow `aggiorna-dati` lo fa ogni lunedì e salva solo se i numeri cambiano.

Limiti noti: mancano le aziende ospedaliere; una parte dei Comuni non ha trasmesso i rendiconti a OpenBDAP; il 2026 non è un anno chiuso; il valore degli appalti aggiudicati della fonte ANAC contiene errori evidenti e non è usato.

## Insights

Regole e soglie sono in `src/lib/insights.ts`: fisse, uguali per tutti, confrontate con i Comuni siciliani della stessa fascia di abitanti. Un dato insolito non è un'accusa.

Il racconto a scorrimento della home (una bolla per Comune) sta in `src/lib/racconto.ts`: posizioni e numeri delle frasi si ricalcolano dai dati a ogni build. Le «100 monete» delle schede sono in `src/lib/rendiconti.ts`.

Dagli insights «da guardare» ogni scheda prepara il testo di una richiesta di accesso civico: i documenti da chiedere per ogni regola sono in `src/lib/accesso-civico.ts`. Il sito non invia e non conserva nulla.

## Cartolina

Ogni scheda ha un'immagine da condividere (`/comuni/[nome]/cartolina.png`) e un'anteprima per i link (`opengraph-image`). I numeri sono i primi quattro disponibili di un elenco fisso, uguale per tutti: `src/lib/cartolina.ts`. Una TARI incassata per meno del 5% entro l'anno non si mostra: può dipendere da bollette partite l'anno dopo, e l'immagine non ha spazio per spiegarlo. Il disegno è in `src/lib/immagine-cartolina.tsx`, con i caratteri in `assets/caratteri/` (licenza OFL). Le immagini si creano alla prima richiesta, non durante la build.

La home e le pagine senza un'immagine propria usano l'anteprima di `src/lib/immagine-sito.tsx`. `controlla:sito` si ferma se a una pagina manca.

## Servizi e popolazione

La spesa per servizio (mensa, asili, autobus, turismo…) viene dai programmi di bilancio dei rendiconti: l'elenco sta in `PROGRAMMI` di `scripts/estrai-rendiconti.py` e, con i nomi semplici, in `src/lib/servizi.ts`. Un servizio senza spesa si scrive «nessuna spesa registrata», mai «assente».

Arrivi e partenze sono in `src/lib/popolazione.ts`. Le regole usano solo gli scambi con gli altri Comuni: l'estero, nei paesi piccoli, è gonfiato in tutte e due le direzioni.

## Scenari

Le schede hanno un simulatore: quota di TARI e IMU incassata entro l'anno e spesa per gli uffici, con l'effetto stimato sul disavanzo. Calcoli, limiti delle leve e scenari pronti sono in `src/lib/scenari.ts`; il metodo è spiegato in `/scenari#metodo`. Sono ipotesi, non previsioni, e il testo deve sempre dirlo.

## Controlli

```bash
npm test && npm run typecheck && npm run lint && npm run build
npm start                  # in un'altra finestra
npm run controlla:sito     # link, console, accessibilità, telefono (TUTTE=1 per tutte le schede)
```

## Pubblicazione

Su Vercel basta importare il repository. Il dominio e l'indirizzo pubblico del codice si scrivono in `scripts/regione.config.json`.

## Licenza

Codice: GNU AGPL v3 o successiva. Dati: licenze dei singoli enti, elencate in `/fonti`.
