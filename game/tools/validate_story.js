// Story checks for "The Bellwether Heights deal" (docs/STORY.md). Run by tools/validate.js. Owned by the QA agent.
//  1. Pip: exactly one FIRST join (suburb, Ch2); in the city every g.leave('pip') leads to a rejoin on every path
//  2. new enemies exist and have battle art
//  3. new props / overworld sprite ids resolve to art wherever content uses them
//  4. conspiracy / pip / boss flags are set somewhere and not required before the chapter that sets them
//  5. no "Pemberton" left in src/content
//  6. the Test Kitchen (Ch5 part 2, docs/TEST_KITCHEN.md): flags set in the right files, key items given, lab maps built

const uniq = a => [...new Set(a)];
// earliest chapter in which the player is in each region (park is revisited, so park reads are never "too early")
const FILE_CH = [[/^content\/underground_(parade|synergy)/, 9], [/^content\/underground/, 8], [/^content\/lumen/, 7], [/^content\/construction/, 6],
  [/^content\/city_ch5/, 5], [/^content\/city/, 4], [/^content\/suburb/, 2], [/^content\/park/, 0]];
const chOf = f => { const r = FILE_CH.find(([re]) => re.test(f || '')); return r ? r[1] : null; };
const CHNAME = n => n === 0 ? 'Prologue/Ch1' : n === 9 ? 'Epilogue' : `Ch${n}`;

export async function runStory(X) {
  const { BUILT, ENEMIES, ENEMY_ART_IDS, PROP_NAMES, CRITTER_IDS, PARTY_IDS, SETS, READS, GATEREADS, USES, SRCTEXT, AUD, L, itemSrc } = X;
  const out = [], iss = [];
  const add = (sev, file, msg) => iss.push({ sev, file: file || 'unknown', msg });
  const fileOf = loc => (loc || '').replace(/ \(.*\)$/, '').replace(/:\d+$/, '');
  let chars = {}; try { chars = await import('../src/art/characters.js'); } catch {}

  // ---------------------------------------------------------------- 1. Pip joins / leaves
  {
    const runs = AUD.runs.filter(r => r.ev.some(([, id]) => id === 'pip'));
    const joinSites = new Map(), leaveRuns = [];
    for (const r of runs) {
      const ev = r.ev.filter(([, id]) => id === 'pip');
      let away = false;
      ev.forEach(([op], i) => {
        if (op === 'join') { if (!joinSites.has(r.label)) joinSites.set(r.label, { file: r.file, label: r.label, rejoin: false }); if (away) joinSites.get(r.label).rejoin = true; away = false; }
        if (op === 'leave') away = true;
      });
      if (ev.some(([op]) => op === 'leave')) leaveRuns.push({ r, rejoinedInRun: !away });
    }
    // static sites too (scripts the smoke runs never reach)
    const statJoin = USES.filter(u => u.kind === 'join' && u.id === 'pip' && !u.engine).map(u => `${u.file}:${u.line}`);
    const statLeave = [];
    for (const [p, t] of Object.entries(SRCTEXT)) if (/^src\/content\//.test(p)) for (const m of t.matchAll(/\.leave\(\s*['"`]pip['"`]/g)) statLeave.push(`${p.slice(4)}:${t.slice(0, m.index).split('\n').length}`);
    // rejoin scripts: city joins, or any join that follows a leave in the same run
    const isCity = f => /^content\/city/.test(f);
    const firsts = [...joinSites.values()].filter(j => !isCity(j.file) && !j.rejoin);
    const suburbFirst = firsts.filter(j => /^content\/suburb/.test(j.file));
    const otherFirst = firsts.filter(j => !/^content\/suburb/.test(j.file) && !/^content\/dev/.test(j.file));
    out.push(`pip joins (static): ${statJoin.join(', ') || 'none'}; leaves (static): ${statLeave.join(', ') || 'none'}`);
    if (suburbFirst.length === 1) out.push(`OK  pip first join: ${suburbFirst[0].label}`);
    else if (!suburbFirst.length) { out.push('NO  pip has no first join in the suburb (Ch2)'); add('error', 'content/suburb.js', `story: Pip must first join in Green Shire (Ch2, after the rescue from Thorne's house) — no g.join('pip') runs from a suburb script (static join sites: ${statJoin.join(', ') || 'none'})`); }
    else { out.push(`NO  pip has ${suburbFirst.length} first-join scripts in the suburb: ${suburbFirst.map(j => j.label).join('; ')}`); for (const j of suburbFirst) add('warn', j.file, `story: more than one first g.join('pip') in the suburb (${suburbFirst.map(x => x.label).join('; ')}) — Pip should join exactly once`); }
    for (const j of otherFirst) { out.push(`NO  pip also first-joins outside the suburb: ${j.label}`); add('error', j.file, `story: g.join('pip') in ${j.label} — Pip now joins once, in the suburb (Ch2); outside the suburb only the Ch4 city rejoin is allowed`); }
    // a city join with no leave before it in the same run, and no leave anywhere in the city → still the old first join
    const cityJoins = [...joinSites.values()].filter(j => isCity(j.file));
    if (cityJoins.length && !statLeave.some(l => /^content\/city/.test(l))) for (const j of cityJoins) add('error', j.file, `story: ${j.label} joins Pip in the city, but nothing in the city calls g.leave('pip') first — this is the old Ch4 first join; Ch4 should be leave (raccoons take him) → rejoin after Trashley`);
    // every leave run must reach a rejoin: in the same run, or through flags (leave run sets F → a script reading F … → a rejoin script)
    const R = new Map(), W = new Map(); // label -> reads / sets (all variants)
    for (const r of AUD.runs) { if (!R.has(r.label)) { R.set(r.label, new Set()); W.set(r.label, new Set()); } for (const f of r.reads) R.get(r.label).add(f); for (const f of r.sets) W.get(r.label).add(f); }
    const rejoinLabels = new Set(cityJoins.map(j => j.label).concat([...joinSites.values()].filter(j => j.rejoin).map(j => j.label)));
    const chainTo = (sets) => {
      const known = new Set(sets), seen = new Set(), path = new Map();
      let frontier = true;
      for (let depth = 0; depth < 8 && frontier; depth++) {
        frontier = false;
        for (const [lab, rd] of R) { if (seen.has(lab)) continue; const hit = [...rd].find(f => known.has(f)); if (!hit) continue; seen.add(lab); path.set(lab, hit); if (rejoinLabels.has(lab)) return { lab, via: hit }; for (const f of W.get(lab)) if (!known.has(f)) { known.add(f); frontier = true; } }
      }
      return null;
    };
    const leaveLabels = uniq(leaveRuns.map(x => x.r.label));
    for (const lab of leaveLabels) {
      const lr = leaveRuns.filter(x => x.r.label === lab);
      const bad = [];
      for (const x of lr) { if (x.rejoinedInRun) continue; const c = chainTo([...x.r.sets]); if (!c) bad.push(x.r.vtag); }
      const file = lr[0].r.file;
      if (bad.length) { out.push(`NO  ${lab}: g.leave('pip') with no path to a rejoin in variant(s) ${uniq(bad).join(' ')}`); add('error', file, `story: ${lab} calls g.leave('pip') but on path(s) ${uniq(bad).join(' ')} nothing leads to a rejoin (no flag it sets is read by a script that eventually calls g.join('pip')) — Pip would be gone for good`); }
      else { const c = lr.find(x => !x.rejoinedInRun) ? chainTo([...lr.find(x => !x.rejoinedInRun).r.sets]) : null; out.push(`OK  ${lab}: g.leave('pip') → ${c ? `rejoin in ${c.lab} (via flag ${c.via})` : 'rejoins in the same script'} on all ${lr.length} paths`); }
    }
    for (const l of statLeave) if (!AUD.runs.some(r => r.file === l.replace(/:\d+$/, '') && r.ev.some(([op, id]) => op === 'leave' && id === 'pip'))) { out.push(`?   g.leave('pip') at ${l} never ran in the smoke tests (can't trace its paths)`); add('info', l.replace(/:\d+$/, ''), `story: g.leave('pip') at ${l} was not reached by smoke runs; rejoin path not verified`); }
  }

  // ---------------------------------------------------------------- 2. enemies
  const artOk = a => ENEMY_ART_IDS.includes(a);
  const usedIds = new Set(USES.filter(u => ['battle', 'mEnemy'].includes(u.kind)).map(u => u.id).concat(USES.filter(u => u.kind === 'battleArr').flatMap(u => u.ids)));
  for (const id of ['meatloaf', 'chief_thorne', 'mayor_johnson', 'free_sample_rep']) {
    const e = ENEMIES[id];
    if (!e) {
      const optional = id === 'free_sample_rep';
      const sev = usedIds.has(id) ? 'error' : optional ? null : 'warn';
      out.push(`${optional && !usedIds.has(id) ? '-  ' : 'NO '} enemy '${id}' not in ENEMIES${usedIds.has(id) ? ' but content battles it' : ''}${optional ? ' (optional)' : ''}`);
      if (sev) add(sev, 'game/data/enemies.js', `story: enemy '${id}' is not defined in ENEMIES${usedIds.has(id) ? ' — but content uses it in a battle/m.enemy' : ' yet'}`);
      continue;
    }
    const a = e.art || id;
    if (artOk(a)) out.push(`OK  enemy '${id}' art '${a}'`);
    else if (e.artFallback && artOk(e.artFallback)) { out.push(`~   enemy '${id}' art '${a}' not drawn yet; uses artFallback '${e.artFallback}'`); add('info', 'art/enemies.js', `story: enemy '${id}' art '${a}' not drawn yet (fallback '${e.artFallback}')`); }
    else { out.push(`NO  enemy '${id}' art '${a}' not in ENEMY_ART_IDS`); add('error', 'art/enemies.js', `story: enemy '${id}' needs battle art '${a}' (not in ENEMY_ART_IDS, no valid artFallback)`); }
  }

  // ---------------------------------------------------------------- 3. props + overworld sprite ids, wherever content uses them
  {
    const PROPS = ['korvac_bag', 'korvac_crate', 'closed_notice', 'hamster_cage', 'hamster_cage_empty', 'korvac_stand'];
    const SPRITES = ['thorne', 'mayor_johnson', 'meatloaf'];
    const named = (() => { for (const [k, v] of Object.entries(chars)) if (v && typeof v === 'object' && !Array.isArray(v) && /LOOK|NPC|CAST|NAMED/i.test(k)) return { name: k, obj: v }; return null; })();
    const resolves = (field, id) => field === 'prop' ? PROP_NAMES.includes(id) : field === 'critter' ? !!CRITTER_IDS?.includes(id) : field === 'enemyArt' ? artOk(id) : field === 'party' ? PARTY_IDS.includes(id) : field === 'look' ? !!(named && id in named.obj) : field === 'enemy' ? !!ENEMIES[id] : false;
    const reg = f => ({ prop: 'PROP_NAMES (art/props.js)', critter: 'CRITTER_IDS (art/critters.js)', enemyArt: 'ENEMY_ART_IDS (art/enemies.js)', party: 'PARTY_IDS', look: `characters.js ${named ? named.name : 'named looks (none exported)'}`, enemy: 'ENEMIES' }[f]);
    const ownerFile = f => ({ prop: 'art/props.js', critter: 'art/critters.js', enemyArt: 'art/enemies.js', party: 'art/characters.js', look: 'art/characters.js', enemy: 'game/data/enemies.js' }[f]);
    // static uses in content: m.prop('x') / P(m,'x') / prop:'x' / look:'x' / critter:'x' / enemyArt:'x' / party:'x' / m.enemy('x')
    const sites = {}; // id -> [{field, at}]
    for (const [p, t] of Object.entries(SRCTEXT)) {
      if (!/^src\/content\//.test(p)) continue;
      const ids = [...PROPS, ...SPRITES].join('|');
      const at = i => `${p.slice(4)}:${t.slice(0, i).split('\n').length}`;
      for (const m of t.matchAll(new RegExp(`\\b(prop|look|critter|enemyArt|party)\\s*:\\s*['"\`](${ids})['"\`]`, 'g'))) (sites[m[2]] ||= []).push({ field: m[1], at: at(m.index) });
      for (const m of t.matchAll(new RegExp(`(?:\\bm\\.prop\\(|\\bP\\(\\s*m\\s*,|\\bdecal\\(\\s*m\\s*,|\\bpropCheck\\(\\s*m\\s*,)\\s*\\[?\\s*['"\`](${ids})['"\`]`, 'g'))) (sites[m[1]] ||= []).push({ field: 'prop', at: at(m.index) });
      for (const m of t.matchAll(new RegExp(`\\bm\\.enemy\\(\\s*['"\`](${ids})['"\`]`, 'g'))) (sites[m[1]] ||= []).push({ field: 'enemy', at: at(m.index) });
    }
    // built maps: NPC sprite fields and placed props
    for (const [mid, m] of Object.entries(BUILT)) {
      for (const n of m.npcs) for (const f of ['prop', 'look', 'critter', 'enemyArt', 'party']) { const v = n[f]; if (typeof v === 'string' && [...PROPS, ...SPRITES].includes(v)) (sites[v] ||= []).push({ field: f, at: `${mid} ${L.tileOf(n.x, n.y)} npc '${n.id}'`, file: itemSrc(n, mid) }); }
      for (const p of m.props) if (PROPS.includes(p.name)) (sites[p.name] ||= []).push({ field: 'prop', at: `${mid} ${L.tileOf(p.x, p.y - 1)}`, file: itemSrc(p, mid) });
    }
    for (const id of [...PROPS, ...SPRITES]) {
      const ss = sites[id] || [];
      const isProp = PROPS.includes(id);
      if (!ss.length) {
        const exists = isProp ? PROP_NAMES.includes(id) : (CRITTER_IDS?.includes(id) || artOk(id) || (named && id in named.obj));
        out.push(`-   ${isProp ? 'prop' : 'sprite'} '${id}': not used by content yet${exists ? ' (art exists)' : ' (no art yet)'}`);
        continue;
      }
      const byField = {}; for (const s of ss) (byField[s.field] ||= []).push(s);
      for (const [f, list] of Object.entries(byField)) {
        const where = uniq(list.map(s => s.at)).slice(0, 4).join(', ') + (list.length > 4 ? ` +${list.length - 4}` : '');
        if (resolves(f, id)) out.push(`OK  ${f} '${id}' → ${reg(f)} (used at ${where})`);
        else {
          out.push(`NO  ${f} '${id}' not in ${reg(f)} (used at ${where})`);
          const files = uniq(list.map(s => s.file || fileOf(s.at)).filter(x => /^content\//.test(x)));
          add('error', ownerFile(f), `story: ${f} '${id}' is used by content (${where}) but is not in ${reg(f)} — it will be invisible or a "?" blob`);
          for (const cf of files) add('warn', cf, `story: uses ${f} '${id}' (${where}), which has no art yet in ${reg(f)}`);
        }
      }
    }
  }

  // ---------------------------------------------------------------- 4. conspiracy flags
  {
    const FLAGS = { 'conspiracy.handshake': 2, 'conspiracy.slips': 4, 'conspiracy.rezoning': 5, 'conspiracy.clipboard': 6, 'conspiracy.korvac': 7, 'pip.rescued': 2, 'boss.thorne': 8, 'boss.johnson': 9 };
    for (const [f, want] of Object.entries(FLAGS)) {
      const setLocs = uniq([...(SETS.get(f) || [])].map(fileOf).filter(Boolean));
      const readLocs = uniq([...(READS.get(f) || [])].map(fileOf).filter(Boolean));
      if (!setLocs.length) {
        out.push(`NO  ${f}: never set${readLocs.length ? ` (read in ${readLocs.join(', ')})` : ' (not used yet)'}`);
        if (readLocs.length) for (const rf of readLocs) add('warn', rf, `story: flag '${f}' is read here but no loaded file sets it yet (expected in ${CHNAME(want)})`);
        else add('warn', '(story flags)', `story: flag '${f}' is not set anywhere yet (expected in ${CHNAME(want)})`);
        continue;
      }
      const setCh = Math.min(...setLocs.map(chOf).filter(x => x != null), 99);
      const setTxt = `set in ${setLocs.join(', ')} (${setCh === 99 ? 'region unknown' : CHNAME(setCh)})`;
      if (setCh !== 99 && setCh !== want) add('warn', setLocs[0], `story: flag '${f}' is first set in ${CHNAME(setCh)} (${setLocs.join(', ')}) but STORY.md places it in ${CHNAME(want)}`);
      // reads in regions first visited before the setting chapter: gates (warp/door when, blocked scripts) are real problems
      const early = readLocs.filter(rf => { const c = chOf(rf); return c != null && c > 0 && c < setCh; });
      const gates = [...(GATEREADS.get(f) || [])].filter(g => /^(door|warp)\b/.test(g));
      const blocked = AUD.runs.filter(r => r.okind === 'blocked' && r.reads.has(f)).map(r => `${r.label} (${r.file})`);
      const earlyGates = uniq([...gates, ...blocked]).filter(g => { const c = chOf((g.match(/\((content\/[^)]+)\)\s*$/) || [])[1]); return c != null && c < setCh; });
      for (const g of earlyGates) add('error', (g.match(/\((content\/[^)]+)\)\s*$/) || [])[1], `story: ${g} requires flag '${f}', which is only set in ${CHNAME(setCh)} — this blocks progress before the story can set it`);
      for (const rf of early) add('info', rf, `story: flag '${f}' is read in ${rf} (region first visited in ${CHNAME(chOf(rf))}) but only set in ${CHNAME(setCh)} — fine only as a revisit line`);
      out.push(`${earlyGates.length ? 'NO ' : 'OK '} ${f}: ${setTxt}; read in ${readLocs.join(', ') || 'nothing yet'}${early.length ? ` — read in an earlier region: ${early.join(', ')}` : ''}${earlyGates.length ? ` — GATES before it can be set: ${earlyGates.join('; ')}` : ''}`);
    }
  }

  // ---------------------------------------------------------------- 5. Pemberton
  {
    const hits = [];
    for (const [p, t] of Object.entries(SRCTEXT)) if (/^src\/content\//.test(p)) t.split('\n').forEach((ln, i) => { if (/pemberton/i.test(ln)) hits.push({ file: p.slice(4), at: `${p.slice(4)}:${i + 1}` }); });
    out.push(hits.length ? `NO  "Pemberton" still in src/content: ${hits.map(h => h.at).join(', ')}` : 'OK  no "Pemberton" left in src/content');
    for (const [file, hs] of Object.entries(hits.reduce((o, h) => ((o[h.file] ||= []).push(h.at), o), {}))) add('warn', file, `story: "Pemberton" is still mentioned at ${hs.join(', ')} — the mayor is Mayor Johnson now`);
  }

  // ---------------------------------------------------------------- 6. the Test Kitchen (Ch5 part 2; ids in docs/TEST_KITCHEN.md)
  {
    let REG = {}, MAPDEFS = {};
    try { REG = await import('../src/game/data/registry.js'); } catch {}
    try { MAPDEFS = (await import('../src/world/map.js')).MAPS || {}; } catch {}
    const ITEMS = REG.ITEMS || {};
    const setFiles = f => uniq([...(SETS.get(f) || [])].map(fileOf).filter(Boolean));
    const staticSets = (f, file) => USES.filter(u => u.kind === 'set' && u.id === f && u.file === file && !u.engine).map(u => `${u.file}:${u.line}`);
    // flags that must be set in a given file
    for (const [f, file, why] of [
      ['ch5.tip', 'content/city_ch5.js', 'Grumble\'s off-the-record tip after his fight (step 2)'],
      ['boss.brine', 'content/suburb_korvac.js', 'after the Dr. Brine fight in his office (step 6)'],
      ['ch5.done', 'content/suburb_korvac.js', 'when Grumble collects Brine and opens the site gate (step 7)'],
    ]) {
      const files = setFiles(f);
      if (files.includes(file)) out.push(`OK  ${f}: set in ${file}`);
      else { out.push(`NO  ${f}: not set in ${file}${files.length ? ` (set in ${files.join(', ')})` : ' (not set anywhere)'}`); add('error', file, `story (Test Kitchen): flag '${f}' must be set in ${file}, ${why}${files.length ? ` — it is only set in ${files.join(', ')}` : ''}`); }
    }
    // ch5.done moved out of the Grumble fight: the site gate stays shut until the lab is done
    {
      const left = staticSets('ch5.done', 'content/city_ch5.js');
      if (!left.length) out.push('OK  ch5.done: no longer set in content/city_ch5.js');
      else { out.push(`NO  ch5.done: still set in content/city_ch5.js (${left.join(', ')})`); add('error', 'content/city_ch5.js', `story (Test Kitchen): g.set('ch5.done') at ${left.join(', ')} — Grumble now sets ch5.tip instead; ch5.done is set in suburb_korvac.js after the lab, or the site gate opens before the Test Kitchen`); }
    }
    // the batch log is evidence: conspiracy.lab is set somewhere
    {
      const files = setFiles('conspiracy.lab');
      if (files.length) out.push(`OK  conspiracy.lab: set in ${files.join(', ')}`);
      else { out.push('NO  conspiracy.lab: never set'); add('error', 'content/suburb_korvac.js', 'story (Test Kitchen): flag \'conspiracy.lab\' is never set (reading the batch log in suburb_korvac_vats should set it)'); }
    }
    // key items exist and something hands them out
    for (const id of ['k7_jar', 'thorne_hatchkey']) {
      if (!ITEMS[id]) { out.push(`NO  item '${id}' not in ITEMS`); add('error', 'game/data/items.js', `story (Test Kitchen): key item '${id}' is not defined in ITEMS`); continue; }
      const src = uniq([
        ...USES.filter(u => !u.engine && u.kind === 'item' && u.verb === 'give' && u.id === id).map(u => `g.give in ${u.file}:${u.line}`),
        ...AUD.gives.filter(r => r.id === id).map(r => `given on ${r.map || '?'}`),
        ...Object.entries(BUILT).flatMap(([mid, m]) => m.npcs.filter(n => n.kind === 'present' && n.item === id).map(() => `present on ${mid}`)),
        ...Object.entries(ENEMIES).filter(([, e]) => (e.drops || []).some(d => d.item === id)).map(([eid]) => `drop from ${eid}`),
      ]);
      if (src.length) out.push(`OK  item '${id}': ${src.slice(0, 3).join('; ')}${src.length > 3 ? ` +${src.length - 3}` : ''}`);
      else { out.push(`NO  item '${id}' exists but nothing gives it`); add('error', id === 'k7_jar' ? 'content/suburb_korvac.js' : 'content/suburb_thorne.js', `story (Test Kitchen): key item '${id}' is defined but no script, present or drop gives it`); }
    }
    // the three lab maps
    for (const id of ['suburb_korvac_lab', 'suburb_korvac_vats', 'suburb_korvac_office']) {
      if (BUILT[id]) out.push(`OK  map '${id}' built`);
      else if (MAPDEFS[id]) { out.push(`NO  map '${id}' defined but did not build`); add('error', 'content/suburb_korvac.js', `story (Test Kitchen): map '${id}' is defined but did not build`); }
      else { out.push(`NO  map '${id}' not defined`); add('error', 'content/suburb_korvac.js', `story (Test Kitchen): map '${id}' is not defined (new file src/content/suburb_korvac.js, imported from suburb.js)`); }
    }
  }
  return { lines: out, issues: iss };
}
