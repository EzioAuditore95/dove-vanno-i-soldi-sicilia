#!/usr/bin/env bash
# Scarica dal progetto nazionale DoveVannoINostriSoldi SOLO i file che servono a
# estrai-regione.py e estrai-pnrr.py. I dati dei Comuni li scarica estrai-comuni.py.
#
# Uso: bash scripts/scarica-upstream.sh            → .cache/upstream
#      UPSTREAM_DIR=/altra/cartella bash scripts/scarica-upstream.sh
set -euo pipefail
export MSYS_NO_PATHCONV=1

REPO="https://github.com/Italian-Builders-Org/DoveVannoINostriSoldi.git"
DEST="${UPSTREAM_DIR:-.cache/upstream}"
R="/src/data/generated/integrated/rows"

if [ -d "$DEST/.git" ]; then
  git -C "$DEST" fetch --quiet --depth 1 origin HEAD
  AGGIORNA=1
else
  git clone --quiet --depth 1 --filter=blob:none --no-checkout "$REPO" "$DEST"
  AGGIORNA=0
fi
git -C "$DEST" sparse-checkout set --no-cone \
  "$R/siope-uscite-regioni.part-*" \
  "$R/siope-uscite-asl.part-*" \
  "$R/siope-uscite-citta-metropolitane.part-*" \
  "$R/siope-uscite-province.part-*" \
  "$R/pnrr-progetti.part-*"
if [ "$AGGIORNA" = 1 ]; then git -C "$DEST" checkout --quiet --detach FETCH_HEAD; else git -C "$DEST" checkout --quiet; fi
echo "Progetto nazionale @ $(git -C "$DEST" rev-parse --short=12 HEAD) in $DEST"
