// I costi dell'Assemblea Regionale Siciliana, da scripts/estrai-ars.py.
export type DatiArs = {
  pagina: string;
  voci: { id: string; nome: string }[];
  anni: { anno: number; url: string; dotazione: number; voci: Record<string, number>; totale: number }[];
  gruppi: { anno: number; elenco: { nome: string; ricevuti: number; altreEntrate: number; cassaIniziale: number; speso: number; personale: number; consulenze: number; altreSpese: number; cassaFinale: number }[] };
  assegni: { mese: string; url: string; tipi: { nome: string; numero: number; mensile: number }[] };
  compenso: { url: string; legge: string; anno: number; indennita: number; diaria: number };
  missioni: { url: string; presidente: string; numero: number; annullate: number; totale: number; deputati: { nome: string; missioni: number; euro: number; anni: Record<string, number> }[] };
  generato: string;
};

/** Quanti assegni agli ex deputati e ai familiari, e quanto costano in un mese. */
export const assegniArs = (d: Pick<DatiArs, "assegni">) => ({
  numero: d.assegni.tipi.reduce((s, t) => s + t.numero, 0),
  mensile: d.assegni.tipi.reduce((s, t) => s + t.mensile, 0),
});
