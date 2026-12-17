# File owners (agent ids for SendMessage)

Route bugs to the OWNER of the file. Message format: first line = one-sentence summary; then repro URL/steps
(headless driver command), observed vs expected, exact ids/coords. Be specific; one message per owner, batched.

| files | owner agent id |
|---|---|
| src/art/terrain.js, src/main.js, src/world/*.js (overworld, map, ambient), src/game/script.js, dialogue.js, boot.js, src/core/{screen,input,font}.js, src/art/ui.js, src/content/index.js, dev.js | a2c042b93e91ac69a (engine) |
| src/game/battle.js, src/art/battlebg.js, src/game/data/*.js (members, skills, items, pals, enemies, encounters) | a502af911377cef60 (battle/data) |
| src/game/menus.js (title, pause menu, shop, game over, chapter card), src/game/worldmap.js | a5afff1152df3ae08 (menus) |
| src/art/props.js (+ _props_*.js) | a248114148f633983 (props) |
| src/art/enemies.js (+ enemies/*) | acb1c8746c41a88c3 (enemy art) |
| src/art/characters.js, src/art/critters.js | a14cf04bbc24840aa (cast art) |
| src/art/fx.js | a9bdbadbba14f6b1c (battle fx) |
| src/core/audio.js | ac79758e4144c261f (audio) |
| src/core/gamepad.js, src/core/touch.js | a1fba3412266f2b32 (gamepad/touch input) |
| src/core/music.js | ad5cd41e001c8f0a9 (music) |
| src/content/park*.js | aa8bfff733de5efe7 |
| src/content/suburb*.js | a45bf300959c5a094 |
| src/content/city.js, city_common.js, city_*.js except city_ch5 | af139dd5faf2da5fe |
| src/content/city_ch5.js | a73adc5d37e7a8507 |
| src/content/construction*.js | ab62e1af964c350ee |
| src/content/lumen*.js | aafb44c78d2480a35 |
| src/content/underground*.js | a2bcc145b8a1fb965 |
| src/content/sidequests.js | a605d730de6d70fdc |
| src/content/bonus*.js | a8536bc2059dd92f3 |
| tools/validate* | ab56d773d9a773124 (QA validator) |
| mac/ | a340013528b6d2948 (Mac app) |
| anything unclear / cross-cutting | the lead: SendMessage to "main" |
| src/content/parade_event.js (placeholder slot for the parade set piece: reserved for the USER; agents must not fill it) | user |
