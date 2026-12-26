#!/bin/bash
# Regenera todo lo que sale de Blender. Uso: blender/generar.sh [carpeta de trabajo]
set -e
cd "$(dirname "$0")/.."; O=${1:-/tmp/camp-nou}; mkdir -p "$O"
B="${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender} -b --factory-startup --python-exit-code 1 -P"; PY=${PYTHON:-python3}
if [ "$2" != luz ]; then $B blender/1_butaca.py -- "$O" . > "$O/1.log"; $B blender/2_texturas.py -- "$O" > "$O/2.log"; fi
node blender/3_exportar.mjs "$O" > "$O/3.log"
$B blender/4_noche.py -- "$O" entorno > "$O/4e.log"
$B blender/4_noche.py -- "$O" hornea 0/2 > "$O/4a.log" & A=$!; $B blender/4_noche.py -- "$O" hornea 1/2 > "$O/4b.log" & wait $A; wait $!
$PY blender/5_empaquetar.py "$O" ../public/camp-nou/assets
