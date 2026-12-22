#!/bin/bash
# Every picture in the winter issue, from the scene to the files the site serves.
#   python3 -m pip install bpy==5.3.1 numpy pillow OpenEXR     Blender as a Python module (Python 3.13)
#   ./render.sh                                                every scene, one at a time; Cycles uses all the cores
#   ./render.sh pins beads                                     only these
# Each scene renders to out/NAME.exr (linear light, not in git); export.py grades, crops and saves
# them to images/winter-2026/ as AVIF with a JPEG fallback. PYTHON picks the interpreter.
set -euo pipefail
cd "$(dirname "$0")"
PY=${PYTHON:-python3}
want=("$@")
run() {   # run NAME script args...
  local name=$1; shift
  if [ ${#want[@]} -eq 0 ] || [[ " ${want[*]} " == *" $name "* ]]; then
    "$PY" "$@" | grep RENDERED
    "$PY" export.py "$name"
  fi
}
cover() {   # the neighborhood dark and lit: export.py keeps the light alone as its own picture
  local view=$1; shift
  if [ ${#want[@]} -eq 0 ] || [[ " ${want[*]} " == *" cover-$view "* ]]; then
    "$PY" block.py "$@" out=cover-$view | grep RENDERED
    "$PY" block.py "$@" noise=0.04 spp=48 lit=0 out=cover-$view-dark | grep RENDERED
    "$PY" export.py "cover-$view"
  fi
}
cover wide w=2400 h=1500 spp=64 noise=0.03 tx=-6 key=0.9
cover tall w=1200 h=1900 spp=56 noise=0.035 view=tall key=0.9 near=1
run pins  pins.py  w=2000 h=1333 spp=72 noise=0.02 out=pins
run beads beads.py w=2000 h=1250 spp=56 noise=0.03 dust=4200 out=beads
run lot-lit   block.py w=2000 h=1250 spp=56 noise=0.035 dist=150 tx=14 ty=2 key=0.8 fstop=0.05 out=lot-lit
run lot-empty block.py w=1600 h=1155 spp=48 noise=0.04 dist=150 tx=22 ty=2 key=0.8 empty=1 fstop=0.05 out=lot-empty
for s in cone poppy matrix balance leaflet candle pencil claw two cards drop straw room stairs rows; do
  run $s specimens.py only=$s w=1000 h=1000 spp=48 noise=0.035
done
