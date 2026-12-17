// GameState: everything that gets saved.
import { MEMBERS, ITEMS } from './data/registry.js';

export const BAG_MAX = 24;
export const PARTY_MAX = 5;
const SAVE_KEY = n => `parkfriends.save.${n}`;
const STAT_KEYS = ['hp', 'pp', 'off', 'def', 'spd', 'guts', 'luck'];

// total exp required to reach level lv
export function expFor(lv) { return lv <= 1 ? 0 : Math.round(6 * Math.pow(lv - 1, 2.3) + 10 * (lv - 1)); }

export function statsAt(def, lv) {
  const s = {};
  for (const k of STAT_KEYS) s[k] = Math.round(def.base[k] + (def.grow[k] || 0) * (lv - 1));
  return s;
}

export class GameState {
  constructor() {
    this.party = [];
    this.members = {};
    this.bag = [];
    this.coins = 0;
    this.flags = {};
    this.pals = {};
    this.pal = null;
    this.map = null; this.x = 0; this.y = 0; this.dir = 'down';
    this.objective = '';
    this.chapter = 0;
    this.chapterTitle = '';
    this.playTime = 0;
    this.lastPhone = null; // {map, x, y}
    this.slot = 1;
    this.settings = { flavor: 'plain', textSpeed: 2, music: 0.55, sfx: 0.7 };
    this.friendsSeen = {};
  }

  // ---------------------------------------------------------------- members
  addMember(id, lv = 1) {
    const def = MEMBERS[id];
    if (!def) throw new Error('unknown member ' + id);
    if (!this.members[id]) {
      const s = statsAt(def, lv);
      this.members[id] = {
        id, name: def.name, lv, exp: expFor(lv),
        hp: s.hp, maxhp: s.hp, pp: s.pp, maxpp: s.pp,
        off: s.off, def: s.def, spd: s.spd, guts: s.guts, luck: s.luck,
        status: {}, equip: { gear: null, charm: null },
        skills: (def.skills || []).filter(([l]) => l <= lv).map(([, sk]) => sk),
      };
    }
    if (!this.party.includes(id) && this.party.length < PARTY_MAX) this.party.push(id);
    return this.members[id];
  }
  member(id) { return this.members[id]; }
  partyMembers() { return this.party.map(id => this.members[id]); }
  alive() { return this.partyMembers().filter(m => m.hp > 0); }
  leader() { return this.members[this.party.find(id => this.members[id].hp > 0) || this.party[0]]; }

  // stat including equipment
  stat(m, k) {
    let v = m[k] || 0;
    for (const slot of ['gear', 'charm']) {
      const it = m.equip[slot] && ITEMS[m.equip[slot]];
      if (it && it.stats && it.stats[k]) v += it.stats[k];
    }
    return v;
  }

  // returns array of {member, lv, gains:{}, learned:[skillIds]}
  gainExp(id, n) {
    const m = this.members[id], def = MEMBERS[id];
    const events = [];
    m.exp += n;
    while (m.lv < 99 && m.exp >= expFor(m.lv + 1)) {
      const before = statsAt(def, m.lv), after = statsAt(def, m.lv + 1);
      m.lv++;
      const gains = {};
      for (const k of STAT_KEYS) {
        let d = after[k] - before[k];
        if (Math.random() < 0.35 && def.grow[k] > 0) d += 1; // a little luck
        gains[k] = d;
      }
      m.maxhp += gains.hp; m.hp += gains.hp;
      m.maxpp += gains.pp; m.pp += gains.pp;
      for (const k of ['off', 'def', 'spd', 'guts', 'luck']) m[k] += gains[k];
      const learned = (def.skills || []).filter(([l]) => l === m.lv).map(([, s]) => s);
      for (const s of learned) if (!m.skills.includes(s)) m.skills.push(s);
      events.push({ member: m, lv: m.lv, gains, learned });
    }
    return events;
  }
  expToNext(m) { return Math.max(0, expFor(m.lv + 1) - m.exp); }

  healAll() {
    for (const m of Object.values(this.members)) { m.hp = m.maxhp; m.pp = m.maxpp; m.status = {}; }
  }

  // ---------------------------------------------------------------- bag
  count(id) { const e = this.bag.find(b => b.id === id); return e ? e.n : 0; }
  has(id) { return this.count(id) > 0; }
  give(id, n = 1) {
    if (!ITEMS[id]) console.warn('give: unknown item', id);
    const e = this.bag.find(b => b.id === id);
    if (e) { e.n += n; return true; }
    if (this.bag.length >= BAG_MAX) return false;
    this.bag.push({ id, n });
    return true;
  }
  take(id, n = 1) {
    const e = this.bag.find(b => b.id === id);
    if (!e) return false;
    e.n -= n;
    if (e.n <= 0) this.bag.splice(this.bag.indexOf(e), 1);
    return true;
  }

  // ---------------------------------------------------------------- flags
  flag(name) { return this.flags[name]; }
  set(name, v = true) { this.flags[name] = v; }

  // ---------------------------------------------------------------- save
  toJSON() {
    const o = {};
    for (const k of ['party', 'members', 'bag', 'coins', 'flags', 'pals', 'pal', 'map', 'x', 'y', 'dir', 'objective',
      'chapter', 'chapterTitle', 'playTime', 'lastPhone', 'settings', 'friendsSeen']) o[k] = this[k];
    o.version = 1;
    return o;
  }
  save(slot = this.slot) {
    this.slot = slot;
    try { localStorage.setItem(SAVE_KEY(slot), JSON.stringify(this)); return true; } catch (e) { console.error(e); return false; }
  }
  static load(slot) {
    try {
      const raw = localStorage.getItem(SAVE_KEY(slot));
      if (!raw) return null;
      const o = JSON.parse(raw);
      const s = new GameState();
      Object.assign(s, o);
      s.settings = { ...new GameState().settings, ...(o.settings || {}) };
      s.slot = slot;
      return s;
    } catch (e) { console.error(e); return null; }
  }
  static summary(slot) {
    try {
      const raw = localStorage.getItem(SAVE_KEY(slot));
      if (!raw) return null;
      const o = JSON.parse(raw);
      const lead = o.members?.[o.party?.[0]];
      return { chapter: o.chapter, chapterTitle: o.chapterTitle, lv: lead?.lv || 1, time: o.playTime || 0, party: o.party || [] };
    } catch { return null; }
  }
  static erase(slot) { localStorage.removeItem(SAVE_KEY(slot)); }
}
