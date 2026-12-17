// Workbench view=cast: a grid of varied human looks (all the humanSprite
// look fields), and view=critters: every ambient critter (critters.js) next to
// Shelly + a human for scale.  Filters: &only=duck,frog  (critters)  &dir=down|up|right &frames=walk &from=0&n=12 (cast)
import { partySprite, humanSprite, CAST_SAMPLES } from '../src/art/characters.js';
import { drawText } from '../src/core/font.js';

function present(c, fb, Z) {
  c.width = fb.width * Z; c.height = fb.height * Z;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fb, 0, 0, fb.width * Z, fb.height * Z);
}

export function renderCast(c, params) {
  const Z = +(params.get('z') || 3);
  const PAGE = +(params.get('w') || 620);
  const dirs = params.get('dir') ? [params.get('dir')] : ['down', 'right', 'up'];
  const frames = params.get('frames') === 'walk' ? ['idle', 'a', 'pass', 'b'] : ['idle'];
  const from = +(params.get('from') || 0), n = +(params.get('n') || 999);
  const looks = CAST_SAMPLES.slice(from, from + n);
  const cardW = 4 + dirs.length * frames.length * 20, cardH = 44;
  const cols = Math.max(1, Math.floor((PAGE - 4) / (cardW + 4)));
  const rows = Math.ceil(looks.length / cols);
  const fb = document.createElement('canvas'); fb.width = PAGE; fb.height = 4 + rows * (cardH + 4);
  const g = fb.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#74c25a'; g.fillRect(0, 0, fb.width, fb.height);
  looks.forEach(([name, look], i) => {
    const cx = 4 + (i % cols) * (cardW + 4), cy = 4 + Math.floor(i / cols) * (cardH + 4);
    g.fillStyle = '#68b450'; g.fillRect(cx, cy, cardW, cardH);
    let s;
    try { s = humanSprite(look); } catch (e) { drawText(g, 'ERR ' + name, cx + 2, cy + 2, '#ff3030'); console.error(name, e); return; }
    let x = cx + 2;
    for (const d of dirs) for (const f of frames) { g.drawImage(s[d][f], x, cy + 2 + (30 - s[d][f].height)); x += 20; }
    drawText(g, name, cx + 2, cy + 34, '#1a2a18');
  });
  present(c, fb, Z);
}

export async function renderCritters(c, params) {
  const Z = +(params.get('z') || 4);
  const PAGE = +(params.get('w') || 400);
  const only = params.get('only');
  const m = await import('../src/art/critters.js');
  const ids = only ? only.split(',') : m.CRITTER_IDS;
  const shelly = partySprite('shelly').right.idle;
  const guy = humanSprite({ hairStyle: 'short', shirt: '#4a64c8' }).right.idle;
  const cards = ids.map(id => {
    const s = m.critterSprite(id);
    const issues = m.critterArtIssues ? m.critterArtIssues(id) : [];
    const w = Math.max(shelly.width + guy.width + 4 * (s.w + 3) + 12, 60);
    const h = Math.max(s.h, guy.height) + 14 + issues.length * 8;
    return { id, s, w, h, issues };
  });
  let x = 4, y = 4, rowH = 0;
  for (const cd of cards) {
    if (x + cd.w > PAGE && x > 4) { x = 4; y += rowH + 4; rowH = 0; }
    cd.x = x; cd.y = y; x += cd.w + 4; rowH = Math.max(rowH, cd.h);
  }
  const fb = document.createElement('canvas'); fb.width = PAGE; fb.height = y + rowH + 6;
  const g = fb.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#74c25a'; g.fillRect(0, 0, fb.width, fb.height);
  for (const cd of cards) {
    const water = /koi|_swim/.test(cd.id);
    g.fillStyle = water ? '#3f7ed0' : '#68b450'; g.fillRect(cd.x, cd.y, cd.w, cd.h);
    const base = cd.y + cd.h - 12 - cd.issues.length * 8;
    let px = cd.x + 2;
    g.drawImage(guy, px, base - guy.height); px += guy.width + 2;
    g.drawImage(shelly, px, base - shelly.height); px += shelly.width + 6;
    for (const f of [...cd.s.frames, ...cd.s.flipped]) { g.drawImage(f, px, base - f.height); px += cd.s.w + 3; }
    drawText(g, cd.id, cd.x + 2, base + 2, '#1a2a18');
    cd.issues.forEach((t, i) => drawText(g, t, cd.x + 2, base + 10 + i * 8, '#c01818'));
  }
  present(c, fb, Z);
}

// view=sheet: one contact sheet of EVERY character + critter sprite for
// consistency audits. Party/cast: down, right, up idle. Critters: frames A, B.
// &only=a,b limits to those ids/labels (party ids, cast labels, critter ids).
export async function renderSheet(c, params) {
  const Z = +(params.get('z') || 2);
  const PAGE = +(params.get('w') || 760);
  const only = params.get('only') ? params.get('only').split(',') : null;
  const keep = id => !only || only.includes(id);
  const { PARTY_IDS } = await import('../src/art/characters.js');
  const m = await import('../src/art/critters.js');
  const cards = [];
  for (const id of PARTY_IDS) if (keep(id)) { const s = partySprite(id); cards.push({ id, imgs: [s.down.idle, s.right.idle, s.up.idle] }); }
  for (const [name, look] of CAST_SAMPLES) if (keep(name)) { const s = humanSprite(look); cards.push({ id: name, imgs: [s.down.idle, s.right.idle, s.up.idle] }); }
  for (const id of m.CRITTER_IDS) if (keep(id)) { const s = m.critterSprite(id); cards.push({ id, imgs: s.frames, water: /koi|_swim/.test(id) }); }
  for (const cd of cards) {
    cd.w = Math.max(cd.imgs.reduce((a, i) => a + i.width + 2, 2), cd.id.length * 4 + 4);
    cd.h = Math.max(...cd.imgs.map(i => i.height)) + 12;
  }
  let x = 2, y = 2, rowH = 0;
  for (const cd of cards) {
    if (x + cd.w > PAGE && x > 2) { x = 2; y += rowH + 2; rowH = 0; }
    cd.x = x; cd.y = y; x += cd.w + 2; rowH = Math.max(rowH, cd.h);
  }
  const fb = document.createElement('canvas'); fb.width = PAGE; fb.height = y + rowH + 2;
  const g = fb.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#74c25a'; g.fillRect(0, 0, fb.width, fb.height);
  for (const cd of cards) {
    g.fillStyle = cd.water ? '#3f7ed0' : '#68b450'; g.fillRect(cd.x, cd.y, cd.w, cd.h);
    const base = cd.y + cd.h - 10;
    let px = cd.x + 2;
    for (const i of cd.imgs) { g.drawImage(i, px, base - i.height); px += i.width + 2; }
    drawText(g, cd.id, cd.x + 2, base + 1, '#1a2a18');
  }
  present(c, fb, Z);
}
