// Le fonti ufficiali, una sola volta: pagina /fonti e riquadri «Fonte» sotto ogni dato.
export type Fonte = { nome: string; ente: string; url: string; licenza: string; periodo: string; limiti: string[] };

export const FONTI = {
  siope: {
    nome: "Incassi e pagamenti di cassa", ente: "SIOPE, Banca d'Italia e Ragioneria Generale dello Stato", url: "https://www.siope.it/Siope/", licenza: "IODL 2.0 / CC BY",
    periodo: "2024 e 2025 interi; 2026 fino ai dati pubblicati il 19 dicembre",
    limiti: [
      "Sono movimenti di cassa: soldi entrati o usciti nell'anno, anche se riferiti ad anni precedenti.",
      "Le partite di giro sono soldi che l'ente incassa e gira ad altri: non sono spesa e qui restano a parte.",
      "Una parte dei movimenti può essere ancora da regolarizzare: finché il tesoriere non li attribuisce a una voce, quella voce risulta più bassa.",
    ],
  },
  regione: {
    nome: "Pagamenti della Regione e degli altri enti", ente: "SIOPE, Banca d'Italia e Ragioneria Generale dello Stato", url: "https://www.siope.it/Siope/", licenza: "IODL 2.0 / CC BY",
    periodo: "2024 e 2025 interi; 2026 fino a settembre",
    limiti: [
      "I soldi passano da un ente all'altro: i pagamenti della Regione ai Comuni diventano poi spesa dei Comuni. Per questo i totali di enti diversi non si sommano.",
      "Il conto della sanità della Regione è separato: qui si vede quanto ci viene trasferito, non come viene speso.",
    ],
  },
  entrateRegione: {
    nome: "Incassi della Regione", ente: "SIOPE, Banca d'Italia e Ragioneria Generale dello Stato", url: "https://www.siope.it/Siope/", licenza: "IODL 2.0 / CC BY",
    periodo: "2024 e 2025 interi",
    limiti: [
      "Il 2026 non è mostrato: l'anno non è chiuso e nel conto ordinario non compare più il giro di circa 6,9 miliardi con il conto della sanità, mentre le imposte sono circa il doppio. Il totale non si può confrontare con gli anni prima.",
      "I tributi si dividono tra il conto ordinario e quello della sanità in quote che cambiano ogni anno: un aumento o un calo delle imposte qui può dipendere da questo.",
      "Sono soldi entrati nell'anno, anche se riferiti ad anni precedenti. Partite di giro, anticipi di cassa e somme da regolarizzare restano fuori.",
      "La differenza tra incassi e pagamenti di un anno non è un avanzo né un disavanzo: quelli li stabilisce il rendiconto della Regione.",
    ],
  },
  ars: {
    nome: "Costi dell'Assemblea Regionale Siciliana", ente: "Assemblea Regionale Siciliana, Amministrazione trasparente", url: "https://www.ars.sicilia.it/amministrazione-trasparente/xviii/bilanci-interni-e-rendiconti-dellassemblea-regionale-siciliana", licenza: "nessuna licenza indicata: uso con citazione della fonte",
    periodo: "rendiconti 2023-2025, gruppi 2025, vitalizi a dicembre 2025, missioni da novembre 2022 a settembre 2026",
    limiti: [
      "L'ARS pubblica PDF, in parte scansioni: i numeri sono trascritti a mano e le somme ricontrollate con i totali dei documenti.",
      "Le spese sono quelle impegnate, cioè decise nell'anno. «Pensioni e altri servizi generali» è in gran parte pensioni di ex dipendenti ed ex deputati: lo si ricava dal rendiconto 2018, perché gli ultimi non lo scrivono.",
      "I vitalizi sono totali del mese, al netto del taglio della legge regionale 19/2019. Gli assegni sospesi non ci sono.",
      "Nelle missioni, due date scritte male nel documento sono state corrette dal contesto. Restano fuori 850 euro di trasferte pagate con i fondi di rappresentanza.",
    ],
  },
  rendiconti: {
    nome: "Rendiconti dei Comuni", ente: "MEF, Ragioneria Generale dello Stato (OpenBDAP)", url: "https://openbdap.rgs.mef.gov.it/", licenza: "nessuna licenza indicata accanto ai file: uso con citazione della fonte",
    periodo: "rendiconti dal 2023 al 2025; per ogni Comune si usa il più recente tra 2024 e 2025",
    limiti: [
      "Manca chi non ha trasmesso il rendiconto, spesso chi è in dissesto. I confronti si fanno solo tra chi c'è, nello stesso anno.",
      "La quota incassata conta i soldi arrivati entro il 31 dicembre: una parte del resto arriva dopo. Chi registra solo quello che incassa risulta vicino al 100%.",
      "La spesa per settore è quella impegnata, cioè decisa e vincolata nell'anno: non coincide con i pagamenti di cassa SIOPE.",
      "La spesa di un servizio è quella scritta nel suo programma di bilancio. Se manca, il servizio può essere pagato da un'unione di Comuni, dal distretto o da un altro ente, oppure registrato sotto un'altra voce.",
      "Il disavanzo può comprendere le anticipazioni di liquidità ricevute dallo Stato per pagare i vecchi debiti, che si restituiscono in molti anni.",
    ],
  },
  ritardi: {
    nome: "Tempi di pagamento dei fornitori", ente: "MEF, Ragioneria Generale dello Stato", url: "https://www.rgs.mef.gov.it/VERSIONE-I/tempi_di_pagamento_e_debiti_commerciali_delle_pubbliche_amministrazioni/monitoraggio/dati_per_singola_amministrazione/", licenza: "nessuna licenza aperta dichiarata: uso non commerciale con citazione",
    periodo: "fatture del 2024 e del 2025",
    limiti: ["È il tempo medio di ritardo pesato sugli importi. Sotto zero il Comune paga prima della scadenza."],
  },
  crisi: {
    nome: "Dissesti e piani di riequilibrio", ente: "Corte dei conti", url: "https://www.corteconti.it/", licenza: "documento pubblico, uso con citazione della fonte",
    periodo: "situazione al 31 dicembre 2025",
    limiti: ["Il grafico nazionale della Corte conta 71 dissesti in Sicilia, le tabelle per provincia ne elencano 70: il Comune mancante non è identificabile, quindi qui non compare."],
  },
  anac: {
    nome: "Appalti", ente: "ANAC, con la sede delle imprese dall'elenco operatori di Consip", url: "https://dati.anticorruzione.it/opendata", licenza: "CC BY-SA 4.0",
    periodo: "procedure e contratti pubblicati nel 2025",
    limiti: [
      "Sono importi aggiudicati, non pagamenti, e possono coprire più anni.",
      "Conta la sede legale dell'impresa: chi ha sede fuori può far lavorare persone del posto, e il contrario.",
      "Gli importi palesemente sbagliati nella fonte sono corretti o esclusi dal progetto nazionale.",
    ],
  },
  pnrr: {
    nome: "Progetti PNRR", ente: "Italia Domani (ReGiS)", url: "https://www.italiadomani.gov.it/content/sogei-ng/it/it/catalogo-open-data.html", licenza: "CC BY 4.0",
    periodo: "estrazione del 13 giugno 2026",
    limiti: [
      "È il finanziamento assegnato, non quanto è stato speso.",
      "Comprende tutti i progetti sul territorio: del Comune, di scuole, ospedali, università e imprese.",
      "I progetti che la fonte assegna alla Sicilia o a una provincia senza indicare il Comune, circa 2,8 miliardi, restano fuori.",
    ],
  },
  rifiuti: {
    nome: "Raccolta differenziata", ente: "ISPRA, Catasto nazionale rifiuti", url: "https://www.catasto-rifiuti.isprambiente.it/", licenza: "CC BY 4.0", periodo: "2022 e 2023",
    limiti: ["Il dato ha più di due anni: la situazione di oggi può essere diversa."],
  },
  redditi: {
    nome: "Redditi dichiarati", ente: "MEF, Dipartimento delle Finanze", url: "https://www1.finanze.gov.it/finanze/analisi_stat/public/index.php?opendata=yes", licenza: "CC BY 3.0", periodo: "redditi 2024, dichiarazioni 2025",
    limiti: ["Il reddito medio riguarda chi presenta la dichiarazione, non le famiglie.", "Dove una fascia ha meno di quattro persone il MEF la oscura: in quel caso le quote mancano."],
  },
  personale: {
    nome: "Dipendenti dei Comuni", ente: "Ragioneria Generale dello Stato, Conto annuale", url: "https://contoannuale.rgs.mef.gov.it/", licenza: "CC BY 3.0", periodo: "dal 2015 al 2024",
    limiti: ["Conta tempo indeterminato e contratti flessibili. Non comprende chi lavora per società o cooperative esterne."],
  },
  patrimonio: {
    nome: "Immobili pubblici", ente: "MEF, censimento degli immobili pubblici", url: "https://www.de.mef.gov.it/it/attivita_istituzionali/patrimonio_pubblico/censimento_immobili_pubblici/", licenza: "CC BY 4.0", periodo: "censimento 2023",
    limiti: ["Sono i beni che il Comune ha dichiarato, terreni compresi: quelli non dichiarati non compaiono."],
  },
  recapiti: {
    nome: "PEC dei Comuni", ente: "AgID, Indice dei domicili digitali della Pubblica Amministrazione (IndicePA)", url: "https://indicepa.gov.it/ipa-dati/dataset/enti", licenza: "CC BY 4.0", periodo: "elenco aggiornato ogni giorno, letto ogni lunedì",
    limiti: ["Se il Comune ha più indirizzi si usa quello del protocollo, altrimenti il primo dell'elenco. Lo comunica il Comune stesso."],
  },
  movimenti: {
    nome: "Nascite, arrivi e partenze", ente: "ISTAT, bilancio demografico e popolazione per età", url: "https://demo.istat.it/", licenza: "uso con citazione della fonte", periodo: "anni 2023, 2024 e 2025; età al 1° gennaio 2023 e 2026",
    limiti: [
      "Contano i cambi di residenza registrati: chi parte senza spostare la residenza non compare.",
      "Arrivi e partenze con l'estero comprendono cittadini italiani e stranieri. In alcuni paesi piccoli sono molto alti in tutte e due le direzioni: vanno letti insieme.",
      "Gli ultimi dati possono essere rivisti da ISTAT dopo il censimento.",
    ],
  },
  popolazione: {
    nome: "Popolazione ed età", ente: "ISTAT", url: "https://www.istat.it/", licenza: "uso con citazione della fonte", periodo: "31 dicembre, fino al 2024",
    limiti: ["L'indice di vecchiaia conta le persone di 65 anni e più ogni 100 ragazzi fino a 14 anni."],
  },
} as const satisfies Record<string, Fonte>;
export type ChiaveFonte = keyof typeof FONTI;
