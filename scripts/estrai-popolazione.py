#!/usr/bin/env python3
"""Nascite, morti, arrivi, partenze ed età dei residenti di ogni Comune, da ISTAT → src/data/popolazione.json

Uso:  python3 -I scripts/estrai-popolazione.py

Due fonti di demo.istat.it: il bilancio demografico mensile (gli ultimi tre anni interi pubblicati)
e la popolazione per età al 1° gennaio. Non servono librerie esterne.
"""
import csv
import io
import json
import ssl
import sys
import urllib.error
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "popolazione.json"
CONFIG = json.loads((ROOT / "scripts" / "regione.config.json").read_text(encoding="utf-8"))
BASE = "https://demo.istat.it/data"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
ANNI = 3
MESI = {str(m) for m in range(1, 13)}
FLUSSI = {
    "nati": "Nati vivi", "morti": "Morti",
    "daComuni": "Immigrati da altro comune", "versoComuni": "Emigrati per altro comune",
    "daEstero": "Immigrati dall'estero", "versoEstero": "Emigrati per l'estero",
}
# Estremi compresi; il resto della popolazione è tra i 35 e i 64 anni.
ETA = {"ragazzi": (0, 17), "giovani": (18, 34), "anziani": (65, 200)}


def scarica(url: str) -> zipfile.ZipFile | None:
    """Il file zip, o None se per quell'anno non è pubblicato."""
    try:
        import certifi

        contesto = ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        contesto = ssl.create_default_context()
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120, context=contesto) as r:
            return zipfile.ZipFile(io.BytesIO(r.read()))
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise
    except zipfile.BadZipFile:
        return None


def testo(z: zipfile.ZipFile, codifica: str):
    nomi = [n for n in z.namelist() if n.endswith(".csv")]
    if len(nomi) != 1:
        sys.exit(f"ISTAT: atteso un file CSV, trovati {nomi}")
    return io.TextIOWrapper(z.open(nomi[0]), encoding=codifica, newline="")


def leggi_bilancio(anno: int, noti: set[str]) -> dict[str, dict] | None:
    z = scarica(f"{BASE}/d7b/Bilancio_demografico_mensile_{anno}.zip")
    if not z:
        return None
    mesi: dict[tuple[str, str], tuple] = {}
    for r in csv.DictReader(testo(z, "latin-1"), delimiter=";"):
        if r["Codice comune"] not in noti or r["Sesso"] != "Totale" or r["Mese"] not in MESI:
            continue
        variazione = next(v for k, v in r.items() if "variazioni territoriali" in k)
        valori = tuple(int(x or 0) for x in (r["Popolazione inizio periodo"], r["Popolazione fine periodo"], variazione, *(r[c] for c in FLUSSI.values())))
        # Nel file la stessa riga compare più volte: se è identica conta una volta, se è diversa ci si ferma.
        if mesi.setdefault((r["Codice comune"], r["Mese"]), valori) != valori:
            sys.exit(f"ISTAT {anno}: due righe diverse per {r['Comune']}, mese {r['Mese']}")
    if not mesi:
        return None
    if len(mesi) != 12 * len(noti):
        print(f"- ISTAT {anno}: anno non completo")
        return None
    comuni = {}
    for i in noti:
        righe = [mesi[i, str(m)] for m in range(1, 13)]
        inizio, fine = righe[0][0], righe[-1][1]
        variazione, *flussi = (sum(x) for x in list(zip(*righe))[2:])
        f = dict(zip(FLUSSI, flussi))
        if inizio + variazione + f["nati"] - f["morti"] + f["daComuni"] - f["versoComuni"] + f["daEstero"] - f["versoEstero"] != fine:
            sys.exit(f"ISTAT {anno}: il bilancio di {i} non torna")
        comuni[i] = {"inizio": inizio, "fine": fine, **f}
    return comuni


def leggi_eta(anno: int, noti: set[str]) -> dict[str, dict] | None:
    z = scarica(f"{BASE}/posas/POSAS_{anno}_it_Comuni.zip")
    if not z:
        return None
    f = testo(z, "utf-8-sig")
    next(f)  # il titolo della tavola
    comuni: dict[str, dict] = {}
    for r in csv.DictReader(f, delimiter=";"):
        if r["Codice comune"] not in noti:
            continue
        c, eta, n = comuni.setdefault(r["Codice comune"], dict.fromkeys(["totale", *ETA], 0)), int(r["Età"]), int(r["Totale"])
        if eta == 999:
            c["totale"] = n
            continue
        for k, (da, a) in ETA.items():
            if da <= eta <= a:
                c[k] += n
    if set(comuni) != noti:
        sys.exit(f"ISTAT {anno}: età per {len(comuni)} Comuni su {len(noti)}")
    return comuni


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    noti = {c["istat"] for c in json.loads((ROOT / "src/data/comuni.json").read_text(encoding="utf-8"))["comuni"]}
    oggi = datetime.now(timezone.utc)
    bilanci: dict[int, dict] = {}
    for anno in range(oggi.year, oggi.year - 6, -1):
        if len(bilanci) < ANNI and (b := leggi_bilancio(anno, noti)):
            bilanci[anno] = b
    anni = sorted(bilanci)
    if len(anni) != ANNI or anni[-1] - anni[0] != ANNI - 1:
        sys.exit(f"ISTAT: attesi {ANNI} anni interi di fila, trovati {anni}")
    # L'età all'inizio e alla fine degli stessi tre anni.
    date = [anni[0], anni[-1] + 1]
    with ThreadPoolExecutor(2) as gruppo:
        eta = dict(zip(date, gruppo.map(lambda a: leggi_eta(a, noti), date)))
    if any(e is None for e in eta.values()):
        sys.exit(f"ISTAT: manca la popolazione per età del {' o del '.join(str(a) for a, e in eta.items() if e is None)}")
    payload = {
        "id": "popolazione", "titolo": "Chi nasce, chi arriva e chi parte", "anni": anni, "date": date,
        "comuni": {i: {"flussi": {str(a): bilanci[a][i] for a in anni}, "eta": {str(a): eta[a][i] for a in date}} for i in sorted(noti)},
    }
    if OUT.exists() and {k: v for k, v in json.loads(OUT.read_text(encoding="utf-8")).items() if k not in ("generato", "estratto")} == payload:
        print("= popolazione.json (invariato)")
        return
    completo = {**payload, "estratto": {"url": "https://demo.istat.it/"}, "generato": oggi.isoformat()}
    OUT.write_text(json.dumps(completo, ensure_ascii=False, separators=(",", ":")).replace('}},"0', '}},\n"0') + "\n", encoding="utf-8", newline="\n")
    print(f"✓ {CONFIG['regione'].get('nome', 'regione')}: popolazione di {len(noti)} Comuni, {anni[0]}-{anni[-1]} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
