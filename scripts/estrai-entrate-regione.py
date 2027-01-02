#!/usr/bin/env python3
"""Incassi di cassa SIOPE della Regione, voce per voce → src/data/entrate-regione.json

Uso:  python3 -I scripts/estrai-entrate-regione.py

I file open data SIOPE (circa 40 MB per anno) restano in .cache/siope/. Da alcune reti
www.siope.it chiude la connessione: il workflow «Aggiorna dati» di GitHub invece ci arriva.
Ogni codice SIOPE finisce in un gruppo solo, quindi i gruppi sommati danno il totale.
Non servono librerie esterne.
"""
import csv
import hashlib
import io
import json
import ssl
import sys
import time
import urllib.error
import urllib.request
import zipfile
from collections import Counter, defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache" / "siope"
OUT = ROOT / "src" / "data" / "entrate-regione.json"
CONFIG = json.loads((ROOT / "scripts" / "regione.config.json").read_text(encoding="utf-8"))["regione"]
BASE = "https://www.siope.it/documenti/siope2/open/last"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}

# Per ogni codice vale il primo gruppo il cui prefisso corrisponde (piano dei conti, D.Lgs. 118/2011).
GRUPPI = [
    ("tributi", "Imposte e tasse", ["1"]),
    ("stato", "Dallo Stato e da altre amministrazioni centrali", ["2.01.01.01", "4.02.01.01", "4.03.01.01", "4.03.10.01"]),
    ("ue", "Dall'Unione europea", ["2.01.05", "4.02.05", "4.03.14"]),
    ("trasferimenti", "Da altri enti, imprese e famiglie", ["2", "4.02", "4.03"]),
    ("servizi", "Tariffe, concessioni, multe e rimborsi", ["3"]),
    ("beni", "Vendite e altre entrate per investimenti", ["4"]),
    ("crediti", "Crediti riscossi e attività finanziarie", ["5"]),
    ("prestiti", "Nuovi prestiti", ["6"]),
]
# Da regolarizzare, anticipazioni di cassa e partite di giro: non sono entrate proprie.
FUORI = ("0", "7", "9")
# Il giro dal conto della sanità a quello ordinario. Negli anni in cui c'è, i tributi per la sanità
# passano da un conto separato; dove manca (2026) restano nel conto ordinario e il totale non si confronta.
CONTO_SANITA = "9.01.99.04.001"
TENTATIVI = 3


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


def scarica(nome: str) -> Path | None:
    CACHE.mkdir(parents=True, exist_ok=True)
    dest = CACHE / nome
    tmp = dest.with_suffix(".part")
    for tentativo in range(TENTATIVI):
        try:
            with urllib.request.urlopen(urllib.request.Request(f"{BASE}/{nome}", headers=UA), timeout=90, context=contesto_ssl()) as r, open(tmp, "wb") as f:
                while blocco := r.read(1 << 20):
                    f.write(blocco)
            tmp.replace(dest)
            return dest
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
            raise
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
            print(f"  {nome}: {e}", flush=True)
            time.sleep(10 * 2**tentativo)
    sys.exit(f"SIOPE non risponde dopo {TENTATIVI} tentativi: restano i dati precedenti")


def righe(percorso: Path, prefisso: str):
    with zipfile.ZipFile(percorso) as z:
        nome = next(n for n in z.namelist() if n.startswith(prefisso))
        with z.open(nome) as f:
            yield from csv.reader(io.TextIOWrapper(f, encoding="latin-1", newline=""))


def gruppo(codice: str) -> str:
    g = next((g for g, _, prefissi in GRUPPI if codice.startswith(tuple(prefissi))), None)
    return g or sys.exit(f"SIOPE: codice di entrata senza gruppo: {codice}")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    oggi = datetime.now(timezone.utc)
    anagrafiche = scarica("SIOPE_ANAGRAFICHE.zip") or sys.exit("SIOPE: anagrafiche non trovate")
    # Enti: [codice, inizio, fine, cod. fiscale, nome, cod. comune, cod. provincia, popolazione, sottocomparto]
    enti = [r for r in righe(anagrafiche, "ANAG_ENTI_SIOPE") if CONFIG["nome"].upper() in r[4].upper() and r[8].startswith("REGION") and r[2].startswith("9999")]
    regione = [r for r in enti if r[4].upper().startswith("REGIONE")]
    if len(regione) != 1:
        sys.exit(f"SIOPE: atteso un solo ente Regione, trovati {[(r[0], r[4], r[8]) for r in enti]}")
    ente = regione[0][0]
    nomi = {}
    for r in righe(anagrafiche, "ANAG_CODGEST_ENTRATE"):
        if r[0] not in nomi or r[3] > nomi[r[0]][1]:
            nomi[r[0]] = (" ".join(r[2].split()), r[3])
    anni, usati = [], []
    for anno in range(oggi.year - 2, oggi.year + 1):
        nome = f"SIOPE_ENTRATE.{anno}.zip"
        z = scarica(nome)
        if z is None:
            print(f"- SIOPE entrate {anno}: non ancora pubblicato")
            continue
        usati.append({"url": f"{BASE}/{nome}", "sha256": hashlib.sha256(z.read_bytes()).hexdigest()})
        voci, gruppi, titoli, mese, sanita = Counter(), defaultdict(int), Counter(), 0, 0
        # Righe: [codice ente, anno, mese, codice gestionale, importo in centesimi]
        for r in righe(z, "ENTRATE_"):
            if r[0] != ente:
                continue
            codice, cent = r[3], int(r[4])
            mese = max(mese, int(r[2]))
            titoli[codice[0]] += cent
            if codice == CONTO_SANITA:
                sanita += cent
            if codice.startswith(FUORI):
                continue
            voci[codice] += cent
            gruppi[gruppo(codice)] += cent
        if not voci:
            sys.exit(f"SIOPE entrate {anno}: nessun incasso per la Regione")
        print(f"✓ SIOPE entrate {anno}: {sum(voci.values()) / 1e11:.2f} miliardi fino al mese {mese}; per titolo", {k: round(v / 1e8) for k, v in sorted(titoli.items())})
        anni.append({
            "anno": anno,
            "ultimoMese": mese,
            "completo": mese == 12 and anno < oggi.year,
            "totale": round(sum(voci.values()) / 100),
            "contoSanita": round(sanita / 100),
            "gruppi": {g: round(gruppi[g] / 100) for g, _, _ in GRUPPI},
            "voci": [{"codice": k, "nome": nomi.get(k, ("Voce senza nome",))[0], "euro": round(v / 100), "gruppo": gruppo(k)} for k, v in voci.most_common(40)],
        })
    if not any(a["completo"] and a["contoSanita"] for a in anni):
        sys.exit("SIOPE entrate: nessun anno completo e confrontabile")
    payload = {"id": "entrate-regione", "titolo": f"Gli incassi della {CONFIG['ente']}", "gruppi": [{"id": g, "nome": n} for g, n, _ in GRUPPI], "anni": anni}
    if OUT.exists():
        prima = json.loads(OUT.read_text(encoding="utf-8"))
        if {k: v for k, v in prima.items() if k not in ("generato", "estratto")} == payload:
            print("= entrate-regione.json (invariato)")
            return
    completo = {**payload, "estratto": {"file": usati}, "generato": oggi.isoformat()}
    OUT.write_text(json.dumps(completo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print("✓ entrate-regione.json")


if __name__ == "__main__":
    main()
