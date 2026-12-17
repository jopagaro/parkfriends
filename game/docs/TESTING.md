# Testing without browser tabs

The browser pane only fits a few tabs, so use the HEADLESS DRIVER from Bash instead (unlimited, parallel, ~3s per run):

```
cd "/Users/johnpaulroche/coding projects/parkfriends/game"
node tools/shot.mjs '<path?query>' <out.png> [steps...]
```
Steps (run in order, then a final screenshot is saved to out.png — view it with the Read tool):
- `wait:<ms>`
- `tap:<KeyCode>` — press+release (KeyZ = confirm/talk, KeyX = cancel, KeyC = menu, ArrowUp/Down/Left/Right, ShiftLeft = run, F2 = debug overlay)
- `hold:<KeyCode>:<ms>` — hold a key (walking)
- `js:<expression>` — evaluate in the page (awaits promises), prints the JSON result. `game` is global:
  `game.overworld.leader.x`, `game.state`, `game.top().name`, `game.top().pages` (dialogue text), `game.overworld.map.id`.
  Teleport: `js:(game.overworld.leader.x=20*16+8, game.overworld.leader.y=30*16+14)`
- `shot:<file.png>` — extra screenshot mid-run
- `size:<w>x<h>` — viewport (default 960x540 = 320x180-ish internal at 3x)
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
