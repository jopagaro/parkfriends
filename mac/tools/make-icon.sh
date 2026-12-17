#!/usr/bin/env bash
# Regenerates mac/Resources/AppIcon.icns (+ AppIcon.png preview) from the game's own Shelly sprite,
# rendered headlessly (hidden WebKit tool). build.sh bundles Resources/AppIcon.icns when present.
set -euo pipefail
MAC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
mkdir -p "$MAC/Resources"
"$MAC/tools/hidden-webkit.sh" --icon --out "$MAC/Resources"
