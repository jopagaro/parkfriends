// Loads all data + content modules. Missing/broken files are logged, not fatal.
const FILES = [
  '../game/data/index.js',
  './park.js', './suburb.js', './city.js', './city_ch5.js', './construction.js', './lumen.js', './underground.js',
  './sidequests.js', './bonus.js', './dev.js',
];
export const loaded = {};
for (const f of FILES) {
  try { await import(f); loaded[f] = true; }
  catch (e) { loaded[f] = false; if (!String(e).includes('Failed to fetch')) console.error('content load failed:', f, e); else console.warn('content not present yet:', f); }
}
