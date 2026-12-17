// BONUS AREAS — three optional mini-dungeons. Loaded by content/index.js.
//   bonus_minigolf_*  Putt-Putt Purgatory          (suburb, after ch2.done)   -> bonus_minigolf.js
//   bonus_mall_*      Bellwether Galleria          (city,   after ch5.done)   -> bonus_mall.js
//   bonus_storm_*     The Storm Drain Below The Storm Drain (after ch7.done)  -> bonus_storm.js
// Each sub-file is loaded independently so one broken area never takes the others down.
const PARTS = ['./bonus_minigolf.js', './bonus_mall.js', './bonus_storm.js'];
for (const f of PARTS) {
  try { await import(f); }
  catch (e) { if (!String(e).includes('Failed to fetch')) console.error('bonus: load failed', f, e); else console.warn('bonus: not present yet', f); }
}
