#!/bin/sh
# Rebuilds app/fonts/material-icons.otf: the Material Icons font reduced to the glyphs used by app/js/icons.js.
# Source font and subsetting tool: the Flutter SDK installed on this machine (FLUTTER, default C:/dev/flutter).
set -e
FLUTTER="${FLUTTER:-C:/dev/flutter}"
HERE="$(cd "$(dirname "$0")/.." && pwd -W 2>/dev/null || pwd)"
CODES="e387 e40d e6a5 e57f e567 e4cc e08f e2a3 e4d4 e366 e30f e514 e314 e1b9 e4e3 e047 e23e e4cb e523 e486 e1e5 e380 e424 e1bf e5bd e25b e25c e5f9 e5fc e5fa e556 e47c e619 e0b6 e0a3 e2be e156 e258 e259 e356 e092 e627 e353 e354 e355 e5d2"
DEC=""
for c in $CODES; do DEC="$DEC $((0x$c))"; done
echo "$DEC" | "$FLUTTER/bin/cache/artifacts/engine/windows-x64/font-subset.exe" "$HERE/app/fonts/material-icons.otf" "$FLUTTER/bin/cache/artifacts/material_fonts/materialicons-regular.otf"
