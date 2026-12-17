// Park Friends content AUDITS (run by tools/validate.js; full text with ?audit). Owned by the QA agent.
//  (a) every pal is obtainable in normal play: where and how
//  (b) every item has a source and a use
//  (c) every shop is reachable and its menu opens (ShopScene is built and drawn offscreen, silently)
//  (d) every map has music
//  (e) NPC lines duplicated word-for-word (copy-pasted literals, and one line spoken on several maps)

const uniq = a => [...new Set(a)];
// string literals of a JS source (plain '..', "..", and `..` without ${}); comments skipped
function literals(t) {
  const out = []; const n = t.length; let i = 0;
  while (i < n) {
    const c = t[i];
    if (c === '/' && t[i + 1] === '/') { i = t.indexOf('\n', i); if (i < 0) break; continue; }
    if (c === '/' && t[i + 1] === '*') { i = t.indexOf('*/', i + 2); if (i < 0) break; i += 2; continue; }
    if (c === "'" || c === '"') { let j = i + 1, s = ''; while (j < n && t[j] !== c && t[j] !== '\n') { if (t[j] === '\\') { s += t[j] + (t[j + 1] || ''); j += 2; } else s += t[j++]; } out.push({ s, idx: i }); i = j + 1; continue; }
    if (c === '`') {
      let j = i + 1, s = '', plain = true;
      while (j < n && t[j] !== '`') {
        if (t[j] === '\\') { s += t[j] + (t[j + 1] || ''); j += 2; }
        else if (t[j] === '$' && t[j + 1] === '{') { plain = false; let d = 1; j += 2; while (j < n && d) { if (t[j] === '{') d++; else if (t[j] === '}') d--; j++; } }
        else s += t[j++];
      }
      if (plain) out.push({ s, idx: i }); i = j + 1; continue;
    }
    i++;
  }
  return out;
}
const short = (s, n = 70) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export async function runAudit(X) {
  const { BUILT, ITEMS, ENEMIES, PALS, SHOPS, ENCOUNTERS, MUSIC, USES, SRCTEXT, AUD, REACH, SCRIPTWARPS, STATIC_WARPS, mapFile, itemSrc, regFile, ownerOf, L, GameState, MEMBERS, lateState } = X;
  // does a `when` stay true once the story is over (all flags set)? then the thing is permanently available
  const lateOn = fn => { if (typeof fn !== 'function') return true; try { return !!fn(lateState); } catch { return false; } };
  const OWN = {}; // owner -> [lines]
  const route = (file, line) => { const o = ownerOf(file || 'unknown'); (OWN[o] ||= []).push(line); };
  const sec = {};
  const tile = (o) => L.tileOf(o.x, o.y);

  // ---------------------------------------------------------------- world reachability (from park:newgame)
  const adj = {};
  for (const [id, m] of Object.entries(BUILT)) { adj[id] = new Set(m.warps.map(w => w.to)); for (const k of SCRIPTWARPS[id] || []) adj[id].add(k.split(':')[0]); }
  const bfs = (starts) => { const seen = new Set(starts), q = [...starts]; while (q.length) { const id = q.shift(); for (const t of adj[id] || []) if (!seen.has(t)) { seen.add(t); q.push(t); } } return seen; };
  const WORLD = bfs(['park']);
  const WORLD2 = bfs([...WORLD, ...[...STATIC_WARPS].map(k => k.split(':')[0])]); // + g.warp targets whose origin map wasn't traced
  const mapOk = id => WORLD.has(id) ? 'yes' : WORLD2.has(id) ? 'script' : 'no';
  const objReach = (r) => {
    const R = REACH[r.home]; if (!R || !R.union) return true;
    if (r.okind === 'npc') return R.W.reachTalk(R.union, r.obj);
    if (r.okind === 'check') return R.W.reachCheck(R.union, r.obj);
    if (r.okind === 'trigger') return R.W.reachRect(R.union, r.obj);
    return true;
  };
  const whereRec = r => `${r.okind === 'npc' ? `npc '${r.obj?.id}'` : r.okind} on ${r.home}${r.obj ? ` ${tile(r.obj)}` : ''}${r.map && r.map !== r.home ? ` (after warp to ${r.map})` : ''}`;

  // ---------------------------------------------------------------- enemy locations
  const EW = new Map(); // enemyId -> [{how, map, file, ok}]
  const addE = (id, o) => { if (!EW.has(id)) EW.set(id, []); EW.get(id).push(o); };
  for (const [mid, m] of Object.entries(BUILT)) {
    for (const e of m.enemies) {
      const ids = e.encounter && ENCOUNTERS[e.encounter] ? ENCOUNTERS[e.encounter].enemies : [e.id];
      const stays = !e.once && lateOn(e.when);
      for (const id of uniq(ids)) addE(id, { how: `visible foe${e.encounter ? ` (encounter ${e.encounter})` : ''}${e.once ? ' one-time' : ''}${e.when ? (stays ? ' gated (stays after the story)' : ' conditional') : ''}`, map: mid, at: tile(e), file: itemSrc(e, mid), ok: mapOk(mid) !== 'no', firm: stays });
    }
    for (const z of m.spawnZones) for (const row of z.table || []) { const id = Array.isArray(row) ? row[0] : row; addE(id, { how: 'roaming spawn', map: mid, file: itemSrc(z, mid), ok: mapOk(mid) !== 'no' }); }
  }
  const seenB = new Set();
  for (const b of AUD.battles) for (const id of uniq(b.enemies)) {
    const k = id + '|' + b.label; if (seenB.has(k)) continue; seenB.add(k);
    addE(id, { how: `scripted battle${b.enc && b.enc !== id ? ` (${b.enc})` : ''}${b.late ? ' [late-game state]' : ''}`, map: b.map || b.home, at: b.obj ? tile(b.obj) : '', who: whereRec(b), file: b.file, ok: mapOk(b.home) !== 'no' && objReach(b) });
  }
  for (const u of USES) if (!u.engine && (u.kind === 'battle' || u.kind === 'battleArr')) {
    const ids = u.kind === 'battle' ? (ENCOUNTERS[u.id]?.enemies || [u.id]) : u.ids;
    for (const id of uniq(ids)) if (!(EW.get(id) || []).some(x => x.file === u.file)) addE(id, { how: 'g.battle (static only, not reached by smoke runs)', map: '?', at: `${u.file}:${u.line}`, file: u.file, ok: true, weak: true });
  }

  // ---------------------------------------------------------------- (a) pals
  const grants = [];
  for (const [p, t] of Object.entries(SRCTEXT)) if (/^src\/content\//.test(p)) {
    for (const m of t.matchAll(/pals(?:\.([A-Za-z_]\w*)|\[\s*['"`]([\w]+)['"`]\s*\])\s*=(?!=)/g)) grants.push({ pal: m[1] || m[2], at: `${p.slice(4)}:${t.slice(0, m.index).split('\n').length}` });
  }
  for (const [p, t] of Object.entries(SRCTEXT)) {
    const at = i => `${p.slice(4)}:${t.slice(0, i).split('\n').length}`;
    for (const m of t.matchAll(/givePal\(\s*g\s*,\s*['"`](\w+)['"`]/g)) grants.push({ pal: m[1], at: `givePal() quest reward at ${at(m.index)}` });
    // pickPal(['cat', 'housecat', ...]) picks the first id that exists in PALS, then givePal(g, pal)
    for (const m of t.matchAll(/pickPal\(\s*\[([^\]]*)\]/g)) { const id = [...m[1].matchAll(/['"`](\w+)['"`]/g)].map(x => x[1]).find(x => PALS[x]); if (id) grants.push({ pal: id, at: `pickPal()/givePal() quest reward at ${at(m.index)}` }); }
  }
  const seenPG = new Set();
  for (const r of AUD.palGrants || []) { const k = r.pal + '|' + r.label; if (seenPG.has(k)) continue; seenPG.add(k); grants.push({ pal: r.pal, at: `${whereRec(r)}${r.late ? ' [late state]' : ''}`, reach: mapOk(r.home) !== 'no' && objReach(r) }); }
  const snackSrc = []; // filled after item sources are known
  const palRows = [], palBad = [], palMissable = [];
  for (const [pid, p] of Object.entries(PALS)) {
    const ens = Object.entries(ENEMIES).filter(([, e]) => e.pal === pid);
    const how = [];
    let ok = false, firm = false;
    const why = [];
    if (!ens.length) why.push(`no enemy has pal:'${pid}'`);
    for (const [eid, e] of ens) {
      if (e.boss) { why.push(`enemy '${eid}' is a boss (bosses can't be befriended)`); continue; }
      const locs = EW.get(eid) || [];
      if (!locs.length) { why.push(`enemy '${eid}' never appears (no map placement, spawn table or battle)`); continue; }
      const good = locs.filter(x => x.ok);
      if (!good.length) { why.push(`enemy '${eid}' only appears where the player can't get (${uniq(locs.map(x => x.map)).join(', ')})`); continue; }
      ok = true;
      if (good.some(x => x.how.startsWith('roaming') || x.firm)) firm = true;
      const byHow = {}; for (const x of good) (byHow[x.how] ||= new Set()).add(x.map + (x.at && x.how.startsWith('visible') ? ' ' + x.at : ''));
      how.push(`befriend '${eid}' (rate ${e.befriend ?? 0.3}) — ${Object.entries(byHow).map(([h, s]) => `${h}: ${[...s].slice(0, 6).join(', ')}${s.size > 6 ? ` +${s.size - 6}` : ''}`).join('; ')}`);
    }
    for (const g of uniq(grants.filter(g => g.pal === pid && g.reach !== false).map(g => g.at)).slice(0, 4)) { ok = true; how.push(`scripted grant: ${g}`); }
    if (!ok && grants.some(g => g.pal === pid)) why.push(`only granted from unreachable spots: ${uniq(grants.filter(g => g.pal === pid).map(g => g.at)).join('; ')}`);
    const missable = ok && !firm && !grants.some(g => g.pal === pid);
    if (missable) { palMissable.push(pid); route(regFile('ENEMIES', ens.find(([, e]) => !e.boss)?.[0]) || regFile('PALS', pid), `pal '${pid}' is missable: its enemies only appear in story-gated (when) or one-time fights — add one to a spawn table or an unconditional foe`); }
    palRows.push(`${ok ? (missable ? 'MISS' : 'OK  ') : 'NO  '} ${pid} (${p.name || pid}): ${ok ? how.join(' | ') : why.join('; ')}`);
    if (!ok) {
      palBad.push(pid);
      const f = ens.length ? regFile('ENEMIES', ens[0][0]) : regFile('PALS', pid);
      route(f, `pal '${pid}' cannot be obtained in normal play: ${why.join('; ')}`);
    }
  }
  sec.pals = palRows;

  // ---------------------------------------------------------------- (c) shops (before items: shop reachability feeds item sources)
  const SW = new Map(); // shopId -> [{...rec}]
  const seenS = new Set();
  for (const r of AUD.shops) { const k = r.id + '|' + r.label; if (seenS.has(k)) continue; seenS.add(k); if (!SW.has(r.id)) SW.set(r.id, []); SW.get(r.id).push(r); }
  const staticShop = {}; for (const u of USES) if (!u.engine && u.kind === 'shop') (staticShop[u.id] ||= []).push(`${u.file}:${u.line}`);
  // render test: build each ShopScene offscreen and draw the Buy list once per item. Audio stays off
  // (initAudio never runs on this page and headless Chrome is SILENT in audio.js).
  let openShop = null, renderErr = null;
  try { ({ openShop } = await import('../src/game/menus.js')); } catch (e) { renderErr = e.message; }
  const canvas = document.createElement('canvas'); canvas.width = 480; canvas.height = 270;
  const g2 = canvas.getContext('2d');
  const shopState = () => {
    const st = new GameState();
    for (const id of Object.keys(MEMBERS)) { try { st.addMember(id, 12); } catch {} }
    st.coins = 5000;
    return st;
  };
  const SHOP_OK = {};
  const shopRows = [];
  for (const [sid, s] of Object.entries(SHOPS)) {
    const recs = SW.get(sid) || [];
    const reach = recs.filter(r => mapOk(r.home) !== 'no' && objReach(r));
    const early = reach.filter(r => !r.late);
    let render = 'not tested';
    if (openShop) {
      const fake = { state: shopState(), scenes: [], sc: null, push(sc) { this.sc = sc; }, pop() {}, top() { return this.sc; }, settings: {} };
      try {
        openShop(fake, sid);
        const sc = fake.sc;
        if (!sc) throw new Error('openShop did not push a scene');
        await Promise.resolve(); await Promise.resolve();
        sc.draw(g2);
        sc.buy();
        const panel = sc.host.top();
        const n = panel?.menu?.items?.length ?? 0;
        let bad = null;
        for (let i = 0; i < n; i++) { panel.menu.i = i; try { sc.draw(g2); } catch (e) { bad = `drawing item '${(s.items || []).filter(x => ITEMS[x])[i]}' throws ${e.message}`; break; } }
        render = bad ? 'FAIL: ' + bad : `ok (${n} items drawn)`;
        sc.host.remove(...sc.host.panels);
      } catch (e) { render = 'FAIL: ' + e.message; }
    } else if (renderErr) render = 'menus.js failed to import: ' + renderErr;
    const problems = [];
    if (!recs.length && !staticShop[sid]) problems.push('never opened (no g.shop call reaches it)');
    else if (!recs.length) problems.push(`g.shop('${sid}') exists (${staticShop[sid].join(', ')}) but no smoke run reached it, so where it opens is unknown`);
    else if (!reach.length) problems.push(`only opened from places the player can't reach: ${uniq(recs.map(whereRec)).join('; ')}`);
    if (/^FAIL/.test(render)) problems.push('menu ' + render);
    const ok = !problems.length || (problems.length === 1 && /no smoke run reached/.test(problems[0]) && !/^FAIL/.test(render));
    SHOP_OK[sid] = reach.length ? 'yes' : (recs.length || staticShop[sid]) ? 'maybe' : 'no';
    shopRows.push(`${ok ? 'OK ' : 'NO '} ${sid} (${s.name || sid}, ${(s.items || []).length} items): ${reach.length ? uniq(reach.map(whereRec)).slice(0, 4).join('; ') + (early.length ? '' : ' [only after story flags]') : (staticShop[sid] || []).join(', ') || '-'} — menu ${render}${problems.length ? ' — ' + problems.join('; ') : ''}`);
    if (!ok) route(regFile('SHOPS', sid), `shop '${sid}': ${problems.join('; ')}`);
  }
  sec.shops = shopRows;

  // ---------------------------------------------------------------- (b) items: source + use
  const SRC = {}; const add = (id, s) => { (SRC[id] ||= []).push(s); };
  for (const [sid, s] of Object.entries(SHOPS)) for (const it of s.items || []) add(it, `shop ${sid}${SHOP_OK[sid] === 'yes' ? '' : SHOP_OK[sid] === 'maybe' ? ' (opening point not traced)' : ' (NEVER OPENED)'}`);
  for (const [mid, m] of Object.entries(BUILT)) for (const n of m.npcs) if (n.kind === 'present') add(n.item, `present on ${mid} ${tile(n)}${n.when ? ' (conditional)' : ''}`);
  const seenG = new Set();
  for (const r of AUD.gives) { const k = r.id + '|' + r.label; if (seenG.has(k)) continue; seenG.add(k); add(r.id, `given by ${whereRec(r)}${r.late ? ' [late state]' : ''}`); }
  for (const u of USES) if (!u.engine && u.kind === 'item' && u.verb === 'give') add(u.id, `g.give in ${u.file}:${u.line}`);
  // Friend Book milestones (data/pals.js PAL_MILESTONES): auto ones are given by battle.js friendMilestones(), the rest by Prof. Glimm
  try { const { PAL_MILESTONES } = await import('../src/game/data/pals.js'); for (const ms of PAL_MILESTONES || []) if (ms.reward) add(ms.reward, `pal milestone (${ms.count} pals${ms.auto ? ', auto after a won battle' : `, from ${ms.who || 'NPC'}`})`); } catch {}
  for (const [eid, e] of Object.entries(ENEMIES)) for (const d of e.drops || []) add(d.item, `drop from ${eid} (${d.chance ?? '?'})${(EW.get(eid) || []).some(x => x.ok) ? '' : ' (enemy never met)'}`);
  // literal mentions (reward tables etc.) outside the item's own definition and outside has/take/count
  const mentions = (id) => {
    const out = []; const re = new RegExp(`['"\`]${id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]`, 'g');
    for (const [p, t] of Object.entries(SRCTEXT)) {
      if (!/^src\/(content|game)\//.test(p)) continue;
      for (const m of t.matchAll(re)) {
        const ln = t.slice(0, m.index).split('\n').length; const line = t.split('\n')[ln - 1] || '';
        if (/\.(has|take|count|give)\(\s*$/.test(t.slice(Math.max(0, m.index - 12), m.index))) continue;
        if (/^\s*\/\//.test(line)) continue;
        out.push(`${p.slice(4)}:${ln}`);
      }
    }
    return out;
  };
  // confirmed by the owning agent or by reading the code (smoke runs can't reach these paths)
  const SRC_OK = { sq_kite: 'swap() trade chain (sidequests.js:507)', sq_mitten: 'swap() trade chain (sidequests.js:525)', sq_snowglobe: 'swap() trade chain (sidequests.js:544)',
    sq_cap_crown: 'CAP_REWARDS, 12 bottle caps (sidequests.js:628)', sq_racing_stripe: 'RACE_TIERS[2] prize, third race win (sidequests.js:850)' };
  const USE_OK = { stamp_notary: 'turned in to Doris for the permit (city_ch5.js:346)', stamp_raccoon: 'turned in to Doris for the permit (city_ch5.js:346)',
    cityhall_ticket: 'turned in to Doris for the permit (city_ch5.js:346)', feather: 'keepsake: the Ch1 clue (park_story.js:200)' };
  for (const [id, why] of Object.entries(SRC_OK)) if (ITEMS[id]) add(id, why + ' [confirmed]');
  const useStatic = {}; for (const u of USES) if (u.kind === 'item' && u.verb !== 'give') (useStatic[u.id] ||= []).push(`${u.verb} ${u.file}:${u.line}`);
  // fields battle.js / menus.js / state.js actually read (anything else on an item does nothing)
  const KNOWN = new Set(['name', 'kind', 'price', 'desc', 'heal', 'pp', 'cure', 'revive', 'target', 'dmg', 'status', 'chance', 'stat', 'amount', 'loves', 'snackPower', 'stats', 'who', 'battleOnly', 'useText', 'dropText', 'anim', 'icon', 'art', 'id', 'color', 'disabled', 'label', 'right']);
  const EFFECT = ['heal', 'pp', 'cure', 'revive', 'dmg', 'status', 'stat'];
  const nonData = x => !/data\/items\.js|game\/boot\.js|content\/dev\.js/.test(x);
  const itemRows = [], itemBad = [], itemMaybe = [], keepsakes = [], deadFields = [];
  for (const [id, it] of Object.entries(ITEMS)) {
    const srcs = SRC[id] || [];
    const strong = srcs.filter(s => !/NEVER OPENED|never met/.test(s));
    const ment = mentions(id).filter(nonData);
    const k = it.kind;
    const unknown = Object.keys(it).filter(f => !KNOWN.has(f));
    let use = null, useWhy = '', useMaybe = false, keep = false;
    const traced = uniq([...(AUD.itemUse.get(id) || []), ...(useStatic[id] || []), ...(USE_OK[id] ? [USE_OK[id] + ' [confirmed]'] : [])]);
    if (k === 'gear' || k === 'charm') {
      const stats = it.stats && Object.values(it.stats).some(v => v);
      use = stats || EFFECT.some(f => it[f] != null) ? `equip${it.who ? ' (' + it.who.join('/') + ')' : ''}` : null;
      if (!use) useWhy = `${k} with no stats`;
      if (it.who && !it.who.some(w => MEMBERS[w])) { use = null; useWhy = `nobody can equip it (who: ${it.who.join(',')})`; }
    } else if (k === 'key') {
      if (traced.length) use = 'checked: ' + traced.slice(0, 2).join('; ');
      else if (ment.length) { use = `probably (id listed at ${ment.slice(0, 2).join(', ')})`; useMaybe = true; }
      else { keep = true; use = 'keepsake (never checked by any script)'; }
    } else {
      const fx = EFFECT.filter(f => it[f] != null);
      if (k === 'snack') use = `befriend snack (x${it.snackPower || 1})${fx.length ? ' + ' + fx.join(',') : ''}`;
      else if (fx.length) use = `${k}: ${fx.join(',')}`;
      else if (traced.length) use = 'quest: ' + traced.slice(0, 2).join('; ');
      else useWhy = `${k} item with no effect the engine reads (${EFFECT.join('/')})${unknown.length ? ` — has ${unknown.map(f => `${f}:${JSON.stringify(it[f])}`).join(', ')}, which nothing reads${unknown.includes('power') ? ' (battle.js uses dmg)' : ''}` : ''}`;
    }
    if (unknown.length && use) deadFields.push(`${id}: ${unknown.join(', ')}`);
    let srcTxt, srcState;
    if (strong.length) { srcState = 'ok'; srcTxt = uniq(strong).slice(0, 3).join('; ') + (uniq(strong).length > 3 ? ` +${uniq(strong).length - 3}` : ''); }
    else if (ment.length) { srcState = 'maybe'; srcTxt = `not traced; id listed at ${ment.slice(0, 3).join(', ')} (reward/trade table?)${srcs.length ? ' — also ' + uniq(srcs).join('; ') : ''}`; }
    else { srcState = 'no'; srcTxt = srcs.length ? 'only: ' + uniq(srcs).join('; ') : 'NONE (no shop, present, g.give or enemy drop)'; }
    const no = srcState === 'no' || !use;
    const maybe = !no && (srcState === 'maybe' || useMaybe);
    const tag = no ? 'NO  ' : maybe ? '?   ' : keep ? 'KEEP' : 'OK  ';
    itemRows.push(`${tag} ${id} [${k}] — source: ${srcTxt} — use: ${use || 'NONE: ' + useWhy}`);
    if (no) {
      itemBad.push(id);
      const probs = [];
      if (srcState === 'no') probs.push(`can't be obtained: ${srcTxt}`);
      if (!use) probs.push(`does nothing: ${useWhy}`);
      route(regFile('ITEMS', id), `item '${id}' (${it.name}, ${k}): ${probs.join('; ')}`);
    } else if (maybe) itemMaybe.push(id);
    if (keep) keepsakes.push(id);
    if (k === 'snack' && strong.length) snackSrc.push(`${id}: ${uniq(strong).slice(0, 2).join('; ')}`);
  }
  if (deadFields.length) itemRows.push(`-- item fields nothing reads (harmless unless they were meant to do something): ${deadFields.join(' | ')}`);
  sec.items = itemRows;
  sec.pals.push(`(snacks for befriending: ${snackSrc.join(' | ') || 'NONE obtainable!'})`);
  if (!snackSrc.length) route('game/data/items.js', 'no snack item is obtainable, so no pal can be befriended');

  // ---------------------------------------------------------------- (d) music
  const musRows = [], musBad = [];
  for (const [mid, m] of Object.entries(BUILT)) {
    const mus = m.def.music;
    const byScript = uniq(AUD.music.filter(r => r.okind === 'enter' && r.home === mid).map(r => r.id));
    let st;
    if (mus && mus !== 'none' && MUSIC[mus]) st = `ok ${mus}`;
    else if (mus === 'none') st = 'silent on purpose (music:none)';
    else if (mus && !MUSIC[mus]) st = `BAD: '${mus}' not in MUSIC`;
    else if (byScript.length) st = `set by onEnter: ${byScript.join(',')}`;
    else st = 'NONE (keeps whatever played before)';
    musRows.push(`${/^ok|onEnter|purpose/.test(st) ? 'OK ' : 'NO '} ${mid} (${mapFile(mid)}): ${st}`);
    if (/^NONE|^BAD/.test(st)) { musBad.push(mid); route(mapFile(mid), `map '${mid}' has no music${/^BAD/.test(st) ? ` (${st})` : ''} — set music:'<track>' in defineMap (tracks: ${Object.keys(MUSIC).join(',')})`); }
  }
  sec.music = musRows;

  // ---------------------------------------------------------------- (e) duplicated NPC lines
  // (1) the same string literal (>= 6 words) written out more than once in src/content
  const unesc = s => s.replace(/\\(u\{?[0-9a-fA-F]+\}?|x[0-9a-fA-F]{2}|.)/g, (m, c) => c === 'n' ? '\n' : c === 't' ? '\t' : /^u/.test(c) ? String.fromCodePoint(parseInt(c.replace(/[u{}]/g, ''), 16)) : /^x/.test(c) ? String.fromCharCode(parseInt(c.slice(1), 16)) : c);
  const LIT = new Map();
  for (const [p, t] of Object.entries(SRCTEXT)) {
    if (!/^src\/content\//.test(p) || /dev\.js$/.test(p)) continue;
    for (const { s: raw, idx } of literals(t)) {
      const s = unesc(raw).replace(/\s+/g, ' ').trim();
      if (s.length < 30 || s.split(' ').length < 6) continue;
      if (!LIT.has(s)) LIT.set(s, []);
      LIT.get(s).push(`${p.slice(4)}:${t.slice(0, idx).split('\n').length}`);
    }
  }
  // static NPC text (n.text without a talk script) joins the spoken-lines table
  for (const [mid, m] of Object.entries(BUILT)) for (const n of m.npcs) if (n.text && !n.talk) for (const t of [].concat(n.text)) {
    if (typeof t !== 'string') continue;
    const k = t.replace(/\s+/g, ' ').trim(); if (k.length < 24) continue;
    if (!AUD.text.has(k)) AUD.text.set(k, new Map());
    AUD.text.get(k).set(`${mid}|${n.id}`, { map: mid, npc: n.id, file: itemSrc(n, mid), tile: tile(n), cond: !!n.when, phone: n.kind === 'phone' });
  }
  const fileOfLoc = l => l.replace(/:\d+$/, ''), lineOfLoc = l => +l.match(/:(\d+)$/)[1];
  const dupCross = [], dupFar = [], dupKnown = []; let dupNear = 0;
  // owner-confirmed intentional duplicates (mutually exclusive branches): [regex over the joined locations, reason]
  const KNOWN_DUP = [
    [/^content\/underground_(parade|synergy)\.js:\d+, content\/underground_(parade|synergy)\.js:\d+$/, 'parade fallback intro vs. post-Dale main path: only one plays (underground owner)'],
  ];
  const listed = new Set();
  for (const [s, locs] of LIT) if (locs.length > 1) {
    const spoken = AUD.text.get(s);
    const maps = spoken ? uniq([...spoken.values()].map(v => v.map)) : [];
    const files = uniq(locs.map(fileOfLoc));
    const row = `"${short(s, 90)}" — written ${locs.length}x: ${locs.join(', ')}${maps.length ? ` — spoken on ${maps.join(', ')}` : ''}`;
    const kd = KNOWN_DUP.find(([re]) => re.test(locs.join(', ')));
    if (kd) { dupKnown.push(`${row} — known: ${kd[1]}`); listed.add(s); continue; }
    if (files.length > 1 || maps.length > 1) {
      dupCross.push(row); listed.add(s);
      for (const f of files) route(f, `duplicate line "${short(s, 60)}" appears word-for-word at ${locs.join(', ')}${maps.length ? ` (spoken on ${maps.join(', ')})` : ''}`);
    } else {
      const lines = locs.map(lineOfLoc).sort((x, y) => x - y);
      if (lines[lines.length - 1] - lines[0] >= 10) dupFar.push(row); else dupNear++;
    }
  }
  // one line said by NPCs on several different maps (shared helper / pool lines included; save phones excluded)
  const dupShared = [];
  for (const [s, who] of AUD.text) {
    if (listed.has(s)) continue;
    const vs = [...who.values()].filter(v => !v.phone);
    const maps = uniq(vs.map(v => v.map));
    if (maps.length < 2) continue;
    const allCond = vs.every(v => v.cond);
    dupShared.push({ s, n: vs.length, maps, files: uniq(vs.map(v => v.file)), allCond, ex: vs.slice(0, 4).map(v => `${v.map}:${v.npc} ${v.tile}`) });
  }
  dupShared.sort((a, b) => b.maps.length - a.maps.length);
  for (const d of dupShared) if (!d.allCond) for (const f of d.files) route(f, `line "${short(d.s, 60)}" is said by ${d.n} NPCs on ${d.maps.length} maps (${d.ex.join(', ')})`);
  sec.dups = [
    `-- across files or maps (${dupCross.length}):`, ...dupCross,
    `-- one line spoken by NPCs on 2+ maps from a single source line (${dupShared.length}; save phones excluded; smoke runs pick the first entry of random pools):`,
    ...dupShared.slice(0, 40).map(d => `"${short(d.s, 80)}" — ${d.n} NPCs on ${d.maps.length} maps (${d.ex.join(', ')}${d.n > 4 ? ' …' : ''}) [${d.files.join(', ')}]${d.allCond ? ' (all conditional: probably one character who moves between maps)' : ''}`),
    `-- same file, 10+ lines apart (${dupFar.length}):`, ...dupFar,
    `-- same file within 10 lines (${dupNear}): not listed (state variants of one NPC/sign)`,
    `-- known/intentional (${dupKnown.length}):`, ...dupKnown,
  ];
  const dupRows = dupCross;

  // ---------------------------------------------------------------- summary text
  const bad = rows => rows.filter(r => r.startsWith('NO ')).length;
  const summary = [
    `pals: ${Object.keys(PALS).length - palBad.length}/${Object.keys(PALS).length} obtainable${palBad.length ? ` — missing: ${palBad.join(', ')}` : ''}${palMissable.length ? ` — missable (only story-gated/one-time fights): ${palMissable.join(', ')}` : ''}`,
    `items: ${Object.keys(ITEMS).length - itemBad.length}/${Object.keys(ITEMS).length} have a source and a use${itemBad.length ? ` — NO: ${itemBad.join(', ')}` : ''}${itemMaybe.length ? ` — unverified (listed in a table the smoke run didn't reach): ${itemMaybe.join(', ')}` : ''}${keepsakes.length ? ` — key items never checked (keepsakes): ${keepsakes.join(', ')}` : ''}`,
    `shops: ${Object.keys(SHOPS).length - bad(shopRows)}/${Object.keys(SHOPS).length} reachable with a working menu${bad(shopRows) ? ` — problems: ${shopRows.filter(r => r.startsWith('NO ')).map(r => r.split(' ')[1]).join(', ')}` : ''}`,
    `music: ${Object.keys(BUILT).length - musBad.length}/${Object.keys(BUILT).length} maps have music${musBad.length ? ` — none: ${musBad.join(', ')}` : ''}`,
    `duplicate lines: ${dupCross.length} written word-for-word in 2+ files/maps; ${dupShared.filter(d => !d.allCond).length} single lines spoken by NPCs on 2+ maps (+${dupShared.filter(d => d.allCond).length} from one moving character); ${dupFar.length} repeated within one file`,
  ];
  let text = '== AUDIT SUMMARY ==\n' + summary.join('\n') + '\n';
  const full = '\n== AUDIT (a) PALS ==\n' + sec.pals.join('\n') + '\n\n== AUDIT (b) ITEMS ==\n' + sec.items.join('\n') + '\n\n== AUDIT (c) SHOPS ==\n' + sec.shops.join('\n') + '\n\n== AUDIT (d) MUSIC ==\n' + sec.music.join('\n') + '\n\n== AUDIT (e) DUPLICATE LINES ==\n' + (sec.dups.join('\n') || '(none)') + '\n\n== AUDIT BY OWNER ==\n' + Object.entries(OWN).map(([o, ls]) => `## ${o} (${ls.length})\n` + uniq(ls).map(l => '  - ' + l).join('\n')).join('\n') + '\n';
  return { summary: text, full, own: OWN, sec };
}
