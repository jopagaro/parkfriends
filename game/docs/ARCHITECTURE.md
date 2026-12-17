# Park Friends — Engine Architecture & Contracts

Plain JavaScript ES modules, no build step, no dependencies. Serve `game/` statically
(`python3 -m http.server 8765 --directory game`) and open `index.html`.
Designed to port to Swift later: game logic is data + small classes; scripts are
generator coroutines (→ Swift `async` functions).

## Layout
```
src/main.js              boot, fixed 60Hz loop, scene stack (game object)
src/core/                screen (low-res framebuffer, integer scale), input, audio (MML synth),
                         music (tracks), font (bitmap), gfx (PixelCanvas), rng
src/art/                 palette, characters (party+humans, ASCII), enemies (overworld+battle art),
                         props (world props), terrain (per-pixel ground), battlebg, ui (windows)
src/game/state.js        GameState: party, members, bag, coins, flags, pals, position, save/load
src/game/data/           registries: members, skills, items, pals, enemies_*.js, shops
src/game/script.js       ScriptRunner + the `g` script API (coroutines)
src/game/dialogue.js     text box scene
src/game/battle.js       battle scene
src/game/menus.js        title, file select, pause menu, shop, game over
src/world/map.js         map builder API + MAPS registry
src/world/overworld.js   overworld scene: map runtime, camera, party, NPCs, enemies, warps
src/content/<region>.js  map definitions + story scripts per region (park, suburb, city, ...)
src/content/index.js     imports every content module (registration side effects)
```

## Units
- Tile = 16px. Map coords in the builder API are TILES; runtime positions are PIXELS.
- Directions: 'down' | 'up' | 'left' | 'right'.
- Internal screen ~400x232 (varies with window; read `screen.W`, `screen.H`). Never assume fixed size.

## Scenes (main.js)
```js
game.push(scene); game.pop(scene?); game.replace(scene); game.top()
scene = { update(dt), draw(g), drawBelow?: bool, onEnter?(), onExit?(), name }
```
Only the top scene updates. If `drawBelow`, the scene below is drawn first (menus over the map).
`g` is the framebuffer 2D context. `game.state` is the GameState. `game.overworld` is the overworld scene.

## UI primitives (src/art/ui.js)
`drawWindow(g, x, y, w, h, opts)` — flavored 9-slice window (flavors: plain, mint, strawberry, banana, peanut; current flavor from `game.state.settings.flavor`).
`drawCursor(g, x, y, t)` — bouncing ▶. `drawText(g, s, x, y, color, {shadow, align})` and `wrapText(s, maxW)`, `textWidth(s)` from `src/core/font.js`. Line height 11px. Text color on windows: `UI.text` (dark), dim `UI.dim`.
`Menu` helper: `new Menu(items, {cols, x, y, w})` with `.update()` → returns chosen index / -1 cancelled / null pending; `.draw(g)`.

## GameState (src/game/state.js)
```js
state.party          // ['shelly','hazel', ...] order = marching order (max 5)
state.members[id]    // {id, name, lv, exp, hp, maxhp, pp, maxpp, off, def, spd, guts, luck, status:{}, equip:{gear:null, charm:null}, skills:[ids]}
state.bag            // [{id, n}]  shared bag, max 24 distinct stacks
state.coins
state.flags          // {name: value}
state.pals           // {palId: true} befriended;  state.pal = active palId or null
state.map, state.x, state.y, state.dir   // position (pixels)
state.objective      // current objective text
state.chapter
state.settings       // {flavor, textSpeed, music, sfx}
state.give(id, n=1) -> bool (false if bag full) ; state.take(id, n=1); state.has(id) ; state.count(id)
state.flag(name) ; state.set(name, v=true)
state.addMember(id, lv) ; state.member(id) ; state.alive() (members with hp>0)
state.healAll()
```

## Data schemas (src/game/data/)
```js
MEMBERS[id] = {id, name, species, base:{hp,pp,off,def,spd,guts,luck}, grow:{...per level}, skills:[[lv, skillId]...], voice (text blip pitch)}
SKILLS[id]  = {id, name, pp, target:'enemy'|'allEnemies'|'ally'|'allAllies'|'self', kind:'damage'|'heal'|'status'|'buff'|'debuff'|'special', power, status?, text, anim}
ITEMS[id]   = {id, name, desc, price, kind:'food'|'battle'|'gear'|'charm'|'key'|'snack', heal?, pp?, cure?, revive?, target?, stats?:{off,def,spd,luck,guts}, who?:[memberIds], snackPower?}
ENEMIES[id] = {id, name, art, lv, hp, pp, off, def, spd, guts, exp, coins, moves:[{w, name, text, kind, power, target, status}], drops:[{item, chance}], pal?: palId, befriend?: 0..1, boss?, bg?, music?, flavor, defeat}
PALS[id]    = {id, name, art, desc, assist:{name, text, kind, power, status?, target}}
SHOPS[id]   = {name, greeting, items:[itemIds]}
ENCOUNTERS[id] = {enemies:[ids], bg?, music?, boss?, canRun?}
```
Registries are plain objects merged via `register(ENEMIES, {...})` so each content file adds its own.

## Map builder (src/world/map.js)
```js
defineMap(id, { name, w, h, music, bg: 'park'|..., dark?: 0..1, ground: T.GRASS, ambient?: 'park'|'suburb'|'city'|'construction'|'underground'|'office'|'interior'|'parade'|'none' (default from music), bgColor?, build(m) { ... } })
// terrain (T from src/art/terrain.js)
m.fill(T.X); m.rect(T.X, x, y, w, h); m.ellipse(T.X, cx, cy, rx, ry); m.path(T.X, [[x,y],...], width); m.set(T.X, x, y)
// props: the prop's ground anchor goes to the bottom-centre of tile (x,y); opts.dx/dy nudge in px;
// other opts are passed to the prop builder (see src/art/props.js); opts.when = state=>bool shows it conditionally
m.prop(name, x, y, opts) -> handle            // handle.hidden = true hides it (call overworld.refresh())
m.solid(x, y, w, h)                            // invisible wall
// interaction
m.npc(id, x, y, {look|party|enemyArt|critter|prop, dir, talk: function*(g){}, wander: tiles, when: s=>bool, solid=true, face=true})
m.check(x, y, function*(g){}, {w,h})          // press A on it (signs, bins, bushes)
m.trigger(x, y, w, h, function*(g){}, {once: 'flagName'|true, when})
m.spawn('name', x, y, dir)                     // named arrival point (USE THESE for links between maps)
m.warp(x, y, w, h, toMap, 'spawnName')         // step on it -> fade -> new map at that spawn
m.warp(x, y, w, h, toMap, toX, toY, dir)       //   (or explicit tile coords)
m.door(propHandle, toMap, 'spawnName')         // door warp at the prop's door (buildings/houses)
// a warp can be gated: const w = m.warp(...); w.when = s => s.flag('ch2.done'); w.blocked = function*(g){ yield g.say(null,'...') }
m.enemy(encounterOrEnemyId, x, y, {wander=4, when, once:'flag', chase=true})
m.spawns([{x,y,w,h}...], [[enemyId, weight]...], count)   // random wandering enemies
m.phone(x, y)  ; m.bench(x, y) ; m.present(x, y, itemId, flag)
m.onEnter(function*(g){})                      // runs every time the map loads (check flags inside)
m.start(x, y, dir)                             // default spawn
// from any file: extendMap('park', m => { ... })  adds to a map you don't own (side quests, bonus areas)
```

## Script API (src/game/script.js) — coroutines
Scripts are generator functions `function*(g) { ... }`. Yield a command to wait for it:
```js
yield g.say('Hazel', 'Text. Long text auto-pages.')   // speaker null = narration
yield g.say('Hazel', ['page 1', 'page 2'])
const i = yield g.ask('Help Hazel?', ['Yes', 'No'])    // -> index
yield g.wait(0.5)
yield g.walk('hazel', [[x,y], [x,y]])                  // tiles; 'player' = leader
yield g.face('hazel', 'left')    yield g.emote('hazel', '!')   // ! ? ♪ ... ♥ 💢
const r = yield g.battle('encounterId' | ['pigeon','pigeon'], {canRun, music, bg}) // 'win'|'lose'|'run'
yield g.give('steven')   // "Shelly got Steven!" message (handles full bag)
yield g.join('hazel')    // party fanfare
yield g.fade('out'|'in'); yield g.flash(); yield g.shake(0.4)
yield g.warp('suburb', x, y, 'down')
yield g.shop('cornerstore'); yield g.chapter(2, 'Gnome Rights'); yield g.objective('Find Professor Plumb.')
yield g.music('boss') ; g.sfx('honk')
g.flag('x') ; g.set('x') ; g.has('item') ; g.take('item') ; g.coins(+n) ; g.heal()
g.npc('id').hide() / .show() / .setPos(x,y) ; g.player()
yield* otherScript(g)   // subroutine
```
Flag naming: `<region>.<thing>` e.g. `park.hazelJoined`, `ch2.gnormanBeaten`.

## Engine additions (maintainer; all optional / backwards compatible)
```js
// map defs
defineMap(id, { ..., area: 'lumen_hq',          // rooms sharing an area don't re-show the location banner
                banner: false, bannerText: '…' }) // suppress / override the top-left "location name" banner (default: def.name)
m.npc(id, x, y, { ..., hint: false })            // no bouncing ▼ interaction hint over this NPC (also m.check(..., {hint:false}))
// props (props.js): pp.zb = y-sort bias; pp.cols = [[x,y,w,h],...] extra colliders (read alongside pp.col)
// m.door(): warp rect now spans anchor-4 .. anchor+8 px (reachable when the prop collider ends at its anchor)

// scripts
yield g.camera(tileX, tileY, {speed: 90})   // pan the camera (px/s) to centre on a tile; resolves on arrival.
yield g.cameraFollow({speed: 120})          // pan back to the leader and resume following (auto-released when no script runs)
const h = g.spawnNpc('mime', 12, 8, {look:{...}, dir:'left', talk: function*(g){...}})  // runtime NPC (not saved; gone on reload)
g.removeNpc('mime')        // or g.npc('mime').remove()
yield g.banner('Secret Room')                // show the location banner with custom text
m.npc(id, x, y, {..., emoteOnTalk: '!'|'?'|true})   // pops an emote bubble (0.7s) before its talk script runs
yield g.emote('npcId'|'player'|'hazel', '!'|'?'|'♪'|'...'|'♥'|'💢', dur)     // bubble over any actor
yield g.give(id, n)        // never fails: a full bag goes over BAG_MAX (no lost quest items). {force:false} = old refuse-when-full
yield g.fade('out'); yield g.say(null, 'Narration on black.')   // dialogue boxes draw ABOVE the fade layer
yield g.black(true) / g.black(false)         // instant opaque backdrop (same layer as fade; below dialogue)
yield g.learn('hazel', 'skillId', {announce: true})   // "Hazel learned X!" (default stays silent)
// content hooks (import { PHONE_HOOKS, BENCH_HOOKS } from '../world/overworld.js'):
PHONE_HOOKS.push(function* (g) { if (g.flag('x')) yield g.say('Mom', '...') })  // runs at the start of every g.callMom() (all phones)
BENCH_HOOKS.push(function* (g) { ... })                                         // runs after a bench heal
g.battle(spec, {firstStrike: 'party'|'enemy'})   // forwarded to battle.js
// g.walk() works on any actor: npcs, foes, the leader, and party FOLLOWERS (who walk back into line afterwards).
// A rejected/failed yield (e.g. battle.js missing) is thrown INTO the script: try { yield g.x() } catch {} works.
// A script that g.warp()s keeps the world frozen (busy) until it finishes on the new map.
```
Overworld behaviour: followers keep a fixed 16px arc-length spacing (pal 14px); visible foes only see AHEAD of them
(72px cone), touching a foe from behind = `firstStrike:'party'`, being touched from behind = `'enemy'`; running kicks up
terrain-coloured dust, hard floors make footsteps, sand/mud/soil keep fading footprints, open water twinkles; standing NPCs breathe/blink out of sync; `M` opens
`openWorldMap(game)` (src/game/worldmap.js); spawns that land inside a collider are nudged to the nearest free spot;
maps over 16M px render ground as 128-tile chunks; props are bucketed for culling (`propsInView(map, cx, cy, W, H, fn)`).
Terrain rendering: VOID next to any non-VOID tile draws a slate wall-top with a 2px light lip on the floor side;
BRICK tiles covered by `m.solid()` with a walkable tile below draw a 1-tile wall face; on maps with `dark >= 0.3`
WATER/DEEP render as dark cave water (or use `T.CAVEWATER`/`T.CAVEDEEP` anywhere); CROSSWALK stripes run along the
strip's long axis (a tall 1-wide strip is a ladder, not a rail). `renderGround(grid, w, h, {dark, solid})`.

## World links (named spawn points — every region must provide these)
| map id | spawn names it must define | links to |
|---|---|---|
| `park` (Bellwether Park) | `newgame`, `fromSuburb` (north edge), `fromCity` (south gate) | north edge → `suburb:fromPark`; south gate → `city:fromPark` (gated until `ch3.done`) |
| `suburb` (Green Shire) | `fromPark` (south edge) | south → `park:fromSuburb`; own interiors (Plumb's lab etc.) |
| `city` (Downtown Bellwether) | `fromPark` (north), `fromConstruction` (west), `fromLumen` (outside HQ door) | north → `park:fromCity`; west → `construction:fromCity` (gated until `ch5.done`); Lumen HQ door → `lumen_lobby:entrance` (gated until `ch6.done`) |
| `construction` (Lumen Site 1) | `fromCity` (east), `fromUnder` | east → `city:fromConstruction`; drill shaft → `under_entry:fromDrill` (gated until `ch7.done`) |
| `lumen_lobby` (+ other `lumen_*`) | `entrance` | → `city:fromLumen` |
| `under_entry` (+ other `under_*`) | `fromDrill` | → `construction:fromUnder`; after final boss → `parade:start` |
| `parade` | `start` | epilogue / credits |

## Chapter flags & member join levels (canonical)
Chapters set `prologue.done`, `ch1.done` … `ch8.done`, `epilogue.done` when finished, and call
`yield g.chapter(n, 'Title')` at the start of each. Joins: `g.join('hazel', 3)` (Ch1), `g.join('spike', 6)` (Ch2),
`g.join('pip', 11)` (Ch4), `g.join('quack', 17)` (Ch6). A new game starts with Shelly Lv1 on `park:newgame`
with `state.chapter = 0`; the park's `onEnter` runs the prologue when `!flag('prologue.started')`.

## Ownership
Each region agent owns `src/content/<region>.js` (+ optional `src/content/<region>_*.js`). Region-specific NPC looks,
shops (`register(SHOPS, …)`), extra key items (`register(ITEMS, …)` — prefix ids with the region) and extra encounter
groups live there. Shared enemies/items/skills/pals live in `src/game/data/` (battle agent). Engine files are owned
by the lead; request changes instead of editing them.
