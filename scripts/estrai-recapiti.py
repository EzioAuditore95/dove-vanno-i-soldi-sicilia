#!/usr/bin/env python3
"""La PEC a cui scrivere a ogni Comune, dall'Indice delle pubbliche amministrazioni → src/data/recapiti.json

Uso:  python3 -I scripts/estrai-recapiti.py

Un Comune può averne più di una: vale quella del protocollo, altrimenti la prima dell'elenco.
Non servono librerie esterne.
"""
import json
import re
import ssl
import sys
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "recapiti.json"
API = "https://indicepa.gov.it/ipa-dati/api/3/action"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
CATEGORIA = "L6"  # Comuni e loro consorzi e associazioni
PEC = re.compile(r"[\w.+-]+@[\w-]+(\.[\w-]+)+")


def chiedi(azione: str, **parametri) -> dict:
    try:
        import certifi

        contesto = ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        contesto = ssl.create_default_context()
    req = urllib.request.Request(f"{API}/{azione}?{urllib.parse.urlencode(parametri)}", headers=UA)
    with urllib.request.urlopen(req, timeout=60, context=contesto) as r:
        return json.load(r)["result"]


def pec(ente: dict) -> str | None:
    indirizzi = [ente[f"Mail{i}"].strip().lower() for i in range(1, 6) if ente[f"Mail{i}"] and (ente[f"Tipo_Mail{i}"] or "").lower() == "pec"]
    validi = [m for m in indirizzi if PEC.fullmatch(m)]
    return next((m for m in validi if "protocollo" in m), validi[0] if validi else None)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    noti = {c["istat"]: c["nome"] for c in json.loads((ROOT / "src/data/comuni.json").read_text(encoding="utf-8"))["comuni"]}
    risorsa = next(r["id"] for r in chiedi("package_show", id="enti")["resources"] if r["datastore_active"])
    elenco = chiedi("datastore_search", resource_id=risorsa, filters=json.dumps({"Codice_Categoria": CATEGORIA}), limit=20_000)
    if len(elenco["records"]) != elenco["total"]:
        sys.exit("Indice PA: elenco incompleto")
    trovati: dict[str, list[dict]] = {}
    for e in elenco["records"]:
        # Sotto lo stesso codice ISTAT ci sono anche consorzi e associazioni con sede nel Comune.
        if e["Codice_comune_ISTAT"] in noti and e["Denominazione_ente"].lower().startswith("comune "):
            trovati.setdefault(e["Codice_comune_ISTAT"], []).append(e)
    if doppi := [noti[i] for i, e in trovati.items() if len(e) > 1]:
        sys.exit(f"Indice PA: più enti per {doppi}")
    recapiti = {i: pec(trovati[i][0]) if i in trovati else None for i in sorted(noti)}
    if senza := [noti[i] for i, p in recapiti.items() if not p]:
        print(f"  senza PEC: {', '.join(senza)}")
    if len(senza) > len(noti) / 20:
        sys.exit("Indice PA: troppi Comuni senza PEC, il formato può essere cambiato")
    payload = {"id": "recapiti", "titolo": "Le PEC dei Comuni", "pec": recapiti}
    if OUT.exists() and {k: v for k, v in json.loads(OUT.read_text(encoding="utf-8")).items() if k not in ("generato", "estratto")} == payload:
        print("= recapiti.json (invariato)")
        return
    completo = {**payload, "estratto": {"url": "https://indicepa.gov.it/ipa-dati/dataset/enti"}, "generato": datetime.now(timezone.utc).isoformat()}
    OUT.write_text(json.dumps(completo, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    print(f"✓ PEC di {len(noti) - len(senza)} Comuni")


if __name__ == "__main__":
    main()
