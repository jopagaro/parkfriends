// UI look: EarthBound-style flavored windows, bouncing cursor, simple menus.
import { drawText, textWidth, LINE_H } from '../core/font.js';
import { repeat, pressed } from '../core/input.js';
import { sfx } from '../core/audio.js';

export const FLAVORS = {
  plain: { fill: '#fbf6e8', border: '#2b1d3a', inner: '#ffffff', shade: '#d8d0c0', text: '#2b1d3a', dim: '#8a8098', hi: '#e8484e' },
  mint: { fill: '#dcf6e4', border: '#1e4a3a', inner: '#ffffff', shade: '#a8dcbc', text: '#1e3a30', dim: '#6a9a84', hi: '#d84a6a' },
  strawberry: { fill: '#fde0e6', border: '#5a1e3a', inner: '#ffffff', shade: '#f0b0c0', text: '#4a1a30', dim: '#b07a90', hi: '#3a6ad8' },
  banana: { fill: '#fff4c4', border: '#4a3a10', inner: '#ffffff', shade: '#eed890', text: '#3a2e10', dim: '#a89860', hi: '#d84a4a' },
  peanut: { fill: '#f0dcc4', border: '#3a2414', inner: '#fff4e4', shade: '#d4b494', text: '#3a2414', dim: '#9a7a5a', hi: '#3a6ad8' },
  night: { fill: '#2a2848', border: '#0e0c1c', inner: '#7a78b8', shade: '#1c1a34', text: '#f4f0ff', dim: '#8a88b8', hi: '#f2d24a' },
};
export const UI = { flavor: 'plain' };
export function F() { return FLAVORS[UI.flavor] || FLAVORS.plain; }

// Window with a thick rounded border, inner highlight and a drop shadow.
export function drawWindow(g, x, y, w, h, opts = {}) {
  const f = opts.flavor ? FLAVORS[opts.flavor] : F();
  x |= 0; y |= 0; w |= 0; h |= 0;
  // shadow (title tabs skip it: it would fall on the window's first text line)
  if (opts.shadow !== false) { g.fillStyle = 'rgba(20,10,40,0.35)'; g.fillRect(x + 2, y + 3, w, h); }
  // border (rounded corners: 2px cut)
  g.fillStyle = f.border;
  g.fillRect(x + 2, y, w - 4, h); g.fillRect(x, y + 2, w, h - 4); g.fillRect(x + 1, y + 1, w - 2, h - 2);
  // inner light ring
  g.fillStyle = f.inner;
  g.fillRect(x + 3, y + 2, w - 6, h - 4); g.fillRect(x + 2, y + 3, w - 4, h - 6);
  // fill
  g.fillStyle = opts.fill || f.fill;
  g.fillRect(x + 4, y + 3, w - 8, h - 6); g.fillRect(x + 3, y + 4, w - 6, h - 8);
  // bottom inner shade
  g.fillStyle = f.shade;
  g.fillRect(x + 4, y + h - 5, w - 8, 1);
  if (opts.title) {
    const tw = textWidth(opts.title) + 10;
    drawWindow(g, x + 6, y - 7, tw, 15, { flavor: opts.flavor, fill: opts.titleFill, shadow: false });
    drawText(g, opts.title, x + 11, y - 3, f.text);
  }
}

export function drawCursor(g, x, y, t = performance.now() / 1000, color) {
  const bob = Math.floor(t * 6) % 2;
  drawText(g, '▶', x + bob, y, color || F().hi);
}

// A vertical/grid menu. items: [{label, disabled?, right?}] or strings
export class Menu {
  constructor(items, o = {}) {
    this.items = items.map(it => typeof it === 'string' ? { label: it } : it);
    this.cols = o.cols || 1;
    this.i = o.start || 0;
    this.x = o.x || 0; this.y = o.y || 0;
    this.w = o.w || 0;
    this.colW = o.colW || 0;
    this.rowH = o.rowH || LINE_H + 2;
    this.cancel = o.cancel !== false;
    this.window = o.window !== false;
    this.title = o.title;
    this.maxRows = o.maxRows || 99;
    this.scroll = 0;
    this.sound = o.sound !== false;
    this.onMove = o.onMove;
  }
  get rows() { return Math.ceil(this.items.length / this.cols); }
  // returns index chosen, -1 if cancelled, null if pending
  update() {
    const n = this.items.length;
    if (!n) { if (pressed('b') || pressed('a')) return -1; return null; }
    const prev = this.i;
    if (repeat('down')) this.i = Math.min(n - 1, this.i + this.cols) === this.i && this.cols === 1 ? 0 : Math.min(n - 1, this.i + this.cols);
    if (repeat('up')) this.i = this.i - this.cols < 0 ? (this.cols === 1 ? n - 1 : this.i) : this.i - this.cols;
    if (this.cols > 1) {
      if (repeat('right') && (this.i % this.cols) < this.cols - 1 && this.i + 1 < n) this.i++;
      if (repeat('left') && (this.i % this.cols) > 0) this.i--;
    }
    if (this.i !== prev) { if (this.sound) sfx.cursor(); this.onMove?.(this.i); }
    const row = Math.floor(this.i / this.cols);
    if (row < this.scroll) this.scroll = row;
    if (row >= this.scroll + this.maxRows) this.scroll = row - this.maxRows + 1;
    if (pressed('a')) {
      if (this.items[this.i].disabled) { sfx.buzz(); return null; }
      if (this.sound) sfx.confirm();
      return this.i;
    }
    if (pressed('b') && this.cancel) { if (this.sound) sfx.cancel(); return -1; }
    return null;
  }
  size() {
    let cw = this.colW;
    if (!cw) for (const it of this.items) cw = Math.max(cw, textWidth(it.label) + (it.right ? textWidth(it.right) + 12 : 0) + 16);
    const w = this.w || cw * this.cols + 12;
    const h = Math.min(this.rows, this.maxRows) * this.rowH + 12 + (this.title ? 6 : 0);  // title tab overlaps the top edge
    return { w, h, cw };
  }
  draw(g, active = true) {
    const { w, h, cw } = this.size();
    const f = F();
    if (this.window) drawWindow(g, this.x, this.y, w, h, { title: this.title });
    for (let k = 0; k < this.items.length; k++) {
      const r = Math.floor(k / this.cols), c = k % this.cols;
      if (r < this.scroll || r >= this.scroll + this.maxRows) continue;
      const it = this.items[k];
      const tx = this.x + 14 + c * cw, ty = this.y + 7 + (this.title ? 6 : 0) + (r - this.scroll) * this.rowH;
      drawText(g, it.label, tx, ty, it.disabled ? f.dim : (it.color || f.text));
      // right-aligned text sits at its COLUMN's right edge (multi-column menus), never past the window edge
      const rx = this.cols === 1 ? this.x + w - 9 : Math.min(this.x + w - 9, this.x + (c + 1) * cw + 3);
      if (it.right) drawText(g, it.right, rx, ty, f.dim, { align: 'right' });
      if (k === this.i && active) drawCursor(g, tx - 10, ty);
      else if (k === this.i) drawText(g, '▶', tx - 10, ty, f.dim);
    }
    if (this.scroll > 0) drawText(g, '↑', this.x + w - 10, this.y + 3 + (this.title ? 6 : 0), f.dim);
    if (this.scroll + this.maxRows < this.rows) drawText(g, '↓', this.x + w - 10, this.y + h - 12, f.dim);
  }
}
