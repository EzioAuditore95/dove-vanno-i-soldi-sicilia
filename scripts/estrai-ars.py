#!/usr/bin/env python3
"""Costi dell'Assemblea Regionale Siciliana → src/data/ars.json

Uso:  python3 -I scripts/estrai-ars.py

L'ARS pubblica solo PDF, in parte scansioni. I numeri sono trascritti in scripts/ars/
(documenti.json e missioni.csv): qui si rifanno tutte le somme, e se una non
torna con il totale scritto nel documento lo script si ferma.
Non servono librerie esterne.
"""
import csv
import json
import re
import sys
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CARTELLA = ROOT / "scripts" / "ars"
OUT = ROOT / "src" / "data" / "ars.json"

# Programmi di bilancio (D.Lgs. 118/2011) → voci mostrate.
VOCI = [
    ("deputati", "Deputati, gruppi e attività istituzionale", ["01"]),
    ("personale", "Personale dell'Assemblea", ["10"]),
    ("pensioni", "Pensioni e altri servizi generali", ["11"]),
    ("gestione", "Sede, informatica, imposte e gestione", ["02", "03", "05", "08"]),
]


def cent(s: str) -> int:
    if not re.fullmatch(r"\d{1,3}(\.\d{3})*,\d\d", s):
        sys.exit(f"Importo scritto male: {s!r}")
    return int(s.replace(".", "").replace(",", ""))


def uguali(cosa: str, a: int, b: int, scarto: int = 0):
    if abs(a - b) > scarto:
        sys.exit(f"{cosa}: la somma fa {a / 100:.2f}, il documento dice {b / 100:.2f}")


def euro(c: int) -> float:
    return c / 100


def anno(r: dict) -> dict:
    p = {k: cent(v) for k, v in r["programmi"].items()}
    usati = [k for _, _, ks in VOCI for k in ks]
    if sorted(usati) != sorted(p):
        sys.exit(f"ARS {r['anno']}: programmi inattesi {sorted(p)}")
    correnti, investimenti = cent(r["correnti"]), cent(r["investimenti"])
    uguali(f"ARS {r['anno']}, spese correnti", sum(p.values()), correnti)
    voci = {v: euro(sum(p[k] for k in ks)) for v, _, ks in VOCI}
    return {"anno": r["anno"], "url": r["url"], "dotazione": euro(cent(r["dotazione"])), "voci": {**voci, "investimenti": euro(investimenti)}, "totale": euro(correnti + investimenti)}


def gruppo(g: dict) -> dict:
    nome = g["nome"]
    funz, pers, altre, cassa_f, cassa_p = map(cent, g["entrate"])
    uscite = {int(k): cent(v) for k, v in g["uscite"].items()}
    speso, finale = cent(g["totaleUscite"]), sum(map(cent, g["cassaFinale"]))
    uguali(f"{nome}, uscite", sum(uscite.values()), speso)
    # Il rendiconto del gruppo Misto ha un centesimo di arrotondamento.
    uguali(f"{nome}, cassa finale", funz + pers + altre + cassa_f + cassa_p - speso, finale, scarto=1)
    personale = uscite[1] + uscite[2]
    return {"nome": nome, "ricevuti": euro(funz + pers), "altreEntrate": euro(altre), "cassaIniziale": euro(cassa_f + cassa_p), "speso": euro(speso), "personale": euro(personale), "consulenze": euro(uscite.get(6, 0)), "altreSpese": euro(speso - personale - uscite.get(6, 0)), "cassaFinale": euro(finale)}


def missioni(m: dict) -> dict:
    per, annullate = defaultdict(lambda: {"n": 0, "cent": 0, "anni": defaultdict(int)}), 0
    with open(CARTELLA / m["file"], encoding="utf-8", newline="") as f:
        righe = list(csv.reader(f, delimiter="|"))
    if len(righe) != m["righe"]:
        sys.exit(f"Missioni: {len(righe)} righe, attese {m['righe']}")
    for nome, date, luogo, rimborso, diaria, totale in righe:
        uguali(f"Missione {nome} {date} {luogo}", cent(rimborso) + cent(diaria), cent(totale))
        d = per[m["deputati"][nome]]
        d["cent"] += cent(totale)
        if date == "ANNULLATA":
            annullate += 1
            continue
        a = re.search(r"/\d\d/(20\d\d)$", m["dateCorrette"].get(date, date)) or sys.exit(f"Data illeggibile: {date}")
        d["n"] += 1
        d["anni"][int(a[1])] += cent(totale)
    if set(per) != set(m["deputati"].values()):
        sys.exit("Missioni: nell'elenco dei nomi c'è un deputato senza missioni")
    elenco = [{"nome": n, "missioni": d["n"], "euro": euro(d["cent"]), "anni": {str(a): euro(c) for a, c in sorted(d["anni"].items())}} for n, d in per.items()]
    elenco.sort(key=lambda x: (-x["euro"], x["nome"]))
    return {"url": m["url"], "presidente": m["deputati"][m["presidente"]], "numero": len(righe) - annullate, "annullate": annullate, "totale": euro(sum(d["cent"] for d in per.values())), "deputati": elenco}


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    doc = json.loads((CARTELLA / "documenti.json").read_text(encoding="utf-8"))
    gruppi = sorted((gruppo(g) for g in doc["gruppi"]["elenco"]), key=lambda g: (-g["ricevuti"], g["nome"]))
    assegni = [{"nome": t["nome"], "numero": t["numero"], "mensile": euro(cent(t["mensile"]))} for t in doc["assegni"]["tipi"]]
    c = doc["compenso"]
    payload = {
        "id": "ars",
        "titolo": "I costi dell'Assemblea Regionale Siciliana",
        "pagina": doc["pagina"],
        "voci": [{"id": v, "nome": n} for v, n, _ in VOCI] + [{"id": "investimenti", "nome": "Lavori e acquisti durevoli"}],
        "anni": [anno(r) for r in doc["rendiconti"]],
        "gruppi": {"anno": doc["gruppi"]["anno"], "elenco": gruppi},
        "assegni": {"mese": doc["assegni"]["mese"], "url": doc["assegni"]["url"], "tipi": assegni},
        "compenso": {k: c[k] for k in ("url", "legge", "anno", "indennita", "diaria")},
        "missioni": missioni(doc["missioni"]),
    }
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        if {k: v for k, v in prima.items() if k != "generato"} == payload:
            print("= ars.json (invariato)")
            return
    OUT.write_text(json.dumps({**payload, "generato": datetime.now(timezone.utc).isoformat()}, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print("✓ ars.json")


if __name__ == "__main__":
    main()
