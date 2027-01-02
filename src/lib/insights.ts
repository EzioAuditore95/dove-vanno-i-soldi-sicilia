// Gli insights di ogni Comune: regole e soglie fisse, uguali per tutti i 391 Comuni.
// Un insight dice dove guardare e che cosa chiedere: non è un'accusa né un voto.
// Funzioni pure: i test le eseguono con Node sui dati reali.
import { mediana, presenti } from "./calcoli.ts";
import { articolo, euro, euroCompatto, numero, percentuale } from "./format.ts";
import { giovani, saldoComuni, totale } from "./popolazione.ts";
import { anniGuardati, disavanzoPerAbitante, medianaRendiconti, QUOTA_TARI_LEGGIBILE, quotaRiscossa, ultimoRendiconto, variazioneDisavanzo } from "./rendiconti.ts";
import { servizioPerAbitante, soggiornoETurismo, spesaServizio } from "./servizi.ts";
import type { Comune, DatiComuni, DatiPopolazione, DatiRendiconti } from "./tipi.ts";

export type Tono = "attenzione" | "positivo" | "contesto";
export type Insight = { regola: string; tono: Tono; titolo: string; testo: string; domanda?: string };
export type Regola = { id: string; tono: Tono; nome: string; soglia: string; fonte: IdFonte; valuta: (c: Comune, x: Contesto) => Omit<Insight, "regola" | "tono"> | null };
export type IdFonte = "siope" | "ritardi" | "crisi" | "anac" | "pnrr" | "rifiuti" | "personale" | "patrimonio" | "popolazione" | "rendiconti" | "movimenti";

/** Ultimo anno intero dei dati di cassa: l'anno in corso non si confronta mai con uno intero. */
export const ANNO_CASSA = 2025;
/** Oltre questa quota di movimenti non classificati, i confronti sulle voci di cassa si saltano. */
export const QUOTA_NON_CLASSIFICATA = 10;

const FASCE: readonly (readonly [min: number, max: number, nome: string])[] = [
  [0, 1_000, "meno di 1.000 abitanti"],
  [1_000, 3_000, "da 1.000 a 3.000 abitanti"],
  [3_000, 5_000, "da 3.000 a 5.000 abitanti"],
  [5_000, 10_000, "da 5.000 a 10.000 abitanti"],
  [10_000, 20_000, "da 10.000 a 20.000 abitanti"],
  [20_000, 60_000, "da 20.000 a 60.000 abitanti"],
  [60_000, Infinity, "da 60.000 abitanti in su"],
];
export const fascia = (abitanti: number): number => FASCE.findIndex(([min, max]) => abitanti >= min && abitanti < max);
export const nomeFascia = (f: number): string => FASCE[f][2];

/** Il valore di una serie in un anno; `per` prende la serie per abitante. */
export function valore(c: Comune, d: DatiComuni, id: string, anno?: number, per = false): number | null {
  const anni = d.anni[id];
  const i = anno === undefined ? anni.length - 1 : anni.indexOf(anno);
  return i < 0 ? null : (c.v[id][per ? 1 : 0]?.[i] ?? null);
}

/** Parte dei movimenti dell'anno (in %) che la fonte non attribuisce a una voce: quasi sempre pagamenti o incassi ancora da regolarizzare. */
export function nonClassificati(c: Comune, d: DatiComuni, anno = ANNO_CASSA): { incassi: number; pagamenti: number } {
  const quota = (verso: "in" | "out", totale: number | null) => {
    const v = c.flussi[String(anno)]?.[verso];
    return v && totale ? (100 * v[d.gruppi[verso].indexOf("altro")]) / totale : 0;
  };
  return { incassi: quota("in", valore(c, d, "incassi", anno)), pagamenti: quota("out", valore(c, d, "spesa", anno)) };
}

export type Contesto = { dati: DatiComuni; rendiconti: DatiRendiconti; popolazione: DatiPopolazione; simili: Comune[]; medianaSimili: (id: string, anno?: number, per?: boolean) => number };

/** I Comuni della stessa fascia di abitanti, lui compreso, con le mediane già calcolate una volta sola. */
export function creaContesti(d: DatiComuni, rendiconti: DatiRendiconti, popolazione: DatiPopolazione): (c: Comune) => Contesto {
  const contesti = new Map<number, Contesto>();
  return (c) => {
    const f = fascia(c.abitanti);
    let x = contesti.get(f);
    if (!x) {
      const simili = d.comuni.filter((k) => fascia(k.abitanti) === f);
      const memoria = new Map<string, number>();
      x = {
        dati: d,
        rendiconti,
        popolazione,
        simili,
        medianaSimili: (id, anno, per = false) => {
          const chiave = `${id} ${anno} ${per}`;
          if (!memoria.has(chiave)) memoria.set(chiave, mediana(presenti(simili.map((k) => valore(k, d, id, anno, per)))));
          return memoria.get(chiave)!;
        },
      };
      contesti.set(f, x);
    }
    return x;
  };
}

const giorni = (n: number) => (Math.round(n) === 1 ? "1 giorno" : `${numero(Math.round(n))} giorni`);
const volte = (n: number) => `${n.toFixed(1).replace(".", ",")} volte`;
const cassaAffidabile = (c: Comune, x: Contesto, verso: "incassi" | "pagamenti") => nonClassificati(c, x.dati)[verso] <= QUOTA_NON_CLASSIFICATA;
/** Media di due anni per abitante: un solo cantiere può gonfiare un anno. */
const mediaInvestimenti = (c: Comune, d: DatiComuni) => {
  const v = presenti([ANNO_CASSA - 1, ANNO_CASSA].map((a) => valore(c, d, "investimenti", a, true)));
  return v.length === 2 ? (v[0] + v[1]) / 2 : null;
};
const medianaInvestimenti = (x: Contesto) => mediana(presenti(x.simili.map((k) => mediaInvestimenti(k, x.dati))));

export const REGOLE: readonly Regola[] = [
  {
    id: "dissesto", tono: "attenzione", nome: "Comuni in dissesto", soglia: "Procedura di dissesto in corso al 31 dicembre 2025", fonte: "crisi",
    valuta: (c) => {
      const p = c.crisi?.find((k) => k[0] === "D");
      return p ? { titolo: "Il Comune è in dissesto", testo: `La procedura, avviata nel ${p[1].join(" e nel ")}, risulta in corso al 31 dicembre 2025. I debiti vecchi li gestisce una commissione a parte, e le tasse comunali devono restare al massimo per cinque anni.`, domanda: "Quanti debiti restano da pagare e quando si chiude la procedura?" } : null;
    },
  },
  {
    id: "riequilibrio", tono: "attenzione", nome: "Comuni con un piano di riequilibrio", soglia: "Piano di riequilibrio in corso al 31 dicembre 2025", fonte: "crisi",
    valuta: (c) => {
      const p = c.crisi?.find((k) => k[0] === "R");
      return p ? { titolo: "Il Comune segue un piano per evitare il dissesto", testo: `Il piano di riequilibrio, avviato nel ${p[1].join(" e nel ")}, spalma i debiti su più anni in cambio di conti controllati dalla Corte dei conti.`, domanda: "Gli obiettivi del piano sono stati rispettati nell'ultimo anno?" } : null;
    },
  },
  {
    id: "rendiconto-assente", tono: "attenzione", nome: "Comuni senza rendiconto recente", soglia: "Nessun rendiconto degli ultimi due anni pubblicati nella banca dati OpenBDAP", fonte: "rendiconti",
    valuta: (c, x) => {
      if (ultimoRendiconto(c, x.rendiconti)) return null;
      const anni = anniGuardati(x.rendiconti);
      return { titolo: `Mancano i rendiconti del ${anni.join(" e del ")}`, testo: `Il rendiconto dice come si è chiuso l'anno, e va approvato entro il 30 aprile successivo. Nella banca dati dello Stato quelli di questo Comune non risultano.${c.crisi ? " Un Comune con una procedura di crisi può avere tempi diversi." : ""}`, domanda: "I rendiconti sono stati approvati? Se sì, dove si leggono; se no, quando arriveranno?" };
    },
  },
  {
    id: "deficitario", tono: "attenzione", nome: "Comuni strutturalmente deficitari", soglia: "Almeno 4 degli 8 parametri di legge fuori soglia nell'ultimo rendiconto (art. 242 del TUEL)", fonte: "rendiconti",
    valuta: (c, x) => {
      const r = ultimoRendiconto(c, x.rendiconti);
      const p = r?.dati.parametri;
      return r && p?.deficitario ? { titolo: `${numero(p.fuori.length)} parametri di legge su 8 fuori soglia`, testo: `Con almeno 4 parametri fuori soglia la legge considera il Comune strutturalmente deficitario, e scattano controlli su assunzioni e costi dei servizi. Il dato è del rendiconto ${r.anno}.`, domanda: "Quali misure sono previste per rientrare nelle soglie?" } : null;
    },
  },
  {
    id: "disavanzo", tono: "attenzione", nome: "Disavanzo alto", soglia: "Almeno 300 euro di disavanzo per abitante nell'ultimo rendiconto", fonte: "rendiconti",
    valuta: (c, x) => {
      const r = ultimoRendiconto(c, x.rendiconti);
      const v = r && disavanzoPerAbitante(c, r.dati);
      return r && v !== null && v >= 300 ? { titolo: `Disavanzo di ${euro(v)} per abitante`, testo: `Tolti i soldi accantonati e quelli già vincolati, a fine ${r.anno} mancavano ${euroCompatto(-r.dati.disponibile!)}. Il Comune deve recuperarli negli anni successivi, quindi con meno risorse per i servizi.`, domanda: "In quanti anni si recupera il disavanzo, e quanto pesa ogni anno?" } : null;
    },
  },
  {
    id: "disavanzo-cresce", tono: "attenzione", nome: "Disavanzo in crescita", soglia: "Almeno 100 euro per abitante in più rispetto al primo dei tre rendiconti pubblicati", fonte: "rendiconti",
    valuta: (c, x) => {
      const t = variazioneDisavanzo(c, x.rendiconti);
      return t && t.dopo - t.prima >= 100 ? { titolo: `Il disavanzo è salito a ${euro(t.dopo)} per abitante`, testo: `Nel ${t.daAnno} era ${t.prima === 0 ? "a zero" : `di ${euro(t.prima)}`}; nel ${t.aAnno} è cresciuto di ${euro(t.dopo - t.prima)}. Può dipendere da nuove perdite, ma anche da debiti o rischi registrati solo adesso.`, domanda: "Che cosa ha fatto crescere il disavanzo, e come si pensa di fermarlo?" } : null;
    },
  },
  {
    id: "disavanzo-cala", tono: "positivo", nome: "Disavanzo in calo", soglia: "Almeno 100 euro per abitante in meno rispetto al primo dei tre rendiconti pubblicati", fonte: "rendiconti",
    valuta: (c, x) => {
      const t = variazioneDisavanzo(c, x.rendiconti);
      return t && t.prima - t.dopo >= 100 ? { titolo: t.dopo === 0 ? "Ha chiuso il disavanzo" : `Il disavanzo è sceso di ${euro(t.prima - t.dopo)} per abitante`, testo: `Era di ${euro(t.prima)} per abitante nel ${t.daAnno}; nel ${t.aAnno} ${t.dopo === 0 ? "non c'è più" : `è di ${euro(t.dopo)}`}.` } : null;
    },
  },
  {
    id: "tari-bassa", tono: "attenzione", nome: "TARI incassata poco nell'anno", soglia: "Meno del 40% della TARI dell'anno incassata entro dicembre, nell'ultimo rendiconto", fonte: "rendiconti",
    valuta: (c, x) => {
      const r = ultimoRendiconto(c, x.rendiconti);
      const v = quotaRiscossa(r?.dati, "tari");
      if (!r || v === null || v >= 40) return null;
      const m = medianaRendiconti(x.simili, x.rendiconti, r.anno, (k) => quotaRiscossa(k, "tari"));
      const [dovuta, incassata, arretrata] = r.dati.riscossione.tari!;
      return { titolo: `Entro l'anno incassa ${articolo("il", percentuale(v))}${percentuale(v)} della TARI`, testo: `Nel ${r.anno} sono entrati ${euroCompatto(incassata)} su ${euroCompatto(dovuta)}; nei Comuni simili il valore di mezzo è ${percentuale(m)}. ${arretrata > 0 ? `Nello stesso anno sono arrivati ${euroCompatto(arretrata)} di anni precedenti. ` : ""}${v < QUOTA_TARI_LEGGIBILE ? "Una quota così bassa può voler dire che le bollette partono l'anno dopo, non che pochi pagano." : "Una parte può arrivare dopo, soprattutto se le bollette partono tardi."}`, domanda: "Quanta TARI degli anni passati manca ancora, e come si recupera?" };
    },
  },
  {
    id: "tari-alta", tono: "positivo", nome: "TARI incassata bene nell'anno", soglia: "Almeno il 70% della TARI dell'anno incassata entro dicembre, nell'ultimo rendiconto", fonte: "rendiconti",
    valuta: (c, x) => {
      const r = ultimoRendiconto(c, x.rendiconti);
      const v = quotaRiscossa(r?.dati, "tari");
      return r && v !== null && v >= 70 ? { titolo: `Entro l'anno incassa ${articolo("il", percentuale(v))}${percentuale(v)} della TARI`, testo: `Nei Comuni simili il valore di mezzo è ${percentuale(medianaRendiconti(x.simili, x.rendiconti, r.anno, (k) => quotaRiscossa(k, "tari")))}. Il dato è del rendiconto ${r.anno}.` } : null;
    },
  },
  {
    id: "debiti-fuori-bilancio", tono: "attenzione", nome: "Molti debiti fuori bilancio", soglia: "Debiti fuori bilancio riconosciuti oltre l'1% della spesa nell'ultimo rendiconto (parametro 6 di legge)", fonte: "rendiconti",
    valuta: (c, x) => {
      const r = ultimoRendiconto(c, x.rendiconti);
      return r?.dati.parametri?.fuori.includes(6) ? { titolo: "Ha riconosciuto molti debiti fuori bilancio", testo: `Nel ${r.anno} hanno superato l'1% della spesa. Sono spese nate senza la copertura prevista, spesso per sentenze o lavori urgenti, che il Consiglio comunale deve approvare dopo.`, domanda: "Da quali cause o lavori nascono questi debiti?" } : null;
    },
  },
  {
    id: "ritardo", tono: "attenzione", nome: "Fornitori pagati molto in ritardo", soglia: "Più di 30 giorni di ritardo medio sulle fatture del 2025", fonte: "ritardi",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "ritardo", 2025);
      if (v === null || v <= 30) return null;
      const prima = valore(c, x.dati, "ritardo", 2024);
      return { titolo: `Paga i fornitori con ${giorni(v)} di ritardo`, testo: `È il ritardo medio rispetto alla scadenza delle fatture del 2025${prima === null ? "" : prima > 0 ? `; nel 2024 era di ${giorni(prima)}` : "; nel 2024 pagava in tempo"}. Il valore di mezzo dei Comuni simili: ${descriviRitardo(x.medianaSimili("ritardo", 2025))}.`, domanda: "Da che cosa dipende il ritardo, e quanto costa in interessi?" };
    },
  },
  {
    id: "puntuale", tono: "positivo", nome: "Fornitori pagati in tempo", soglia: "Fatture del 2025 pagate in media entro la scadenza", fonte: "ritardi",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "ritardo", 2025);
      return v !== null && v <= 0 ? { titolo: "Paga i fornitori in tempo", testo: v < -0.5 ? `Nel 2025 le fatture sono state pagate in media ${giorni(-v)} prima della scadenza.` : "Nel 2025 le fatture sono state pagate in media alla scadenza." } : null;
    },
  },
  {
    id: "differenziata-bassa", tono: "attenzione", nome: "Raccolta differenziata sotto l'obiettivo di legge", soglia: "Meno del 65% nel 2023 (art. 205 del D.Lgs. 152/2006)", fonte: "rifiuti",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "differenziata", 2023);
      return v !== null && v < 65 ? { titolo: `Raccolta differenziata ${articolo("al", percentuale(v, 1))}${percentuale(v, 1)}`, testo: `La legge chiede almeno il 65%. Nei Comuni simili il valore di mezzo è ${percentuale(x.medianaSimili("differenziata", 2023), 1)}. Il dato è del 2023.`, domanda: "Quanto costa in più portare i rifiuti indifferenziati in discarica?" } : null;
    },
  },
  {
    id: "differenziata-alta", tono: "positivo", nome: "Raccolta differenziata molto alta", soglia: "Almeno l'80% nel 2023", fonte: "rifiuti",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "differenziata", 2023);
      return v !== null && v >= 80 ? { titolo: `Raccolta differenziata ${articolo("al", percentuale(v, 1))}${percentuale(v, 1)}`, testo: "È molto sopra l'obiettivo di legge del 65%. Il dato è del 2023." } : null;
    },
  },
  {
    id: "spesa-alta", tono: "contesto", nome: "Spesa corrente molto sopra i Comuni simili", soglia: "Almeno 1,4 volte la mediana della fascia, per abitante, nel 2025", fonte: "siope",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "correnti", ANNO_CASSA, true);
      const m = x.medianaSimili("correnti", ANNO_CASSA, true);
      return v !== null && v >= 1.4 * m ? { titolo: `Spende ${euro(v)} per abitante per funzionare`, testo: `È ${volte(v / m)} il valore di mezzo dei Comuni simili (${euro(m)}). Turismo, isole e servizi gestiti per altri Comuni possono spiegare la differenza.`, domanda: "Quali servizi in più offre il Comune con questa spesa?" } : null;
    },
  },
  {
    id: "investimenti-bassi", tono: "attenzione", nome: "Pochi investimenti", soglia: "Al massimo metà della mediana della fascia, per abitante, media 2024-2025", fonte: "siope",
    valuta: (c, x) => {
      const v = mediaInvestimenti(c, x.dati);
      const m = medianaInvestimenti(x);
      return v !== null && cassaAffidabile(c, x, "pagamenti") && v <= 0.5 * m ? { titolo: `Investe ${euro(v)} per abitante all'anno`, testo: `Nei Comuni simili il valore di mezzo è ${euro(m)}. È la media di quanto pagato nel 2024 e nel 2025 per opere e beni durevoli.`, domanda: "Quali opere sono ferme, e per quale motivo?" } : null;
    },
  },
  {
    id: "investimenti-alti", tono: "positivo", nome: "Molti investimenti", soglia: "Almeno il doppio della mediana della fascia, per abitante, media 2024-2025", fonte: "siope",
    valuta: (c, x) => {
      const v = mediaInvestimenti(c, x.dati);
      const m = medianaInvestimenti(x);
      return v !== null && v >= 2 * m ? { titolo: `Investe ${euro(v)} per abitante all'anno`, testo: `È ${volte(v / m)} il valore di mezzo dei Comuni simili (${euro(m)}), nella media 2024-2025. In un Comune piccolo può bastare una sola opera.`, domanda: "Quali opere sono state pagate, e sono già in uso?" } : null;
    },
  },
  {
    id: "dipendenza", tono: "attenzione", nome: "Molto dipendenti dai trasferimenti", soglia: "Quota di entrate proprie almeno 15 punti sotto la mediana della fascia, nel 2025", fonte: "siope",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "autonomia", ANNO_CASSA);
      const m = x.medianaSimili("autonomia", ANNO_CASSA);
      return v !== null && cassaAffidabile(c, x, "incassi") && v <= m - 15 ? { titolo: `Solo ${percentuale(v)} delle entrate correnti è proprio`, testo: `Il resto arriva da Stato, Regione e altri enti. Nei Comuni simili il valore di mezzo è ${percentuale(m)}.`, domanda: "Quanto si riscuote davvero di IMU e TARI, rispetto al dovuto?" } : null;
    },
  },
  {
    id: "anticipazioni", tono: "attenzione", nome: "Cassa sostenuta dagli anticipi della banca", soglia: "Anticipi del tesoriere oltre il 5% degli incassi del 2025", fonte: "siope",
    valuta: (c, x) => {
      const a = valore(c, x.dati, "anticipazioni", ANNO_CASSA);
      const t = valore(c, x.dati, "incassi", ANNO_CASSA);
      return a !== null && t && a / t > 0.05 ? { titolo: "Ha chiesto anticipi alla banca tesoriera", testo: `Nel 2025 risultano anticipi per ${euro(a)}, ${articolo("il", percentuale((100 * a) / t))}${percentuale((100 * a) / t)} di tutti gli incassi. Lo stesso anticipo può essere preso e restituito più volte.`, domanda: "Per quanti giorni il Comune è stato in anticipazione, e con quali interessi?" } : null;
    },
  },
  {
    id: "senza-gara", tono: "attenzione", nome: "Affidamenti senza gara più frequenti che altrove", soglia: "Almeno 10 punti sopra la mediana della fascia, procedure 2025 da 40.000 euro in su", fonte: "anac",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "senzaGara", 2025);
      const m = x.medianaSimili("senzaGara", 2025);
      return v !== null && v >= m + 10 ? { titolo: `${percentuale(v)} del valore affidato senza gara aperta`, testo: `Conta le procedure del 2025 da 40.000 euro in su. Nei Comuni simili il valore di mezzo è ${percentuale(m)}. La legge lo consente in molti casi.`, domanda: "Con quale criterio si scelgono e si fanno ruotare le imprese invitate?" } : null;
    },
  },
  {
    id: "primo-fornitore", tono: "attenzione", nome: "Un solo fornitore pesa molto", soglia: "Almeno il 40% del valore aggiudicato nel 2025, esclusi rifiuti, energia e acqua", fonte: "anac",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "primoFornitore", 2025);
      return v !== null && v >= 40 ? { titolo: `Un'impresa ha ${articolo("il", percentuale(v))}${percentuale(v)} del valore aggiudicato`, testo: "Riguarda le procedure del 2025, esclusi rifiuti, energia e acqua. In un Comune piccolo può bastare un solo appalto grande.", domanda: "Quante imprese hanno partecipato alla gara più grande?" } : null;
    },
  },
  {
    id: "personale", tono: "attenzione", nome: "Dipendenti molto diminuiti", soglia: "Almeno il 40% in meno tra il 2015 e il 2024", fonte: "personale",
    valuta: (c, x) => {
      const prima = valore(c, x.dati, "personale", 2015);
      const dopo = valore(c, x.dati, "personale", 2024);
      return prima && dopo !== null && prima >= 10 && dopo <= 0.6 * prima ? { titolo: `Da ${numero(prima)} a ${numero(dopo)} dipendenti in nove anni`, testo: `Il personale è calato ${articolo("del", percentuale(100 * (1 - dopo / prima)))}${percentuale(100 * (1 - dopo / prima))} tra il 2015 e il 2024, contratti flessibili compresi.`, domanda: "Quali uffici sono scoperti, e quali assunzioni sono previste?" } : null;
    },
  },
  {
    id: "immobili-vuoti", tono: "attenzione", nome: "Molti immobili inutilizzati", soglia: "Almeno metà degli immobili dichiarati, con almeno 20 immobili (censimento 2023)", fonte: "patrimonio",
    valuta: (c, x) => {
      const n = valore(c, x.dati, "immobili");
      const v = valore(c, x.dati, "immobiliVuoti");
      return n !== null && v !== null && n >= 20 && v >= 50 ? { titolo: `${percentuale(v)} degli immobili comunali non è utilizzato`, testo: `Il Comune ne ha dichiarati ${numero(n)} al censimento del MEF, compresi i terreni.`, domanda: "Quali si possono vendere, affittare o affidare a chi li recupera?" } : null;
    },
  },
  {
    id: "pnrr-basso", tono: "attenzione", nome: "Pochi fondi PNRR", soglia: "Al massimo metà della mediana della fascia, per abitante", fonte: "pnrr",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "pnrrEuro", 2026, true);
      const m = x.medianaSimili("pnrrEuro", 2026, true);
      return v !== null && v <= 0.5 * m ? { titolo: `${euro(v)} di PNRR per abitante`, testo: `Nei Comuni simili il valore di mezzo è ${euro(m)}. Conta i progetti sul territorio, chiunque li realizzi, al 13 giugno 2026.`, domanda: "Quali progetti sono stati presentati e non finanziati?" } : null;
    },
  },
  {
    id: "pnrr-alto", tono: "positivo", nome: "Molti fondi PNRR", soglia: "Almeno il doppio della mediana della fascia, per abitante", fonte: "pnrr",
    valuta: (c, x) => {
      const v = valore(c, x.dati, "pnrrEuro", 2026, true);
      const m = x.medianaSimili("pnrrEuro", 2026, true);
      return v !== null && v >= 2 * m ? { titolo: `${euro(v)} di PNRR per abitante`, testo: `È ${volte(v / m)} il valore di mezzo dei Comuni simili (${euro(m)}). Sono fondi assegnati, non quanto è già stato speso, e comprendono i progetti di altri enti.`, domanda: "Quali progetti sono finiti e quali rischiano di non esserlo?" } : null;
    },
  },
  {
    id: "spopolamento", tono: "contesto", nome: "Comuni che perdono abitanti", soglia: "Almeno il 3% di residenti in meno tra il 2022 e il 2024", fonte: "popolazione",
    valuta: (c, x) => {
      const prima = valore(c, x.dati, "popolazione", 2022);
      const dopo = valore(c, x.dati, "popolazione", 2024);
      return prima && dopo !== null && dopo <= 0.97 * prima ? { titolo: `${numero(prima - dopo)} residenti in meno in due anni`, testo: `Tra il 2022 e il 2024 la popolazione è scesa ${articolo("del", percentuale(100 * (1 - dopo / prima), 1))}${percentuale(100 * (1 - dopo / prima), 1)}: gli stessi servizi si dividono tra meno persone.` } : null;
    },
  },
  {
    id: "asili-assenti", tono: "attenzione", nome: "Nessuna spesa per bambini e asili nido", soglia: "Nessuna spesa corrente nel programma «infanzia, minori e asili nido» dell'ultimo rendiconto, da 3.000 abitanti in su", fonte: "rendiconti",
    valuta: (c, x) => {
      const r = ultimoRendiconto(c, x.rendiconti);
      const s = spesaServizio(r?.dati, "1201");
      if (!r || !s || s[0] > 0 || c.abitanti < 3_000) return null;
      return { titolo: "Nessuna spesa registrata per bambini e asili nido", testo: `Nel rendiconto ${r.anno} il programma per infanzia, minori e asili nido non ha spesa corrente; nei Comuni simili il valore di mezzo è ${euro(medianaRendiconti(x.simili, x.rendiconti, r.anno, (k, s) => servizioPerAbitante(s, k, "1201")))} per abitante. Il servizio può essere pagato dal distretto o scritto sotto un'altra voce.`, domanda: "Quanti posti di asilo nido ci sono, e chi li paga?" };
    },
  },
  {
    id: "soggiorno", tono: "attenzione", nome: "Imposta di soggiorno più alta della spesa per il turismo", soglia: "Almeno 50.000 euro di imposta di soggiorno, e per il turismo meno della metà, nell'ultimo rendiconto", fonte: "rendiconti",
    valuta: (c, x) => {
      const r = ultimoRendiconto(c, x.rendiconti);
      const s = soggiornoETurismo(r?.dati);
      if (!r || !s || s.imposta < 50_000 || s.turismo >= s.imposta / 2) return null;
      return { titolo: `${euroCompatto(s.imposta)} di imposta di soggiorno, ${euroCompatto(s.turismo)} per il turismo`, testo: `Sono i valori del rendiconto ${r.anno}, investimenti compresi. La legge consente di usare l'imposta anche per altro, come beni culturali e servizi locali: il bilancio per settori non dice dove è finita.`, domanda: "Per quali interventi è stata usata l'imposta di soggiorno?" };
    },
  },
  {
    id: "partenze", tono: "contesto", nome: "Molte partenze verso altri Comuni", soglia: "Negli ultimi tre anni, almeno 30 residenti persi ogni 1.000 negli scambi con gli altri Comuni", fonte: "movimenti",
    valuta: (c, { popolazione: p }) => {
      const s = saldoComuni(c, p);
      return s.ogniMille <= -30 ? { titolo: `${numero(-s.persone)} residenti persi verso altri Comuni`, testo: `Tra il ${p.anni[0]} e il ${p.anni.at(-1)} sono partite ${numero(totale(c, p, "versoComuni"))} persone verso altri Comuni italiani e ne sono arrivate ${numero(totale(c, p, "daComuni"))}. L'estero è escluso.`, domanda: "Quali servizi o case mancano a chi se ne va?" } : null;
    },
  },
  {
    id: "arrivi", tono: "positivo", nome: "Più arrivi che partenze", soglia: "Negli ultimi tre anni, almeno 10 residenti guadagnati ogni 1.000 negli scambi con gli altri Comuni", fonte: "movimenti",
    valuta: (c, { popolazione: p }) => {
      const s = saldoComuni(c, p);
      return s.ogniMille >= 10 ? { titolo: `${numero(s.persone)} residenti guadagnati da altri Comuni`, testo: `Tra il ${p.anni[0]} e il ${p.anni.at(-1)} sono arrivate ${numero(totale(c, p, "daComuni"))} persone da altri Comuni italiani e ne sono partite ${numero(totale(c, p, "versoComuni"))}. L'estero è escluso.` } : null;
    },
  },
  {
    id: "giovani-calo", tono: "contesto", nome: "Giovani in forte calo", soglia: "Almeno il 10% in meno di residenti tra 18 e 34 anni in tre anni, dove erano almeno 100", fonte: "movimenti",
    valuta: (c, { popolazione: p }) => {
      const g = giovani(c, p);
      return g.prima >= 100 && g.variazione <= -10 ? { titolo: `${numero(g.prima - g.dopo)} giovani in meno in tre anni`, testo: `I residenti tra 18 e 34 anni erano ${numero(g.prima)} all'inizio del ${p.date[0]} e sono ${numero(g.dopo)} all'inizio del ${p.date[1]}, ${articolo("il", percentuale(-g.variazione))}${percentuale(-g.variazione)} in meno. Conta sia chi parte sia chi compie 35 anni.`, domanda: "Che cosa offre il Comune a chi vuole restare?" } : null;
    },
  },
];

export function descriviRitardo(v: number): string {
  if (Math.round(v) === 0) return "alla scadenza";
  return v > 0 ? `${giorni(v)} di ritardo` : `${giorni(-v)} di anticipo`;
}

const ORDINE: Record<Tono, number> = { attenzione: 0, positivo: 1, contesto: 2 };
export function insightsDi(c: Comune, x: Contesto): Insight[] {
  return REGOLE.flatMap((r) => {
    const i = r.valuta(c, x);
    return i ? [{ regola: r.id, tono: r.tono, ...i }] : [];
  }).sort((a, b) => ORDINE[a.tono] - ORDINE[b.tono]);
}
