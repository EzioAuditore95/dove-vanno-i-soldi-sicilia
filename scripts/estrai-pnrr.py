#!/usr/bin/env python3
"""Progetti PNRR in ogni Comune della regione: i più grandi, le missioni e chi li realizza
→ src/data/pnrr.json

Uso:  bash scripts/scarica-upstream.sh && python3 -I scripts/estrai-pnrr.py

L'importo è il finanziamento PNRR per la quota che la fonte attribuisce al Comune.
Non servono librerie esterne.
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
OUT = ROOT / "src" / "data" / "pnrr.json"
CONFIG = json.loads((ROOT / "scripts" / "regione.config.json").read_text(encoding="utf-8"))
UPSTREAM = Path(os.environ.get("UPSTREAM_DIR") or ROOT / ".cache" / "upstream")
RIGHE = UPSTREAM / "src/data/generated/integrated/rows"
REPO = "https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi"
REGIONE = CONFIG["regione"]["codice"].zfill(3)
QUANTI = 6


def numero(s: str | None) -> float:
    return float(s.replace(",", ".")) if s else 0.0


def localizzazioni(celle: dict) -> dict[str, float]:
    """Codice ISTAT del Comune → quota del progetto (0-1), solo per la regione. Le quote dello stesso Comune si sommano."""
    quote: dict[str, float] = defaultdict(float)
    for l in json.loads(celle.get("Localizzazioni") or "[]"):
        if l[0] == REGIONE and l[2] and l[4]:
            quote[l[2] + l[4]] += numero(l[6]) / 100
    return quote


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parti = sorted(RIGHE.glob("pnrr-progetti.part-*.jsonl.gz"))
    if not parti:
        sys.exit("Mancano i progetti PNRR: lancia prima scripts/scarica-upstream.sh")
    noti = {c["istat"] for c in json.loads((ROOT / "src/data/comuni.json").read_text(encoding="utf-8"))["comuni"]}
    progetti, missioni, nomi = defaultdict(list), defaultdict(Counter), {}
    data, fuori = "", Counter()
    for p in parti:
        with gzip.open(p, "rt", encoding="utf-8") as f:
            for linea in f:
                if CONFIG["regione"]["nome"].upper() not in linea:
                    continue
                c = json.loads(linea)["cells"]
                pnrr = numero(c["Finanziamento PNRR"])
                g, m, a = c["Data di Estrazione"].split("/")
                data = max(data, f"{a}-{m}-{g}")
                for istat, quota in localizzazioni(c).items():
                    if istat not in noti:
                        fuori[istat] += pnrr * quota
                        continue
                    euro = pnrr * quota
                    nomi[c["Missione"]] = c["Descrizione Missione"]
                    missioni[istat][c["Missione"]] += euro
                    progetti[istat].append((euro, c["CUP"], c["Titolo Progetto"], c["Soggetto Attuatore"], c["Stato Avanzamento Progetto"], quota < 0.999, c["Data Fine Progetto Prevista"]))
    comuni = {}
    for istat in sorted(noti):
        elenco = sorted(progetti[istat], key=lambda x: (-x[0], x[1]))
        comuni[istat] = {
            "progetti": len(elenco),
            "euro": round(sum(x[0] for x in elenco)),
            "conclusi": sum(x[4] == "Concluso" for x in elenco),
            "missioni": {k: round(v) for k, v in sorted(missioni[istat].items())},
            "principali": [{"cup": x[1], "titolo": " ".join(x[2].split())[:220], "attuatore": x[3], "stato": x[4], "euro": round(x[0]), "quota": x[5], "fine": x[6]} for x in elenco[:QUANTI]],
        }
    print(f"✓ PNRR al {data}: {sum(c['euro'] for c in comuni.values()) / 1e9:.2f} miliardi in {sum(c['progetti'] > 0 for c in comuni.values())} Comuni; codici ignoti: {dict(fuori)}")
    print("  stati:", Counter(x[4] for v in progetti.values() for x in v))
    payload = {"id": "pnrr", "titolo": "I progetti PNRR nei Comuni", "dataEstrazione": data, "missioni": dict(sorted(nomi.items())), "comuni": comuni}
    commit = subprocess.run(["git", "-C", str(UPSTREAM), "rev-parse", "HEAD"], capture_output=True, text=True, check=True).stdout.strip()
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        if {k: v for k, v in prima.items() if k not in ("generato", "estratto")} == payload:
            print("= pnrr.json (invariato)")
            return
    completo = {**payload, "estratto": {"repository": REPO, "commit": commit}, "generato": datetime.now(timezone.utc).isoformat()}
    testo = json.dumps(completo, ensure_ascii=False, separators=(",", ":")).replace('},"0', '},\n"0')
    OUT.write_text(testo + "\n", encoding="utf-8", newline="\n")
    print(f"✓ pnrr.json ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
