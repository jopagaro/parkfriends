#!/usr/bin/env bash
# Builds "mac/build/Park Friends.app": a native AppKit + WKWebView wrapper around ../game.
# Needs only the Xcode command line tools (swiftc, codesign, iconutil); no Xcode GUI, no deps.
#
#   ./build.sh               release build (bundled game, no Reload menu)
#   ./build.sh --debug       debug build (Reload Cmd+R, Web Inspector, serves ../game live)
#   ./build.sh --universal   arm64 + x86_64 binary
#   ./build.sh --run         build, then open the app
#   GAME_DIR=/path ./build.sh   bundle a different game folder
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GAME_DIR="$(cd "${GAME_DIR:-$HERE/../game}" && pwd)"
BUILD_DIR="$HERE/build"
APP_NAME="Park Friends"
EXEC_NAME="ParkFriends"
BUNDLE_ID="com.parkfriends.desktop"   # never reuse the old SwiftUI app's id (Game.parkfriends)
VERSION="${VERSION:-0.1.0}"
BUILD_NUMBER="$(date +%Y%m%d%H%M)"
MIN_MACOS="13.0"

CONFIG=release; UNIVERSAL=0; RUN=0
for arg in "$@"; do
  case "$arg" in
    --debug) CONFIG=debug ;;
    --release) CONFIG=release ;;
    --universal) UNIVERSAL=1 ;;
    --run) RUN=1 ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *) echo "unknown option: $arg" >&2; exit 2 ;;
  esac
done

[[ -f "$GAME_DIR/index.html" ]] || { echo "error: no index.html in $GAME_DIR" >&2; exit 1; }
command -v swiftc >/dev/null || { echo "error: swiftc not found (xcode-select --install)" >&2; exit 1; }
# Rebuilding replaces the app bundle in place, which kills a running copy mid-game. Refuse instead.
if pgrep -x ParkFriends >/dev/null; then
  echo "error: Park Friends is running (someone may be playing it). Quit it first, then rebuild." >&2; exit 3
fi

APP="$BUILD_DIR/$APP_NAME.app"
CONTENTS="$APP/Contents"
OBJ="$BUILD_DIR/obj-$CONFIG"
echo "==> $CONFIG build of '$APP_NAME' from $GAME_DIR"

rm -rf "$APP"
mkdir -p "$CONTENTS/MacOS" "$CONTENTS/Resources" "$OBJ"

# ---- compile ---------------------------------------------------------------------------------
SWIFT_FLAGS=(-swift-version 6 -framework AppKit -framework WebKit -module-name ParkFriends)
if [[ $CONFIG == debug ]]; then SWIFT_FLAGS+=(-Onone -g -D DEBUG); else SWIFT_FLAGS+=(-O -whole-module-optimization); fi
SOURCES=("$HERE"/Sources/*.swift)

HOST_ARCH="$(uname -m)"
if [[ $UNIVERSAL == 1 ]]; then ARCHS=(arm64 x86_64); else ARCHS=("$HOST_ARCH"); fi
SLICES=()
for arch in "${ARCHS[@]}"; do
  echo "==> swiftc ($arch)"
  swiftc "${SWIFT_FLAGS[@]}" -target "$arch-apple-macos$MIN_MACOS" "${SOURCES[@]}" -o "$OBJ/$EXEC_NAME-$arch"
  SLICES+=("$OBJ/$EXEC_NAME-$arch")
done
if [[ ${#SLICES[@]} -gt 1 ]]; then
  lipo -create "${SLICES[@]}" -output "$CONTENTS/MacOS/$EXEC_NAME"
else
  cp "${SLICES[0]}" "$CONTENTS/MacOS/$EXEC_NAME"
fi

# ---- game files ------------------------------------------------------------------------------
# Everything the browser would load. Docs and node-only tooling stay out; the dev pages in tools/
# ship in debug builds only.
RSYNC_EXCLUDES=(--exclude '.*' --exclude 'docs/' --exclude '*.md' --exclude '*.mjs' --exclude 'node_modules/')
[[ $CONFIG == release ]] && RSYNC_EXCLUDES+=(--exclude 'tools/')
rsync -a --delete "${RSYNC_EXCLUDES[@]}" "$GAME_DIR/" "$CONTENTS/Resources/game/"
echo "==> bundled game: $(find "$CONTENTS/Resources/game" -type f | wc -l | tr -d ' ') files, $(du -sh "$CONTENTS/Resources/game" | cut -f1)"

# ---- icon ------------------------------------------------------------------------------------
# Resources/AppIcon.icns is the real icon, rendered from the game's own Shelly sprite by
# tools/make-icon.sh (hidden WebKit, run it again after the sprite changes). Without it, fall back
# to Resources/AppIcon.png, then to the generated placeholder (tools/make_icon.swift).
HAS_ICON=0
if [[ -f "$HERE/Resources/AppIcon.icns" ]]; then
  cp "$HERE/Resources/AppIcon.icns" "$CONTENTS/Resources/AppIcon.icns"
  HAS_ICON=1
else
  ICON_CACHE="$BUILD_DIR/.icon"
  ICON_SRC="$HERE/Resources/AppIcon.png"   # optional real art (1024x1024)
  mkdir -p "$ICON_CACHE"
  if [[ ! -f "$ICON_SRC" ]]; then
    ICON_SRC="$ICON_CACHE/placeholder.png"
    if [[ ! -f "$ICON_SRC" || "$HERE/tools/make_icon.swift" -nt "$ICON_SRC" ]]; then
      echo "==> generating placeholder icon"
      swift "$HERE/tools/make_icon.swift" "$ICON_SRC" || echo "warning: icon generation failed; continuing without icon" >&2
    fi
  fi
  if [[ -f "$ICON_SRC" ]]; then
    if [[ ! -f "$ICON_CACHE/AppIcon.icns" || "$ICON_SRC" -nt "$ICON_CACHE/AppIcon.icns" ]]; then
      ICONSET="$ICON_CACHE/AppIcon.iconset"; rm -rf "$ICONSET"; mkdir -p "$ICONSET"
      for s in 16 32 128 256 512; do
        sips -z $s $s "$ICON_SRC" --out "$ICONSET/icon_${s}x${s}.png" >/dev/null
        sips -z $((s*2)) $((s*2)) "$ICON_SRC" --out "$ICONSET/icon_${s}x${s}@2x.png" >/dev/null
      done
      iconutil -c icns "$ICONSET" -o "$ICON_CACHE/AppIcon.icns"
    fi
    cp "$ICON_CACHE/AppIcon.icns" "$CONTENTS/Resources/AppIcon.icns"
    HAS_ICON=1
  fi
fi

# ---- Info.plist ------------------------------------------------------------------------------
PLIST="$CONTENTS/Info.plist"
cat > "$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key><string>en</string>
  <key>CFBundleDisplayName</key><string>$APP_NAME</string>
  <key>CFBundleName</key><string>$APP_NAME</string>
  <key>CFBundleExecutable</key><string>$EXEC_NAME</string>
  <key>CFBundleIdentifier</key><string>$BUNDLE_ID</string>
  <key>CFBundleInfoDictionaryVersion</key><string>6.0</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>$VERSION</string>
  <key>CFBundleVersion</key><string>$BUILD_NUMBER</string>
  <key>LSMinimumSystemVersion</key><string>$MIN_MACOS</string>
  <key>LSApplicationCategoryType</key><string>public.app-category.role-playing-games</string>
  <key>LSSupportsGameMode</key><true/>
  <key>NSPrincipalClass</key><string>NSApplication</string>
  <key>NSHighResolutionCapable</key><true/>
  <key>NSSupportsAutomaticGraphicsSwitching</key><true/>
  <key>NSHumanReadableCopyright</key><string>© 2026 Park Friends</string>
PLIST
[[ $HAS_ICON == 1 ]] && echo "  <key>CFBundleIconFile</key><string>AppIcon</string>" >> "$PLIST"
# Debug builds serve the live source folder so View > Reload picks up edits without rebuilding.
[[ $CONFIG == debug ]] && echo "  <key>PFLiveGameDir</key><string>$GAME_DIR</string>" >> "$PLIST"
printf '</dict>\n</plist>\n' >> "$PLIST"
plutil -lint "$PLIST" >/dev/null
printf 'APPL????' > "$CONTENTS/PkgInfo"

# ---- sign ------------------------------------------------------------------------------------
# Ad-hoc signature + hardened runtime: launches locally; swap "-" for a Developer ID to distribute.
xattr -cr "$APP"
codesign --force --sign - --options runtime --timestamp=none "$APP"
codesign --verify --strict "$APP"
echo "==> built $APP ($(lipo -archs "$CONTENTS/MacOS/$EXEC_NAME"))"

if [[ $RUN == 1 ]]; then open "$APP"; fi
