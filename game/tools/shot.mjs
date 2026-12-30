#!/usr/bin/env node
// Headless playtest driver (no installs; uses the cached Playwright headless shell + CDP).
//
// usage: node tools/shot.mjs '<url path+query>' out.png [steps...]
//   steps:  wait:<ms>            hold:<KeyCode>:<ms>    tap:<KeyCode>     (e.g. tap:KeyZ, hold:ArrowRight:800)
//           js:<expression>      (result printed)       shot:<file.png>  (extra screenshot mid-run)
//           size:<w>x<h>[@dpr]   (viewport, default 960x540 → 3x scale; an iPhone sideways is size:750x382@3)
// example: node tools/shot.mjs '/index.html?map=park&spawn=newgame&ch=1' /tmp/a.png wait:1500 hold:ArrowRight:600 tap:KeyZ wait:800
// Console errors from the page are printed to stderr. Exit code 0 always (read the output).
import { spawn } from 'node:child_process';
import { writeFileSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { homedir } from 'node:os';

const BIN = `${homedir()}/Library/Caches/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-mac-arm64/chrome-headless-shell`;
const [, , urlArg = '/index.html', out = '/tmp/shot.png', ...steps] = process.argv;
const url = urlArg.startsWith('http') ? urlArg : `http://localhost:8766${urlArg.startsWith('/') ? '' : '/'}${urlArg}`;
const port = 9300 + Math.floor(Math.random() * 600);
let W = 960, H = 540, DPR = 1;
for (const s of steps) if (s.startsWith('size:')) [W, H, DPR = 1] = s.slice(5).split(/[x@]/).map(Number);

// ---- global concurrency cap: at most MAX headless browsers on this machine at once (they heat the Mac).
const MAX = 3, SLOTS = '/tmp/pf-shot-slots';
mkdirSync(SLOTS, { recursive: true });
let slot = null;
for (let tries = 0; slot === null; tries++) {
  for (let i = 0; i < MAX && slot === null; i++) {
    const d = `${SLOTS}/${i}`;
    try { mkdirSync(d); slot = d; }
    catch { try { if (Date.now() - statSync(d).mtimeMs > 130000) rmSync(d, { recursive: true, force: true }); } catch {} }
  }
  if (slot === null) await new Promise(r => setTimeout(r, 250 + Math.random() * 250));
  if (tries > 2400) { console.error('driver: no free slot after 10 min'); process.exit(0); }
}
const releaseSlot = () => { try { rmSync(slot, { recursive: true, force: true }); } catch {} };
const PROFILE = `/tmp/pf-headless-${port}`;
// hard limit per run: 45s by default; PF_SHOT_TIMEOUT=<seconds> raises it for long scripted tests (capped at 120s)
const LIMIT_S = Math.min(120, Math.max(10, Number(process.env.PF_SHOT_TIMEOUT) || 45));
const hardKill = setTimeout(() => { console.error(`driver: ${LIMIT_S}s timeout, killing run`); cleanup(); }, LIMIT_S * 1000);

const proc = spawn(BIN, [`--remote-debugging-port=${port}`, '--no-first-run', '--mute-audio', '--disable-gpu', '--disable-gpu-compositing', '--autoplay-policy=no-user-gesture-required',
  `--window-size=${W},${H}`, '--hide-scrollbars', `--user-data-dir=${PROFILE}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws, id = 0; const pending = new Map();
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const i = ++id; pending.set(i, { res, rej });
  ws.send(JSON.stringify({ id: i, method, params, sessionId }));
});
async function main() {
  let target;
  for (let t = 0; t < 50; t++) {
    try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); target = await r.json(); break; } catch { await sleep(100); }
  }
  if (!target) throw new Error('headless shell did not start');
  ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise(r => ws.addEventListener('open', r));
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); }
    else if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) {
      const txt = m.params.args.map(a => a.value ?? a.description ?? '').join(' ');
      if (!/content not present yet/.test(txt)) console.error(`[page ${m.params.type}] ${txt.slice(0, 400)}`);
    } else if (m.method === 'Runtime.exceptionThrown') console.error('[page exception]', (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 600));
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const S = (m, p) => send(m, p, sessionId);
  await S('Runtime.enable'); await S('Page.enable');
  await S('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: DPR, mobile: false });
  await S('Page.navigate', { url });
  // auto-ready: wait (max 20s) until the game has booted into a real scene (or a non-game page has loaded)
  const ready = await S('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `new Promise(r => { let n = 0; const t = setInterval(() => {
    const g = window.game, top = g && g.top && g.top();
    const ok = g ? (top && top.name !== 'transition' && (g.overworld ? !!g.overworld.map : true) && n > 3) : (document.readyState === 'complete' && !/index\.html/.test(location.pathname) && n > 5);
    if (ok || ++n > 200) { clearInterval(t); r(n); } }, 100); })` });
  if ((ready.result?.value ?? 0) > 200) console.error('driver: game did not become ready within 20s');
  await sleep(150);
  const key = async (type, code) => {
    const keyName = code.startsWith('Key') ? code.slice(3).toLowerCase() : code;
    await S('Runtime.evaluate', { expression: `window.dispatchEvent(new KeyboardEvent('${type}', {code:'${code}', key:'${keyName}'}))` });
  };
  const shot = async (file) => {
    const { data } = await S('Page.captureScreenshot', { format: 'png' });
    writeFileSync(file, Buffer.from(data, 'base64'));
    console.log('screenshot ->', file);
  };
  for (const s of steps) {
    const [cmd, ...rest] = s.split(':');
    const arg = rest.join(':');
    if (cmd === 'wait') await sleep(+arg);
    else if (cmd === 'tap') { await key('keydown', arg); await sleep(70); await key('keyup', arg); await sleep(60); }
    else if (cmd === 'hold') { const [code, ms] = arg.split(':'); await key('keydown', code); await sleep(+ms); await key('keyup', code); await sleep(60); }
    else if (cmd === 'js') {
      const r = await S('Runtime.evaluate', { expression: arg, awaitPromise: true, returnByValue: true });
      console.log('js ->', JSON.stringify(r.result?.value ?? r.exceptionDetails?.exception?.description ?? r.result?.description));
    }
    else if (cmd === 'shot') await shot(arg);
  }
  await shot(out);
}
let cleaned = false;
function cleanup() {
  if (cleaned) return; cleaned = true;
  clearTimeout(hardKill);
  try { ws?.close(); } catch {}
  try { proc.kill('SIGKILL'); } catch {}
  releaseSlot();
  setTimeout(() => { try { rmSync(PROFILE, { recursive: true, force: true }); } catch {} process.exit(0); }, 150);
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, cleanup);
main().catch(e => console.error('driver error:', e.message)).finally(cleanup);
