# The Test Kitchen: build contract (Chapter 5, part 2)

The story is in `docs/STORY.md`: read "How the drug gets into the chips" and "Chapter 5,
Part 2: The Test Kitchen". This file fixes the ids, so four builders working in parallel
use the same names. Don't rename anything here without telling the main session.

## Story flow (what the player does)
1. Ch2, Thorne's house (`suburb_thorne`): a padlocked hatch in the garage floor. Looking at
   it sets `thorne.hatchSeen`. It's warm, it hums, and it smells like vinegar. It stays locked.
2. Ch5, right after the Grumble fight (`city_ch5.js`, `grumbleBoss`): Grumble writes the
   dates down (as now). Then, off the record, he tells them about the 2 a.m. Korvac vans
   from the Chief Ranger's house to Site One. Sets `ch5.tip`. **`ch5.done` is NOT set
   here any more.** The site gate stays shut. New objective: "Go back to Thorne's house
   in Green Shire. Something is under the garage."
3. Thorne's house: Meatloaf (friendly since Ch2) has the hatch key on his collar. A belly
   rub gets it: key item `thorne_hatchkey` and flag `lab.key`. The hatch opens; a ladder
   goes down. This works if `ch5.tip` is set, or `ch5.done` is set for old saves (then the
   lab is optional).
4. `suburb_korvac_lab`, the Tasting Room (entry by ladder). `lab.entered`. Volunteers in
   paper hats say "Sounds good!", lab techs have clipboards. Visible foes.
5. `suburb_korvac_vats`, the Vat Room: K-7 vats, ZESTY (K) drums, the goods lift up to the
   garage, and the batch log. Reading it sets `lab.log` and `conspiracy.lab`.
6. `suburb_korvac_office`, Dr. Brine's office. Boss encounter `brine`. After you win: the
   tumbler bursts, Brine gets a face full of K-7, "...Sounds good." Sets `boss.brine`.
   Gives key item `k7_jar`.
7. Back up in Thorne's garage or driveway: Grumble arrives and takes Brine ("He invited me
   in. He said 'Sounds good.'"). He radios Site One to open the gate. **Set `ch5.done`
   here**, then the normal Ch5 end objective (go to the construction site).
8. Optional: take `k7_jar` to Professor Plumb (`suburb_lab`). He tests it, which sets
   `plumb.k7`: "It doesn't make you obedient. It makes you agreeable. Which is worse."

## Ids
**Maps** (new file `src/content/suburb_korvac.js`, imported from `suburb.js` right after
`./suburb_thorne.js`):
- `suburb_korvac_lab`, the Tasting Room, about 34×24, dark 0. Spawns: `ladder` (from the
  hatch) and `fromVats`.
- `suburb_korvac_vats`, the Vat Room, about 34×24. Spawns: `fromLab`, `fromOffice`.
- `suburb_korvac_office`, Brine's office, about 20×14. Spawn: `fromVats`.
- `suburb_thorne` gets a new spawn `fromLab`, by the hatch.

**Flags:** `thorne.hatchSeen`, `ch5.tip`, `lab.key`, `lab.entered`, `lab.log`,
`conspiracy.lab`, `boss.brine`, `ch5.done` (now set at step 7), `plumb.k7`.

**Key items** (in `data/items.js`):
- `thorne_hatchkey`: "Meatloaf's Key". "Was on Meatloaf's collar. It's warm and slightly damp."
- `k7_jar`: "Jar of ZESTY (K)". "Orange powder. Additive K-7. Do not lick. Pip already asked."

**Enemies and encounters** (in `data/enemies.js`; art in `art/enemies`):
- `dr_brine`: the boss, Dr. Lyle Brine. Encounter `brine` (single foe; tune him between
  Grumble and Rex).
- `lab_tech`: hairnet, clipboard, safety goggles.
- `taste_tester`: a dosed volunteer in a paper hat. Fighting calms them and snaps them out
  ("Why am I wearing a paper hat"). Not befriendable; they're people.
- Encounters `korvac_lab` (Tasting Room mix) and `korvac_vats` (Vat Room mix). Gate the
  visible foes on `!boss.brine`.
- Human NPC sprite for Brine outside battle: `{ look: 'brine' }` (`NAMED_LOOKS.brine` in
  `art/characters.js`).

**Props** (in `art/props.js`). Content uses fallback arrays until they land, for example
`P(m, ['k7_vat', 'barrel'], ...)`:
- `floor_hatch`: closed, padlocked, with a Korvac sticker.
- `floor_hatch_open`: open, with ladder rungs going down.
- `k7_vat`: big vat of bubbling orange liquid (animated), about 2×2 tiles.
- `k7_drum`: steel drum stencilled ZESTY (K) on an orange label.
- `seasoning_tumbler`: big rotating drum on a stand with a hopper (animated), about 3×2.
  It's used in the office and in Warehouse B.
- `goods_lift`: a small freight lift platform with a cage gate.
- `tasting_booth`: a little table with paper cups and sample bags.
- `paper_hat_rack`: a coat rack of paper hats.

## Who owns what
- Lab builder: `src/content/suburb_korvac.js` (new); in `suburb_thorne.js`, the hatch and
  Meatloaf's key; in `city_ch5.js`, Grumble's tip and the move of `ch5.done`; in
  `suburb.js`, the import line only; in `src/game/boot.js`, the debug flags for ch>=6
  (`boss.brine`, `lab.*`, `conspiracy.lab`, `ch5.tip`, and give `k7_jar`).
- Enemies: `data/enemies.js`, `data/items.js` (the two key items), `game/battle.js` if a
  move needs it, and `art/enemies*`.
- Props: `art/props.js`.
- Callbacks: Warehouse B's tumbler (construction files), Dale's memo (lumen files), the
  parade and credits (`underground_parade.js`), Plumb's test (`suburb_rooms.js`),
  `tools/validate_story.js`.
- Main session: `art/characters.js`, `docs/STORY.md`, this file.
