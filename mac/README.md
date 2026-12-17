# Park Friends for Mac

A native macOS app (AppKit + WKWebView, Swift, no third-party dependencies) that runs the web game
in `../game/` as a desktop app. Building it needs only the Xcode command line tools, not the Xcode GUI.
It does not touch the old SwiftUI/SpriteKit project (`../parkfriends*`), which has its own bundle ID
(`Game.parkfriends`). This app is `com.parkfriends.desktop`.

## Build and run

```sh
cd mac
./build.sh                 # release build: mac/build/Park Friends.app
./build.sh --debug         # debug: View > Reload (Cmd+R), Web Inspector, serves ../game live
./build.sh --universal     # arm64 + x86_64
./build.sh --run           # build, then open it
open "build/Park Friends.app"
open "build/Park Friends.app" --args --mute     # no audio at all (also PF_MUTE=1)
```

Requirements: macOS 13+ and the Swift toolchain (`xcode-select --install`). The script compiles
`Sources/*.swift` with `swiftc` (Swift 6 language mode), copies `../game` into
`Contents/Resources/game` (without `docs/`, `*.md`, and node-only `*.mjs`; `tools/` is only included
in debug builds), bundles the app icon (`Resources/AppIcon.icns`, see "App icon" below), writes
`Info.plist`, then ad-hoc signs the app with hardened runtime (`codesign -s - --options runtime`).

The game is copied at build time, so after editing `game/` either rebuild, or use a debug build:
debug builds serve the live `game/` folder (path stored in `Info.plist` as `PFLiveGameDir`), so
Cmd+R shows edits immediately. `PARKFRIENDS_GAME_DIR=/path/to/game` overrides the folder in any build,
and `PARKFRIENDS_VERBOSE=1` logs every file request. Page errors (uncaught exceptions,
`console.error`/`warn`) are printed to stderr as `[page error] ...`. To see them, run the binary directly:
`"build/Park Friends.app/Contents/MacOS/ParkFriends"`.

## Files

| File | Role |
|---|---|
| `Sources/main.swift` | Entry point (`NSApplication` + `AppDelegate`, no nib/storyboard) |
| `Sources/AppDelegate.swift` | Web view configuration, window, navigation policy, full-screen restore, display-sleep handling |
| `Sources/AppChrome.swift` | Menu bar and About panel options. It has no app state, so the hidden tool can build and check it. |
| `Sources/GameWindow.swift` | `GameWindow` (16:9, min 720x405, black, no beep, frame autosave) and `GameWebView` (no context menu or zoom, Cmd-key routing) |
| `Sources/GameSchemeHandler.swift` | `parkfriends://` URL scheme handler and MIME types |
| `Sources/NativeBridge.swift` | `save` and `log` message handlers; injected user scripts (mute, error forwarding, app styling) |
| `Sources/SelfTest.swift` | `--selftest` smoke test (see below) |
| `build.sh` | App bundle assembly |
| `Resources/AppIcon.icns`, `Resources/AppIcon.png` | App icon, generated from the game's art by `tools/make-icon.sh` (the PNG is the 1024 preview) |
| `tools/hidden-webkit.sh`, `tools/webkit_snapshot.swift`, `tools/game_icon.swift` | Hidden WebKit tool: icon export, pixel-sharpness check, menu check (see "Hidden WebKit tool") |
| `tools/make_icon.swift` | Placeholder icon, used only when `Resources/AppIcon.icns` is missing |

## How the scheme handler works

WebKit won't load ES modules or allow `fetch()` from `file://` URLs. So the app registers a
`WKURLSchemeHandler` for the scheme `parkfriends` and loads `parkfriends://app/index.html`.
Every request (`<script type="module">`, static `import`, dynamic `import()`, `fetch`, images) comes to
`GameSchemeHandler`, which:

- maps the URL path onto the game folder. The query string and fragment are ignored, so
  `?map=...` and `?new` still reach the game through `location.search`. A path ending in `/` serves
  `index.html`.
- refuses paths that resolve outside the folder (403) and returns 404 for missing files. Each 404 is
  recorded and also shows up as a failed import in the page.
- answers with `HTTPURLResponse` 200 plus `Content-Type`, `Content-Length`,
  `Cache-Control: no-cache` and `Access-Control-Allow-Origin: *`. MIME types come from an explicit
  table: `.js`/`.mjs` is `text/javascript` (required for module scripts), and the table also covers
  `.html`, `.css`, `.json`, `.png`, `.jpg`, `.gif`, `.webp`, `.svg`, `.wav`, `.ogg`, `.mp3`, `.m4a`,
  fonts and `.wasm`. Anything else falls back to `UTType`.

The page origin is `parkfriends://app`. WebKit treats it as a **secure context**
(`isSecureContext === true`), which the Gamepad API and other modern APIs need.

**Never change the scheme or host in a shipped build.** localStorage is keyed by origin, so changing
either one makes every existing save invisible to the game.

Limitation: the handler doesn't support HTTP Range requests. That's fine for WebAudio
(`fetch` + `decodeAudioData`) and images. Streaming long `<audio>`/`<video>` would need Range support
added to `respond()`.

## Saves

The web view uses the persistent `WKWebsiteDataStore.default()`. The game's `localStorage` saves
(`parkfriends.save.N`) are stored under `~/Library/WebKit/com.parkfriends.desktop/WebsiteData/`.
**Verified:** a probe value written by one launch was read back by the next launch (release-to-release
and debug-to-release), including when the app quit immediately after writing. So the game needs no
changes for saves. Saves made in a browser are not carried over (different origin and store).

Where the app keeps things:

| What | Where |
|---|---|
| Game saves (localStorage) | `~/Library/WebKit/com.parkfriends.desktop/WebsiteData/` |
| Window frame, full-screen flag | `~/Library/Preferences/com.parkfriends.desktop.plist` (`NSWindow Frame ParkFriendsGameWindow`, `PFWasFullScreen`) |
| Native save bridge files (unused by the game) | `~/Library/Application Support/Park Friends/Saves/` |

The app isn't sandboxed, so it has no `~/Library/Containers/...` container. Its data is keyed only by
the bundle ID `com.parkfriends.desktop`, which `build.sh` fixes. A rebuild (`rm -rf` of the `.app` plus
a fresh ad-hoc signature) never touches these folders. Saves survive rebuilds, and debug and release
builds share them.

### Optional native save bridge: `window.webkit.messageHandlers.save`

This is a promise-returning bridge (`WKScriptMessageHandlerWithReply`) that stores one file per key in
`~/Library/Application Support/Park Friends/Saves/<key>.json`. The game doesn't use it today.
It's there for a native-first save path, for future cloud sync, and as a save format that a Swift
port could read directly.

```js
const save = window.webkit?.messageHandlers?.save;        // undefined in a browser
await save.postMessage({ op: 'set', key: 'parkfriends.save.1', value: JSON.stringify(state) }); // true
await save.postMessage({ op: 'get', key: 'parkfriends.save.1' });   // string or null
await save.postMessage({ op: 'remove', key: 'parkfriends.save.1' }); // true
await save.postMessage({ op: 'list' });                              // ['parkfriends.save.1', ...]
```

Keys must match `[A-Za-z0-9._-]{1,128}`, and values must be strings. Bad input rejects the promise.
The game can detect the wrapper with `navigator.userAgent.includes('ParkFriendsMac')`.

If the app is ever sandboxed (Mac App Store), WebKit data moves into
`~/Library/Containers/com.parkfriends.desktop/` and is **not** migrated automatically. Ship the native
bridge (or a one-time copy) before turning the sandbox on.

## Window, input, audio

- **Window:** 1280x720 content by default, resizable down to 720x405 (16:9), black background, dark
  title bar, title "Park Friends". Size and position are remembered (frame autosave). The game picks
  its own integer pixel scale for any size. Below about 400pt tall it would drop to 1x on non-retina
  displays and leave borders, which is why the minimum is 720x405. Closing the window quits the app.
- **Full screen:** the green button, or View > Enter Full Screen (NSWindow retitles it Exit Full Screen
  while in full screen). On current macOS, AppKit shows the system Globe+F shortcut on that item and
  keeps the app's Ctrl+Cmd+F as a hidden key equivalent; both work. If you quit while in full screen,
  the next launch comes back in full screen (`PFWasFullScreen`).
- **Crisp scaling:** the game sizes its canvas to an integer multiple of the window's device pixels,
  and CSS `image-rendering: pixelated` upscales it. The hidden sharpness check found every source
  pixel rendered as a solid block, with no interpolation, at these sizes: 1280x720 and 720x405 @2x;
  full-screen 1512x982, 1512x945 (14" below the notch), 1728x1117 and 1470x956 @2x; and 720x405,
  1920x1080 and 2560x1440 @1x. WebKit paints the canvas into device-resolution tiles, so
  CoreAnimation does no further scaling.
- **Menus:** Park Friends (About, Hide, Hide Others, Show All, Quit), View (Enter Full Screen; plus
  Reload and Show Saves Folder in debug builds only), Window (Minimize, Zoom, Bring All to Front).
- **About box:** the standard panel with the app icon, "Park Friends", "Version 0.1.0 (Build
  <timestamp>)", credits "A Bellwether Park Production", and the Info.plist copyright. Values come
  from `AppChrome.aboutOptions()`.
- **Keyboard:** the web view is first responder at launch and whenever the window becomes key, so
  arrow keys, Z and X work without clicking. Cmd-key combos go only to the menu bar and never reach
  the page. Without this, the game would swallow Cmd+Q, Cmd+W and Cmd+M, because it maps Q, W and M
  by `event.code`. It also prevents stuck buttons, since macOS drops keyup while Cmd is held. Keys the
  game ignores don't trigger the system beep.
- **No web behavior:** there's no context menu (debug builds keep only Inspect Element), no text
  selection or dragging, no pinch or smart zoom, no back/forward swipe, and no overscroll bounce.
  `window.open` is blocked, and links to other schemes open in the default browser.
- **Audio:** `mediaTypesRequiringUserActionForPlayback = []`, so WebAudio needs no gesture. The game
  still creates its AudioContext on the first keydown/pointerdown, so the app is silent until the
  player presses a key. Passing `kickAudio: true` to `NativeBridge.desktopChromeJS` would start
  title music at launch instead.
- **Mute:** `--mute`, or `PF_MUTE=1`, injects a document-start script that removes the
  `AudioContext`/`webkitAudioContext` constructors and silences media elements. No audio device is
  opened at all. The game handles this by turning its audio off.
- **Gamepad:** WebKit's Gamepad API is available on macOS (`navigator.getGamepads` exists and the
  origin is a secure context). As in Safari, a controller appears only after one of its buttons is
  pressed. The game polls `navigator.getGamepads()` each frame using the standard mapping. While the
  app is active it holds an `idleDisplaySleepDisabled` activity, because controller input doesn't
  reset the display-sleep timer.
- **Web content crash:** if the web content process dies, the game reloads instead of leaving a blank window.

## App icon

`tools/make-icon.sh` loads the game in the hidden WebKit tool and exports Shelly's real overworld
sprite (`partySprite('shelly').down.idle`, 16x21) from the running game. It draws her in a flat-color
park, using colors from `art/palette.js`, on a macOS rounded square. Large sizes use nearest-neighbor
scaling (24x at 1024, 12x at 512, 6x at 256, 3x at 128); 64 and below are downsampled. The script
writes `Resources/AppIcon.png` (the 1024 preview) and, via `iconutil`, `Resources/AppIcon.icns`, which
`build.sh` bundles. Rerun it when Shelly's sprite changes.

## Hidden WebKit tool

`tools/hidden-webkit.sh` (re)compiles and runs `tools/webkit_snapshot.swift` against the app's own
scheme handler, bridge and menu code. It never launches `Park Friends.app`. It shows no window or
Dock icon and can't activate (activation policy `.prohibited`), and it uses a borderless window at
(-30000, -30000); it refuses to run if that frame would touch a display. It makes no sound (mute
script plus `?mute`) and uses a throwaway data store, so it never touches saves.

```sh
tools/sharpness-check.sh /tmp/pf-sharp --size 1512x982 --scale 2   # report.json + PNGs + zoom crops
tools/make-icon.sh                                                   # regenerate Resources/AppIcon.*
tools/hidden-webkit.sh --menu-check --app "build/Park Friends.app"   # menu bar + About options
```

The sharpness report has two verdicts. The snapshot verdict checks that every source pixel is a
uniform block, with no gradient pixels, in WebKit's painted snapshot. The compositor verdict comes
from the live CoreAnimation layer tree: either the canvas is painted into device-resolution tiles, or
it has its own layer, which then needs a `nearest` filter.

## Self-test

```sh
"build/Park Friends.app/Contents/MacOS/ParkFriends" --selftest /tmp/pf-selftest [--selftest-cleanup] [--selftest-fullscreen]
```

The self-test is always muted unless `--selftest-audio` is passed. It boots the game, then writes
`selftest.json` and `snapshot.png` and quits. The JSON covers: scenes, canvas size, focus,
`isSecureContext`, Gamepad API, a localStorage probe (`storage.probePrevious` is the previous run's
value), a save-bridge round trip, missing files and page errors, window facts, and the menu.
`--selftest-cleanup` removes the probe key. It never touches real save slots.

## Distribution

The ad-hoc signature only runs on the Mac that built it. To ship:

1. Sign with a Developer ID: `codesign --force --options runtime --sign "Developer ID Application: ..."`
   (hardened runtime already works, and WKWebView needs no extra entitlements).
2. Notarize (`xcrun notarytool submit`) and staple.
3. Put the app in a DMG or zip.

For the Mac App Store you also need the App Sandbox entitlement (see the save migration note above).

## Mapping to a future full Swift port

The wrapper is deliberately thin, so most of it carries over unchanged:

| Wrapper today | Swift port |
|---|---|
| `GameWindow`, menu bar, full screen, focus, display-sleep activity, `Info.plist`, `build.sh`, icon, signing | Keep as-is. Replace the window's content view. |
| `GameWebView` + `WKWebView` | An `SKView`/`MTKView` (the old SpriteKit project, or Metal) |
| `game/src/core/screen.js` (integer scaling, 216-270 px internal height) | Same math on an offscreen texture with nearest-neighbor filtering |
| `game/src/core/input.js` (keyboard + Gamepad API) | `NSEvent` keyDown/keyUp + the GameController framework, using the same logical buttons (up/down/left/right/a/b/menu/map/run) |
| `game/src/core/audio.js` (MML chiptune engine on WebAudio) | `AVAudioEngine` + `AVAudioSourceNode` synth. The MML song data in `core/music.js` can be reused as-is. |
| localStorage `parkfriends.save.N` (JSON) | Same JSON in `Application Support/Park Friends/Saves/` (the bridge's format). Read existing saves once from the bridge files or WebKit's store. |
| `game/src/content/*`, `game/data/*` (plain data) | Export to JSON and load it with `Codable` |

A gradual path is possible too. Keep the WKWebView and move subsystems to Swift one at a time behind
message handlers (for example, native audio first, called as `messageHandlers.audio`), the same way
`save` works now.
