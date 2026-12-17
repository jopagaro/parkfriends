// PARADE EVENT: placeholder slot for the user's own parade set piece.
//
// This file is intentionally EMPTY of story content. It reserves a spot on the parade route
// (map 'parade') where a custom scene, battles, NPCs or props can be plugged in later,
// without editing anyone else's files.
//
// HOW TO USE
//   1. Set PARADE_EVENT.enabled = true.
//   2. Replace PARADE_EVENT.script with your scene (a generator: function* (g) { ... }).
//      Script API: g.say / g.ask / g.battle / g.set / g.flag / g.give / g.fade / g.black ...
//      (see docs/ARCHITECTURE.md). Call g.set(PARADE_EVENT.doneFlag) when the event is finished.
//   3. Optional: add NPCs/props/foes in PARADE_EVENT.build(m) (builder API, tile coords).
//      The parade map is 128 wide; the road runs roughly rows 2-17; the finale bandstand
//      trigger sits at x=117, so keep the event well west of that (default trigger x=56).
//   4. Optional: register enemies/encounters with register() from '../game/data/registry.js'
//      and start them with `yield g.battle({ encounter: 'your_id' })`.
//   5. Optional: set PARADE_EVENT.blockFinale = true to stop the party at x=110 until the
//      event's done flag is set.
//
// With enabled = false (the default) nothing here appears in the game.

import { extendMap } from '../world/map.js';

export const PARADE_EVENT = {
  enabled: false,
  doneFlag: 'parade.event.done',
  // where the event starts: a vertical strip across the road (tile coords)
  trigger: { x: 56, y: 2, w: 1, h: 16 },
  blockFinale: false,
  // extra map dressing for the event (runs when the parade map is built; no-op by default)
  build(m) {},
  // the scene itself (runs once, when the party walks into the trigger strip)
  *script(g) {
    yield g.say(null, '[PARADE EVENT PLACEHOLDER: the scene goes here.]');
    g.set(PARADE_EVENT.doneFlag);
  },
};

extendMap('parade', (m) => {
  if (!PARADE_EVENT.enabled) return;
  const E = PARADE_EVENT, t = E.trigger;
  try { E.build(m); } catch (e) { console.error('parade_event build failed', e); }
  const notDone = (s) => !s.flag(E.doneFlag) && !s.flag('epilogue.finale');
  m.trigger(t.x, t.y, t.w, t.h, function* (g) { yield* E.script(g); }, { when: notDone });
  if (E.blockFinale) {
    m.trigger(110, 2, 1, 16, function* (g) {
      yield g.say(null, 'Something is still going on back down the parade route.');
    }, { when: notDone });
  }
});
