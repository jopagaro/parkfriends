# Resume notes (for the lead / next session)

Branch `map-rebuild`. An autosave loop commits + pushes `game/`, `mac/` every 10 min until noon (WIP commits).
Read in order: `STORY.md` → `ARCHITECTURE.md` → `OWNERS.md` → `TESTING.md` (headless driver; machine rules).

## State at ~03:00, 2026-12-17
Done: engine core (map builder, overworld, scripts, dialogue, boot, ambient life), menus/title/shop/game over/
chapter cards/world map, 35 music tracks, audio engine + 42 sfx, 137 props, enemy art, story bible.
In progress by agents (check files in src/content and src/game): battle system + all data (battle.js, data/*),
region content: park (Prologue/Ch1/Ch3), suburb (Ch2), city (Ch4), city_ch5 (Ch5), construction (Ch6),
lumen (Ch7), underground + parade (Ch8/Epilogue), side quests, bonus areas, critters + more human looks,
battle FX (fx.js), engine maintenance, Mac wrapper (mac/), playtesters A/B, comedy editor, art director, validator.

## User preferences (important)
- Art: SIMPLE flat ASCII pixel sprites only (shaded/"bubbly"/rig art was rejected twice).
- The world must NOT feel barren (dense NPCs/critters/props on every screen).
- Desktop/Mac first. Very funny for adults, OK for a mature 13-year-old, no violence.
- Wants heavy parallel agents, but: no test audio, don't overheat the Mac (driver caps 3 browsers, no GPU),
  don't launch the Mac app (it pops up on their screen), close what you open. Commit/push regularly.

## Next steps
1. When battle.js + park.js land: full playthrough from the title (New Game → prologue → Ch1) headlessly; fix blockers.
2. Run `tools/validate.html` (headless) and route findings per OWNERS.md.
3. Chapter-by-chapter playthrough Ch2…Ch8 + epilogue; balance levels per STORY.md bands.
4. Polish pass: density per art director, comedy punch-ups, battle feel (fx, odometer), title → credits.
5. Mac app: `mac/build.sh` builds `mac/build/Park Friends.app` (don't auto-launch it on the user's screen).
