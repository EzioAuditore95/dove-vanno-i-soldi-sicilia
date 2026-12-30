#!/usr/bin/env python3
"""Tutti i Comuni della regione, dalla mappa del progetto nazionale DoveVannoINostriSoldi:

  comuni   indicatori di ogni Comune, tutti gli anni disponibili, con chi lo paga e
           chi viene pagato (SIOPE), appalti (ANAC), redditi (MEF), crisi (Corte dei conti)
           → src/data/comuni.json
  confini  i confini ISTAT dei Comuni come tracciati SVG → src/data/confini.json

Uso:  python3 -I scripts/estrai-comuni.py [comuni] [confini]     (senza argomenti: tutti)

Ogni file scaricato è controllato con l'impronta scritta nel manifesto. Non servono
librerie esterne.
"""
import gzip
import hashlib
import json
import re
import ssl
import struct
import subprocess
import sys
import unicodedata
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data"
CONFIG = json.loads((ROOT / "scripts" / "regione.config.json").read_text(encoding="utf-8"))
REPO = "https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi"
RAW = "https://raw.githubusercontent.com/Italian-Builders-Org/DoveVannoINostriSoldi"
GENERATI = "src/data/generated"
MAPPA = "public/mappe/comuni"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
# I confini della mappa nazionale: archi condivisi tra Comuni vicini, in coordinate intere
# (Web Mercator), con numeri di lunghezza variabile. Vedi src/lib/comuni-map/geometry.ts del progetto.
FIRMA = b"DVNSCOM1"
LARGHEZZA = 1400
MARGINE = 8

# Indicatori tenuti per ogni Comune. Manca apposta «aggiudicato»: la somma ANAC non corretta contiene importi sbagliati di mille volte (si usano i contratti ripuliti di «sedi»). OpenCivitas (oc*) e l'Indice nazionale non coprono la Sicilia.
SERIE = [
    "spesa", "correnti", "investimenti", "prestiti", "giro", "incassi", "tributi", "trasferimenti", "extratributarie",
    "incassiCapitale", "prestitiNuovi", "anticipazioni", "autonomia", "reddito", "imposta", "contribuenti", "redditiBassi",
    "redditiAlti", "ritardo", "differenziata", "senzaGara", "primoFornitore", "gare", "aggiudicazioni",
    "pnrrEuro", "pnrrProgetti", "pnrrAttuatore", "scuole", "personale", "immobili", "immobiliVuoti", "popolazione", "vecchiaia",
]


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


class Mappa:
    """I file della mappa a un commit preciso, con le impronte di quelli usati."""

    def __init__(self):
        testa = subprocess.run(["git", "ls-remote", f"{REPO}.git", "HEAD"], capture_output=True, text=True, timeout=60, check=True).stdout
        self.commit = testa.split()[0]
        self.usati = []

    def scarica(self, percorso: str, atteso: str | None = None) -> bytes:
        req = urllib.request.Request(f"{RAW}/{self.commit}/{percorso}", headers=UA)
        with urllib.request.urlopen(req, timeout=60, context=contesto_ssl()) as r:
            dati = r.read()
        if percorso.endswith(".gz"):
            dati = gzip.decompress(dati)
        impronta = hashlib.sha256(dati).hexdigest()  # il manifesto dà l'impronta del file decompresso
        if atteso and impronta != atteso:
            sys.exit(f"{percorso}: impronta diversa da quella del manifesto")
        self.usati.append({"percorso": percorso, "sha256": impronta})
        return dati

    def leggi(self, percorso: str, atteso: str | None = None):
        return json.loads(self.scarica(percorso, atteso))

    def allegato(self, voce: dict):
        return self.leggi(f"{MAPPA}/{voce['file']}", voce["sha256"])

    def estratto(self) -> dict:
        return {"repository": REPO, "commit": self.commit, "file": self.usati}


def della_regione(elenco: dict) -> list[int]:
    """Posizioni nell'elenco nazionale dei Comuni della regione scelta."""
    col = elenco["columns"].index("region")
    codici = [r["code"] for r in elenco["regions"]]
    return [i for i, r in enumerate(elenco["rows"]) if codici[r[col]] == CONFIG["regione"]["codice"]]


def slug(nome: str) -> str:
    piano = unicodedata.normalize("NFD", nome).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", piano).strip("-")


def sede_appalti(c: dict | None, indice: int, righe: list, col: dict) -> dict | None:
    """Dove hanno sede le imprese che vincono: in paese, altrove, sconosciuta."""
    if not c:
        return None
    qui = next((euro for luogo, euro, _ in c["top"] if luogo == indice), None)
    if qui is None and c["rest"][0] == 0:
        qui = 0
    return {
        "contratti": c["n"],
        "localizzato": sum(euro for _, euro, _ in c["top"]) + c["rest"][1],
        "inComune": qui,  # None: il Comune può stare tra i luoghi minori, che la fonte dà solo in somma
        "sconosciuta": c["unknown"],
        "luoghi": [[righe[i][col["name"]], euro, n] for i, euro, n in c["top"][:5]],
    }


def estrai_comuni(mappa: Mappa) -> dict:
    manifesto = mappa.leggi(f"{GENERATI}/comuni-map.json")
    elenco = mappa.allegato(manifesto["listing"])
    flussi = mappa.leggi(f"{GENERATI}/comuni-map-flows.json")
    unita = mappa.leggi(f"{GENERATI}/comuni-map-geometry.json")["units"]
    righe = elenco["rows"]
    col = {c: i for i, c in enumerate(elenco["columns"])}
    scelti = della_regione(elenco)
    schede, movimenti = {}, {}
    comuni = []
    for i in scelti:
        r = righe[i]
        istat = r[col["istat"]]
        prov = unita["provinces"][unita["provinceOf"][i]]
        if prov["code"] not in schede:
            schede[prov["code"]] = mappa.allegato(manifesto["sheets"][prov["code"]])["comuni"]
            movimenti[prov["code"]] = mappa.allegato(flussi["sheets"][prov["code"]])["comuni"]
        s, f = schede[prov["code"]][istat], movimenti[prov["code"]].get(istat, {})
        comuni.append({
            "istat": istat, "nome": r[col["name"]], "slug": slug(r[col["name"]]), "provincia": prov["sign"],
            "abitanti": r[col["population"]], "superficie": r[col["surface"]],
            "v": {k: s["v"][k] for k in SERIE},
            "fasce": s["irpef"]["bande"] if s.get("irpef") else None,
            "crisi": s.get("crisi"),
            "flussi": {a: {"in": f[a]["in"], "out": f[a]["out"]} for a in flussi["years"] if a in f},
            "sedi": {a: sede_appalti(f.get(a, {}).get("contracts"), i, righe, col) for a in flussi["contractYears"]},
        })
    comuni.sort(key=lambda c: c["slug"])
    if len({c["slug"] for c in comuni}) != len(comuni):
        sys.exit("Comuni: due Comuni hanno lo stesso indirizzo di pagina")
    sigle = {c["provincia"] for c in comuni}
    province = sorted(({"sigla": p["sign"], "nome": p["name"]} for p in unita["provinces"] if p["sign"] in sigle), key=lambda p: p["nome"])
    print(f"✓ {len(comuni)} Comuni in {len(province)} province, {len(SERIE)} serie")
    copertura = manifesto["coverage"]
    lacune = [g["reason"] for g in manifesto.get("crisisGaps", []) if g["regionCode"] == CONFIG["regione"]["codice"]]
    return {
        "id": "comuni",
        "titolo": "I Comuni della regione",
        "osservato": {"siopeChiuso": copertura["siope-pay-2025"]["observedAt"], "siopeInCorso": max(v["observedAt"] for k, v in copertura.items() if k.startswith("siope-"))},
        "lacuneCrisi": lacune,
        "anni": {k: [int(a) for a in manifesto["years"][k]] for k in SERIE},
        "gruppi": flussi["groups"],
        "province": province,
        "comuni": comuni,
    }


def decodifica_confini(dati: bytes) -> tuple[list[list[tuple[int, int]]], list[list[list[list[int]]]]]:
    """Archi (punti assoluti) e, per ogni Comune, poligoni → anelli → riferimenti agli archi (2·arco, +1 se al contrario)."""
    if dati[:8] != FIRMA:
        raise ValueError("confini: formato inatteso")
    n_archi, n_comuni = struct.unpack_from("<II", dati, 8)
    pos = 40

    def numero() -> int:
        nonlocal pos
        valore = spostamento = 0
        while True:
            b = dati[pos]
            pos += 1
            valore |= (b & 127) << spostamento
            spostamento += 7
            if not b & 128:
                return valore

    def con_segno() -> int:
        v = numero()
        return -(v + 1) // 2 if v % 2 else v // 2

    x = y = 0
    archi = []
    for _ in range(n_archi):
        linea = []
        for _ in range(numero()):
            x += con_segno()
            y += con_segno()
            linea.append((x, y))
        archi.append(linea)
    comuni = [[[[numero() for _ in range(numero())] for _ in range(numero())] for _ in range(numero())] for _ in range(n_comuni)]
    if pos != len(dati):
        raise ValueError("confini: byte in eccesso")
    return archi, comuni


def tracciato(punti: list[tuple[int, int]], chiuso: bool) -> str:
    """Tracciato SVG a passi relativi, senza punti ripetuti."""
    unici = [p for i, p in enumerate(punti) if i == 0 or p != punti[i - 1]]
    if chiuso and len(unici) > 1 and unici[0] == unici[-1]:
        unici.pop()
    if len(unici) < (3 if chiuso else 2):
        return ""
    passi = " ".join(f"{b[0] - a[0]} {b[1] - a[1]}" for a, b in zip(unici, unici[1:]))
    return f"M{unici[0][0]} {unici[0][1]}l{passi}{'z' if chiuso else ''}".replace(" -", "-")


def estrai_confini(mappa: Mappa) -> dict:
    manifesto = mappa.leggi(f"{GENERATI}/comuni-map.json")
    unita = mappa.leggi(f"{GENERATI}/comuni-map-geometry.json")["units"]
    elenco = mappa.allegato(manifesto["listing"])
    archi, forme = decodifica_confini(mappa.scarica(f"{MAPPA}/{manifesto['geometry']['file']}", manifesto["geometry"]["sha256"]))
    istat = [r[elenco["columns"].index("istat")] for r in elenco["rows"]]
    if len(forme) != len(istat):
        sys.exit("Confini: numero di Comuni diverso dall'elenco")
    scelti = della_regione(elenco)
    # Isole lontane dalla costa: si disegnano in un riquadro, sennò rimpiccioliscono tutto il resto.
    lontani = CONFIG.get("mappa", {}).get("riquadri", [])

    def punti(i: int) -> list[tuple[int, int]]:
        return [p for poligono in forme[i] for anello in poligono for rif in anello for p in archi[rif // 2]]

    vicini = [p for i in scelti if istat[i] not in lontani for p in punti(i)]
    x0, y0 = min(p[0] for p in vicini), min(p[1] for p in vicini)
    scala = LARGHEZZA / (max(p[0] for p in vicini) - x0)
    altezza = round((max(p[1] for p in vicini) - y0) * scala)
    spostamenti, riquadri, sinistra = {}, [], 0
    for i in (i for i in scelti if istat[i] in lontani):
        p = punti(i)
        bx, by = min(a for a, _ in p), min(b for _, b in p)
        w, h = round((max(a for a, _ in p) - bx) * scala), round((max(b for _, b in p) - by) * scala)
        spostamenti[i] = (sinistra + MARGINE - round((bx - x0) * scala), altezza - h - MARGINE - round((by - y0) * scala))
        riquadri.append({"x": sinistra, "y": altezza - h - 2 * MARGINE, "w": w + 2 * MARGINE, "h": h + 2 * MARGINE})
        sinistra += w + 3 * MARGINE

    def sposta(linea, i):
        dx, dy = spostamenti.get(i, (0, 0))
        return [(round((x - x0) * scala) + dx, round((y - y0) * scala) + dy) for x, y in linea]

    comuni, di_chi = {}, {}
    for i in scelti:
        pezzi = []
        for poligono in forme[i]:
            for anello in poligono:
                linea = []
                for rif in anello:
                    arco = archi[rif // 2]
                    linea += arco[::-1] if rif % 2 else arco
                    di_chi.setdefault(rif // 2, []).append(i)
                pezzi.append(tracciato(sposta(linea, i), True))
        comuni[istat[i]] = "".join(pezzi)
        if not comuni[istat[i]]:
            sys.exit(f"Confini: {istat[i]} troppo piccolo per essere disegnato")
    tra_province = [a for a, di in sorted(di_chi.items()) if len(di) == 2 and unita["provinceOf"][di[0]] != unita["provinceOf"][di[1]]]
    print(f"✓ confini di {len(comuni)} Comuni, {LARGHEZZA}×{altezza}")
    return {
        "id": "confini-regione",
        "fonte": "ISTAT, confini delle unità amministrative al 1° gennaio 2026, versione generalizzata e semplificata dal progetto DoveVannoINostriSoldi",
        "larghezza": LARGHEZZA,
        "altezza": altezza,
        "riquadri": riquadri,
        "province": "".join(tracciato(sposta(archi[a], -1), False) for a in tra_province),
        "comuni": comuni,
    }


ESTRATTI = {"comuni": ("comuni.json", estrai_comuni), "confini": ("confini.json", estrai_confini)}


def scrivi(nome: str, payload: dict, mappa: Mappa) -> None:
    """Scrive solo se i dati sono cambiati: la data di generazione da sola non conta."""
    dest = OUT / nome
    if dest.exists():
        prima = json.loads(dest.read_text(encoding="utf-8"))
        if {k: v for k, v in prima.items() if k not in ("generato", "estratto")} == payload:
            print(f"= {nome} (invariato)")
            return
    completo = {**payload, "estratto": mappa.estratto(), "generato": datetime.now(timezone.utc).isoformat()}
    OUT.mkdir(parents=True, exist_ok=True)
    # Una riga per Comune: il file resta leggibile nei confronti di git senza triplicare di peso.
    testo = json.dumps(completo, ensure_ascii=False, separators=(",", ":")).replace('{"istat":', '\n{"istat":')
    dest.write_text(testo + "\n", encoding="utf-8", newline="\n")
    print(f"✓ {nome} ({dest.stat().st_size // 1024} KB)")


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    scelti = sys.argv[1:] or list(ESTRATTI)
    if ignoti := [s for s in scelti if s not in ESTRATTI]:
        sys.exit(f"Estratto sconosciuto: {', '.join(ignoti)} (ci sono: {', '.join(ESTRATTI)})")
    for s in scelti:
        nome, estrai = ESTRATTI[s]
        mappa = Mappa()
        scrivi(nome, estrai(mappa), mappa)


if __name__ == "__main__":
    main()
