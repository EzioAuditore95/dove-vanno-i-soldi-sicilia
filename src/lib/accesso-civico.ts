// Testo pronto di una richiesta di accesso civico generalizzato (art. 5, comma 2, D.Lgs. 33/2013)
// a partire dagli insights «da guardare» di un Comune. Il sito non invia nulla e non raccoglie dati.
// Funzioni pure: le usano il componente nel browser e i test.

/** Per ogni regola «da guardare», i documenti che permettono di capire. Si chiedono atti e dati, non opinioni. */
export const DOCUMENTI: Record<string, readonly string[]> = {
  dissesto: ["il piano di rilevazione della massa passiva e l'elenco dei debiti già pagati e ancora da pagare", "l'ultima relazione dell'organo straordinario di liquidazione"],
  riequilibrio: ["il piano di riequilibrio finanziario pluriennale in vigore", "le ultime relazioni semestrali dell'organo di revisione sull'attuazione del piano e le relative pronunce della Corte dei conti"],
  "rendiconto-assente": ["le delibere di approvazione degli ultimi due rendiconti, con gli allegati e i pareri dell'organo di revisione, oppure gli atti che indicano a che punto è l'approvazione"],
  deficitario: ["la tabella dei parametri di deficitarietà strutturale allegata all'ultimo rendiconto", "la relazione dell'organo di revisione sull'ultimo rendiconto"],
  disavanzo: ["la delibera di ripiano del disavanzo, con le quote previste per ogni anno", "la relazione dell'organo di revisione sull'ultimo rendiconto"],
  "disavanzo-cresce": ["i prospetti del risultato di amministrazione degli ultimi tre rendiconti", "la parte della relazione dell'organo di revisione che spiega come si è formato il disavanzo"],
  "tari-bassa": ["gli importi della TARI accertati, riscossi e ancora da riscuotere, anno per anno, negli ultimi cinque anni", "gli atti di affidamento o di avvio della riscossione coattiva della TARI"],
  "debiti-fuori-bilancio": ["le delibere del Consiglio comunale che hanno riconosciuto debiti fuori bilancio negli ultimi due anni, con importi e cause"],
  ritardo: ["gli indicatori trimestrali e annuali di tempestività dei pagamenti degli ultimi due anni", "l'ammontare complessivo dei debiti scaduti verso i fornitori e gli interessi di mora pagati nell'ultimo anno"],
  "differenziata-bassa": ["il piano economico finanziario del servizio rifiuti in vigore, con i costi di raccolta e di smaltimento", "i dati mensili della raccolta differenziata dell'ultimo anno"],
  "investimenti-bassi": ["il programma triennale dei lavori pubblici in vigore, con lo stato di ogni opera", "l'elenco delle opere finanziate e non ancora avviate o sospese"],
  dipendenza: ["gli importi accertati e riscossi di IMU, TARI e addizionale comunale IRPEF negli ultimi tre anni", "gli atti e i risultati del recupero dell'evasione negli ultimi tre anni"],
  anticipazioni: ["i giorni di utilizzo e l'importo massimo dell'anticipazione di tesoreria negli ultimi due anni", "gli interessi pagati al tesoriere negli ultimi due anni"],
  "senza-gara": ["l'elenco degli affidamenti senza bando da 40.000 euro in su dell'ultimo anno, con oggetto, impresa, importo e motivo della scelta", "gli atti con cui il Comune applica la rotazione degli affidamenti (art. 49 del D.Lgs. 36/2023)"],
  "primo-fornitore": ["l'elenco dei contratti in corso con l'impresa che ha gli importi aggiudicati più alti, con oggetto, importo e durata", "i verbali di gara con il numero delle offerte ricevute"],
  personale: ["la dotazione organica e il piano dei fabbisogni di personale in vigore", "il numero di cessazioni e di assunzioni degli ultimi tre anni, per area"],
  "immobili-vuoti": ["l'elenco degli immobili comunali non utilizzati, con superficie, stato e destinazione prevista", "il piano delle alienazioni e valorizzazioni immobiliari in vigore"],
  "pnrr-basso": ["l'elenco delle domande di finanziamento PNRR presentate dal Comune, con l'esito di ognuna"],
  "asili-assenti": ["il numero di posti di asilo nido e di servizi per la prima infanzia nel territorio comunale, con gestore e costo per il Comune", "gli atti con cui il Comune o il distretto socio-sanitario programma questi servizi"],
  soggiorno: ["l'elenco degli interventi finanziati con l'imposta di soggiorno negli ultimi due anni, con gli importi", "il regolamento comunale dell'imposta di soggiorno in vigore"],
};

export type VoceRichiesta = { regola: string; titolo: string; fonte: string };
export type Richiesta = { oggetto: string; testo: string; mailto: string };

const minuscola = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export function richiestaAccesso(comune: string, pec: string | null, voci: readonly VoceRichiesta[]): Richiesta {
  const oggetto = "Richiesta di accesso civico generalizzato (art. 5, comma 2, D.Lgs. 33/2013)";
  // Due insights possono chiedere lo stesso documento: si scrive una volta sola.
  const documenti = [...new Set(voci.flatMap((v) => DOCUMENTI[v.regola] ?? []))];
  const testo = [
    `Al Comune di ${comune}`,
    ...(pec ? [`PEC: ${pec}`] : []),
    "",
    `Oggetto: ${oggetto}`,
    "",
    "Il/La sottoscritto/a [nome e cognome], recapito [e-mail o PEC],",
    "",
    "premesso che dai dati pubblici ufficiali risulta quanto segue:",
    ...voci.map((v) => `- ${minuscola(v.titolo)}, fonte: ${v.fonte};`),
    "",
    "CHIEDE",
    "",
    "ai sensi dell'art. 5, comma 2, del D.Lgs. 14 marzo 2013, n. 33, copia digitale di:",
    ...documenti.map((d, i) => `${i + 1}. ${d}${i === documenti.length - 1 ? "." : ";"}`),
    "",
    "Se un documento è già pubblicato, basta l'indirizzo della pagina. La richiesta non va motivata (art. 5, comma 3) e la risposta è dovuta entro 30 giorni (art. 5, comma 6).",
    "",
    "[luogo e data]",
    "[firma]",
    "",
    "Allegato: copia di un documento d'identità (non serve con la firma digitale o dalla propria PEC).",
  ].join("\n");
  return { oggetto, testo, mailto: `mailto:${pec ?? ""}?subject=${encodeURIComponent(oggetto)}&body=${encodeURIComponent(testo)}` };
}
