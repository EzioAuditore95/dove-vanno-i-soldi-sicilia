#!/usr/bin/env python3
"""Rendiconti dei Comuni della regione da OpenBDAP (Ragioneria Generale dello Stato),
ultimi tre anni pubblicati → src/data/rendiconti.json

  riscossione  quanto si incassa nell'anno di IMU, TARI, multe e imposta di soggiorno rispetto all'accertato
  avanzo       risultato di amministrazione, parte disponibile, cassa, crediti dubbi
  parametri    gli otto parametri di deficitarietà strutturale (art. 242 TUEL)
  settori      spesa impegnata per missione, corrente e per investimenti
  programmi    la stessa spesa per i servizi più riconoscibili (mensa, asili, autobus, turismo...)

Uso:  python3 -I scripts/estrai-rendiconti.py [--forza]

Ogni anno è uno zip di circa 350 MB: il server accetta richieste parziali, quindi si
leggono solo i file che servono (circa 45 MB per anno), e solo se la loro impronta CRC è
diversa da quella dell'ultima estrazione. Non servono librerie esterne.
"""
import csv
import io
import json
import re
import ssl
import sys
import time
import urllib.error
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from decimal import Decimal
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "src" / "data" / "rendiconti.json"
CONFIG = json.loads((ROOT / "scripts" / "regione.config.json").read_text(encoding="utf-8"))
BASE = "https://openbdap.rgs.mef.gov.it"
UA = {"User-Agent": "Mozilla/5.0 (compatible; dove-vanno-i-soldi-civico)"}
ANNI = 3
FILE = {
    "entrate": "Allegato d Entrate per Categorie Enti Locali.csv",
    "risultato": "Allegato A Risultato di Amministrazione.csv",
    "parametri": "Parametri Obiettivi per Comuni.csv",
    "spese": "Rendiconto SDB Spese.csv",
}
# Titolo, tipologia e categoria del piano dei conti. La TARI ha due categorie: ogni Comune usa l'una o l'altra.
VOCI = {("01", "0101", "06"): "imu", ("01", "0101", "51"): "tari", ("01", "0101", "61"): "tari", ("01", "0101", "41"): "soggiorno", **{("03", "0200", f"0{n}"): "multe" for n in (1, 2, 3, 4)}}
RISULTATO = {"0507": "risultato", "0502": "disponibile", "0495": "cassa", "0491": "creditiDubbi"}
PARAMETRI = [f"000{n}" for n in range(1, 9)]
DEFICITARIO = "0010"
# Missioni che non sono un settore: accantonamenti, rate dei prestiti, anticipazioni di cassa, soldi di passaggio.
FUORI_SETTORE = {"20", "50", "60", "99"}
TITOLI = {"01": "corrente", "02": "investimenti"}
# Programmi di bilancio (missione e programma) che corrispondono a un servizio riconoscibile dai cittadini.
PROGRAMMI = {"0401", "0402", "0406", "0407", "0502", "0601", "0602", "0701", "0903", "0904", "1002", "1005", "1201", "1202", "1203", "1204", "1205"}


def url_anno(anno: int) -> str:
    return f"{BASE}/Datasets_FET/Rendiconto/{anno}/{anno}_Rendiconto%20-%20Schemi%20di%20bilancio.zip"


def contesto_ssl():
    try:
        import certifi

        return ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        return ssl.create_default_context()


class FileRemoto(io.RawIOBase):
    """Un file sul web letto a pezzi con l'intestazione Range, come se fosse aperto dal disco."""

    def __init__(self, url: str):
        self.url, self.pos, self.contesto = url, 0, contesto_ssl()
        _, self.dimensione = self._chiedi(0, 1)

    def _chiedi(self, da: int, a: int) -> tuple[bytes, int]:
        for tentativo in range(4):
            try:
                req = urllib.request.Request(self.url, headers={**UA, "Range": f"bytes={da}-{a}"})
                with urllib.request.urlopen(req, timeout=120, context=self.contesto) as r:
                    m = re.fullmatch(r"bytes \d+-\d+/(\d+)", r.headers.get("Content-Range", ""))
                    if r.status != 206 or not m:
                        raise ValueError("il server non ha risposto con una parte del file")
                    return r.read(), int(m[1])
            except urllib.error.HTTPError:
                raise
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                if tentativo == 3:
                    raise
                time.sleep(5 * 2**tentativo)
        raise AssertionError

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, da=io.SEEK_SET):
        self.pos = {io.SEEK_SET: 0, io.SEEK_CUR: self.pos, io.SEEK_END: self.dimensione}[da] + offset
        return self.pos

    def readinto(self, buffer):
        if self.pos >= self.dimensione:
            return 0
        corpo, _ = self._chiedi(self.pos, min(self.pos + len(buffer), self.dimensione) - 1)
        buffer[: len(corpo)] = corpo
        self.pos += len(corpo)
        return len(corpo)


def apri_anno(anno: int) -> zipfile.ZipFile | None:
    """Lo zip dell'anno, o None se non è pubblicato (il server risponde con una pagina al posto del file)."""
    try:
        return zipfile.ZipFile(io.BufferedReader(FileRemoto(url_anno(anno)), 4 << 20))
    except (ValueError, zipfile.BadZipFile):
        return None
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None
        raise


def membro(z: zipfile.ZipFile, fine: str) -> zipfile.ZipInfo:
    trovati = [i for i in z.infolist() if i.filename.endswith(fine)]
    if len(trovati) != 1:
        sys.exit(f"OpenBDAP: atteso un file «{fine}», trovati {len(trovati)}")
    return trovati[0]


def euro(s: str) -> Decimal:
    return Decimal(s.strip() or "0")


def righe(anno: int, info: zipfile.ZipInfo):
    """Righe dei Comuni della regione come dizionari, con il codice ISTAT a 6 cifre in «istat»."""
    with apri_anno(anno).open(info) as grezzo:
        lettore = csv.reader(io.TextIOWrapper(io.BufferedReader(grezzo, 1 << 20), encoding="latin-1", newline=""), delimiter=";")
        testa = [c.strip() for c in next(lettore)]
        tipo, regione = testa.index("Codice Tipologia Soggetto"), testa.index("Codice Regione")
        for r in lettore:
            if len(r) <= regione or r[tipo] != "ELCOMU" or r[regione].zfill(2) != CONFIG["regione"]["codice"]:
                continue
            d = dict(zip(testa, r))
            if d["Esercizio Finanziario"] != str(anno):
                sys.exit(f"OpenBDAP {anno}: riga dell'esercizio {d['Esercizio Finanziario']}")
            d["istat"] = d["Codice Provincia"].zfill(3) + d["Codice Comune"].zfill(3)
            yield d


def pulito(s: str) -> str:
    """Nomi delle missioni come li scrive la fonte, senza spazi doppi e con gli accenti ("attivita'" → "attività")."""
    s = re.sub(r"\s+", " ", s).replace(" ,", ",").strip()
    return re.sub(r"([aeiou])'(?=\s|$|,)", lambda m: {"a": "à", "e": "é", "i": "ì", "o": "ò", "u": "ù"}[m[1]], s)


def leggi_entrate(anno, info):
    enti = {}
    for d in righe(anno, info):
        voci = enti.setdefault(d["istat"], {})
        voce = VOCI.get((d["Codice Titolo Entrata Arconet"], d["Cod Tipologia Entrata Arconet"], d["Cod Categoria Entrata Arconet"]))
        if voce:
            v = voci.setdefault(voce, [Decimal(0), Decimal(0), Decimal(0)])
            for i, k in enumerate(("Accertamenti", "Riscossioni in C/Competenza", "Riscossioni in C/Residui")):
                v[i] += euro(d[k])
    # Senza un accertato positivo la quota incassata non esiste: la voce manca, non è zero.
    return {e: {k: [round(x) for x in v] for k, v in sorted(voci.items()) if v[0] > 0} for e, voci in enti.items()}


def leggi_risultato(anno, info):
    enti = {}
    for d in righe(anno, info):
        k = RISULTATO.get(d["Cod Voce Ris Amm Rend"])
        if k:
            e = enti.setdefault(d["istat"], {})
            if k in e:
                sys.exit(f"OpenBDAP {anno}: voce {k} doppia per {d['istat']}")
            e[k] = round(euro(d["Totale di Gestione"]))
    return {i: {k: e.get(k) for k in RISULTATO.values()} for i, e in enti.items()}


def leggi_parametri(anno, info):
    enti = {}
    for d in righe(anno, info):
        valore = next(v for k, v in d.items() if k.startswith("Valore Parametro"))
        if valore not in ("SI", "NO"):
            sys.exit(f"OpenBDAP {anno}: parametro con valore inatteso «{valore}»")
        enti.setdefault(d["istat"], {})[d["Codice Parametro Deficitario"]] = valore == "SI"
    for i, p in enti.items():
        if set(p) != {*PARAMETRI, DEFICITARIO}:
            sys.exit(f"OpenBDAP {anno}: parametri inattesi per {i}: {sorted(p)}")
    return {i: {"fuori": [int(k) for k in PARAMETRI if p[k]], "deficitario": p[DEFICITARIO]} for i, p in enti.items()}


def arrotonda(enti):
    """Per ogni ente e codice [corrente, investimenti] in euro interi; un codice senza importi non compare."""
    return {i: {c: [round(v["corrente"]), round(v["investimenti"])] for c, v in sorted(s.items()) if any(v.values())} for i, s in enti.items()}


def leggi_spese(anno, info):
    enti, programmi, nomi = {}, {}, {}
    for d in righe(anno, info):
        settori = enti.setdefault(d["istat"], {})
        servizi = programmi.setdefault(d["istat"], {})
        cod, titolo = d["Codice Missione Arconet"], TITOLI.get(d["Codice Titolo Spese Arconet"])
        if cod in FUORI_SETTORE or not titolo:
            continue
        nomi[cod] = pulito(d["Desc Missione Arconet"])
        s = settori.setdefault(cod, {"corrente": Decimal(0), "investimenti": Decimal(0)})
        s[titolo] += euro(d["Impegni"])
        if (programma := cod + d["Codice Programma Arconet"]) in PROGRAMMI:
            servizi.setdefault(programma, {"corrente": Decimal(0), "investimenti": Decimal(0)})[titolo] += euro(d["Impegni"])
    return arrotonda(enti), arrotonda(programmi), nomi


LETTORI = {"entrate": leggi_entrate, "risultato": leggi_risultato, "parametri": leggi_parametri, "spese": leggi_spese}


def main():
    sys.stdout.reconfigure(encoding="utf-8")  # la console di Windows non è UTF-8
    noti = {c["istat"] for c in json.loads((ROOT / "src/data/comuni.json").read_text(encoding="utf-8"))["comuni"]}
    prima = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else None
    adesso = datetime.now(timezone.utc)
    file = {}
    for anno in range(adesso.year, adesso.year - 8, -1):
        if len(file) == ANNI:
            break
        z = apri_anno(anno)
        if z:
            file[anno] = {k: membro(z, fine) for k, fine in FILE.items()}
        else:
            print(f"- OpenBDAP {anno}: non pubblicato")
    if not file:
        sys.exit("OpenBDAP: nessun rendiconto disponibile")
    if prima and max(file) < max(prima["anni"]):
        sys.exit("OpenBDAP: l'ultimo anno già estratto non è più disponibile, restano i dati precedenti")
    usati = [{"url": url_anno(a), "nome": i.filename, "crc32": f"{i.CRC:08x}"} for a in sorted(file) for i in file[a].values()]
    if prima and "--forza" not in sys.argv and prima["estratto"]["file"] == usati:
        print("= rendiconti.json (i file di OpenBDAP non sono cambiati)")
        return

    # Due file alla volta: con più connessioni insieme OpenBDAP smette di rispondere.
    with ThreadPoolExecutor(2) as gruppo:
        lavori = {(a, k): gruppo.submit(LETTORI[k], a, i) for a in file for k, i in file[a].items()}
        letti = {k: f.result() for k, f in lavori.items()}
    missioni, comuni = {}, {i: {} for i in sorted(noti)}
    for anno in sorted(file):
        spese, programmi, nomi = letti[anno, "spese"]
        missioni.update(nomi)
        entrate, risultato, parametri = (letti[anno, k] for k in ("entrate", "risultato", "parametri"))
        trovati = set(entrate) | set(risultato) | set(parametri) | set(spese)
        if ignoti := trovati - noti:
            sys.exit(f"OpenBDAP {anno}: Comuni sconosciuti {sorted(ignoti)}")
        for i in sorted(trovati):
            comuni[i][str(anno)] = {**(risultato.get(i) or dict.fromkeys(RISULTATO.values())), "parametri": parametri.get(i), "riscossione": entrate.get(i, {}), "settori": spese.get(i), "programmi": programmi.get(i)}
        print(f"✓ OpenBDAP {anno}: rendiconto di {len(trovati)} Comuni su {len(noti)}")
    payload = {"id": "rendiconti", "titolo": "I rendiconti dei Comuni", "anni": sorted(file), "missioni": dict(sorted(missioni.items())), "comuni": comuni}
    if prima and {k: v for k, v in prima.items() if k not in ("generato", "estratto")} == payload:
        print("= rendiconti.json (numeri invariati)")
        return
    completo = {**payload, "estratto": {"file": usati}, "generato": adesso.isoformat()}
    testo = json.dumps(completo, ensure_ascii=False, separators=(",", ":")).replace('},"0', '},\n"0')
    OUT.write_text(testo + "\n", encoding="utf-8", newline="\n")
    print(f"✓ rendiconti.json ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
