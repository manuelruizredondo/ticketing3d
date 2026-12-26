#!/bin/bash
# Regenera la luz y el parqué del Palau. Uso: palau/blender/generar.sh [carpeta de trabajo]
set -e
cd "$(dirname "$0")/.."; O=${1:-/tmp/palau}; mkdir -p "$O"
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender} -b --factory-startup --python-exit-code 1 -P"; PY=${PYTHON:-python3}
[ -f "$O/parquet.png" ] || $B blender/1_parquet.py -- "$O" > "$O/1.log"
node --import ./registro.mjs blender/2_exportar.mjs "$O" > "$O/2.log"
for m in entorno suelo suelo-libre suelo-hielo hornea; do $B blender/3_luz.py -- "$O" $m > "$O/3-$m.log"; done
$PY blender/4_empaquetar.py "$O" ../../public/palau/assets
