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
in debug builds), generates a placeholder icon (`tools/make_icon.swift`, or put a 1024x1024
`Resources/AppIcon.png` here to use real art), writes `Info.plist`, then ad-hoc signs the app with
hardened runtime (`codesign -s - --options runtime`).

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
| `Sources/AppDelegate.swift` | Web view configuration, window, menu bar, navigation policy, display-sleep handling |
| `Sources/GameWindow.swift` | `GameWindow` (16:9, min 640x360, black, no beep) and `GameWebView` (no context menu or zoom, Cmd-key routing) |
| `Sources/GameSchemeHandler.swift` | `parkfriends://` URL scheme handler and MIME types |
| `Sources/NativeBridge.swift` | `save` and `log` message handlers; injected user scripts (mute, error forwarding, app styling) |
| `Sources/SelfTest.swift` | `--selftest` smoke test (see below) |
| `build.sh`, `tools/make_icon.swift` | App bundle assembly and placeholder icon |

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

- **Window:** 1280x720 content by default, resizable down to 640x360, black background, dark title
  bar, title "Park Friends". Size and position are remembered. The game picks its own integer pixel
  scale for any size. Closing the window quits the app.
- **Full screen:** the green button, or View > Toggle Full Screen. On current macOS, AppKit shows
  the system Globe+F shortcut on that menu item. The app's Ctrl+Cmd+F binding stays active as a hidden
  key equivalent.
- **Menus:** Park Friends (About, Hide, Hide Others, Show All, Quit), View (Toggle Full Screen; plus
  Reload and Show Saves Folder in debug builds only), Window (Minimize, Zoom, Bring All to Front).
- **Keyboard:** the web view is first responder at launch and whenever the window becomes key, so
  arrow keys, Z and X work without clicking. Cmd-key combos go only to the menu bar and never reach
  the page. Without this, the game would swallow Cmd+Q, Cmd+W and Cmd+M, because it maps Q, W and M
  by `event.code`. It also prevents stuck buttons, since macOS drops keyup while Cmd is held. Keys the
  game ignores don't trigger the system beep.
- **No web behavior:** there's no context menu (debug builds keep only Inspect Element), no text
  selection or dragging, no pinch or smart zoom, no back/forward swipe, and no overscroll bounce.
  `window.open` is blocked, and links to other schemes open in the default browser.
- **Audio:** `mediaTypesRequiringUserActionForPlayback = []`, so WebAudio runs without a gesture. Like
  most web games, Park Friends creates its AudioContext on the first keydown/pointerdown. The wrapper
  sends one synthetic `pointerdown` after load, so title music starts at launch. Turn this off by
  removing the `kickAudio` block in `NativeBridge.desktopChromeJS`.
- **Mute:** `--mute`, or `PF_MUTE=1`, injects a document-start script that removes the
  `AudioContext`/`webkitAudioContext` constructors and silences media elements. No audio device is
  opened at all. The game handles this by turning its audio off.
- **Gamepad:** WebKit's Gamepad API is available on macOS (`navigator.getGamepads` exists and the
  origin is a secure context). As in Safari, a controller appears only after one of its buttons is
  pressed. The game polls `navigator.getGamepads()` each frame using the standard mapping. While the
  app is active it holds an `idleDisplaySleepDisabled` activity, because controller input doesn't
  reset the display-sleep timer.
- **Web content crash:** if the web content process dies, the game reloads instead of leaving a blank window.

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
