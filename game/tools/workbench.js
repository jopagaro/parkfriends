// Art workbench: renders sprite sheets zoomed for review. ?view=chars|props|enemies|cast|critters|sheet
import { partySprite, humanSprite, PARTY_IDS } from '../src/art/characters.js';
import { P } from '../src/art/palette.js';
import { drawText } from '../src/core/font.js';

const params = new URLSearchParams(location.search);
const view = params.get('view') || 'chars';
const Z = +(params.get('z') || 4);
const only = params.get('only');
const c = document.getElementById('c');
const W = 560, H = 760;
c.width = W * Z; c.height = H * Z;
const fb = document.createElement('canvas'); fb.width = W; fb.height = H;
const g = fb.getContext('2d');
g.fillStyle = '#74c25a'; g.fillRect(0, 0, W, H);

async function main() {
  if (view === 'enemies') { (await import('./wb_enemies.js')).renderEnemies(c, params); return; }
  if (view === 'props') { (await import('./wb_props.js')).renderProps(c, params); return; }
  if (view === 'cast') { (await import('./wb_cast.js')).renderCast(c, params); return; }
  if (view === 'critters') { await (await import('./wb_cast.js')).renderCritters(c, params); return; }
  if (view === 'sheet') { await (await import('./wb_cast.js')).renderSheet(c, params); return; }
  if (view === 'chars') {
    let y = 4;
    for (const id of PARTY_IDS.filter(i => !only || only.split(',').includes(i))) {
      const s = partySprite(id);
      let x = 4;
      for (const dir of ['down', 'up', 'right']) for (const f of ['idle', 'blink', 'a', 'pass', 'b']) {
        g.drawImage(s[dir][f], x, y); x += s.w + 2;
      }
      y += s.h;
    }
    const looks = [
      { hairStyle: 'short', hair: '#5a3a2a', shirt: P.teal1, pants: '#5a5a7a', hat: 'ranger', hatColor: '#8a6a3a' },
      { hairStyle: 'long', hair: '#e8b048', shirt: P.pink1, pants: P.blue1, skin: 'd' },
      { hairStyle: 'wild', hair: '#dcdce8', shirt: '#f4f4f8', pants: '#6a6a8a', coat: true, skin: 'c' },
      { hairStyle: 'bun', hair: '#2a1a1a', shirt: P.orange1, pants: '#3a3a5a', skin: 'b' },
      { hairStyle: 'short', hair: '#3a2a1a', shirt: P.blue0, pants: P.blue0, hat: 'police', hatColor: P.blue0, accent: P.yellow1 },
      { hairStyle: 'short', hair: '#8a4a2a', shirt: P.orange1, pants: '#4a5a8a', hat: 'hardhat', hatColor: P.yellow1, accent: '#e8e8f0', accentStyle: 'vest' },
      { hairStyle: 'short', hair: '#e85a3a', shirt: P.green1 || '#58a84a', pants: '#4a4a6a', kid: true, hat: 'cap', hatColor: P.red1 },
      { hairStyle: 'bald', hair: '#8a8a9a', shirt: '#3a3a5a', pants: '#2a2a3a', accent: P.red1, skin: 'c' },
    ];
    for (const look of looks) {
      const s = humanSprite(look);
      let x = 4;
      for (const dir of ['down', 'up', 'right']) for (const f of ['idle', 'a', 'pass', 'b']) {
        g.drawImage(s[dir][f], x, y); x += 30;
      }
      if ((looks.indexOf(look) & 1) === 0) { y -= 0; } y += 50;
    }
  }
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(fb, 0, 0, W * Z, H * Z);
}
main();
