// Workbench view=enemies: every enemy's overworld frames (on grass, next to
// Shelly for scale) and battle portrait (on a battle-style backdrop).
// Filters: &zone=park  &only=pigeon,goose
import { overworldSprite, battleSprite, ENEMY_ART_IDS, ENEMY_ZONES, enemyArtIssues } from '../src/art/enemies.js';
import { partySprite } from '../src/art/characters.js';
import { drawText } from '../src/core/font.js';

export function renderEnemies(c, params) {
  const Z = +(params.get('z') || 3);
  const zone = params.get('zone');
  const only = params.get('only');
  let ids = zone ? Object.keys(ENEMY_ZONES[zone] || {}) : ENEMY_ART_IDS.slice();
  if (only) ids = only.split(',');
  const PAGE = +(params.get('w') || 620);

  let ref = null;
  try { const s = partySprite('shelly'); ref = s.right.idle || s.down.idle; } catch (e) { ref = null; }

  // measure cards
  const cards = ids.map(id => {
    const ow = overworldSprite(id), bt = battleSprite(id);
    const owW = (ref ? ref.width + 4 : 0) + ow.w * 3 + 12;
    const w = Math.max(owW, bt.w + 8, 70) + 6;
    const owH = Math.max(ow.h, ref ? ref.height : 0) + 6;
    const issues = enemyArtIssues(id);
    const h = 11 + owH + 2 + bt.h + 8 + issues.length * 9 + 4;
    return { id, ow, bt, w, h, owH, issues };
  });
  // flow layout
  let x = 4, y = 4, rowH = 0;
  for (const cd of cards) {
    if (x + cd.w > PAGE && x > 4) { x = 4; y += rowH + 4; rowH = 0; }
    cd.x = x; cd.y = y; x += cd.w + 4; rowH = Math.max(rowH, cd.h);
  }
  const W = PAGE, H = y + rowH + 8;
  const fb = document.createElement('canvas'); fb.width = W; fb.height = H;
  const g = fb.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#2a2440'; g.fillRect(0, 0, W, H);

  for (const cd of cards) {
    const { x, y } = cd;
    g.fillStyle = '#3a3458'; g.fillRect(x, y, cd.w, cd.h);
    drawText(g, cd.id, x + 3, y + 2, '#fff09a');
    // overworld strip on grass
    const oy = y + 11;
    g.fillStyle = '#74c25a'; g.fillRect(x + 2, oy, cd.w - 4, cd.owH);
    g.fillStyle = '#58a84a';
    for (let i = x + 2; i < x + cd.w - 2; i += 6) g.fillRect(i, oy + cd.owH - 3, 3, 1);
    let ox = x + 4;
    const base = oy + cd.owH - 3;
    if (ref) { g.globalAlpha = 0.55; g.drawImage(ref, ox, base - ref.height); g.globalAlpha = 1; ox += ref.width + 4; }
    g.drawImage(cd.ow.frames[0], ox, base - cd.ow.h); ox += cd.ow.w + 4;
    g.drawImage(cd.ow.frames[1], ox, base - cd.ow.h); ox += cd.ow.w + 4;
    g.drawImage(cd.ow.flipped[0], ox, base - cd.ow.h);
    // battle on stripes
    const by = oy + cd.owH + 2, bh = cd.bt.h + 8;
    for (let j = 0; j < bh; j++) for (let i = 0; i < cd.w - 4; i++) {
      const v = ((i + j * 2) >> 3) & 3;
      g.fillStyle = ['#3a2a6e', '#4a2a7e', '#2a4a7e', '#4a2a7e'][v];
      g.fillRect(x + 2 + i, by + j, 1, 1);
    }
    g.drawImage(cd.bt.canvas, x + Math.floor((cd.w - cd.bt.w) / 2), by + 4);
    cd.issues.forEach((s, i) => drawText(g, s, x + 3, by + bh + 1 + i * 9, '#ff7a7a'));
  }
  c.width = W * Z; c.height = H * Z;
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fb, 0, 0, W * Z, H * Z);
}
