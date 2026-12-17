#!/usr/bin/env bash
# Compiles (when sources changed) and runs the hidden WebKit tool (webkit_snapshot.swift):
# no visible window, no Dock icon, no sound; never launches Park Friends.app or touches its saves.
#   mac/tools/hidden-webkit.sh --out <dir> [--size WxH] [--scale N]   sharpness check
#   mac/tools/hidden-webkit.sh --out <dir> --icon                     app icon from the game's art
#   mac/tools/hidden-webkit.sh --menu-check [--debug] [--app <.app>]  menu bar + About options
set -euo pipefail
MAC="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="$MAC/build/tools/webkit-snapshot"
SRCS=("$MAC/tools/webkit_snapshot.swift" "$MAC/tools/game_icon.swift" "$MAC/Sources/AppChrome.swift"
      "$MAC/Sources/GameSchemeHandler.swift" "$MAC/Sources/NativeBridge.swift")
stale=0; [[ -x "$BIN" ]] || stale=1
for s in "${SRCS[@]}"; do [[ "$s" -nt "$BIN" ]] && stale=1; done
if [[ $stale == 1 ]]; then
  mkdir -p "$(dirname "$BIN")"
  swiftc -swift-version 6 -parse-as-library -O -framework AppKit -framework WebKit -framework QuartzCore \
    "${SRCS[@]}" -o "$BIN"
fi
exec "$BIN" --game-dir "$MAC/../game" "$@"
