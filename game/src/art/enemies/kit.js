// Shared helpers for hand-authored ASCII enemy sprites.
// Every sprite is plain rows of characters; '.' and ' ' are transparent.
// Colors come from a per-enemy map merged over BASE. The dark ink outline
// is added automatically by the builder (enemies.js), so never draw the
// silhouette edge yourself - only interior ink lines ('o').
import { P } from '../palette.js';

// Letters every enemy may use without defining them.
export const BASE = {
  o: P.ink,        // interior ink line (separations, mouths)
  k: P.ink,        // pupils
  w: '#ffffff',    // eye whites / glints
  '#': '#1a1224',  // deepest black (open mouths, holes)
};

// Mirror a left half into a full symmetric row set.
// swap: char map applied to the mirrored (right) half, e.g. {A:'B', B:'C'}
// so the right side reads one shade darker (light comes from upper-left).
// odd=true shares the last column of the half as the center column.
export function mirror(rows, swap = null, odd = false) {
  return rows.map(r => {
    let right = r.split('').reverse();
    if (odd) right = right.slice(1);
    if (swap) right = right.map(ch => swap[ch] ?? ch);
    return r + right.join('');
  });
}

// Replace specific rows: patch(rows, {3: '..new row..', 7: '...'})
export function patch(rows, map) {
  return rows.map((r, i) => (i in map ? map[i] : r));
}

// Overlay: paint `top` rows onto `rows` at (dx,dy); '.' in top is transparent.
export function stamp(rows, top, dx = 0, dy = 0) {
  const out = rows.slice();
  top.forEach((tr, j) => {
    const y = dy + j;
    if (y < 0 || y >= out.length) return;
    const a = out[y].split('');
    for (let i = 0; i < tr.length; i++) {
      const ch = tr[i];
      if (ch === '.' || ch === ' ') continue;
      const x = dx + i;
      while (a.length <= x) a.push('.');
      a[x] = ch;
    }
    out[y] = a.join('');
  });
  return out;
}

// Body bob: body (all rows above the bottom `keep` rows) rises 1px, the
// first kept row is repeated to stretch the legs. Result is 1 row taller;
// the builder bottom-aligns frames so feet stay planted.
export function lift(rows, keep = 2) {
  const n = rows.length, cut = n - keep;
  return [...rows.slice(0, cut), rows[cut], ...rows.slice(cut)];
}

// Horizontal mirror of a whole sprite (rows reversed left-right).
export function hflip(rows) {
  return rows.map(r => r.split('').reverse().join(''));
}

// Swap colors in rows: recolor(rows, {A:'B'})
export function recolor(rows, swap) {
  return rows.map(r => r.split('').map(ch => swap[ch] ?? ch).join(''));
}

// Shift a sprite left/right by n columns (positive = right), padding with '.'
export function shift(rows, n) {
  if (n >= 0) return rows.map(r => '.'.repeat(n) + r);
  return rows.map(r => r.slice(-n));
}

// Rim shade: recolor the outermost `depth` opaque pixels on one side of each
// row (default right, i.e. the shadow side). Follows the silhouette, so it
// reads as form shading rather than a flat vertical seam.
export function rim(rows, swap, depth = 2, side = 'right') {
  return rows.map(r => {
    const a = r.split('');
    const idx = side === 'right' ? [...a.keys()].reverse() : [...a.keys()];
    let n = 0;
    for (const i of idx) {
      if (a[i] === '.' || a[i] === ' ') { if (n > 0) break; continue; }
      if (n >= depth) break;
      a[i] = swap[a[i]] ?? a[i];
      n++;
    }
    return a.join('');
  });
}
