# Testing without browser tabs

**Machine rules (the user's MacBook overheats):** shot.mjs allows at most 3 headless browsers machine-wide
(extra runs queue), kills any run after 45s, and is muted (the game is also silent in headless/`?mute`).
Use ONLY this driver: no private copies, no own CDP scripts, no browser-pane tabs, no extra servers or
background processes. Batch many steps into one run. Delete big PNG dumps when done.

The browser pane only fits a few tabs, so use the HEADLESS DRIVER from Bash instead (unlimited, parallel, ~3s per run):

```
cd "/Users/johnpaulroche/coding projects/parkfriends/game"
node tools/shot.mjs '<path?query>' <out.png> [steps...]
```
The driver AUTO-WAITS (up to 20s) until the game has booted into a real scene before running your steps,
so you don't need a leading `wait:`. Long scripted tests (credits, full chapters) can raise the 45s limit
with `PF_SHOT_TIMEOUT=120 node tools/shot.mjs ...` (max 120s; use sparingly). Before teleporting, clear wandering enemies so they don't start
battles: `js:(game.overworld.foes.length=0, 1)`.
Steps (run in order, then a final screenshot is saved to out.png — view it with the Read tool):
- `wait:<ms>`
- `tap:<KeyCode>` — press+release (KeyZ = confirm/talk, KeyX = cancel, KeyC = menu, ArrowUp/Down/Left/Right, ShiftLeft = run, F2 = debug overlay)
- `hold:<KeyCode>:<ms>` — hold a key (walking)
- `js:<expression>` — evaluate in the page (awaits promises), prints the JSON result. `game` is global:
  `game.overworld.leader.x`, `game.state`, `game.top().name`, `game.top().pages` (dialogue text), `game.overworld.map.id`.
  Teleport: `js:(game.overworld.leader.x=20*16+8, game.overworld.leader.y=30*16+14)`
- `shot:<file.png>` — extra screenshot mid-run
- `size:<w>x<h>[@dpr]` — viewport (default 960x540 = 320x180-ish internal at 3x). A sideways iPhone is `size:750x369@3`;
  add `touch=1` to the URL for the on-screen buttons (`tap:` / `hold:` are keyboard input, which hides them again)
Page console errors/warnings/exceptions are printed to stderr — always check them.

Examples:
```
node tools/shot.mjs '/index.html?map=park&spawn=newgame' /tmp/p1.png wait:1500
node tools/shot.mjs '/index.html?map=city&spawn=fromPark&ch=4' /tmp/c.png wait:1000 hold:ArrowDown:900 tap:KeyZ wait:500 'js:game.top().pages'
node tools/shot.mjs '/index.html' /tmp/title.png wait:2500 tap:KeyZ wait:600   # title screen
```
Use a unique output path (e.g. your scratchpad or /tmp/<yourname>-*.png). Screenshots are ~960x540; Read them to look.

Boot params: `?map=<id>&spawn=<name>&ch=<n>&lv=<n>&flags=a,b&pal=<palId>&x=<tile>&y=<tile>`.
Validation report of all content: `tools/validate.html` (QA agent).
