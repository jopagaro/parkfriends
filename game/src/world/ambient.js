// Ambient life layer: cloud shadows, butterflies, leaves, dust, fireflies, motes.
// Chosen from map.def.ambient or inferred from the map's music.
import { screen } from '../core/screen.js';

const PRESETS = {
  park: { clouds: 3, butterflies: 6, leaves: 4, birds: 1 },
  suburb: { clouds: 3, butterflies: 4, leaves: 3, birds: 1 },
  city: { clouds: 2, leaves: 1, birds: 2, papers: 2 },
  construction: { clouds: 2, dust: 10 },
  underground: { motes: 22, fireflies: 8 },
  office: { motes: 6 },
  interior: { motes: 5 },
  parade: { clouds: 1, confetti: 30, butterflies: 2 },
  none: {},
};
const FROM_MUSIC = { park: 'park', suburb: 'suburb', city: 'city', construction: 'construction', underground: 'underground', final: 'underground', office: 'office', interior: 'interior', shop: 'interior', parade: 'parade', mystery: 'underground' };
const BUTTERFLY = ['#f4f0ff', '#f2d24a', '#f4a6c4', '#8ac8f0'];
const CONFETTI = ['#e8484e', '#f2d24a', '#5cb04c', '#4a8ae8', '#a85ad8', '#f48a3a'];

export class Ambient {
  constructor(map) {
    const key = map.def.ambient || FROM_MUSIC[map.music] || (map.dark > 0.4 ? 'underground' : 'none');
    this.cfg = PRESETS[key] || {};
    this.map = map;
    this.items = [];
    const r = Math.random;
    const W = map.pw, H = map.ph;
    const add = (n, f) => { for (let i = 0; i < (n || 0); i++) this.items.push(f(i)); };
    add(this.cfg.clouds, () => ({ k: 'cloud', x: r() * (W + 400) - 200, y: r() * H, rx: 50 + r() * 50, ry: 20 + r() * 16, vx: 4 + r() * 4 }));
    add(this.cfg.butterflies, () => ({ k: 'fly', x: r() * W, y: r() * H, c: BUTTERFLY[Math.floor(r() * 4)], ph: r() * 9, vx: 0, vy: 0, t: 0 }));
    add(this.cfg.leaves, () => ({ k: 'leaf', x: r() * W, y: r() * H, ph: r() * 9, c: r() < 0.5 ? '#5cb04c' : '#e89a3a' }));
    add(this.cfg.papers, () => ({ k: 'leaf', x: r() * W, y: r() * H, ph: r() * 9, c: '#f4f0e8' }));
    add(this.cfg.dust, () => ({ k: 'dust', x: r() * W, y: r() * H, ph: r() * 9 }));
    add(this.cfg.motes, () => ({ k: 'mote', x: r() * W, y: r() * H, ph: r() * 9 }));
    add(this.cfg.fireflies, () => ({ k: 'firefly', x: r() * W, y: r() * H, ph: r() * 9 }));
    add(this.cfg.confetti, () => ({ k: 'confetti', x: r() * W, y: r() * H, ph: r() * 9, c: CONFETTI[Math.floor(r() * 6)] }));
    add(this.cfg.birds, () => ({ k: 'bird', x: -50, y: r() * H, wait: r() * 20 }));
  }
  update(dt, t) {
    const W = this.map.pw, H = this.map.ph;
    for (const p of this.items) {
      switch (p.k) {
        case 'cloud': p.x += p.vx * dt; if (p.x - p.rx > W + 50) { p.x = -p.rx - 50; p.y = Math.random() * H; } break;
        case 'fly':
          p.t -= dt;
          if (p.t <= 0) { p.vx = (Math.random() * 2 - 1) * 22; p.vy = (Math.random() * 2 - 1) * 14; p.t = 0.6 + Math.random() * 1.5; }
          p.x = (p.x + p.vx * dt + W) % W; p.y = (p.y + p.vy * dt + Math.sin(t * 6 + p.ph) * 0.4 + H) % H; break;
        case 'leaf': case 'confetti':
          p.x = (p.x + (6 + Math.sin(t + p.ph) * 10) * dt + W) % W; p.y = (p.y + (p.k === 'confetti' ? 16 : 9) * dt) % H; break;
        case 'dust': p.x = (p.x + 14 * dt + W) % W; p.y = (p.y + Math.sin(t * 0.7 + p.ph) * 4 * dt + H) % H; break;
        case 'mote': case 'firefly':
          p.x = (p.x + Math.sin(t * 0.5 + p.ph) * 6 * dt + W) % W; p.y = (p.y - 3 * dt + Math.cos(t * 0.8 + p.ph) * 3 * dt + H) % H; break;
        case 'bird':
          if (p.wait > 0) { p.wait -= dt; break; }
          p.x += 70 * dt; p.y -= 8 * dt;
          if (p.x > W + 60) { p.x = -60; p.y = Math.random() * H; p.wait = 8 + Math.random() * 20; }
          break;
      }
    }
  }
  // ground-level (shadows) drawn after ground, before sprites
  drawBelow(g, cx, cy) {
    for (const p of this.items) {
      if (p.k === 'cloud') {
        const x = p.x - cx, y = p.y - cy;
        if (x + p.rx < 0 || x - p.rx > screen.W || y + p.ry < 0 || y - p.ry > screen.H) continue;
        g.fillStyle = 'rgba(30,20,70,0.10)';
        for (let j = -p.ry; j <= p.ry; j += 2) {
          const w = Math.round(p.rx * Math.sqrt(1 - (j / p.ry) ** 2) * (0.85 + 0.15 * Math.sin(j * 0.3 + p.rx)));
          g.fillRect(Math.round(x - w), Math.round(y + j), w * 2, 2);
        }
      } else if (p.k === 'bird' && p.wait <= 0) {
        g.fillStyle = 'rgba(30,20,70,0.18)'; g.fillRect(Math.round(p.x - cx), Math.round(p.y - cy + 40), 5, 2);
      }
    }
  }
  drawAbove(g, cx, cy, t) {
    for (const p of this.items) {
      const x = Math.round(p.x - cx), y = Math.round(p.y - cy);
      if (x < -4 || y < -4 || x > screen.W + 4 || y > screen.H + 4) continue;
      switch (p.k) {
        case 'fly': {
          const open = Math.floor(t * 10 + p.ph) % 2;
          g.fillStyle = '#2b1d3a'; g.fillRect(x, y, 1, 2);
          g.fillStyle = p.c; if (open) { g.fillRect(x - 2, y - 1, 2, 2); g.fillRect(x + 1, y - 1, 2, 2); } else { g.fillRect(x - 1, y - 1, 1, 2); g.fillRect(x + 1, y - 1, 1, 2); }
          break;
        }
        case 'leaf': g.fillStyle = p.c; g.fillRect(x, y, Math.floor(t * 3 + p.ph) % 2 ? 2 : 1, 1 + (Math.floor(t * 3 + p.ph) % 2 ? 0 : 1)); break;
        case 'confetti': g.fillStyle = p.c; g.fillRect(x, y, Math.floor(t * 5 + p.ph) % 2 ? 2 : 1, 2); break;
        case 'dust': g.fillStyle = 'rgba(200,170,120,0.45)'; g.fillRect(x, y, 2, 1); break;
        case 'mote': g.fillStyle = `rgba(255,250,220,${0.25 + 0.2 * Math.sin(t * 2 + p.ph)})`; g.fillRect(x, y, 1, 1); break;
        case 'firefly': {
          const a = 0.5 + 0.5 * Math.sin(t * 3 + p.ph);
          g.fillStyle = `rgba(200,255,150,${a * 0.35})`; g.fillRect(x - 1, y - 1, 3, 3);
          g.fillStyle = `rgba(230,255,180,${a})`; g.fillRect(x, y, 1, 1);
          break;
        }
        case 'bird': if (p.wait <= 0) { const f = Math.floor(t * 8) % 2; g.fillStyle = '#2b1d3a'; g.fillRect(x - 2, y - f, 2, 1); g.fillRect(x, y, 1, 1); g.fillRect(x + 1, y - f, 2, 1); } break;
      }
    }
  }
}
