#!/usr/bin/env python3
"""Pagamenti di cassa SIOPE della Regione e degli altri enti pubblici del territorio
(ex Province, Città metropolitane, aziende sanitarie provinciali) → src/data/regione.json

Uso:  bash scripts/scarica-upstream.sh && python3 -I scripts/estrai-regione.py

Legge le righe SIOPE già verificate dal progetto nazionale. Ogni codice SIOPE finisce in
un gruppo solo, quindi i gruppi sommati danno il totale. Non servono librerie esterne.
"""
import gzip
import json
import os
import subprocess
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "regione.json"
CONFIG = json.loads((ROOT / "scripts" / "regione.config.json").read_text(encoding="utf-8"))
UPSTREAM = Path(os.environ.get("UPSTREAM_DIR") or ROOT / ".cache" / "upstream")
RIGHE = UPSTREAM / "src/data/generated/integrated/rows"
REPO = "https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi"

# Per ogni codice vale il primo gruppo il cui prefisso corrisponde (piano dei conti, D.Lgs. 118/2011).
GRUPPI = [
    ("comuni", "Ai Comuni", ["1.04.01.02.003", "2.03.01.02.003"]),
    ("province", "A Città metropolitane e Liberi consorzi", ["1.04.01.02.002", "1.04.01.02.004", "2.03.01.02.002", "2.03.01.02.004"]),
    ("sanita", "Ad aziende sanitarie e ospedali", [f"{t}.01.02.0{n}" for t in ("1.04", "2.03") for n in (11, 12, 13, 14, 15)]),
    # «Organi costituzionali»: nel 2024 e nel 2025 coincide al centesimo con la dotazione nei rendiconti dell'ARS.
    ("ars", "All'Assemblea Regionale Siciliana", ["1.04.01.01.004"]),
    ("stato", "Allo Stato e ad altre amministrazioni centrali", ["1.04.01.01", "2.03.01.01", "1.09.99.01"]),
    ("entiRegionali", "Ad altri enti pubblici", ["1.04.01", "2.03.01"]),
    ("pensioni", "Pensioni e liquidazioni degli ex dipendenti", ["1.04.02.01"]),
    ("famiglie", "Alle famiglie", ["1.04.02", "2.03.02"]),
    ("imprese", "A imprese e società partecipate", ["1.04.03", "2.03.03"]),
    ("associazioni", "Ad associazioni e terzo settore", ["1.04.04", "2.03.04"]),
    ("personale", "Stipendi del personale", ["1.01"]),
    ("acquisti", "Acquisti e servizi, trasporto pubblico compreso", ["1.03"]),
    ("opere", "Opere, terreni e mezzi", ["2.02"]),
    ("debito", "Rate e interessi sui prestiti", ["1.07", "4"]),
    ("altro", "Rimborsi di imposte e altre spese", ["1", "2", "3", "5"]),
]
# Titolo 0: da regolarizzare. Titolo 7: partite di giro, soldi di passaggio. Non sono spesa.
FUORI = ("0", "7")
CONTO_SANITA = "7.01.99.05.001"
ENTI = [("siope-uscite-citta-metropolitane", "Città metropolitane"), ("siope-uscite-province", "Liberi consorzi comunali"), ("siope-uscite-asl", "Aziende sanitarie provinciali")]


def righe(dataset: str):
    parti = sorted(RIGHE.glob(f"{dataset}.part-*.jsonl.gz"))
    if not parti:
        sys.exit(f"Manca {dataset}: lancia prima scripts/scarica-upstream.sh")
    filtro = f'"region":"{CONFIG["regione"]["nome"]}"'
    for p in parti:
        with gzip.open(p, "rt", encoding="utf-8") as f:
            for linea in f:
                if filtro in linea:
                    yield json.loads(linea)["cells"]


def gruppo(codice: str) -> str:
    return next(g for g, _, prefissi in GRUPPI if codice.startswith(tuple(prefissi)))


def nome_ente(s: str) -> str:
    """«AZIENDA SANITARIA PROVINCIALE DI ENNA» → «ASP di Enna»."""
    prefissi = {"AZIENDA SANITARIA PROVINCIALE DI ": "ASP di ", "LIBERO CONSORZIO COMUNALE DI ": "Libero consorzio di ", "CITTA' METROPOLITANA DI ": "Città metropolitana di "}
    for lungo, corto in prefissi.items():
        if s.startswith(lungo):
            return corto + s[len(lungo):].title()
    sys.exit(f"Ente inatteso: {s}")


def estrai_regione() -> list[dict]:
    totali, voci, etichette, mesi = defaultdict(Counter), defaultdict(Counter), {}, defaultdict(int)
    sanita = Counter()
    for c in righe("siope-uscite-regioni"):
        if c["codiceIpa"] != CONFIG["regione"]["ipa"]:
            sys.exit(f"Ente inatteso tra le Regioni: {c['entityName']}")
        anno, codice, cent = int(c["year"]), c["managementCode"], int(c["amountCents"])
        mesi[anno] = max(mesi[anno], int(c["month"]))
        if codice == CONTO_SANITA:
            sanita[anno] += cent
        if c["titleCode"] in FUORI:
            continue
        totali[anno][gruppo(codice)] += cent
        voci[anno][codice] += cent
        etichette[codice] = " ".join(c["managementLabel"].split())
    oggi = datetime.now(timezone.utc).year
    return [{
        "anno": a,
        "ultimoMese": mesi[a],
        "completo": mesi[a] == 12 and a < oggi,
        "totale": round(sum(totali[a].values()) / 100),
        "contoSanita": round(sanita[a] / 100),
        "gruppi": {g: round(totali[a][g] / 100) for g, _, _ in GRUPPI},
        "voci": [{"codice": k, "nome": etichette[k], "euro": round(v / 100), "gruppo": gruppo(k)} for k, v in voci[a].most_common(40)],
    } for a in sorted(totali)]


def estrai_enti() -> list[dict]:
    fuori = []
    for dataset, tipo in ENTI:
        somme = defaultdict(Counter)
        for c in righe(dataset):
            # Le aziende sanitarie usano un piano dei conti proprio, senza titoli: vale il totale.
            if tipo != "Aziende sanitarie provinciali" and c["titleCode"] in FUORI:
                continue
            somme[c["entityName"]][int(c["year"])] += int(c["amountCents"])
        fuori += [{"tipo": tipo, "nome": nome_ente(n), "anni": {str(a): round(v / 100) for a, v in sorted(s.items())}} for n, s in sorted(somme.items())]
    return fuori


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    anni, enti = estrai_regione(), estrai_enti()
    if not any(a["completo"] for a in anni):
        sys.exit("Regione: nessun anno completo")
    for a in anni:
        print(f"✓ {CONFIG['regione']['ente']} {a['anno']}: {a['totale'] / 1e9:.2f} miliardi (fino al mese {a['ultimoMese']})")
    payload = {
        "id": "regione",
        "titolo": f"I pagamenti della {CONFIG['regione']['ente']}",
        "gruppi": [{"id": g, "nome": n} for g, n, _ in GRUPPI],
        "anni": anni,
        "enti": enti,
    }
    commit = subprocess.run(["git", "-C", str(UPSTREAM), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        if {k: v for k, v in prima.items() if k not in ("generato", "estratto")} == payload:
            print("= regione.json (invariato)")
            return
    completo = {**payload, "estratto": {"repository": REPO, "commit": commit}, "generato": datetime.now(timezone.utc).isoformat()}
    OUT.write_text(json.dumps(completo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print("✓ regione.json")


if __name__ == "__main__":
    main()
