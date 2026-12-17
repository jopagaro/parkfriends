#!/usr/bin/env bash
# Hidden WebKit render check: is the game's CSS-upscaled canvas pixel-sharp in WKWebView at 2x?
# Builds tools/webkit_snapshot.swift against the app's scheme handler + bridge and runs it.
# No visible window, no Dock icon, no sound, doesn't touch the app or its saves.
#
#   mac/tools/sharpness-check.sh [out-dir] [--scale 2] [--size 1280x720]
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:-${TMPDIR:-/tmp}/pf-sharpness}"; shift || true
BIN="$HERE/build/tools/webkit-snapshot"
mkdir -p "$(dirname "$BIN")"
swiftc -swift-version 6 -parse-as-library -O -framework AppKit -framework WebKit \
  "$HERE/tools/webkit_snapshot.swift" "$HERE/Sources/GameSchemeHandler.swift" "$HERE/Sources/NativeBridge.swift" \
  -framework QuartzCore -o "$BIN"
"$BIN" --game-dir "$HERE/../game" --out "$OUT" "$@"
echo "PNGs + report.json in $OUT"
