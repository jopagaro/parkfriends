// Bellwether Park — shared helpers for park.js and park_interiors.js.
import { PROP_NAMES } from '../art/props.js';
import { ENEMY_ART_IDS } from '../art/enemies.js';

// ---- safe props: P(m, 'name' | ['first','fallback'], x, y, opts) -> handle | null
export const hasProp = n => PROP_NAMES.includes(n);
export function P(m, n, x, y, o) {
  for (const k of (Array.isArray(n) ? n : [n])) if (hasProp(k)) return m.prop(k, x, y, o);
  return null;
}
// first critter art id that exists (falls back to the first id -> engine "?" blob)
export const ART = (...ids) => ids.find(i => ENEMY_ART_IDS.includes(i)) || ids[0];

// ---- story stage: number of the highest finished chapter (0 = prologue / Ch1 in progress)
export function stage(s) {
  for (let i = 8; i >= 1; i--) if (s.flag(`ch${i}.done`)) return i;
  return 0;
}
export const ch3Active = s => !!s.flag('ch2.done') && !s.flag('ch3.done');
// table: {0: lines, 1: lines, 3: lines ...}; picks the entry with the largest key <= stage
export function pick(s, table) {
  const st = stage(s);
  let best = null;
  for (const k of Object.keys(table).map(Number).sort((a, b) => a - b)) if (k <= st) best = table[k];
  return best;
}
// NPC talk script from a stage table. Entries: string | string[] | function*(g)
export function talk(name, table) {
  return function* (g) {
    const L = pick(g.state, table);
    if (!L) return;
    if (typeof L === 'function') { yield* L(g); return; }
    yield g.say(name, L);
  };
}
// party chime: a line from a party member if they're with you
export function* chime(g, id, text) { if (g.inParty(id)) yield g.say(g.name(id), text); }

// ---- Mom (Shelly's mother, a 140-year-old tortoise in Florida). Custom intro, then the engine's save call.
const MOM_STAGE = {
  0: ["Is the squirrel a nice squirrel? You can tell by the tail. A nice tail is a nice squirrel.",
    "Did you eat breakfast? Don't say 'a leaf.' A leaf is a garnish, Shelly."],
  1: ["Green Shire! Your father proposed to me in a garden up there. Or a parking lot. Something with gravel. It was 1931. Everything had gravel.",
    "A guard at the gate? Be polite. Guards are just lonely people with a job.",
    "Gnomes on strike? Good for them. Forty years standing in a yard, I'd want dental too."],
  2: ["A hedgehog? Oh, they're very dignified. Ask him about his ribbons. Don't ask him about the ribbons he didn't win.",
    "A goose king? We had one of those down here in '62. He married a pelican. It didn't last. Nobody was surprised but the pelican.",
    "Honey, if a goose tells you what to do, you just look at him. Slowly. For a long time. Turtles invented that."],
  3: ["The city! Be careful, sweetheart. Cities are full of people walking very fast to places they don't like.",
    "Raccoons have a government now? Well. Somebody had to.",
    "If you see a line, get in it. Your father got in a line in 1961 and met the nicest people. He never found out what it was for."],
  4: ["Forms? Oh, I love a form. Write neatly. Turtle handwriting is beautiful. People just don't wait for it.",
    "A vending machine that thinks it's a notary? Your Uncle Morris thought he was a lighthouse for six years. He was very good at it."],
  5: ["Tomorrow's a big day, isn't it? I can hear it in your breathing. You breathe like your father before a big nap.",
    "A foreman? Make sure he's eating. Men in hard hats forget they have mouths."],
  6: ["An office building? Shelly. Sit up straight in there. They can smell posture.",
    "If a man in a nice suit tells you everything's going to be 'synergized,' you hold onto your wallet and your shell.",
    "Synergy. Your Uncle Morris had a synergy once. We had it looked at."],
  7: ["Under the park? Wear a sweater. It's always cold under things.",
    "Whatever's down there, sweetheart... sometimes a thing just needs somebody to sit with it. You're good at sitting. I taught you."],
  8: ["You sound different. Older. ...Not older older. Wiser. Go to your parade, honey. I'll be watching on the news. I don't have a television. I'll be watching anyway.",
    "I wrote 'Shelly saved the park' in my book. In pen. I never use pen."],
};
export function* momCall(g) {
  if (!g.flag('park.momTutorial')) {
    g.set('park.momTutorial');
    yield g.say(null, 'Shelly dialed the only number she knows by heart.');
    yield g.say(null, ['Ring...', '...ring...', '...ring...', '(Mom is 140. Give her a minute.)', '...ring.']);
    yield g.say('Mom', "Hello, you've reached the Hendersons. Leave a message after the — oh! It's me. I'm the Hendersons. Hello?");
    yield g.say('Shelly', 'Hi, Mom.');
    yield g.say('Mom', ["SHELLY! My baby! You never call! You called on Sunday, but that was ages ago. For you. For me it was a blink. I've been blinking a lot lately.",
      "How's the pond? How's the log? Is the log treating you well? You tell that log your mother says hello."]);
    if (!g.flag('ch1.done')) {
      yield g.say('Shelly', 'Quack is missing.');
      yield g.say('Mom', ["The duck? The one with the lovely voice? Oh, honey.",
        "Well. Ducks go places. Your Uncle Morris went to the store in 1958. He's fine. We get postcards. They're all of the store.",
        "You'll find her. You're slow, but you always get there. That's the whole trick, sweetheart. Getting there."]);
    }
    yield g.say('Mom', ["Now listen. Whenever you call me, I'll write down everything you did in my big book.",
      "That way if you ever get yourself in a pickle, you just start again from the last page. That's what a mother's for. That, and soup."]);
  } else if (g.chance(0.65)) {
    if (g.inParty('quack') && !g.flag('park.momMetQuack')) {
      g.set('park.momMetQuack');
      yield g.say('Mom', "You found Quack?! Put her on. ...Quack? It's Shelly's mother. Eat something. ...She's crying. Tell her I'm proud of her.");
    } else {
      const L = pick(g.state, MOM_STAGE);
      if (L) yield g.say('Mom', g.random(L));
    }
  }
  yield g.callMom();
}
// a payphone that runs momCall (m.phone() uses the engine's generic call)
export function phone(m, x, y, id) {
  return m.npc(id || `park_phone_${x}_${y}`, x, y, { prop: 'phone', talk: momCall });
}

// ---- human looks for park regulars
export const LOOK = {
  bev: { skin: 'b', hair: '#6a3a22', hairStyle: 'bun', shirt: '#7a9a52', pants: '#6a5a3a', shoes: '#4a3022', hat: 'ranger', hatColor: '#a8844a', accent: '#f2d24a', accentStyle: 'badge' },
  pell: { skin: 'a', hair: '#e0e0e0', hairStyle: 'bald', shirt: '#9a7a5a', pants: '#5a5a6a', coat: true, hat: 'cap', hatColor: '#6a6a8a' },
  jen: { skin: 'c', hair: '#2a1a12', hairStyle: 'long', shirt: '#f06a9a', pants: '#2a2a3a', shoes: '#f4f4f4', accent: '#f2d24a', accentStyle: 'vest' },
  phil: { skin: 'a', hair: '#c88a4a', shirt: '#5ac8e8', pants: '#f4f4f4', shoes: '#e84a52', hat: 'cap', hatColor: '#f4f4f4' },
  marisol: { skin: 'b', hair: '#3a2214', hairStyle: 'long', shirt: '#e8a040', pants: '#4a5a8a', coat: true },
  kidA: { skin: 'd', hair: '#d8a050', shirt: '#4a8ae8', pants: '#3a3a5a', kid: true, hat: 'cap', hatColor: '#e84a52' },
  kidB: { skin: 'c', hair: '#1a1210', hairStyle: 'bun', shirt: '#f2d24a', pants: '#e85a8a', kid: true },
  kidC: { skin: 'a', hair: '#8a5a3a', hairStyle: 'wild', shirt: '#6ac86a', pants: '#5a4a3a', kid: true },
  teen: { skin: 'b', hair: '#5a2a6a', hairStyle: 'long', shirt: '#3a3a4a', pants: '#2a2a3a', hat: 'beanie', hatColor: '#9a5ab0' },
  mime: { skin: 'd', hair: '#1a1a1a', shirt: '#f4f4f4', pants: '#1a1a1a', accent: '#e84a52', accentStyle: 'tie', hat: 'beanie', hatColor: '#1a1a1a' },
  gordon: { skin: 'a', hair: '#8a8a7a', hairStyle: 'short', shirt: '#8a9a5a', pants: '#6a5a3a', hat: 'ranger', hatColor: '#c8b880', accent: '#5a4a3a', accentStyle: 'vest' },
  raymond: { skin: 'c', hair: '#2a1a10', hairStyle: 'short', shirt: '#e8e8f0', pants: '#c8a87a', accent: '#e84a52', accentStyle: 'vest', hat: 'chef', hatColor: '#f4f4f4' },
  denise: { skin: 'c', hair: '#3a2014', hairStyle: 'bun', shirt: '#5ab08a', pants: '#3a3a5a' },
  milo: { skin: 'c', hair: '#2a1a10', shirt: '#f2a040', pants: '#4a6ab8', kid: true, hat: 'crown', hatColor: '#f2d24a' },
  barnaby: { skin: 'a', hair: '#c8c8c8', hairStyle: 'wild', shirt: '#e84a52', pants: '#4a4a6a', accent: '#f2d24a', accentStyle: 'vest' },
  marge: { skin: 'b', hair: '#e8e0d0', hairStyle: 'bun', shirt: '#f4f4f4', pants: '#4a6ab8', hat: 'chef', hatColor: '#f4f4f4', accent: '#e84a52', accentStyle: 'vest' },
  ruth: { skin: 'a', hair: '#f0f0f0', hairStyle: 'bun', shirt: '#9a5ab0', pants: '#4a3a5a', coat: true },
  dmitri: { skin: 'a', hair: '#e8c870', shirt: '#7a9a52', pants: '#6a5a3a', kid: true, hat: 'ranger', hatColor: '#a8844a', accent: '#f2d24a', accentStyle: 'badge' },
  painter: { skin: 'b', hair: '#5a3a2a', hairStyle: 'short', shirt: '#f4ece0', pants: '#6a8ac8', hat: 'beanie', hatColor: '#e84a52' },
  tai: { skin: 'c', hair: '#1a1210', shirt: '#e8e8e8', pants: '#3a3a4a', accent: '#4a64c8', accentStyle: 'tie' },
  oldman: { skin: 'b', hair: '#d8d8d8', hairStyle: 'short', shirt: '#5a7a9a', pants: '#4a4a5a', coat: true, hat: 'cap', hatColor: '#3a4a6a' },
  fisher: { skin: 'a', hair: '#8a6a4a', shirt: '#4a6a4a', pants: '#5a5a4a', hat: 'beanie', hatColor: '#e88838', accent: '#c8b070', accentStyle: 'vest' },
  yoga: { skin: 'd', hair: '#e8c060', hairStyle: 'long', shirt: '#a8e0d0', pants: '#6a4aa8' },
  student: { skin: 'c', hair: '#1a1210', hairStyle: 'wild', shirt: '#f2c43a', pants: '#3a4a6a' },
  guitar: { skin: 'a', hair: '#7a4a2a', hairStyle: 'long', shirt: '#5a8a5a', pants: '#3a3a5a', hat: 'beanie', hatColor: '#4a4a6a' },
  // Korvac Krisps eaters (glassy-eyed until the recall in the epilogue)
  trent: { skin: 'a', hair: '#8a5a2a', hairStyle: 'short', shirt: '#4a8ac8', pants: '#5a5a6a', shoes: '#f4f4f4' },
  june: { skin: 'b', hair: '#d8d8e0', hairStyle: 'curly', old: true, shirt: '#c8507a', pants: '#4a3a5a', glasses: true },
  nadia: { skin: 'c', hair: '#2a1a12', hairStyle: 'ponytail', shirt: '#e8e0c8', pants: '#3a4a6a', backpack: '#c85a3a' },
};

// ---- the Bellwether Heights deal (STORY.md): Korvac Krisps + Chief Thorne's closure notices last until the recall (ch8.done)
export const DEAL_ON = s => !s.flag('ch8.done');
