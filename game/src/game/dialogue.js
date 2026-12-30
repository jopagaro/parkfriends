// Text box scene: typewriter text, paging, name tab, optional choice menu.
import { screen } from '../core/screen.js';
import { drawText, wrapText, textWidth, LINE_H } from '../core/font.js';
import { pressed, btn } from '../core/input.js';
import { sfx } from '../core/audio.js';
import { drawWindow, F, Menu } from '../art/ui.js';

const SPEED = [0, 32, 55, 110]; // chars/sec by textSpeed setting
const LINES = 3;

export class DialogueScene {
  // pages: array of strings; opts: {speaker, voice, choices, onDone(result), textSpeed, top}
  constructor(pages, opts = {}) {
    this.name = 'dialogue';
    this.drawBelow = true;
    this.aboveFade = true;   // readable over g.fade()/g.black() (narration on a black screen)
    this.opts = opts;
    this.speaker = opts.speaker || null;
    this.voice = opts.voice ?? 1;
    this.speed = SPEED[opts.textSpeed ?? 2] || 55;
    this.raw = (Array.isArray(pages) ? pages : [pages]).map(String);
    this.layout();
    this.pi = 0; this.shown = 0; this.t = 0; this.blip = 0;
    this.menu = null;
    this.age = 0;
  }
  layout() {
    this.forW = screen.W; this.forH = screen.H;
    const w = Math.min(screen.W - 16, 360);
    this.w = w; this.h = LINE_H * LINES + 14;
    this.x = Math.floor((screen.W - w) / 2);
    this.y = this.opts.top ? 10 : screen.H - this.h - 6;
    this.pages = [];
    for (const p of this.raw) {
      const lines = [];
      for (const para of p.split('\n')) lines.push(...wrapText(para, w - 22));
      const pg = [];
      for (let i = 0; i < lines.length; i += LINES) pg.push(lines.slice(i, i + LINES));
      // no orphan pages: if the last page is a lone word or two, pull a line down from the page before
      const lastP = pg[pg.length - 1], prevP = pg[pg.length - 2];
      if (prevP && prevP.length > 1 && lastP.length === 1 && lastP[0].trim().split(/\s+/).length <= 2) lastP.unshift(prevP.pop());
      this.pages.push(...pg);
    }
    if (!this.pages.length) this.pages.push(['']);
  }
  // The screen changed size with the box open (a phone was turned): re-centre it and re-wrap the text,
  // staying on the same page. Without this the box kept its old position and could run off the edge.
  relayout() {
    const full = this.shown >= this.pageLen;
    this.layout();
    this.pi = Math.min(this.pi, this.pages.length - 1);
    this.shown = full ? this.pageLen : Math.min(this.shown, this.pageLen);
  }
  placeMenu() {
    const { w, h } = this.menu.size();
    this.menu.x = Math.min(this.x + this.w - w - 4, screen.uiX + screen.uiW - 8 - w);   // clear of the touch buttons
    this.menu.y = this.y - h - 2;
  }
  get page() { return this.pages[this.pi]; }
  get pageLen() { return this.page.reduce((a, l) => a + l.length, 0); }
  isLast() { return this.pi >= this.pages.length - 1; }
  update(dt) {
    this.age += dt;
    if (this.menu) {
      const r = this.menu.update();
      if (r !== null) {
        if (r === -1 && this.opts.cancelIndex === undefined) return; // must choose
        this.finish(r === -1 ? this.opts.cancelIndex : r);
      }
      return;
    }
    const len = this.pageLen;
    if (this.shown < len) {
      const mult = btn('a') && this.age > 0.15 ? 3 : 1;
      const before = Math.floor(this.shown);
      this.shown = Math.min(len, this.shown + dt * this.speed * mult);
      const after = Math.floor(this.shown);
      if (after > before) {
        this.blip += after - before;
        if (this.blip >= 2) { this.blip = 0; const ch = this.charAt(after - 1); if (ch && ch !== ' ') sfx.talk?.(this.voice); }
      }
      if (pressed('a') && this.age > 0.15 && mult === 1) this.shown = len;
      return;
    }
    if (this.isLast() && this.opts.choices) {
      const items = this.opts.choices;
      this.menu = new Menu(items, { cancel: this.opts.cancelIndex !== undefined });
      this.placeMenu();
      return;
    }
    if (pressed('a') || pressed('b')) {
      if (this.isLast()) { sfx.blip?.(0.8); this.finish(); }
      else { sfx.blip?.(1); this.pi++; this.shown = 0; }
    }
  }
  charAt(n) {
    for (const l of this.page) { if (n < l.length) return l[n]; n -= l.length; }
    return null;
  }
  finish(result) {
    this.done = true;
    const g = window.game;
    g.pop(this);
    this.opts.onDone?.(result);
  }
  draw(g) {
    if (this.forW !== screen.W || this.forH !== screen.H) this.relayout();
    const f = F();
    drawWindow(g, this.x, this.y, this.w, this.h, { title: this.speaker || undefined });
    let n = Math.floor(this.shown);
    const tx = this.x + 11, ty = this.y + 7 + (this.speaker ? 3 : 0);   // clear of the nameplate tab
    this.page.forEach((line, i) => {
      if (n <= 0) return;
      const s = line.slice(0, n);
      n -= line.length;
      drawText(g, s, tx, ty + i * LINE_H, f.text);
    });
    if (this.shown >= this.pageLen && !this.menu && !(this.isLast() && this.opts.choices)) {
      const bob = Math.floor(this.age * 4) % 2;
      drawText(g, '▼', this.x + this.w - 14, this.y + this.h - 12 + bob, f.hi);
    }
    if (this.menu) { this.placeMenu(); this.menu.draw(g); }
  }
}

// small floating toast (objective updates, "Saved!")
export class Toast {
  constructor(text, dur = 2.2) { this.text = text; this.t = 0; this.dur = dur; }
  update(dt) { this.t += dt; return this.t < this.dur; }
  // oy = vertical offset (stacked toasts). Returns the height it occupies so callers can stack.
  draw(g, oy = 0) {
    const f = F();
    if (!this.lines || this.wrapW !== screen.W) {
      this.wrapW = screen.W;
      this.lines = wrapText(this.text, Math.min(screen.W - 40, 260));
      this.w = Math.max(...this.lines.map(l => textWidth(l))) + 20;
      this.h = this.lines.length * LINE_H + 10;
    }
    const { lines, w, h } = this;
    const slide = Math.min(1, this.t * 6, (this.dur - this.t) * 6);
    const y = Math.round(-h + (h + 6) * slide) + oy;
    drawWindow(g, screen.W - w - 6, y, w, h);
    lines.forEach((l, i) => drawText(g, l, screen.W - w + 4, y + 5 + i * LINE_H, f.text));
    return Math.max(0, (h + 4) * slide);
  }
}
