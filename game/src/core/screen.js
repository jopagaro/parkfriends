// Low-resolution framebuffer presented with integer, nearest-neighbour scaling.
// The internal resolution adapts to the window so the picture always fills it
// with perfectly square pixels (height ~216-270, width 320-480).

export const screen = {
  W: 400, H: 225, scale: 3,
  canvas: null, ctx: null,   // visible canvas
  fb: null, g: null,         // low-res framebuffer
};

export function initScreen() {
  screen.canvas = document.getElementById('screen');
  screen.ctx = screen.canvas.getContext('2d');
  screen.fb = document.createElement('canvas');
  screen.g = screen.fb.getContext('2d');
  window.addEventListener('resize', resize);
  resize();
}

function resize() {
  const dpr = window.devicePixelRatio || 1;
  const pw = Math.floor(window.innerWidth * dpr);
  const ph = Math.floor(window.innerHeight * dpr);
  // Pick the integer scale that gives an internal height closest to 232.
  let scale = Math.max(1, Math.round(ph / 232));
  let H = Math.floor(ph / scale);
  let W = Math.floor(pw / scale);
  if (H < 200 && scale > 1) { scale--; H = Math.floor(ph / scale); W = Math.floor(pw / scale); }
  // portrait / narrow windows: never let the 320px minimum width overflow the window -- pick the scale
  // from the width instead (the picture letterboxes vertically)
  if (W < 320) { scale = Math.max(1, Math.floor(pw / 320)); W = Math.floor(pw / scale); H = Math.floor(ph / scale); }
  H = Math.min(H, 270);
  W = Math.max(320, Math.min(W, 480));
  screen.W = W; screen.H = H; screen.scale = scale;
  screen.fb.width = W; screen.fb.height = H;
  screen.g.imageSmoothingEnabled = false;
  const cw = W * scale, ch = H * scale;
  // The visible canvas stays at the LOW internal resolution; CSS (image-rendering: pixelated in
  // index.html) does the integer upscale in the compositor. A full-res backing canvas meant a
  // ~5-6M-pixel blit every frame on a retina MacBook (the main GPU/heat cost); now present() is 1:1.
  screen.canvas.width = W; screen.canvas.height = H;
  screen.canvas.style.imageRendering = 'pixelated';
  screen.canvas.style.width = (cw / dpr) + 'px';
  screen.canvas.style.height = (ch / dpr) + 'px';
  screen.canvas.style.left = Math.floor((window.innerWidth - cw / dpr) / 2) + 'px';
  screen.canvas.style.top = Math.floor((window.innerHeight - ch / dpr) / 2) + 'px';
  screen.ctx.imageSmoothingEnabled = false;
  for (const fn of resizeListeners) fn();
}

const resizeListeners = [];
export function onResize(fn) { resizeListeners.push(fn); }

export function present() {
  const { ctx, fb, canvas } = screen;
  ctx.imageSmoothingEnabled = false;
  if (canvas.width === fb.width && canvas.height === fb.height) ctx.drawImage(fb, 0, 0);
  else ctx.drawImage(fb, 0, 0, canvas.width, canvas.height);   // tools that size the canvas themselves
}
