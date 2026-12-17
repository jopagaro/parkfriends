#!/usr/bin/env bash
# Hidden WebKit render check: is the game's CSS-upscaled canvas pixel-sharp in WKWebView?
# No visible window, no Dock icon, no sound; doesn't launch or touch the app or its saves.
#
#   mac/tools/sharpness-check.sh [out-dir] [--scale 2] [--size 1280x720]
set -euo pipefail
OUT="${1:-${TMPDIR:-/tmp}/pf-sharpness}"; shift || true
"$(dirname "${BASH_SOURCE[0]}")/hidden-webkit.sh" --out "$OUT" "$@"
echo "PNGs + report.json in $OUT"
