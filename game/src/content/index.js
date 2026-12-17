// Loads all data + content modules. Missing/broken files are logged, not fatal.
const FILES = [
  '../game/data/index.js',
  './park.js', './suburb.js', './city.js', './city_ch5.js', './construction.js', './lumen.js', './underground.js',
  './sidequests.js', './bonus.js', './parade_event.js', './dev.js',
];
export const loaded = {};
// Each import gets a time limit: under heavy load a single stalled fetch (or a module stuck in a
// top-level await) must not hang boot on "Loading...". A late module still registers its maps when it
// finally arrives; it just isn't waited for.
const LIMIT_MS = 8000;
const timeout = (ms, f) => new Promise((_, rej) => setTimeout(() => rej(new Error('timed out after ' + ms + 'ms')), ms));
for (const f of FILES) {
  try { await Promise.race([import(f), timeout(LIMIT_MS, f)]); loaded[f] = true; }
  catch (e) {
    loaded[f] = false;
    const msg = String(e);
    if (msg.includes('timed out')) console.warn('content load slow, continuing without waiting:', f);
    else if (!msg.includes('Failed to fetch')) console.error('content load failed:', f, e);
    else console.warn('content not present yet:', f);
  }
}
