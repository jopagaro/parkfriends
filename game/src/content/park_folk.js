// Bellwether Park — ambient life: townsfolk, critters, decor scatter and examinables.
// park.js calls FOLK.build(m) inside the park map's build (after park_story). This file owns nothing else.
//
// Story stage (park_common.stage): 0 Prologue/Ch1 · 1 Ch2 (Green Shire) · 2 Ch3 (Goose Monarchy) ·
// 3 Ch4 (city, raccoons, Pip) · 4 Ch5 (Form 27B/6) · 5 Ch6 (construction, Quack) · 6 Ch7 (Lumen tower) ·
// 7 Ch8 (underground, the ground goes quiet) · 8 after the finale (parade day, sprout by the Old Oak).
//
// Placement is defensive: every solid thing checks terrain, existing colliders, warps, spawns and the
// story areas reserved by park.js / park_story.js, so a layout change upstream degrades gracefully.
import { T, TS } from '../art/terrain.js';
import { MAP_HOOKS } from '../world/map.js';
import { P, hasProp, stage, ch3Active, pick, talk, LOOK } from './park_common.js';

// ============================================================ story areas other files own (tile rects, inclusive)
const RESERVED = [
  [56, 15, 76, 33],   // fountain octagon: Ch3 royal court (fences + geese)
  [44, 13, 47, 17],   // Ranger Bev + noticeboard
  [46, 9, 54, 16],    // ranger house
  [45, 45, 59, 56],   // picnic area (Agnes's chess table is placed on purpose)
  [60, 50, 72, 60],   // Pigeon Crew dumpster pad
  [33, 63, 47, 71],   // south gate
  [9, 33, 17, 38],    // Shelly's yard
  [6, 44, 14, 50],    // oak hollow entry
  [24, 10, 33, 16],   // reeds / dock (Ch1 feather clue)
  [36, 0, 44, 6],     // north entry
  [24, 56, 28, 61],   // toolshed
];
const RING = [55, 14, 77, 34];   // nothing solid anywhere in the fountain ring
const SPAWN_TILES = [[14, 37], [40, 3], [40, 67], [50, 16], [14, 36], [10, 49], [26, 61]];
const inRect = (x, y, r) => x >= r[0] && y >= r[1] && x <= r[2] && y <= r[3];
const reserved = (x, y) => RESERVED.some(r => inRect(x, y, r));

// ============================================================ tiny helpers
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const lead = g => g.name(g.state.party[0]) || 'Shelly';
// say a stage-table entry: string | string[] | function*(g)
function* sayL(g, who, L) {
  if (!L) return;
  if (typeof L === 'function') { yield* L(g); return; }
  yield g.say(who, L);
}
// a scripted exchange: [[speaker, text], ...]; speaker 'ME' = the party leader, null = narration
const conv = (...lines) => function* (g) { for (const [w, t] of lines) yield g.say(w === 'ME' ? lead(g) : w, t); };
const narr = table => talk(null, table);

// ============================================================ placement context
const GREEN = new Set([T.GRASS, T.LAWN, T.FOREST, T.SOIL, T.MUD]);
const WALKWAY = new Set([T.PATH, T.PLAZA, T.WOOD, T.SAND, T.CONCRETE, T.ROAD, T.SIDEWALK, T.BRICK, T.CROSSWALK]);
const WATERS = new Set([T.WATER, T.DEEP]);

function ctx(m) {
  const W = m.w, H = m.h;
  const occ = new Uint8Array(W * H), dec = new Uint8Array(W * H);
  const id = (x, y) => y * W + x;
  const mark = (x, y) => { if (m.inb(x, y)) occ[id(x, y)] = 1; };
  const markPx = (px, py, pw, ph) => {
    for (let y = Math.floor(py / TS); y <= Math.floor((py + ph - 0.01) / TS); y++)
      for (let x = Math.floor(px / TS); x <= Math.floor((px + pw - 0.01) / TS); x++) mark(x, y);
  };
  const markProp = h => {
    const tx = Math.floor(h.x / TS), ty = Math.floor((h.y - 1) / TS);
    if (h.solid === false || h.p.flat || (!h.p.col && !h.p.cols)) { if (m.inb(tx, ty)) dec[id(tx, ty)] = 1; return; }
    if (h.p.col) { const [cx, cy, cw, ch] = h.p.col; markPx(h.x + cx, h.y + cy, cw, ch); }
    if (h.p.cols) for (const [cx, cy, cw, ch] of h.p.cols) markPx(h.x + cx, h.y + cy, cw, ch);
    mark(tx, ty);
  };
  for (const h of m.props) markProp(h);
  for (const s of m.solids) markPx(...s);
  for (const n of m.npcs) mark(Math.floor(n.x / TS), Math.floor(n.y / TS));
  for (const w of m.warps) markPx(w.x - TS, w.y - TS, w.w + 2 * TS, w.h + 2 * TS);   // the warp + its approach
  for (const c of m.checks) markPx(c.x, c.y, c.w, c.h + TS);                       // the check + where you stand
  for (const s of Object.values(m.spawnPoints)) markPx(s.x - TS * 1.5, s.y - TS * 1.5, TS * 3, TS * 3);
  for (const [x, y] of SPAWN_TILES) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) mark(x + i, y + j);

  const t = (x, y) => m.get(x, y);
  const near = (x, y, set, x0, y0, x1, y1) => {
    for (let j = y + y0; j <= y + y1; j++) for (let i = x + x0; i <= x + x1; i++) if (set.has(t(i, j))) return true;
    return false;
  };
  const K = {
    m, occ, dec, mark, markProp, t, near,
    free: (x, y) => m.inb(x, y) && !occ[id(x, y)],
    // can a solid prop stand here? clear = [left, up, right, down] tiles that must hold no walkway
    solidOK(x, y, clear = [1, 1, 1, 1]) {
      if (!m.inb(x, y) || !GREEN.has(t(x, y)) || occ[id(x, y)]) return false;
      if (reserved(x, y) || inRect(x, y, RING)) return false;
      if (x < 3 || y < 3 || x > W - 4 || y > H - 4) return false;
      return !near(x, y, WALKWAY, -clear[0], -clear[1], clear[2], clear[3]) && !near(x, y, WATERS, 0, 0, 0, 0);
    },
    solid(name, x, y, o = {}, clear) {
      if (!K.solidOK(x, y, clear)) return null;
      const h = P(m, name, x, y, o);
      if (h) markProp(h);
      return h;
    },
    // flat / non-solid decor on green tiles (o.any: allow walkways too)
    deco(name, x, y, o = {}) {
      if (!m.inb(x, y) || dec[id(x, y)]) return null;
      const tt = t(x, y);
      if (!(GREEN.has(tt) || (o.any && !WATERS.has(tt)))) return null;
      if (occ[id(x, y)] && !o.over) return null;
      const { any, over, ...rest } = o;
      const h = P(m, name, x, y, { ...rest, solid: false });
      if (h) dec[id(x, y)] = 1;
      return h;
    },
    // NPC at (x,y) or the nearest acceptable tile within 3. o.water: must stand on water. o.res: may be in a reserved area.
    npc(nid, x, y, o = {}) {
      const { water, res, clear, ...rest } = o;
      const ok = (i, j) => {
        if (!m.inb(i, j) || occ[id(i, j)]) return false;
        if (!res && reserved(i, j)) return false;
        const tt = t(i, j);
        if (water) return WATERS.has(tt);
        return !WATERS.has(tt) && tt !== T.VOID && tt !== T.ROOTS;
      };
      let at = ok(x, y) ? [x, y] : null;
      for (let r = 1; !at && r <= 3; r++)
        for (let j = -r; j <= r && !at; j++) for (let i = -r; i <= r && !at; i++)
          if (Math.max(Math.abs(i), Math.abs(j)) === r && ok(x + i, y + j)) at = [x + i, y + j];
      if (!at) { console.warn('park_folk: no room for', nid, 'near', x, y); return null; }
      mark(at[0], at[1]);
      // clear: keep trees from growing right in front of (below) a critter that lives in the woods
      if (clear) for (let j = 0; j <= 3; j++) for (let i = -2; i <= 2; i++) mark(at[0] + i, at[1] + j);
      return m.npc(nid, at[0], at[1], rest);
    },
  };
  return K;
}

// ============================================================ looks (park regulars from park_common + extras)
const L = {
  ...LOOK,
  painter: { ...LOOK.painter, apron: '#e8e0d0' },
  hotdog: { costume: 'hotdog', pants: '#4a4a6a' },
  mime: { costume: 'mime' },
  mildred: { hairStyle: 'bun', old: true, dress: '#7a5a9a', shirt: '#f4e8d0', scarf: '#f07a9a', skin: 'a' },
  norm: { hairStyle: 'bald', old: true, shirt: '#8a7aa8', pants: '#5a5a6a', glasses: true, beard: 'stache', skin: 'b' },
  anika: { hairStyle: 'ponytail', hair: '#1a1210', shirt: '#4a8ae8', pants: '#3a3a5a', skin: 'c', backpack: '#f2a040', glasses: true },
  felix: { ...LOOK.student, backpack: '#5ab08a' },
  coralie: { hairStyle: 'curly', hair: '#5a3a2a', shirt: '#f2a040', pants: '#4a4a6a', skin: 'c', hat: 'sunhat' },
  pepper: { hairStyle: 'pigtails', hair: '#c84a2a', shirt: '#5ac8e8', kid: true, dress: '#9a6aca', skin: 'a' },
  tess: { hairStyle: 'ponytail', hair: '#e8b048', shirt: '#f07a9a', pants: '#4a6ab8', kid: true, skin: 'd' },
  amos: { hairStyle: 'afro', hair: '#2a1a1a', shirt: '#f2d24a', pants: '#3a3a5a', kid: true, skin: 'b', hat: 'cap', hatColor: '#4a8ae8' },
  wren: { hairStyle: 'short', hair: '#e85a3a', kid: true, backpack: '#f2a040', shirt: '#4a8ae8', pants: '#3a3a5a', hat: 'cap', hatColor: '#58a84a' },
  maisie: { hairStyle: 'pigtails', hair: '#3a2214', shirt: '#f2d24a', kid: true, dress: '#e85a8a', skin: 'b' },
  ike: { hairStyle: 'buzz', hair: '#2a1a10', shirt: '#e84a52', pants: '#f4f4f4', kid: true, skin: 'c' },
  juno: { hairStyle: 'ponytail', hair: '#1a1210', shirt: '#58a84a', pants: '#2a2a3a', kid: true, skin: 'b', hat: 'visor', hatColor: '#f4f4f4' },
  rudy: { hairStyle: 'mullet', hair: '#a8683a', shirt: '#e84a52', pants: '#f4f4f4', kid: true, skin: 'a' },
  kwame: { hairStyle: 'buzz', hair: '#1a1210', shirt: '#f2d24a', pants: '#2a2a3a', skin: 'c', hat: 'headphones', hatColor: '#e84a52' },
  lionel: { hairStyle: 'short', hair: '#8a5a3a', hat: 'sunhat', shirt: '#5ac8e8', pants: '#e8d8a8', glasses: 'sun', backpack: true, skin: 'a' },
  gwen: { hairStyle: 'swoop', hair: '#d8d8e0', shirt: '#9a5ab0', pants: '#2a2a3a', scarf: '#f4f4f8', skin: 'a', glasses: true },
  lorna: { hairStyle: 'bun', hair: '#e8b048', apron: false, shirt: '#5ab08a', pants: '#4a4a6a', skin: 'd', backpack: '#e84a52' },
  reggie: { ...LOOK.fisher, beard: 'full' },
  saffron: { ...LOOK.yoga, hat: 'headphones', hatColor: '#a8e0d0' },
  rowan: { ...LOOK.guitar, beard: 'goatee' },
  hollis: { hairStyle: 'swoop', hair: '#3a2a1a', shirt: '#e8e0c8', pants: '#5a4a6a', glasses: true, scarf: '#c84a4a', skin: 'c', beard: 'goatee' },
};

// ============================================================ dialogue tables
// ---- Mr. Pell (30 years, same bench, same bread, same pigeon). He does NOT know the pigeon's name
// until the side quest "Bread" (sidequests.js, flag sq.pell.done) tells him it's Doug.
const PELL = {
  0: ["Thirty years, same bench. The bench has my shape in it now. If I ever go missing, they'll know where to look.",
    "My friend here. Gray fella. One white toe. Thirty years, every morning. ...Funny. Never asked his name. Feels too late to ask. Feels rude not to."],
  1: "Sprinklers up in Green Shire got the north hedge last night. Watered it for six hours. Cited a bylaw. The hedge has never looked better. The hedge looks terrified.",
  2: ["A goose stopped me at the fountain and asked for my papers. I gave him my bread. He accepted the bread as papers.",
    "My friend here was furious. That was HIS bread. He hasn't looked at me since. Thirty years, and I gave his bread to a monarchy."],
  3: "Went downtown for the first time in four years. Back in twenty minutes. A raccoon tried to tax my sandwich. I paid. I didn't want to make it a thing.",
  4: ["Afternoons I stand in line at City Hall. Since 1997. I've forgotten what for. If they ever call my number I'll have to make something up on the spot.",
    "Mornings are for my friend here. A man needs a pigeon and a line. Not necessarily in that order."],
  5: "Paper says Lumen's breaking ground tomorrow. During the parade. They'll want this bench. They can have it when I'm done with it. I'll be done with it in about thirty years.",
  6: ["Lumen. Victor Lumen? Skinny kid with a tape measure, about thirty years back. Landscape fella.",
    "He designed this bench. Measured my knees for it. Fits perfect.", "...Never told him. You'd think in thirty years I'd have told him."],
  7: "The ground's gone quiet. My friend won't eat. He just stands on my shoe. That's a pigeon asking for a hug, if you ever wondered.",
  8: ["Missed most of the parade. Somebody had to keep the bench warm. Heard it was good.",
    "The bench remembers you, you know. It remembers everybody. It just doesn't say."],
};
const PELL_DOUG = {   // after "Bread": he knows it's Doug
  0: "Doug and I are working on small talk. I said, \"Nice weather.\" He said, \"Coo.\" I think we agree about the weather.",
  1: "Took Doug for a walk. Well. I walked. Doug flew ahead, landed, and waited. Then flew back to see what was taking so long. Thirty years and he's still surprised how slow I am. So am I.",
  2: ["Doug got stopped at the goose checkpoint. They asked his name. He said \"Doug.\"",
    "First time he's told anyone but me. I had to sit down. The goose waved him through. Good goose."],
  3: "Doug's been going downtown. He's got friends there. A whole life. Thirty years I thought I was his whole life. ...Good for Doug.",
  5: "They finally served me at City Hall. Doug didn't believe it. He looked at me like I was bread that talked.",
  6: ["Victor Lumen designed this bench, you know. Measured my knees. Thirty years ago.", "Doug says I should tell him. Doug says \"coo.\" But I know what he means."],
  7: "Ground's quiet. Doug's standing on my shoe. I'm letting him. We're both a little scared, and the shoe's big enough.",
  8: "Doug marched with the union yesterday. He's been telling me all about it all morning. He keeps saying \"coo.\" I get it.",
};
const DOUG = {   // fallback pigeon (only when the side quest isn't loaded)
  0: ["Coo.", "(A gray pigeon with one white toe. He looks at Mr. Pell's bread, then at you, then at the bread. He's had thirty years to get this right.)"],
  2: "(The pigeon is turned firmly away from Mr. Pell. He's sulking. Somewhere, a goose is eating his bread as \"papers.\")",
  8: "(The pigeon is wearing a tiny parade ribbon. He keeps looking at Mr. Pell to make sure Mr. Pell has seen the ribbon.)",
};

// ---- Jo the jogger: the day-of-the-week bit
const JO = {
  0: function* (g) {
    if (!g.flag('park.folk.joTues')) {
      g.set('park.folk.joTues');
      yield* conv(['Jo', "Morning! Can't stop! I mean, I've stopped. But spiritually I'm still going."],
        ['ME', 'Happy Tuesday.'], ['Jo', "It's Wednesday."], ['ME', '...Since when.'], ['Jo', 'Since midnight?'],
        ['ME', "...I'll need a minute."])(g);
      return;
    }
    yield g.say('Jo', g.random([
      ["Have you seen the white duck? Quack? She does laps of the pond at 6:15. Same as me.", "I did my laps alone this morning. It's a lot more laps, alone."],
      "Forty laps a day! I'm training for something. I don't know what. Probably this loop.",
      "The ground's been humming all week. I thought it was my headphones. I'm not wearing headphones. I checked. Daily.",
    ]));
  },
  1: conv(['ME', 'Happy Wednesday.'], ['Jo', "It's Saturday."], ['ME', '...I was close.'], ['Jo', 'You were three days away!'], ['ME', "That's close. For me."]),
  2: conv(['Jo', "The geese put a checkpoint on my loop. I show ID every lap. I'm on lap nine. They know me. They still check."],
    ['ME', 'Happy Saturday?'],
    ['Jo', "Honestly? I don't know anymore. A goose took my watch. It's a royal watch now. It tells royal time. It's always \"now.\""]),
  3: conv(['ME', 'Happy Thursday.'], ['Jo', "It's Monday."], ['ME', '...Which one.'], ['Jo', "THAT'S the spirit!"],
    ['Jo', "Gate's open, so I've got a downtown loop now. It's mostly running away from raccoons. They're not chasing me. I just feel like they could. Best cardio of my life."]),
  4: "A pigeon in a hard hat handed me a petition. A vending machine stamped it. Then it sold me a soda. Then it stamped the soda. I think I'm a notary now?",
  5: conv(['ME', 'Happy... day before the parade.'], ['Jo', "YES! That's RIGHT! You got one!"], ['ME', "I've been practicing."]),
  6: "Jogged past the Lumen tower. A man in a suit asked if I'd considered \"jogging more efficiently.\" I'm still thinking about it. Angrily. In laps.",
  7: "The ground stopped humming. I didn't notice it was humming until it stopped. Now my loop's so quiet I'm jogging on tiptoe.",
  8: conv(['Jo', 'Happy Bellwether Day!'], ['ME', 'Happy Tuesday.'], ['Jo', 'It IS Tuesday!'], ['ME', '...I know. I waited.']),
};

// ---- Lance: stretching to start jogging since 2019
const LANCE = {
  0: ["Morning. Don't mind me. Just stretching. Getting loose. Getting ready.",
    "I'm going to start jogging. Today, probably. I've been stretching since 2019.", "Hamstrings are a journey, not a destination."],
  1: "Stretching update: I can almost touch my knees. Not my toes. My knees. The toes are a five-year plan.",
  2: "A goose inspected my lunge and called it \"treasonous.\" I've held this lunge for four years. Nobody has ever called it treason. I feel seen.",
  3: "I almost went jogging yesterday. Shoes on. Laces tied. Stood up. Felt a breeze. Sat back down. You don't jog into a headwind. That's how they get you.",
  4: "I got a jogging permit. You don't need one. I just wanted to feel ready. The vending machine notarized it. I have never felt more ready.",
  5: "Big parade tomorrow. Big route. I could run it. I won't. But I COULD. That's the important part. The could.",
  6: "Read a book about efficiency. It said: stop preparing, start doing. So I'm stretching to get ready to start doing. It's a two-step process.",
  7: "Ground's gone quiet. I stopped stretching for the first time since 2019. Just stood here. Felt wrong. Started again. Felt right. Don't tell anyone.",
  8: function* (g) {
    yield g.say('Lance', ["I did it. This morning. I jogged.", "One lap. Well. Thirty feet. Then I sat down. Then I stretched.", "...Same time next year."]);
    if (g.inParty('hazel')) yield g.say('Hazel', "THIRTY FEET! That's a personal best! That's a personal FIRST!");
  },
};

// ---- Pilar the dog walker + Noodle (small dog)
const PILAR = {
  0: ["This is Noodle. Noodle is having an incredibly big morning. He found a stick. Then he found the same stick again.",
    "He won't go near the pond today. He keeps sniffing the ground and looking at me like I'm supposed to do something about it.", "...I don't know what to do about the ground."],
  1: "Noodle barked at a lawn gnome on the north fence for an hour. The gnome was holding a picket sign. I think Noodle supports labor but disagrees with the font.",
  2: "The geese want Noodle registered as a \"Hound of the Realm.\" He has to wear a sash. He LOVES the sash. He wants to be a goose now. This is a whole new problem.",
  3: "We walked downtown. A raccoon ticketed Noodle for \"loitering with intent to sniff.\" I paid it in biscuits. The raccoon said that was \"irregular\" and took the biscuits.",
  4: "Noodle chased a pigeon in a tiny hard hat. The pigeon filed a grievance. With his union rep. We have a hearing Thursday. Noodle's representing himself.",
  5: "Noodle dug a hole by the oak this morning. Then he lay down in it and just... listened. For an hour. Dogs know things. I wish he'd tell me what.",
  7: "Noodle won't leave the oak. He lies there with his ear on the roots, like he's waiting by the phone.",
  8: "Noodle was in the parade! In the goose sash! Gerald said he could keep it. Gerald has a lot of sashes now. He's a sash guy.",
};
const NOODLE = {
  0: "Arf! (Noodle drops a stick at your feet. It's a very good stick. He's sure you'll agree.)",
  2: "Arf! (Noodle is wearing a tiny sash that says HOUND OF THE REALM. He has never been prouder of anything.)",
  5: "(Noodle is lying very still with his ear to the grass. His tail wags once, slowly, like he heard something nice and something sad.)",
  8: "ARF! (Noodle still has the goose sash on AND yesterday's parade ribbon. He's spinning. He's been spinning since yesterday.)",
};

// ---- the playground
const TUCKER = {
  0: "Are you a TURTLE? Can you go in your shell? Do it. Do it. Do it now. ...Okay you don't have to. But do it.",
  1: "My cousin lives in Green Shire. The sprinklers gave his dad a ticket for \"insufficient lawn.\" His dad cried. In the yard. Which got watered.",
  2: "A goose took my juice box as \"royal tax.\" I'm SIX. What do I need taxes for. ...He drank it, too. With his face. Gross. Cool. Gross.",
  3: function* (g) {
    yield g.say('Tucker', "There's a HAMSTER in the city that escaped from a SCHOOL. Room 4B. I'm in Room 2A. I'm gonna escape too. When I'm bigger. Like nine.");
    if (g.inParty('pip')) yield g.say('Pip', "(whispering) Kid's got a future. Tell him to plan for the vents.");
  },
  5: "Mom says tomorrow there's a parade AND a ground-breaking. I asked what they're breaking. She said \"the ground.\" I asked why. She didn't say anything. I'm gonna ask again.",
  7: "The swings don't squeak today. Everything's quiet. I don't like quiet. Quiet is for libraries and sleeping and when you're in trouble.",
  8: "Did you SEE my float?! The cardboard turtle! It was YOU! I made your eyes too big. You looked surprised. You kind of look like that now though.",
};
const BRI = {
  0: ["DON'T touch the slide. The slide is LAVA.", "...Only the slide. The rest of the playground is fine. Only the slide is lava. I checked."],
  1: "The slide is still lava. I told the gnome strike people. They put it on a sign. Now it's official.",
  2: "The geese tried to annex the slide. I told them it was lava. They left. Geese believe in lava. Geese are smart.",
  3: "I went down the slide. On purpose. It's not lava anymore. ...The swings are lava now. Things change.",
  5: "Everything's lava today. Not for fun. The ground feels weird. But if everything's lava, then nothing's weird. It's just lava. That's my rule.",
  7: "The ground's so quiet. Even the lava's quiet. That's not how lava works. I'm worried about the lava.",
  8: "Yesterday was a lava holiday because of the parade. Today the lava is back. It missed us.",
};
const NUGGET = {
  0: ["I'm Nugget. I'm four. This is Rock.", "(Nugget holds up a rock.)", "Rock is also four."],
  1: "Rock went on a trip. To the sandbox. Then back. He's tired. Don't talk to him.",
  2: "A goose asked if Rock was a citizen. I said yes. Rock got a tiny crown. It's a bottle cap. He looks so handsome.",
  3: "Rock wants to go to the city. I said no. He's too small. He said \"I'm a rock.\" I said that's what I mean.",
  5: "Rock was listening to the ground. Rock says the ground is scared. ...Rock doesn't say anything. But he looked scared. For a rock.",
  7: "Rock is very quiet today. ...He's always quiet. But it's a different quiet.",
  8: "I'm five now! Rock's still four. He'll always be four. ...My brother says rocks are a million years old. I'm not telling Rock. He's not ready.",
};
const KENZIE = {
  0: ["(She's typing very fast.)", "Sorry. Posting. There's a turtle talking to me. ...Hold on. I have to post that too."],
  1: "My whole feed is lawn gnomes on strike. Their hashtag is #GnomeMore. It's trending. I'm so mad I didn't think of it.",
  2: "I tried to film the goose king. He did a pose. Like, a real pose. He knows his angles. Where did a goose learn angles.",
  3: "I got blocked by the Raccoon Municipal Government. They have a social media manager. He's very good. I'm humbled.",
  4: "The pigeon union posted a strike video. Fourteen million views. It's just pigeons standing on a wire. Somehow it's riveting.",
  5: "Everyone's posting about the parade tomorrow. And the groundbreaking. Nobody's posting about the ground. Like, what does the ground think? ...I'm posting that.",
  6: "I applied for a Lumen internship. The form asked my \"synergy level.\" I put \"medium.\" They called me in. I said no. I just wanted to know what medium synergy gets you.",
  7: "My phone died. I don't know what to do with my hands. Is this what the park looks like? It's... kind of nice? I don't like that it's nice.",
  8: "I didn't post the parade. I just watched it. With my eyes. In real time. No filter. ...Honestly? The resolution was unbelievable.",
};
const LORNA = {
  0: "Tucker, OFF the... fine. Stay on it. Hi. I'm a parent. Of one of them. I don't know which one anymore. They all yell \"Mom.\"",
  1: "Bri's added a rule: if you touch the slide, you have to apologize to it. I've apologized to that slide six times. It's never accepted.",
  2: "The geese put a checkpoint between the swings and the slide. The kids have to show passports to change equipment. Honestly, it's done wonders for their patience.",
  3: "Tucker wants to run away to the city and live in a school like that hamster. I said we'll talk about it at dinner. We will not talk about it at dinner.",
  5: "They're breaking ground tomorrow. On a PARK. I wrote a strongly worded email. Deleted it. Wrote another. I'm on draft eleven. It's very strong now. It's mostly capitals.",
  7: "It's so quiet the kids are whispering. I've waited six years for them to whisper. I hate it. Somebody yell.",
  8: "Everybody's sleeping in after the parade. I'm here. Alone. On a swing. Don't tell anyone. This is MY parade.",
};

// ---- Gaston the mime (Marcel's cousin; Marcel works downtown). Narration only. The box grows each chapter.
const GASTON = {
  0: ["(A mime is trapped in an invisible box. He pushes one wall. Then another. Then the ceiling.)",
    "(He stops. He sits down inside the box. He crosses his legs. He has made peace with it.)",
    "(A little card at his feet: GASTON. COUSIN OF MARCEL. Marcel works downtown. Gaston has not been able to visit.)"],
  1: "(The box looks slightly bigger today. Gaston mimes hanging a small picture on the invisible wall. He straightens it. He steps back. It's crooked. He lets it be crooked. It's home.)",
  2: "(A goose is inspecting the box. Gaston mimes handing over invisible papers. The goose mimes stamping them. Everyone is satisfied. Nobody has said anything.)",
  3: ["(Gaston has added an invisible chair. He sits in it. He reads an invisible newspaper.)",
    "(Then he stops. He kneels. He presses his ear to the invisible floor... no. Past it. To the ground.)",
    "(He listens for a long moment. Then he looks up at you and silently mouths: \"ow.\")"],
  4: "(Gaston mimes filling out a very long form. He mimes a stamp. A second stamp. He mimes despair. He mimes a third stamp. He mimes being twenty years older.)",
  5: "(Gaston mimes a hard hat. He mimes a jackhammer. Then he stops, horrified, and mimes setting the jackhammer down very gently, like it might wake something.)",
  6: ["(The box has an invisible second floor now. Gaston mimes climbing the invisible stairs.)",
    "(He waves from the top. You wave back. He mimes that the view is mostly the back of the statue.)"],
  7: "(Gaston is lying flat on the invisible floor with both palms pressed down, like he's keeping it warm. He doesn't look up. He doesn't need to.)",
  8: ["(Gaston is standing outside the box.)",
    "(He looks at the empty air where the box was. He looks at the sky. There is so much of it.)",
    "(He looks absolutely terrified. He gives you a very small thumbs-up.)"],
};

// ---- Clifford the birdwatcher: the log gets less stable each chapter
const CLIFFORD = {
  0: ["Shh. Birding. Log entry, 6:52 AM: Pigeon. 6:53: Pigeon. 6:54: Different pigeon. Possibly the same pigeon, having a day.",
    "Not one duck on the pond this morning. Nineteen years I've done this. The ducks are always on the pond. That's the one thing about ducks."],
  1: "Log entry: one goose. Wearing a sash. ...I wrote \"sash,\" crossed it out, and wrote it again four times. It's still a sash.",
  2: ["Log entry: Goose, sovereign. Goose, guard. Goose, guard. Goose, Minister of Bread. Goose, crossing guard. Goose, notary.",
    "Fifteen geese, every one with a title. I don't have a title. I have a notebook."],
  3: "Log entry: the goose king came by and asked to see my notebook. He read it. He corrected his own title. Then he wrote in the margin: \"good book.\" I'm framing the page.",
  4: "Log entry: pigeons, unionized. They took a fifteen-minute break in a perfect line on the wire. Same time every day. I've started taking mine with them. Solidarity.",
  5: "Log entry: no birds this morning. They all flew south-west at dawn. Toward the construction site. Like a crowd going to look at something. Or a vigil.",
  6: "Log entry: a crow brought me a business card. VICTOR LUMEN, LUMEN DEVELOPMENT CORP. I don't know where it got it. Crows have their sources. I have decided not to ask.",
  7: ["Log entry: (blank).", "No birds. No hum. I wrote \"blank\" so the page wouldn't feel lonely."],
  8: ["Log entry, day after the parade: Yesterday, every bird. All of them. Ducks, geese, pigeons, one owl in a little hat. Flying over the parade route in formation.",
    "I don't know which one to write down first. I'm writing down \"everyone.\""],
};

// ---- Stanley the balloon man (sells the Red Balloon)
const STANLEY = {
  0: "Balloons! Get your balloons! Everybody buys red. The other colors are for display. They know what they did.",
  1: "The sprinklers in Green Shire popped three of my balloons. For \"unauthorized ornamentation.\" Forty years a balloon man. Never been called ornamentation.",
  2: "The geese tried to tax my balloons. I said they're full of air. They taxed the air. I paid them in air. They accepted. Geese don't check.",
  3: "City folks are back. A raccoon bought a balloon and asked for a receipt \"for the municipal budget.\" Line item: MORALE. Forty years, I've never been a line item. I feel important.",
  4: "The pigeon union says my balloons are a \"low-flying hazard.\" I've been negotiating. We settled on one balloon per pigeon per day. They can't hold a balloon. They just like being offered one.",
  5: "Tomorrow's the parade! Biggest day of the year for balloons. Also a groundbreaking. Biggest day of the year for... holes, I guess. I don't like a hole. You can't sell a hole.",
  6: "Lumen wants five hundred balloons for the groundbreaking. Silver. With the logo. I said I only do red. They offered double. I said I only do red. I don't know where this spine came from.",
  7: "I let one go this morning. Just to see. It went up. Up's still there. Good. Down's been weird.",
  8: "Sold four hundred balloons at the parade! I kept one. I'm holding it. I never get to hold one. ...Oh, it pulls! It's nice! It wants to go somewhere!",
};
// ---- Peggy's snack cart
const PEGGY = {
  0: "Morning, hon! The ducks usually line up first thing. This morning? Nobody. I've got forty bread rolls and no ducks. You want a bread roll? You want forty?",
  1: "Gnomes came through on their way north. Bought every cookie I had. Called them \"strike snacks.\" Tipped in buttons. I've got a jar of buttons now. I'm rich in a very specific way.",
  2: "The geese made me Royal Purveyor. They pay in coins out of the fountain, so I'm being paid in other people's wishes, hon. I've got eleven wishes for a pony in my apron. I don't know what to do with them.",
  3: "City folks again! A raccoon paid for a hot dog with the receipt for a hot dog. I took it. He seemed very sure of himself.",
  4: "Pigeons from the union came by for dues money. I said I'm not in the union. They said everyone's in the union eventually. I gave them a pretzel. Now I'm in the union.",
  5: "Parade tomorrow! And they're digging up the park the same day? No. You don't dig up a park. Who digs up a park? ...Hot dog? On the house. I'm upset.",
  6: "A man from Lumen tried to buy my cart. Said it would \"fit the new aesthetic.\" I said the new aesthetic can buy a pretzel like everybody else.",
  7: "My cart used to hum along with the ground. Now it's just me humming. I don't know the words. I don't think there were words.",
  8: "Sold out of everything at the parade except this one cookie, and the cookie's for you. ...It's in the shop. It's free in spirit. It's two coins in practice.",
};
// ---- Agnes, chess against a pigeon
const AGNES = {
  0: ["Shh. I'm in a game. Move forty-one. He's very good.", "(The pigeon pecks a bishop across the board. It's... actually a strong move.)",
    "I've played him every morning since March. He's up two hundred and six games to nine. I don't mind. I like being humbled by a bird. Keeps me honest."],
  1: "He castled. Pigeons can't castle. I looked it up. He did it anyway. I let it stand. Who am I to tell a pigeon what he can't do.",
  2: "A goose declared the board \"Crown property.\" The pigeon just looked at him. For a long time. The goose apologized and left. I've never seen a pigeon win an argument by looking. I'm learning so much.",
  3: "He beat me in four moves today. Four. I've played sixty years. He's played six months. And he's a pigeon. ...It's a good feeling, being bad at something. Keeps you young.",
  4: "He joined the union. Fifteen-minute break every ninety minutes now. He uses it to plan my next move. Before I've made it.",
  5: "We're not playing today. He just stares at the ground. Pigeons feel the ground through their feet, you know. I asked what it's saying. He moved a pawn. One square. Very carefully.",
  7: "He resigned this morning. Knocked over his own king. He's never resigned. ...I don't think it was about the game.",
  8: "Day after the parade. We're playing anyway. He's letting me win. I can tell. I'm letting him let me. That's what friends do.",
};
// ---- Hazel's Aunt Rosemary (squirrel) by the Old Oak
const ROSEMARY = {
  0: function* (g) {
    if (g.inParty('hazel')) {
      yield g.say('Rosemary', ["Hazel! You got Steven back! ...Oh, she's not listening. She's showing Steven to a leaf.",
        "Turtle. Keep her fed. She forgets to eat when there's an emergency. There's always an emergency."]);
      return;
    }
    yield g.say('Rosemary', ["I'm Rosemary. Hazel's aunt. You've seen her? Loud, fast, names everything?",
      "She lost Steven. Her reserve acorn. To PIGEONS. She's been holding a press conference about it since five. Nobody's come.",
      "In my day you didn't name acorns. You named ONE acorn. Mine was called \"Winter.\" We didn't joke around."]);
  },
  1: "Hazel! Going north with the turtle? Good. A squirrel should see the world. Not too much of it. Just the parts with trees.",
  2: "The geese wanted my oak declared a Royal Forest. I told them it was a royal forest when their great-great-grandmothers were eggs. They left. Geese respect seniority.",
  3: "Hazel. The CITY. I hear there's a hamster down there who saw the duck. Hamsters don't even bury things. They keep everything in their cheeks. Like animals.",
  5: "The oak's been shaking at night. Not wind. From the bottom. I sleep at the top. I've started sleeping in the middle.",
  7: "The oak's so quiet. I've lived in it since I was a kit. It's never been this quiet. ...Hazel, you listen to the turtle. Turtle, bring them all home.",
  8: function* (g) {
    yield g.say('Rosemary', ["There's a sprout. By the roots. I heard Hazel planted it. I heard it's STEVEN.",
      "My niece planted her reserve acorn. In my day we ATE the reserve. ...I'm so proud I could bury something."]);
    if (g.inParty('hazel')) yield g.say('Hazel', "He's going to be an OAK, Aunt Rosemary. Steven's going to be an OAK.");
  },
};
// ---- Burt, the frog next door (Quack is she/her)
const BURT = {
  0: function* (g) {
    if (!g.flag('ch1.started')) {
      yield g.say('Burt', ["She's not here, Shelly. Didn't come home last night.",
        "I'd look, but I'm a frog. My range is about this big.", "(Burt holds his arms a little apart.)"]);
      return;
    }
    yield g.say('Burt', "Any word on Quack? ...No. Didn't think so. I sat on her side of the log for a while. It didn't help. Nice log, though.");
  },
  1: "Pond's too quiet in the mornings. I've started saying \"good morning\" to myself at 6:15. I'm not very convincing.",
  2: "The geese declared the pond Royal Water. I've been demoted to Royal Damp. I live in a log. I've always been damp. It's just paperwork now.",
  3: ["Going to the city, Shelly? I went once. 1994. Got as far as the storm drain, had a lovely chat with a rat, came home.",
    "That's the trip. I still talk about it. ...I'm talking about it now. Bring a sweater."],
  5: ["Somebody saw a white duck near that construction site. I'd go look. But.", "(He holds his arms a little apart.)", "Range."],
  6: function* (g) {
    if (!g.flag('park.folk.burtQuack') && g.inParty('quack')) {
      g.set('park.folk.burtQuack');
      yield g.say('Burt', ["QUACK.", "...You came back.", "...Good morning. It's not morning. I don't care. Good morning."]);
      yield g.say('Quack', '...Good morning, Burt.');
      return;
    }
    yield g.say('Burt', "Tomorrow. 6:15. I'm practicing my \"good morning.\" Frogs only get the one.");
  },
  7: "Ground's quiet, Shelly. Pond's quiet. Even the mud's holding still. Whatever you're doing down there, do it slow. You're good at slow.",
  8: "Good morning, Shelly. ...Just practicing. I'm going to say it every day now. Whether anyone says it back or not. ...They do, though. They do.",
};
// ---- Reggie the angler (north shore; the dock belongs to the story)
const REGGIE = {
  0: ["Fishing. Not catching. Fishing. There's a difference, and the difference is the whole point.",
    "Pond's been strange all week. Little rings on the water. No wind. Like something's tapping the bottom from underneath."],
  1: "Caught a boot. Rubber, size nine. Last week I caught the left one. At this rate the pond's going to dress me by spring. I'm hoping for a hat.",
  2: "Got my fishing license from a goose. Costs one fish. I haven't caught a fish in eleven years. I'm an outlaw now. Feels good. Feels young.",
  3: "Caught a fish! First in eleven years! ...It was wearing a tiny crown. I threw it back. Didn't want to start anything.",
  4: "The pigeon union wants me to declare my worms. As \"undocumented labor.\" I said they're worms. They said that's what management always says.",
  5: "Line went straight down this morning. Not to the bottom. Past it. Reeled in a root. Glowing a little. Threw it back. I'm not ready for that. Nobody's ready for that.",
  7: "No rings on the water. No tapping. Pond's flat as a plate. Even the fish are holding still. I stopped casting. Felt rude.",
  8: "Caught nothing all morning. Best morning of my life. Pond's back. You can feel it. Hums under your feet like a cat.",
};
const SAFFRON = {
  0: ["Shh. Grounding. You put your palms flat on the earth and feel its energy.",
    "...Lately the earth's energy is... humming? Like a fridge? Nine days now. I'm a little scared, honestly. Namaste."],
  1: "Today's practice is Downward Gnome. You hold a picket sign over your head for six hours. In solidarity. My arms are now also on strike.",
  2: "The geese said Downward Dog is \"illegal canine imagery.\" So now it's Downward Goose. It's mostly hissing. Very freeing.",
  3: "I've been listening to the ground all week. It says the same thing over and over. I thought it was \"om.\" ...It's not \"om.\"",
  5: "Three hours of Tree Pose. In solidarity with the trees. They're scared. They can't run. So I'm not running either. That's the pose.",
  7: "Total silence today. No hum. Savasana is supposed to feel like this. It doesn't. It feels like a waiting room.",
  8: "Today's class: lie on the grass and feel it NOT hum. That's it. That's the whole class. Forty coins.",
};
const ROWAN = {
  0: ["(He's playing the same three chords. They sound like a park.)",
    "Sorry. It's the only song I've got today. The ground's humming in B-flat. Everything I play comes out in B-flat. I tried C. It argued."],
  1: "It's a protest song. \"Gnomes on the picket line, gnomes in the rain...\" The gnomes asked for royalties. In buttons. I respect it.",
  2: "\"God Save the Goose.\" ...They make me play it every hour. I made it up on the spot. Now it's the anthem. I'm the national composer. I don't get paid.",
  3: "New one. \"Raccoon, raccoon, don't tax my tune.\" It's not done. The raccoons already sent an invoice for it.",
  5: "\"Tomorrow they'll dig where the old oak grows...\" ...Sorry. Don't know why I wrote that. The ground keeps handing me minor keys.",
  7: "Can't play today. The hum stopped and now nothing's in tune with anything. Six strings and nothing to agree with.",
  8: ["\"Oh Bellwether, oh Bellwether, you hummed and we finally heard...\"", "I finished it. It's got a last verse now. It had to wait for the ending."],
};
// ---- Odile the painter + her painting (the easel is examinable too)
const ODILE = {
  0: ["Three years I've painted this pond every morning. Same pond. Same light. Same duck.",
    "...No duck today. I don't know how to paint it without her. I left a little white space where she goes. It looks like a hole. It IS a hole."],
  1: "I painted the north fence. There's a little gnome in every picket. I didn't put them there. They just... appeared. In the painting. I'm choosing not to think about it.",
  2: "The geese commissioned a royal portrait. Gerald posed for four hours. He has a \"good side.\" It's the same as his other side. I didn't tell him.",
  3: "Look at the ripples. They come from the middle. From under. Out in rings. Like the pond is saying one word, very slowly.",
  5: "I painted the oak this morning and the roots came out red. I don't own red. I checked the tube. It's green. The painting's red.",
  6: "Lumen bought one of my ponds for their lobby. They asked me to paint out the reeds. \"Visual clutter.\" I said no. The reeds are the point. They can have the clutter or nothing.",
  7: "Everything's so still I painted it in one stroke. One color. Gray. The saddest painting I've ever made. Also the best. I hate that.",
  8: function* (g) {
    yield g.say(null, '(The canvas shows the pond, the reeds, and a white duck with blue wingtips, right where she belongs.)');
    yield g.say('Odile', "I didn't even have to look. I know where she goes.");
  },
};
const PAINTING = {
  0: '(Oil on canvas: the pond at dawn. In the middle, a small, careful white space shaped like a duck. Nothing is in it.)',
  2: '(Oil on canvas: the pond, now with a goose in a sash in the foreground, painted with visible reluctance.)',
  3: '(Oil on canvas: the pond, covered in slow rings, all spreading out from one spot in the middle.)',
  5: '(Oil on canvas: the Old Oak. The roots are red. The painter swears she never used red.)',
  7: '(Oil on canvas: gray. All of it. One stroke. It is, somehow, very obviously the park.)',
  8: '(Oil on canvas: the pond, the reeds, the log, and a white duck with blue wingtips. Everybody is where they belong.)',
};
// ---- Mildred & Norm, on their bench, about each other
const MILDRED = {
  0: conv(['Mildred', "This is Norm. We've been married fifty-one years. He thinks it's fifty."], ['Norm', 'It is fifty.'],
    ['Mildred', "He's counting from the wedding. I'm counting from when I decided. I decided early."]),
  1: conv(['Mildred', "Norm wants to move to Green Shire. \"Quieter,\" he says. The sprinklers up there write you up for excessive sitting. He'd be in jail by Thursday."],
    ['Norm', "I'd be a political prisoner, Mildred."], ['Mildred', "You'd be a damp one."]),
  2: conv(['Mildred', "Norm saluted a goose. I said, Norm, that's a goose. He said, Mildred, he's wearing a crown, I'm not taking chances."],
    ['Norm', 'And I was right. He knighted me.'], ['Mildred', 'He honked at you.'], ['Norm', "In goose, that's knighting."]),
  3: conv(['Mildred', "I went downtown. Came home with a raccoon tax receipt and a new hat."], ['Norm', "She won't say what the tax was for."], ['Mildred', 'It was for the hat.']),
  5: conv(['Mildred', "Norm says he'll go to the parade tomorrow. He's said that every year for fifty-one years. He's never been."], ['Norm', "I'm pacing myself."]),
  7: conv(['Norm', "Mildred's quiet today. ...That's how I know something's really wrong."], ['Mildred', "I'm listening, Norm. To the ground."],
    ['Norm', '...Is it saying anything about me?'], ['Mildred', 'For once, no.']),
  8: conv(['Mildred', "Norm went to his first parade yesterday. He wore his good shoes."], ['Norm', 'Those are my only shoes, Mildred.'], ['Mildred', "Then they were your good shoes."]),
};
const NORM = {
  0: conv(['Norm', "Mildred talks a lot. I don't mind. It's like having the radio on."], ['Mildred', 'A good station?'], ['Norm', 'Mostly news about me.']),
  1: conv(['Norm', 'Mildred thinks the ground is humming. I told her it was my stomach.'], ['Mildred', 'It was both.'], ['Norm', "...It was both."]),
  2: conv(['Norm', 'Sir Norm, now. Of the Bench. By order of the Crown.'], ['Mildred', 'He wants me to curtsy.'], ['Norm', "She curtsied once. 1974. I still think about it."]),
  3: conv(['Norm', "Gate's open, so Mildred's been going downtown. Every day. She comes back with stories."], ['Mildred', "He listens to every one."], ['Norm', 'I have no choice. We share a bench.']),
  5: conv(['Norm', "They want to dig up the park the same day as the parade. Fifty years on this bench, and now they want the dirt under it."], ['Mildred', "We'll sit on something else."], ['Norm', "We'll sit on THEM, Mildred."]),
  7: conv(['Norm', "Ground's gone quiet. Mildred's gone quiet. I've never heard so much quiet."], ['Mildred', "Hold my hand, Norm."], ['Norm', "...I've been holding it, Mildred. Since the hum stopped."]),
  8: conv(['Norm', 'First parade. Fifty-one years.'], ['Mildred', 'He admits fifty-one!'], ['Norm', "It was a special day, Mildred. I'll give you the one."]),
};
// ---- Anika & Felix, geology students, about each other
const ANIKA = {
  0: conv(['Anika', "We're studying for a geology exam. Felix says the ground's humming because of \"tectonic stress.\""], ['Felix', "It's tectonic stress."], ['Anika', "Felix, it's humming a TUNE."]),
  1: conv(['Anika', 'The gnomes up north are on strike, and Felix crossed the picket line to get a soil sample.'], ['Felix', 'It was very good soil.'],
    ['Anika', 'They chanted at you, Felix.'], ['Felix', '...They had really good rhythm, though.']),
  2: conv(['Anika', "Exam's postponed. The geese sealed the gate and our professor's stuck in the city. We've been studying for nine days. Felix learned ukulele."], ['Felix', "It's a geology ukulele."]),
  3: conv(['Anika', "Felix is writing his thesis on the raccoon government."], ['Felix', 'They live in a drain. Drains are underground. Underground is geology.'], ['Anika', "That's not how geology works."]),
  5: conv(['Anika', "We took a soil sample near the oak. It's WARM. Soil isn't warm. Felix put it in his pocket."], ['Felix', 'For science.'], ['Anika', 'Your pocket is warm now, Felix.'], ['Felix', '...For science.']),
  7: conv(['Anika', 'Felix put his ear to the ground for an hour. Nothing. Not one sound.'], ['Felix', "That's not geology."], ['Anika', "It's a feeling, Felix."], ['Felix', "...Then geology can have feelings. I'm adding a chapter."]),
  8: conv(['Anika', "We both passed! The exam was one question: \"Describe the ground.\""], ['Felix', 'I wrote eleven pages.'], ['Anika', 'I wrote "it\'s okay now."'], ['Felix', 'She got full marks.']),
};
const FELIX = {
  0: conv(['Felix', 'Anika thinks the ground is \"sad.\" That is not a geologic term.'], ['Anika', 'It should be.']),
  1: conv(['Felix', "The sprinklers in Green Shire are spraying in perfect hexagons. Anika says that's a \"cry for help.\""], ['Anika', "It's a cry for help, Felix."], ['Felix', "It's a sprinkler, Anika."]),
  2: conv(['Felix', 'A goose asked for my student ID. I showed it. He kept it.'], ['Anika', 'He laminated it.'], ['Felix', 'It looks really good laminated, actually.']),
  3: conv(['Felix', 'The raccoons granted me an interview. Tuesday. In a storm drain.'], ['Anika', 'Felix.'], ['Felix', "It's FIELD WORK, Anika."],
    ['Anika', "It's a DRAIN, Felix."], ['Felix', 'A drain is just a field that went underground to think.']),
  5: conv(['Felix', "My pocket is still warm. I think the soil is... alive? Is that geology?"], ['Anika', "That's biology, Felix."], ['Felix', "Ugh. Biology."]),
  7: conv(['Felix', "I don't like the quiet. Rocks are quiet. The ground's not supposed to be a rock."], ['Anika', "...That's the smartest thing you've ever said."]),
  8: conv(['Felix', 'Eleven pages. Anika wrote four words. Same grade.'], ['Anika', "It's not about how much you write, Felix."], ['Felix', "In geology it's ALWAYS about how much. It's LAYERS, Anika."]),
};
// ---- the centre lawn: a picnic, a kite, frisbee
const CORALIE = {
  0: "Family picnic! We brought sandwiches. The ants came. Then the ants LEFT. Ants don't leave a picnic. Something's off with the ground today, I'm telling you.",
  1: "We tried a picnic up in Green Shire. The sprinklers came on mid-sandwich and cited us for \"unpermitted lunch.\" Pepper kept eating. She says it's soup now.",
  2: "The geese inspected our sandwiches. Took the crusts as \"tribute.\" Pepper was thrilled. She's been trying to get rid of crusts her whole life.",
  3: "Pepper wants our next picnic on the roof of the bus station. With the pigeons. I said \"we'll see.\" She said \"we'll see\" means no. She's six. She's not wrong. I need a new phrase.",
  5: "Last picnic before the big dig, they say. I don't believe it. I packed an extra sandwich, out of spite.",
  7: "Even the ants are quiet today. They came, they sat with us, and they didn't take anything. That's somehow worse.",
  8: "Leftover parade picnic! Pepper made the sandwiches. They are mostly jam. Some of them are entirely jam. That's a jam sandwich without the sandwich. It's fine.",
};
const PEPPER = {
  0: "I'm going to eat this whole sandwich in one bite. Watch. ...(It's not going well. She's fully committed, though. You have to respect it.)",
  1: "I'm practicing the one-bite sandwich on crackers. Mom says crackers don't count. Mom keeps making up new rules right when I'm winning.",
  2: "A goose took my crusts! Now my sandwich is SMALLER! I'm so close to one bite! Long live the King!",
  3: "I DID IT! ONE BITE! ...Mom cut the sandwich down to the size of a stamp first. It still counts. I asked Rock. Rock says it counts.",
  5: function* (g) {
    yield g.say('Pepper', "If they dig up the park, where do the ants go? Mom says \"somewhere nice.\" She said that about the hamster that escaped from the school, too. I think she just says it.");
    if (g.inParty('pip')) yield g.say('Pip', "(quietly) It IS somewhere nice, kid. It's got vents.");
  },
  8: "I made a parade sandwich! It was so big it needed its own float! I'm going to eat it in one bite. Today. I'm in a good place now.",
};
const WREN = {
  0: ["My kite's stuck in that tree. This is my backup kite. I have five. They all end up in a tree.",
    "Mom says lost kites go somewhere. All of them, together. I hope they're having fun down there."],
  1: "The gnomes borrowed my kite for the strike. They flew it over Green Shire with WE WANT DENTAL on it. It came back with a thank-you note. And a toothbrush.",
  2: "The geese said kites are \"airspace violations.\" I said it's a kite. They said that's what an airspace violation would say.",
  3: "My kite got stuck AGAIN. That tree has four of mine now. It's not a tree anymore. It's a collector.",
  5: "My kite keeps pulling toward the oak. Not with the wind. Against it. Like it wants to go look.",
  7: "Mom says lost kites go to the same place. Under somewhere. I hope it's not lonely down there. I hope they have each other.",
  8: ["A turtle came up out of the GROUND with an armful of old kites! Kites from forever ago!", "One of them is MINE! From when I was five! It was waiting the whole time!"],
};
const TESS = {
  0: "Frisbee! Amos, catch! ...ADMIRAL, NOT YOU! He doesn't catch them. He just eats them. We're on frisbee nine.",
  1: "Admiral got a citation from the Green Shire HOA for barking \"outside approved hours.\" He's never been to Green Shire. Apparently his bark has. It's a big bark.",
  2: "A goose confiscated our frisbee. He's using it as a royal plate. I'd be mad, but honestly it really suits him.",
  3: "We got the frisbee back! The goose left a note: \"sorry about the plate.\" It's in goose. Amos translated. Amos doesn't speak goose. Amos just guesses really confidently.",
  5: "We're throwing the frisbee over the parade tomorrow! Admiral's going to catch it in the middle! He's never caught one! Tomorrow's the day! I can feel it!",
  8: "ADMIRAL CAUGHT IT. In front of the WHOLE PARADE. Then he ate it. But he CAUGHT it first.",
};
const AMOS = {
  0: "(He's doing play-by-play into a juice box.) Tess winds up... she throws... and the frisbee is in a tree, folks. Admiral is looking at the tree. The tree is looking at Admiral. Back to you, Amos. Thanks, Amos.",
  1: "Breaking news, folks: the gnomes up north are on strike. Tess says that's not sports. They're walking in a circle holding signs. That's laps. That's a relay. I'm covering it.",
  2: "I can speak goose now. Mostly I just say \"HONK\" in different voices. It's going great. One of them bowed at me.",
  3: "The goose note says \"sorry about the plate.\" I think. It might say \"I am the plate.\" Goose is hard.",
  5: "Admiral's been training all night. He's in the zone. He's eaten six practice frisbees. He's so ready.",
  8: "Tess is still crying about it. Admiral is still eating the frisbee. I'm still screaming. Best parade ever.",
};
const ADMIRAL = {
  0: "Woof! (Admiral is holding most of a frisbee. He is proud of the part he didn't eat.)",
  5: "Woof! (Admiral is staring at the sky with total focus, waiting for a frisbee that hasn't been thrown yet.)",
  8: "WOOF! (Admiral has a medal made of a frisbee. He has eaten a corner of the medal.)",
};
const MAISIE = {
  0: ["I brought peas for the ducks! Grandma says bread's bad for ducks. Peas are good. Peas are a duck's broccoli.",
    "The white one always comes first. ...She's not here today. The others are eating really slow. Like they're waiting for her."],
  1: "Grandma says peas are good for ducks AND gnomes. I gave a gnome on strike a pea. He put it in the strike fund. It's a very small fund. It's mostly that pea.",
  2: "The geese made a rule: all peas go to the Crown. I gave them one pea. They made it a whole ceremony. With a trumpet. The trumpet was a goose.",
  3: "I'm saving my peas for the white duck. They're in a jar with QUACK written on it. Grandma tried to cook them. I had to put up a sign.",
  5: "Still saving my peas. They're kind of old now. They're more like rocks. She can have the rocks.",
  6: function* (g) {
    if (g.inParty('quack')) {
      yield g.say('Maisie', ["THE WHITE DUCK! She's WITH you!", "Here! Peas! I saved them! They're... very old peas."]);
      yield g.say('Quack', "...Thank you. I'll keep them. For a special day.");
      return;
    }
    yield g.say('Maisie', "I'm still saving my peas.");
  },
  8: "All the ducks came back! I ran out of peas in four minutes! Grandma buys peas in bulk now. The man at the store asked if we have a lot of ducks. She said \"yes\" like it was normal. It IS normal.",
};
// ---- the east lawn soccer game (the geese annex the field during Ch3)
const IKE = {
  0: "We're playing soccer. The ball went in the pond, so we're using a rubber duck. It squeaks when you score. It's WAY better.",
  1: "The rubber duck has a fan club now. It's mostly me. We meet after the game and just squeeze it. That's the whole meeting. Attendance is excellent.",
  2: "The geese took the field. AND the duck. They said it's a \"royal duck\" now. It's a RUBBER duck. It's not even a real duck. Don't tell them.",
  3: "We got the field back! And the duck! The duck has a little crown on now. It squeaks in a royal way.",
  5: "Last game before the parade. Score's a hundred and four to... also a hundred and four. Nobody's keeping track. The duck is keeping track. The duck knows.",
  8: "We retired the duck. It rode in the parade on Tucker's cardboard turtle, squeaking at every corner. It gave us everything. Now it gets to just be a duck.",
};
const JUNO = {
  0: "I'm goalie. I've let in forty goals. The duck is very slippery. It squeaks right before it goes in, like it's sorry.",
  1: "Forty-one goals let in. My coach says I'm \"consistent.\" I don't have a coach. I say it to myself in the mirror. It helps.",
  3: "I saved one! ONE! The duck squeaked at me. I think it was proud. I think it was proud of ME.",
  5: "Last game before the parade. A hundred and four goals let in, but I TOUCHED three of them. Touching is the first step to saving. I read that somewhere. I wrote it somewhere.",
  8: "I was goalie for the parade! There was no goal. I just stood there. Defending the parade. Nothing got past me. Nothing tried. I'm still standing here. Out of habit.",
};
const RUDY = {
  0: "Score is forty to zero. Nobody knows who's winning. We stopped having teams in the first half.",
  1: "I made a scoreboard out of a pizza box. ME: 40. EVERYONE: 0. Ike says I can't be my own team. I'm my own team AND the ref. I'm very fair to me.",
  3: "We have teams again. It's me versus everyone. I'm winning. I'm the only one who thinks so.",
  5: "Last game before the parade. I'm not keeping score. ...I'm keeping score in my head. In my head, I'm losing. That has never happened in my head before.",
  8: "Final standings: me, first. Everybody else, also first. I did the math four times. It's the most confusing trophy I've ever won.",
};
// ---- more folk
const KWAME = {
  0: "Morning! My running watch says I'm in the middle of the pond. GPS has been weird all week. It says the whole park is moving. Slowly. In and out. Like breathing.",
  1: "GPS says the whole park shifted four inches north overnight. Toward Green Shire. Like it's leaning over to listen to the strike. I logged it as a hill workout.",
  2: "Goose checkpoint on my route. I show them a Royal Jogging Pass I made from a cereal box. It still says FROSTED on it. They salute it. Every lap.",
  3: "Gate's open! I ran downtown. Got lapped by a raccoon carrying a whole pizza. I've never been so motivated in my life.",
  5: "They're closing my route tomorrow for the parade AND a groundbreaking. One of those I'm fine with.",
  7: "GPS says the park stopped moving. Stopped breathing. I keep shaking the watch. Come on. Come on, park.",
  8: "I ran the parade with the Couch to Parade club! We're mostly couch. Yesterday we were a little bit parade.",
};
const LIONEL = {
  0: ["I'm on vacation! I came to see the famous Bellwether fountain. ...That's the fountain? Oh. It's very. It's a fountain.",
    "I've taken ninety pictures of this statue. He's pointing at something. Nobody knows what. I'm going to stand where he's pointing and find out."],
  1: "Day four of my vacation. I've seen the fountain sixty times. I've started giving tours of it. To other tourists. I'm not qualified. They tip anyway. I've made back the flight.",
  2: "I've been trapped in this park since Saturday. The geese won't let anyone out. Honestly? Best vacation I've ever had. I've been knighted twice.",
  3: "Gate's open. I could go home. ...I extended my trip. I'm a regular now. The bench remembers me.",
  5: "I followed the statue's finger. Walked and walked. Ended up at the Old Oak. Stood there an hour. The ground hummed at me. I've never been hummed at. I'm moving here.",
  8: "I MOVED HERE! I have a library card and a favorite bench! I was IN the parade! As a tourist! It was my float! It was just me, taking pictures of everyone else's floats!",
};
const GWEN = {
  0: "Duchess has a show next week. Best In Show. She's never won. She came second to a hedgehog three years running. Some dramatic little man called Spike.",
  1: function* (g) {
    if (g.inParty('spike')) {
      yield g.say('Gwen', "THAT'S HIM. That's the hedgehog. Duchess, don't look at him. (Duchess looks at him.)");
      yield g.say('Spike', "...Second place suits her. It brings out her eyes.");
      return;
    }
    yield g.say('Gwen', "I hear the hedgehog retired. Duchess finally has a chance. She doesn't want it. She wants a rematch.");
  },
  2: "The geese tried to knight Duchess. She declined. She's already a duchess. It would've been a lateral move.",
  3: "Duchess got a ticket downtown for \"excessive poise.\" She's framing it.",
  5: "Duchess won't eat. She keeps lying down with her nose to the ground. Champion dogs don't lie on the ground. Something's wrong, and she's the only one being honest about it.",
  8: "Duchess was in the parade. Best In Parade. They don't give a ribbon for that. I made her one. She's still wearing it like she earned it. She earned it.",
};
const DUCHESS = {
  0: "(Duchess regards you with the cool disinterest of a professionally groomed dog. Then she licks your shell once. Approval.)",
  5: "(Duchess is lying flat with her nose pressed to the grass. She does not care who sees. She's listening.)",
  8: "(Duchess is wearing a homemade ribbon that says BEST IN PARADE. She has never looked more like a duchess.)",
};
const HOTDOG = {
  0: "(A person in a hot dog costume hands you a flyer: FRANK'S FRANKS — DOWNTOWN. Then points at the chained South Gate. Then does a very long shrug, for a hot dog.)",
  1: "(The hot dog is carrying a picket sign: HOT DOGS FOR GNOME DENTAL. It is not a gnome. It is not on strike. It just loves a cause.)",
  2: "(The hot dog has been knighted by the geese. Sir Frank. It bows. Mustard everywhere.)",
  3: "(The gate's open. The hot dog is so happy it does a little dance. Its bun comes loose. It fixes the bun with enormous dignity.)",
  5: "(The hot dog is rehearsing its parade wave. Elbow, elbow, wrist, wrist. It stops and looks at you, silently asking whether the wave says \"hot dog\" or \"dignified sausage.\" You nod. It nods. Both. Both was the goal.)",
  7: "(The hot dog is sitting on the grass with its bun in its hands. Even hot dogs need a minute.)",
  8: "(The hot dog is still in full parade mode from yesterday: tiny flag, extra mustard, a sash borrowed from a goose. It high-fives you. Its hand is a bun.)",
};
// ---- Ignatius: the other original. Has been coming to this pond as long as Shelly's been in it.
const IGNATIUS = {
  0: function* (g) {
    yield g.say('Ignatius', ["Morning, Shelly. You and me. The last two originals at this pond.",
      "Quack didn't come by this morning. She always nods at me on her way past. Nine years of nodding.",
      "This morning I nodded at nobody. Felt foolish. Did it twice."]);
  },
  1: "Green Shire sprinklers writing tickets? In '71 it was the hedges. Park crooked and they'd grow right over your car. No ticket. You just didn't have a car anymore. Simpler times.",
  2: ["A goose king. We had a swan regent in 1958. Lasted one summer. Abdicated for love.",
    "A rowboat. That one, over on the west bank. The S.S. Maybe Tomorrow. Very nice rowboat. I'd have abdicated too."],
  3: "Old Ezekiel's statue? My grandfather said Ezekiel was pointing at the oak. \"Build around THAT,\" he said. So the city built around everything else instead.",
  4: "They want a form to dig, a form to plant, a form to sit. I've sat on this bench since 1961 without a form. Don't tell anyone. I'm an outlaw. A very slow one.",
  5: ["My father said there was an old fountain under this park. From 1893. Buried when they built the new one.",
    "He said if you put your ear to the grass by the statue you could hear it still running. I never could. I've been trying for seventy years."],
  6: ["Lumen... Victor Lumen. I remember a young fellow with a tape measure who sat on this bench and cried, once. Thirty-odd years ago.",
    "Said the park was perfect, and it wouldn't stay that way. I told him nothing does. He didn't like that answer. I didn't either, back then."],
  7: "Quiet. Like the winter of '62, when the pond froze so hard the ducks walked across it in a line. Everyone held their breath till spring. It came, Shelly. It always comes.",
  8: ["Five fountains now, if you count the old one they found. Five fountains.", "And the two of us. Still here. Still the originals."],
};
const RUFUS = {
  0: ["I've been lost in these woods for three hours.", "They're four acres. I can see the path. I can see my car. I'm choosing to stay lost. It's the most relaxed I've been in years."],
  1: "Somebody put a YOU ARE HERE map at the edge of the woods. Very presumptuous. I turned it around. Now it's YOU ARE SOMEWHERE. Much more honest.",
  2: "The geese tried to evict me from the woods. I said I'm lost. They said lost people have to register. I'm a registered lost person now. Very official.",
  3: "I could go downtown now. The gate's open. But then I'd be found. Have you been found lately? It's a lot.",
  5: "The trees are leaning. All of them. Toward the oak. I'm lost, but I know exactly where everything else wants to go.",
  7: "It's so quiet in here I can hear myself being lost. ...I don't like it. I'm going to find the path. Tomorrow.",
  8: "I found the path! It was right there! ...I'm going back in. Being found is too much.",
};
const OSGOOD = {
  0: ["Metal detecting. Forty-one bottle caps, two keys and a wedding ring so far. Gave the ring back. Kept the caps. I trade them to a fella by the pond.",
    "All week the detector's beeped at everything. Grass. Dirt. Nothing. Like the whole park's full of something it doesn't have a word for."],
  1: "Found a little red pointy hat in the hedge. Gnome-sized. A note inside: BACK AFTER DENTAL. I'm keeping it safe for him. Lost things like to be held onto by somebody.",
  2: "The geese made me Royal Treasurer, on account of the caps. I'm in charge of the Crown's bottle caps now. There are nine. I've counted them eleven times.",
  3: "Found a raccoon tax token. They mint their own money now. It's a flattened can. It's worth one (1) trash.",
  5: "Swept the ground by the oak and the needle went all the way over. Then the detector got warm. Then it made a sound that wasn't a beep. I put it down. I'm not picking it back up.",
  7: "It stopped beeping. Not at anything. I keep checking the batteries. The batteries are fine. Everything's fine. Nothing's beeping.",
  8: "Dug up a little brass plate this morning: BELLWETHER PUBLIC FOUNTAIN, 1893. Giving it to the city. Some things are better found than kept.",
};
const PERPETUA = {
  3: "I'm throwing coins in the fountain. I wished the park would be okay. Then I wished I'd wished bigger. Then I ran out of coins.",
  4: "Somebody told me a turtle fishes all the wishes out of this fountain and spends them on snacks. ...Good. Wishes should go somewhere useful.",
  5: "I wished they wouldn't dig. I threw in a whole handful. The fountain made a sound like it was swallowing them very carefully.",
  7: "I tried to throw a coin in and the water was so still it just sat there on top. Like the fountain wasn't taking wishes today.",
  8: "I wished for exactly this. I didn't know it was THIS until it happened. Best coin I ever spent.",
};
const SNAIL = {
  0: '(A snail is crossing the path. It started this morning. It will be done by Thursday. You step around it respectfully.)',
  3: '(The snail is still crossing the path. It has made real progress. You can tell, because it is visibly prouder.)',
  8: '(The snail has made it to the other side. It looks back at the path. It has never been so proud of anything.)',
};
// ---- Hollis, cloud critic (the open lawn west of the statue). Reviews the sky; the sky is the plot.
const HOLLIS = {
  0: ["(He's lying on a blanket, flat on his back, writing in a little notebook.)",
    "Cloud critic. Somebody has to. That one's trying to be a rabbit. We've all seen a rabbit. Two stars.",
    "That one's just a cloud. No concept. Honest, though. Three and a half."],
  1: "Green Shire's sprinklers made a cloud yesterday. Artificial. Hexagonal. No soul. It drifted over the picket line and rained on a sign until DENTAL said DENIAL. One star. I'm writing a letter.",
  2: "A goose asked me to review a cloud shaped like the King. It was not shaped like the King. I gave it five stars. I've compromised my integrity, but I've kept my ankles.",
  3: "The city sends its clouds over now. Gray, in a hurry, no eye contact. One looked like a raccoon carrying a smaller raccoon. Four stars. Strong narrative.",
  4: "There's a cloud over City Hall that hasn't moved in three days. It's waiting for a stamp. I gave it two stars and a pamphlet about Form 27B/6.",
  5: "Every cloud today looks like a shovel. I don't make the clouds. I just review them. ...Zero stars, all of them. I'm sorry, sky. You know I don't enjoy this.",
  6: "The Lumen tower has its own clouds now. Square ones. A man in a suit asked me to review them. I said those aren't clouds, they're a logo that got lost.",
  7: "No clouds today. Not one. Just blue, standing there, waiting for notes. I have none. First time in my career.",
  8: ["That one. Over the oak. Look. It's a duck. White. Blue at the tips of the wings.",
    "...Five stars. I've never given five stars. I need to lie down. I'm already lying down. I need to lie down more."],
};
// ---- a mole (north-east of the fountain ring; non-solid). The only one who's been down there.
const MOLE = {
  0: "(A mole pokes its head out of the lawn. It lives closer to the hum than anybody. It has the face of someone whose upstairs neighbors have been moving furniture for a week. It goes back under.)",
  2: "(The mole surfaces wearing a tiny paper crown. The geese have made it Royal Undersecretary. It did not want to be an undersecretary. It wanted to be left alone. Under.)",
  5: "(The mole surfaces, looks south-west toward the construction site for a long moment, then pulls the hole shut over itself like a blanket.)",
  7: "(The mole is up, which moles never are. The tunnels have gone too quiet to sleep in. It sits next to its hole like someone locked out of their own house.)",
  8: "(The mole pops up wearing a tiny hard hat it found somewhere. It nods at you, one digger to another, and goes back to work. The work is mostly napping.)",
};
// ---- a parrot (east lawn, by the woods): an escaped pet that repeats whatever the park has been shouting
const PARROT = {
  0: ["(A green parrot. Nobody knows whose. It has been living in the park since spring, picking things up.)",
    '"HAPPY TUESDAY!" (It pauses, like it\'s been here before.) "IT\'S WEDNESDAY!"'],
  1: '"HONK IF YOU SUPPORT DENTAL! HONK IF YOU SUPPORT DENTAL!" (The parrot has clearly been up to the picket line. It has opinions on dental now.)',
  2: '"LONG LIVE THE GOOSE!" (It looks left. It looks right. Then, in a whisper:) "...is he gone?"',
  3: '"TRASH TAX! TRASH TAX! RECEIPT, PLEASE!" (A raccoon must have come through. The parrot sounds like it paid.)',
  4: '"IN TRIPLICATE! NEXT WINDOW! IN TRIPLICATE!" (The parrot has been to City Hall. It looks tired in a way birds usually don\'t.)',
  5: '"BREAKING GROUND! BREAKING GROUND!" (Then, much quieter, in a voice that isn\'t anybody\'s:) "...ow."',
  6: '"SYNERGY! CIRCLE BACK! LEVERAGE!" (The parrot shudders, fluffs every feather it has, and eats a seed to get the taste out.)',
  7: '(The parrot is silent. Nobody in the park has said a word all evening, so it has nothing to repeat. It watches your mouth, hopefully.)',
  8: '"GOOD MORNING! GOOD MORNING! GOOD MORNING!" (It\'s the afternoon. The parrot does not care. Neither does anybody else.)',
};
// ---- a sheet of homework, blowing around the east lawn (Anika & Felix's class)
const HOMEWORK = {
  0: '(A sheet of homework, tumbling across the grass. GEOLOGY 101, Q4: "Why might the ground make a sound?" Answer: "tectonic stress." Crossed out, in different handwriting: "it\'s SAD, Felix.")',
  2: '(The homework has been stamped APPROVED BY THE CROWN. A goose has graded it. It got a honk out of ten.)',
  5: '(The homework. Under Q4, in a third handwriting nobody in the class will own up to, very small: "ow.")',
  8: '(The homework, graded. Q4: "it\'s okay now." Full marks. In red pen: "See me. In a good way.")',
};
// ---- a teddy bear on sentry duty (south-east lawn)
const TEDDY = {
  0: ['(A teddy bear, propped up facing the path. A tag on its paw: PLEASE WATCH THE PARK WHILE I\'M AT SCHOOL. — T.)', '(It is doing an excellent job. Nothing has gotten past it.)'],
  2: '(The teddy bear has been issued a tiny royal sash: WARDEN OF THE SOUTH LAWN. It has not left its post once. The geese respect that in a bear.)',
  5: '(The teddy bear has tipped forward, face to the grass. Someone propped it back up. It has tipped forward again. It\'s listening.)',
  7: '(The teddy bear is still at its post. It looks exhausted. It\'s been a very long shift for something made of fluff.)',
  8: ['(The tag has a new line, in crayon: THANK YOU FOR WATCHING THE PARK. YOU CAN COME HOME NOW. — TUCKER)', '(The bear hasn\'t moved. It watched the whole parade from here. It seems satisfied.)'],
};
// ---- an earthworm by the flamingo, west of the Old Oak
const EARTHWORM = {
  0: '(An earthworm surfaces. It has been living right on top of the hum for a week, like an apartment over a nightclub. It would like to speak to whoever manages the ground.)',
  7: '(The earthworm surfaces. It got the quiet it asked for. It looks deeply uncomfortable about it.)',
  8: '(The earthworm is stretched out in the sun, completely relaxed, like a very small noodle on vacation.)',
};
// ---- the lawn flamingo that fled Green Shire (examinable prop, west of the Old Oak)
const FLAMINGO = {
  0: ['A plastic lawn flamingo, standing alone by the edge of the woods. A tag on its leg: PROPERTY OF 14 GREEN SHIRE LANE.',
    'Nobody saw it arrive. It has the look of something that walked a long way to stand somewhere nobody mows.'],
  1: ['The flamingo. A notice has been stapled to its leg: HOA VIOLATION #4471 — UNAPPROVED ORNAMENT, UNAPPROVED PINK.', 'It has been served. It is not going back.'],
  2: 'The flamingo has been granted royal asylum. A goose has tied a tiny sash on it. Technically it is a bird. The Crown has decided that counts.',
  3: 'The flamingo. Somebody from downtown has tucked a pamphlet under its foot: KNOW YOUR RIGHTS AS A LAWN ORNAMENT.',
  5: "The flamingo is leaning toward the Old Oak, very slightly. It's plastic. It shouldn't be able to do that. Nobody has touched it.",
  8: ['The flamingo. A letter is tucked under its foot, on HOA letterhead: "ALL IS FORGIVEN. YOU MAY RETURN TO YOUR LAWN."', 'The flamingo has not moved. It lives here now.'],
};

// ============================================================ build
let hookAdded = false;
export function build(m) {
  const K = ctx(m);
  anchors(K);        // props NPCs stand next to (cart, balloons, easel, mats...)
  folk(K);           // townsfolk
  critters(K);       // animals
  clusters(K);       // hand-placed decor
  forests(K);        // fill the dark-green woods with trees
  shadeTrees(K);     // shade trees along the main path
  pathEdges(K);      // tufts / pebbles / flowers along the paths
  scatter(K);        // seeded small decor everywhere else
  examinables(K);
  // One Mr. Pell: if the side quest "Bread" (sidequests.js) adds its own Pell + pigeon, move them to the
  // bench here and add the stage chatter instead of keeping a second Pell. Runs after every other hook.
  if (!hookAdded) { hookAdded = true; (MAP_HOOKS.park ||= []).push(adoptSidequestPell); }
}

// ============================================================ anchor props for the townsfolk
function anchors(K) {
  const { m } = K;
  K.cart = K.solid('tent', 52, 28, { color: '#f2a040' }, [1, 2, 1, 1]) || K.solid('cart', 52, 28, {});
  K.solid('cooler', 50, 28, { color: '#e84a52' }, [1, 1, 1, 1]);
  K.balloons = P(m, 'balloons', 62, 35, {}); if (K.balloons) K.markProp(K.balloons);
  K.easel = P(m, 'sign', 24, 26, { color: '#8a6a4a', face: '#9ad0e8' }); if (K.easel) K.markProp(K.easel);
  K.deco('rug', 53, 39, { w: 2, h: 1, color: '#6a4aa8', dx: -16, dy: -12 });
  K.deco('picnicblanket', 47, 42, { color: '#4a8ae8' });
  K.deco('picnicblanket', 31, 53, {});
  K.solid('cooler', 33, 53, { color: '#5ab08a' }, [0, 0, 0, 0]);
  K.reggieCooler = K.solid('cooler', 23, 8, { color: '#4a7ae8' }, [0, 0, 0, 0]);
  K.rowboat = K.solid('rowboat', 5, 23, {}, [0, 0, 0, 0]);
  K.kitetree = K.solid('kitetree', 57, 41, { seed: 4 }, [1, 2, 1, 1]);
  // soccer goals (cones)
  for (const [x, y] of [[77, 39], [77, 42], [85, 39], [85, 42]]) { const h = K.solid('cone', x, y, {}, [0, 0, 0, 0]); K.cone ||= h; }
  // Rock (Nugget's), not solid
  K.rock = P(m, 'rock', 88, 34, { size: 0.45, solid: false });
  // the retirees' bench is the existing north-strip bench at (70,4)
}

// ============================================================ townsfolk
function folk(K) {
  const s = (id, x, y, look, dir, name, table, o = {}) => K.npc(id, x, y, { look, dir, talk: talk(name, table), ...o });

  // ---- Mr. Pell + his pigeon, at the bench east of the main path
  K.npc('pf_pell', 46, 33, { look: L.pell, dir: 'left', talk: talk('Mr. Pell', PELL) });
  K.npc('pf_doug', 45, 34, { enemyArt: 'pigeon', dir: 'right', talk: talk('Pigeon', DOUG) });

  // ---- the main path
  s('pf_jo', 40, 28, L.jen, 'down', 'Jo', JO, { wander: 3 });
  s('pf_lance', 36, 39, L.phil, 'right', 'Lance', LANCE);
  s('pf_kwame', 56, 62, L.kwame, 'left', 'Kwame', KWAME, { wander: 3 });
  s('pf_rowan', 37, 24, L.rowan, 'right', 'Rowan', ROWAN);

  // ---- west meadow
  s('pf_pilar', 28, 49, L.marisol, 'right', 'Pilar', PILAR);
  K.npc('pf_noodle', 30, 50, { critter: 'dog_small', dir: 'left', wander: 2, talk: narr(NOODLE) });

  // ---- playground
  s('pf_tucker', 84, 33, L.kidA, 'up', 'Tucker', TUCKER);
  s('pf_bri', 91, 33, L.kidB, 'left', 'Bri', BRI);
  s('pf_nugget', 88, 33, L.kidC, 'down', 'Nugget', NUGGET);
  s('pf_lorna', 92, 34, L.lorna, 'left', 'Lorna', LORNA);
  s('pf_kenzie', 95, 30, L.teen, 'down', 'Kenzie', KENZIE);

  // ---- statue plaza
  K.npc('pf_gaston', 79, 51, { look: L.mime, dir: 'right', talk: narr(GASTON) });
  s('pf_lionel', 85, 52, L.lionel, 'left', 'Lionel', LIONEL);

  // ---- north strip (beyond the creek)
  s('pf_clifford', 60, 5, L.gordon, 'up', 'Clifford', CLIFFORD);
  const mil = s('pf_mildred', 69, 4, L.mildred, 'right', 'Mildred', MILDRED);
  const nor = s('pf_norm', 71, 4, L.norm, 'left', 'Norm', NORM);
  if (mil) mil.x -= 5;
  if (nor) nor.x += 5;

  // ---- north of the fountain: the geology students
  s('pf_anika', 60, 11, L.anika, 'right', 'Anika', ANIKA);
  s('pf_felix', 62, 11, L.felix, 'left', 'Felix', FELIX);

  // ---- around the fountain plaza (outside the ring)
  K.npc('pf_stanley', 63, 35, { look: L.barnaby, dir: 'down', talk: stanleyTalk });
  K.npc('pf_peggy', 54, 28, { look: L.marge, dir: 'down', talk: peggyTalk });
  K.npc('pf_hotdog', 79, 22, { look: L.hotdog, dir: 'left', talk: narr(HOTDOG) });

  // ---- Agnes plays chess against a pigeon at the south-east picnic table
  K.npc('pf_agnes', 58, 54, { look: L.ruth, dir: 'left', talk: talk('Agnes', AGNES), res: true });
  const gam = K.npc('pf_gambit', 55, 54, { enemyArt: 'pigeon', dir: 'right', solid: false, res: true,
    talk: narr({ 0: "Coo. (The pigeon doesn't look up from the board. He's seven moves ahead. Of you, too, probably.)",
      5: '(The pigeon is standing very still, feeling the ground through his feet. He moves one pawn, one square, very gently.)',
      8: "Coo. (He nudges a piece into a slightly worse square. He's letting Agnes win. He wants you to know he's letting her.)" }) });
  if (gam) gam.y += 5;

  // ---- Hazel's aunt, by the Old Oak
  K.npc('pf_rosemary', 15, 48, { critter: 'squirrel', dir: 'left', talk: talk('Rosemary', ROSEMARY) });
  // ---- Burt, the frog next door to Shelly
  K.npc('pf_burt', 18, 33, { critter: 'frog', dir: 'left', talk: talk('Burt', BURT) });

  // ---- the pond
  s('pf_reggie', 21, 8, L.reggie, 'down', 'Reggie', REGGIE);
  s('pf_odile', 25, 26, L.painter, 'left', 'Odile', ODILE);
  s('pf_maisie', 15, 31, L.maisie, 'up', 'Maisie', MAISIE);
  // Ignatius, on his own bench north of the pond
  if (K.solidOK(20, 5, [0, 0, 0, 0]) && hasProp('bench')) K.markProp(K.m.bench(20, 5));
  s('pf_ignatius', 22, 5, L.oldman, 'down', 'Ignatius', IGNATIUS);

  // ---- centre lawn
  s('pf_saffron', 53, 39, L.saffron, 'down', 'Saffron', SAFFRON);
  s('pf_coralie', 46, 41, L.coralie, 'right', 'Coralie', CORALIE);
  s('pf_pepper', 49, 42, L.pepper, 'left', 'Pepper', PEPPER);
  s('pf_wren', 54, 43, L.wren, 'up', 'Wren', WREN);
  const kite = K.npc('pf_kite', 55, 40, { critter: 'kite', dir: 'left', solid: false,
    talk: narr({ 0: "(Wren's backup kite, flying. It looks like it is trying very hard to get away and is also very glad it can't.)",
      7: '(The kite hangs in the air, barely moving. There is no wind. It is staying up out of politeness.)' }) });
  if (kite) kite.y -= 14;

  // ---- west lawn: frisbee
  s('pf_tess', 29, 31, L.tess, 'right', 'Tess', TESS);
  s('pf_amos', 34, 33, L.amos, 'left', 'Amos', AMOS);
  K.npc('pf_admiral', 31, 32, { critter: 'dog_big', dir: 'right', wander: 1, talk: narr(ADMIRAL) });
  K.npc('pf_frisbee', 32, 33, { critter: 'frisbee', dir: 'left', solid: false,
    talk: narr({ 0: '(A frisbee, mid-game. It has bite marks and, for some reason, a little face. It seems to be having the time of its life. You decide not to think about the face.)' }) });

  // ---- east lawn: soccer (the geese annex the field in Ch3)
  const notCh3 = st => !ch3Active(st);
  s('pf_ike', 79, 40, L.ike, 'right', 'Ike', IKE);
  s('pf_juno', 84, 40, L.juno, 'left', 'Juno', JUNO, { when: notCh3 });
  s('pf_rudy', 82, 41, L.rudy, 'left', 'Rudy', RUDY, { when: notCh3 });
  K.npc('pf_ball', 81, 40, { critter: 'rubberduck', dir: 'right', solid: false, when: notCh3,
    talk: narr({ 0: '(The rubber duck currently serving as the soccer ball. It is enormous. Nobody knows where they got a rubber duck this big. It squeaks when you nudge it. It has given everything to this game.)',
      3: '(The rubber duck is wearing a tiny bottle-cap crown now. It squeaks in a royal way.)' }) });

  // ---- the woods, the south lawn, and the fountain once the monarchy is over (stage >= 3, non-solid)
  s('pf_rufus', 10, 56, { hairStyle: 'ponytail', hair: '#5a3a2a', backpack: true, hat: 'sunhat', shirt: '#8aa84a', pants: '#8a6a4a', skin: 'b' }, 'right', 'Rufus', RUFUS, { clear: true });
  s('pf_osgood', 68, 65, { hairStyle: 'short', hair: '#7a6a5a', hat: 'cap', hatColor: '#c85a3a', shirt: '#6a7a4a', pants: '#4a4a3a', beard: 'stache', skin: 'a' }, 'left', 'Osgood', OSGOOD);
  const after3 = st => stage(st) >= 3;
  K.npc('pf_perpetua', 66, 28, { look: { hairStyle: 'curly', hair: '#c84a2a', scarf: '#4a8ae8', shirt: '#e8e0c8', coat: true, skin: 'c' }, dir: 'up', solid: false, res: true, when: after3, talk: talk('Perpetua', PERPETUA) });
  K.npc('pf_pigeon_plaza', 60, 24, { enemyArt: 'pigeon', dir: 'right', solid: false, res: true, when: after3,
    talk: narr({ 3: "(A pigeon is walking slow circles around the fountain. It isn't looking for anything. It's patrolling. Old habits from the monarchy.)",
      8: '(The pigeon has stopped patrolling. It is sitting on the edge of the fountain with its eyes closed, letting the spray land on it. Off duty.)' }) });

  // ---- the open lawn between the koi puddle and the statue: the cloud critic, on a blanket
  K.deco('picnicblanket', 66, 46, { color: '#e8c84a' });
  s('pf_hollis', 66, 46, L.hollis, 'up', 'Hollis', HOLLIS);

  // ---- dog walker #2, north of the statue
  s('pf_gwen', 84, 46, L.gwen, 'right', 'Gwen', GWEN);
  K.npc('pf_duchess', 85, 46, { critter: 'poodle', dir: 'left', talk: narr(DUCHESS) });
}

function* stanleyTalk(g) {
  yield* sayL(g, 'Stanley', pick(g.state, STANLEY));
  if (g.has('park_balloon')) {
    yield g.say('Stanley', "You've already got one. Two balloons and you'd float right off. I've seen it happen. Small turtle, 1997. She waved the whole way up. She was fine. She came down in Green Shire.");
    return;
  }
  const r = yield g.ask('Buy a Red Balloon? (8 coins)', ['Buy one', 'No thanks']);
  if (r !== 0) { yield g.say('Stanley', "That's okay. The balloon understands. The balloon has been through a lot."); return; }
  if ((g.state.coins || 0) < 8) { yield g.say('Stanley', "You're a little short. That's fine. I'm a little short too. Five foot four. Come back with eight."); return; }
  g.coins(-8);
  const ok = yield g.give('park_balloon');
  if (!ok) { g.coins(8); yield g.say('Stanley', "Hands full? Then you're holding enough already. Come back when you've let something go."); return; }
  yield g.say('Stanley', "Tied it to your wrist so it can't leave. It's going to try. Let it try. That's half the fun of a balloon.");
}
function* peggyTalk(g) {
  yield* sayL(g, 'Peggy', pick(g.state, PEGGY));
  yield g.shop('park_snackcart');
}

// ============================================================ critters (one-liners, some stage-aware)
function critters(K) {
  const c = (id, x, y, art, table, o = {}) => K.npc(id, x, y, {
    critter: art, dir: o.dir || ((x + y) & 1 ? 'left' : 'right'), wander: o.wander ?? 0, solid: o.solid ?? true,
    talk: narr(typeof table === 'string' ? { 0: table } : table), ...o,
  });
  // ---- the pond: swimming ducks (static on the water), a duck family on the shore, a turtle, a koi
  c('pf_duck_maisie', 15, 29, 'duck_swim', { 0: "(A duck, paddling in place right in front of Maisie's peas. It eats one pea, very slowly, and looks over at Quack's corner of the pond.)", 6: '(The duck paddles a happy little circle. It knows. Every duck knows.)' }, { water: true });
  c('pf_duck_reggie', 21, 9, 'duck_swim', { 0: "(A duck is floating right where Reggie is trying to cast. Reggie has been trying to cast around it for an hour. They have an understanding.)" }, { water: true, dir: 'left' });
  c('pf_duck_east', 24, 23, 'duck_swim', { 0: "(A mallard drifts by. It looks at you like it wants to say something, then looks at the empty spot by the reeds, and doesn't.)", 2: '(The duck is wearing a tiny paper hat. The geese have made it a "Royal Paddler." It seems tired.)', 8: '(The duck quacks twice. In duck, that\'s "good morning." It\'s 2 PM. Nobody cares. Good morning.)' }, { water: true, dir: 'left' });
  c('pf_duck_west', 7, 24, 'duck_swim', { 0: '(A duck is asleep on the water with its head tucked under its wing. It drifts. It trusts the pond completely.)', 7: '(The duck is awake, looking down into the water, very still.)' }, { water: true, dir: 'right' });
  c('pf_duck_creek', 57, 8, 'duck_swim', { 0: '(A duck, paddling upstream on the creek for no reason at all. Just to see if it can. It can, barely.)' }, { water: true, dir: 'left' });
  c('pf_duck_mom', 23, 28, 'duck', { 0: "(A mother duck, leading her ducklings in a perfect line. She counts them. She counts them again. She counts YOU, just in case.)", 8: '(The mother duck is walking her ducklings in a perfect line, the way they marched in the parade yesterday. They were the best float. They know it.)' }, { dir: 'left' });
  for (const [i, x] of [[1, 24], [2, 25], [3, 26]]) c('pf_duckling' + i, x, 28, 'duckling', { 0: ['(A duckling. It peeps.)', "(It has decided you're part of the line now. You are a turtle. It does not care.)"] }, { dir: 'left', solid: false });
  c('pf_turtle', 10, 20, 'turtle_small', { 0: '(A small turtle, sunning herself at the water\'s edge. A distant cousin. You nod. She nods. Turtles don\'t need more than that.)', 8: '(The small turtle nods at you. Then she nods again. Two nods. From a turtle, that\'s a parade.)' }, { water: true, dir: 'right' });
  c('pf_lilyfrog', 21, 11, 'frog', '(A frog on a lily pad, much too far out to talk to. It ribbits once, slowly, like it\'s closing a meeting.)', { water: true, solid: false, talk: undefined });  // decorative: too far out to talk to
  c('pf_koi', 70, 40, 'koi', { 0: '(There is a koi in the puddle. It is far too big for the puddle. Nobody knows how it got here. It seems happy. As far as it knows, this is the ocean.)', 8: '(The koi does a little flip. Somebody has put a tiny parade flag in the puddle. The koi considers it a nation.)' }, { water: true });

  // ---- squirrels (6) — Hazel's people
  c('pf_squirrel_lawn', 44, 39, 'squirrel', { 0: '(The squirrel is burying an acorn. It sees you. It digs it back up and buries it somewhere you didn\'t see.)', 2: '(The squirrel bows to a passing goose. Then it looks at you and rolls its eyes. Politics.)' }, { wander: 2 });
  c('pf_squirrel_north', 47, 4, 'squirrel', { 0: '(This squirrel has named its acorn. You can tell by the way it holds it. Like a baby. Like a very small, very hard baby.)' }, { wander: 2 });
  c('pf_squirrel_play', 94, 27, 'squirrel', { 0: '(A squirrel chatters at you. In squirrel, that\'s either "hello" or a very detailed complaint about the 2009 acorn harvest.)' }, { wander: 2 });
  c('pf_squirrel_west', 30, 38, 'squirrel', { 0: "(The squirrel is reading one of Ranger Bev's notices about geese in clothing. It looks worried. It is wearing a tiny scarf.)", 3: '(The squirrel has a little bottle-cap medal. It got it from the goose king. It is never taking it off.)' }, { wander: 2 });
  c('pf_squirrel_se', 84, 59, 'squirrel', { 0: '(A squirrel is sitting very still on a root, listening to the ground. When it notices you, it pretends to be looking for an acorn.)', 8: '(The squirrel is doing laps. Just running laps around a tree. Pure joy. No acorns involved.)' }, { wander: 2 });
  c('pf_squirrel_nw', 24, 7, 'squirrel', { 0: '(A squirrel is keeping an eye on Ignatius from a polite distance. They have an arrangement. Neither of them will say what it is.)' }, { wander: 1 });
  c('pf_duck_land', 35, 11, 'duck', { 0: '(A duck waddles toward the dock, stops, waddles back, and stops again. It has forgotten what it came for. It decides it came for this.)' }, { wander: 1 });
  c('pf_squirrel_ranger', 52, 20, 'squirrel', { 0: "(A squirrel is reading the ranger station sign. Its lips are moving. It gets to \"Ranger off duty: also BEV\" and has to sit down for a second.)", 2: '(The squirrel is reading a royal notice. It looks unimpressed. It has seen governments come and go. Mostly go.)' }, { wander: 1 });
  c('pf_cat_s', 74, 67, 'cat', { 0: '(A black cat crosses your path. It stops, reconsiders, and politely crosses back. No hard feelings.)' });
  c('pf_chipmunk', 34, 57, 'chipmunk', { 0: '(A chipmunk with both cheeks completely full. It tries to say hello. It cannot. It nods instead. It is a very full nod.)' }, { wander: 1 });

  // ---- birds
  // plain pigeons (enemy art), NOT in the Crew, and very keen you know it
  const pig = (id, x, y, table) => K.npc(id, x, y, { enemyArt: 'pigeon', dir: (x & 1) ? 'left' : 'right', wander: 1, talk: narr(table) });
  pig('pf_pigeon_bin', 38, 34, { 0: "(A pigeon. Not in the Crew. Just a regular pigeon doing regular pigeon things. It would like you to know it is not in the Crew.)",
    4: '(A pigeon with a tiny union pin. It nods at you, worker to worker.)' });
  pig('pf_pigeon_picnic', 44, 49, { 0: '(A pigeon is guarding a single french fry. It has been guarding it since lunch yesterday. It is not hungry. It is principled.)' });
  pig('pf_pigeon_gate', 48, 60, { 0: "(A pigeon pacing back and forth by the south path, like it's waiting for a bus that stopped coming in 2004.)",
    3: '(The pigeon is gone through the open gate. ...No, it came back. It just wanted to know it could.)' });
  c('pf_crow_cap', 64, 6, 'crow', { 0: "(A crow is holding a bottle cap and won't make eye contact. It knows somebody in this park collects these. It's holding out for a better offer.)" });
  c('pf_crow_sw', 21, 47, 'crow', { 0: '(A crow walks past you with the confidence of someone who owns several parking lots.)', 6: '(The crow is holding a little business card in its beak. It drops it, looks at you, and picks it back up. Not for you.)' });
  c('pf_sparrow_n', 51, 5, 'sparrow', '(A sparrow is eating a crumb bigger than its head. It has cleared its whole afternoon for this.)', { wander: 1 });
  c('pf_sparrow_s', 50, 60, 'sparrow', { 0: '(A sparrow hops twice, looks at you, hops once more. Three hops. That was the whole conversation. It went well.)' }, { wander: 1 });
  c('pf_seagull', 49, 30, 'seagull', { 0: "(A seagull is staring at Peggy's snack cart with the focus of a chess grandmaster. It has been here since dawn. It can wait.)", 8: '(The seagull got a hot dog. Nobody knows how. The seagull will not explain.)' });
  c('pf_owl', 90, 13, 'owl', { 0: "(An owl. It's daytime. It's awake anyway. It looks worried. Owls always look a little worried, but this is more.)", 7: '(The owl is staring at the ground. Owls never look at the ground. It doesn\'t blink.)', 8: '(The owl is asleep. Properly asleep, in the middle of the day, like nothing in the world is wrong. Nothing is.)' }, { clear: true });
  c('pf_hummingbird', 51, 34, 'hummingbird', '(A hummingbird is checking every single flower in the ring, one by one, like a very small inspector.)', { solid: false });
  // ---- butterflies
  c('pf_butterfly_a', 49, 36, 'butterfly_big', '(A butterfly lands on your shell, rests, and leaves. You feel briefly chosen.)', { wander: 2, solid: false });
  c('pf_butterfly_b', 32, 47, 'butterfly_big', '(A butterfly is following Noodle around the meadow. Noodle has not noticed. The butterfly is fine with that.)', { wander: 2, solid: false });
  c('pf_butterfly_c', 81, 19, 'butterfly_big', { 0: '(A butterfly drifts past, very slowly, in no particular direction. It has the whole day.)', 2: '(A butterfly flutters past the goose checkpoint without showing papers. Nobody stops it. Butterflies have diplomatic immunity.)' }, { wander: 2, solid: false });
  // ---- ground critters
  c('pf_rabbit_n', 77, 4, 'rabbit', '(A rabbit freezes, absolutely still, convinced that this makes it invisible. You politely pretend it does.)', { wander: 1 });
  c('pf_rabbit_w', 5, 27, 'rabbit', { 0: '(A rabbit is sitting next to the old rowboat. It looks like it is waiting for a ride. It has been waiting a while.)' }, { wander: 1 });
  c('pf_rabbit_sw', 22, 53, 'rabbit', { 0: '(The rabbit thumps the ground twice with its foot. Then it listens. Then it thumps again. It\'s trying to talk to something.)', 8: '(The rabbit thumps the ground. Something deep down seems to thump back. The rabbit is delighted.)' }, { clear: true, wander: 1 });
  c('pf_cat', 35, 50, 'cat_orange', { 0: '(An orange cat is lying in the sun. It opens one eye, judges you, and closes it. You have been found adequate.)', 7: '(The cat is sitting up, tail wrapped around its feet, staring at the oak. Cats know.)' });
  c('pf_snail', 41, 44, 'snail', SNAIL, { solid: false, dir: 'left' });
  c('pf_fox', 13, 58, 'fox', { 0: "(A fox, in the woods, in the daytime. It sees you and sits down politely, like it's waiting for you to go first.)", 8: '(The fox is wearing a tiny parade hat. It did not ask for the hat. It is keeping the hat.)' }, { clear: true });
  c('pf_possum', 18, 64, 'possum', '(A possum is lying very still. It isn\'t pretending. It\'s just having a lie down. Same, honestly.)', { clear: true });
  c('pf_deer', 92, 60, 'deer', { 0: '(A deer, half-hidden in the thicket. It watches you with enormous, polite eyes. Then it goes back to listening to the ground.)', 8: '(The deer steps out of the thicket into the sunlight, which it never does. It looks around like it\'s seeing the park for the first time.)' }, { clear: true });
  c('pf_beaver', 74, 10, 'beaver', { 0: '(A beaver is looking at the creek with professional interest. It has plans for this creek. It is not ready to share them.)', 2: '(The beaver has been appointed Royal Engineer. It has built the geese a small dam. The geese do not know what it is for. Neither does the beaver. It looks great.)' });
  c('pf_mouse', 22, 66, 'mouse', '(A field mouse, carrying one seed with both hands, very carefully, like it\'s carrying something important across a busy street.)', { clear: true, wander: 1 });
  c('pf_ladybug', 55, 6, 'ladybug', '(A ladybug, climbing a sunflower stalk. It is a very tall stalk. It is a very small bug. It is not discouraged.)', { solid: false });
  // ---- the quiet corners: something to find in every screen
  c('pf_mole', 78, 15, 'mole', MOLE, { solid: false });                       // NE of the fountain ring (non-solid)
  c('pf_parrot', 90, 23, 'parrot', PARROT, { dir: 'left' });                  // east lawn, by the woods
  c('pf_homework', 87, 25, 'homework', HOMEWORK, { solid: false, wander: 1 });
  c('pf_teddy', 79, 61, 'teddy', TEDDY, { dir: 'down' });                     // south-east lawn
  c('pf_earthworm', 5, 42, 'earthworm', EARTHWORM, { solid: false });          // west of the Old Oak
}

// ============================================================ hand-placed decor clusters
function clusters(K) {
  const { m } = K;
  const S = (n, x, y, o, c) => K.solid(n, x, y, o, c);
  const D = (n, x, y, o) => K.deco(n, x, y, o);
  const R = rng(4242);
  const seed = () => 1 + Math.floor(R() * 6);
  const pal = [['#f07a9a', '#f2d24a', '#ffffff'], ['#9a7ae8', '#f2d24a', '#f07a9a'], ['#ffffff', '#f2a040', '#e84a52'], ['#5ac8e8', '#ffffff', '#f07a9a']];
  const bed = (x, y, k) => D('flowers', x, y, { seed: seed(), colors: pal[k % pal.length] });

  // ---- centre lawn: flower ring around a birdbath
  K.birdbath = S('birdbath', 50, 36, {}, [0, 0, 0, 0]);
  [[48, 36], [52, 36], [50, 34], [50, 38], [49, 35], [51, 35], [49, 37], [51, 37]].forEach(([x, y], i) => bed(x, y, i));
  // a few shade trees + bushes on the centre lawn
  S('tree', 47, 29, { size: 1.1, leaf: 'green', seed: 2 }); S('bush', 45, 29, { size: 0.9, seed: 3, flowers: '#f07a9a' });
  S('tree', 54, 33, { size: 1.0, leaf: 'dark', seed: 5 }); S('bush', 52, 32, { size: 0.8, seed: 4 });
  S('tree', 44, 44, { size: 0.9, leaf: 'autumn', seed: 1 });
  S('sunflower', 55, 37, {}, [0, 0, 0, 0]); S('sunflower', 56, 37, {}, [0, 0, 0, 0]);
  D('daisies', 48, 40, { seed: 2 }); D('clover', 51, 41, { seed: 3 }); D('daisies', 52, 30, { seed: 5 });

  // ---- west lawn between pond and main path
  S('tree', 27, 35, { size: 1.15, leaf: 'green', seed: 3 }); S('tree', 24, 33, { size: 0.9, leaf: 'dark', seed: 6 });
  S('bush', 29, 36, { seed: 2, flowers: '#f2d24a' }); S('pine', 33, 27, { size: 1.0 }); S('bush', 35, 27, { size: 0.8, seed: 1 });
  S('stump', 32, 37, {}); D('mushroom', 33, 37, { color: '#e84a52' });
  S('tree', 34, 43, { size: 1.0, leaf: 'pink', seed: 4 }); D('leaves', 33, 43, { color: '#f4a2c2', seed: 2 });
  bed(36, 26, 1); bed(31, 29, 2); D('daisies', 27, 31, { seed: 4 }); D('clover', 33, 37, { seed: 2 });

  // ---- north of the pond (open grass between the treeline and the water)
  for (const [x, y, n, o] of [[12, 5, 'tree', { size: 1.1, leaf: 'dark', seed: 2 }], [15, 4, 'pine', { size: 1.05 }], [17, 6, 'bush', { seed: 5, flowers: '#f07a9a' }],
    [27, 4, 'tree', { size: 1.0, leaf: 'green', seed: 6 }], [30, 6, 'pine', { size: 0.95 }], [33, 4, 'tree', { size: 1.1, leaf: 'pink', seed: 3 }], [25, 6, 'bush', { seed: 2 }]])
    S(n, x, y, o, [1, 1, 1, 1]);
  bed(14, 7, 0); bed(19, 7, 1); bed(26, 8, 2); bed(31, 8, 3); D('daisies', 23, 4, { seed: 3 }); D('clover', 29, 3, { seed: 1 }); D('leaves', 33, 5, { color: '#f4a2c2', seed: 1 });
  // ---- pond: extra reeds and rocks on the open shores, the angler's spot, a puddle
  for (const [x, y] of [[6, 19], [5, 25], [21, 31], [26, 21], [9, 28]]) S('cattails', x, y, { seed: x * 3 + y }, [0, 0, 0, 0]);
  S('rock', 19, 8, { size: 0.7 }, [0, 0, 0, 0]); S('rock', 4, 21, { size: 0.9 }, [0, 0, 0, 0]);
  D('puddle', 27, 29, { size: 0.8 }); D('pebbles', 22, 32, { seed: 3 }); D('flowers', 26, 31, { seed: 4, colors: pal[3] });
  D('flowers', 19, 31, { seed: 7 }); D('daisies', 5, 18, { seed: 1 });

  // ---- north strip: birdhouse, sunflowers along the creek bank, flowers, trees at the back
  K.birdhouse = S('birdhouse', 56, 4, {}, [0, 0, 0, 0]);
  for (const x of [52, 53, 54]) S('sunflower', x, 6, {}, [0, 0, 0, 0]);
  K.sunflowerX = 53;
  for (const [x, y, k] of [[48, 6, 0], [58, 6, 1], [66, 5, 2], [74, 6, 3], [80, 5, 0]]) bed(x, y, k);
  for (const [x, y, n] of [[46, 3, 'pine'], [50, 3, 'tree'], [55, 3, 'bush'], [63, 3, 'tree'], [65, 3, 'pine'], [73, 3, 'tree'], [79, 3, 'tree'], [82, 4, 'bush']])
    S(n, x, y, { size: 0.9 + R() * 0.25, leaf: ['green', 'dark'][Math.floor(R() * 2)], seed: seed() }, [0, 0, 0, 1]);
  D('mushroom', 62, 6, { color: '#f2d24a' }); D('clover', 72, 6, { seed: 4 });
  // east of the north bridge
  for (const [x, y, n] of [[91, 4, 'pine'], [94, 6, 'tree'], [92, 7, 'bush']]) S(n, x, y, { seed: seed() }, [0, 0, 0, 0]);
  D('flowers', 93, 4, { seed: 5 }); D('tuft', 90, 6, {});

  // ---- between the creek and the fountain
  S('tree', 67, 11, { size: 1.0, leaf: 'green', seed: 4 }, [1, 1, 1, 1]); S('bush', 64, 10, { seed: 6 }, [1, 1, 1, 0]);
  S('tree', 76, 10, { size: 0.95, leaf: 'autumn', seed: 2 }, [1, 1, 1, 0]); (K.leafpiles ||= []).push(D('leafpile', 77, 12, {}));
  bed(61, 13, 0); bed(69, 10, 2);

  // ---- ranger station surroundings: Bev's garden bed (west, outside the reserved house rect)
  K.gardenbed = S('gardenbed', 43, 10, { w: 2, seed: 5 }, [0, 0, 0, 0]);
  S('flowerpot', 55, 12, { color: '#f2a040' }, [0, 0, 0, 0]);

  // ---- east of the fountain + the playground
  S('tree', 81, 21, { size: 1.0, leaf: 'green', seed: 1 }, [1, 1, 1, 2]); S('bush', 83, 21, { seed: 2, flowers: '#9a7ae8' }, [1, 1, 1, 2]);
  S('tree', 92, 22, { size: 1.1, leaf: 'dark', seed: 5 }); S('pine', 95, 24, { size: 1.0 });
  bed(78, 20, 1); bed(86, 22, 3); D('daisies', 90, 25, { seed: 6 });
  { const b = P(m, 'bucket', 82, 35, { kind: 'sand' }); if (b) K.markProp(b); } D('chalk', 85, 29, { seed: 3, any: true }); D('skateboard', 93, 29, { any: true });
  S('bicycle', 95, 34, { color: '#4a8ae8' }, [0, 0, 0, 0]);
  S('tree', 95, 37, { size: 1.0, leaf: 'green', seed: 3 }, [1, 1, 0, 1]);

  // ---- east lawn (soccer field edges) and the statue plaza approach
  S('bush', 76, 37, { seed: 1 }, [0, 0, 0, 0]); S('tree', 92, 41, { size: 1.0, leaf: 'green', seed: 6 }, [1, 1, 0, 1]);
  D('clover', 80, 43, { seed: 2 }); D('daisies', 83, 38, { seed: 3 });
  S('tree', 75, 46, { size: 1.0, leaf: 'pink', seed: 2 }, [1, 1, 1, 1]); D('leaves', 76, 47, { color: '#f4a2c2', seed: 3 });
  S('tree', 90, 50, { size: 1.05, leaf: 'dark', seed: 4 }, [1, 1, 1, 1]); S('bush', 91, 53, { seed: 3, flowers: '#f2d24a' }, [1, 1, 1, 1]);

  // ---- south lawn along the lower path (outside the Pigeon pad + gate)
  for (const [x, y, n] of [[49, 58, 'tree'], [53, 59, 'bush'], [57, 58, 'tree'], [74, 59, 'tree'], [77, 54, 'bush'],
    [50, 65, 'tree'], [55, 66, 'pine'], [60, 65, 'tree'], [66, 66, 'bush'], [71, 65, 'tree'], [77, 66, 'pine'], [82, 63, 'tree'], [84, 66, 'bush']])
    S(n, x, y, { size: 0.9 + R() * 0.3, leaf: ['green', 'dark', 'green', 'dark', 'autumn', 'pink'][Math.floor(R() * 6)], seed: seed() });
  for (const [x, y, k] of [[46, 60, 0], [52, 64, 1], [63, 64, 2], [69, 60, 3], [75, 64, 0], [80, 60, 1]]) bed(x, y, k);
  (K.leafpiles ||= []).push(D('leafpile', 58, 66, {})); D('mushroom', 72, 67, { color: '#e84a52' }); D('puddle', 62, 66, { size: 0.7 });

  // ---- west meadow (dog walkers): flowers, a lone tree, the lost mitten
  S('tree', 25, 47, { size: 1.1, leaf: 'green', seed: 5 }); S('bush', 23, 50, { seed: 4 });
  bed(27, 52, 2); bed(34, 47, 3); D('daisies', 29, 54, { seed: 1 }); D('clover', 26, 49, { seed: 5 });
  K.mitten = D('mitten', 32, 49, { color: '#d83a50' });
  // ---- by the Old Oak (outside the hollow entry)
  S('stump', 17, 46, {}); D('mushroom', 18, 46, { color: '#f2d24a' }); D('leaves', 16, 50, { seed: 4 });
  K.stake = S('cone', 18, 49, {}, [0, 0, 0, 0]);
  S('tree', 19, 42, { size: 1.0, leaf: 'dark', seed: 1 }, [1, 1, 1, 1]);
  // ---- the SW woods: a counting stump, and a trail sign at the end of the north-east path
  const first = (n, o, cands) => { for (const [x, y] of cands) { const h = S(n, x, y, o, [0, 0, 0, 0]); if (h) return h; } return null; };
  K.stumpSW = first('stump', {}, [[12, 62], [14, 63], [10, 60], [16, 59]]);
  K.trailSign = first('sign', { color: '#8a6a4a' }, [[85, 12], [85, 11], [85, 13], [84, 14], [83, 14], [84, 9], [85, 10]]);
  // ---- between the toolshed path and the meadow
  D('leafpile', 31, 58, { color: '#e8963a' }); S('stump', 33, 59, {}, [1, 1, 1, 1]); D('mushroom', 30, 57, { color: '#e84a52' });
  // ---- west of the Old Oak, by the treeline: the flamingo that fled Green Shire
  K.flamingo = S('flamingo', 6, 40, {}, [0, 0, 0, 0]);
  D('daisies', 7, 41, { seed: 3 }); D('flowers', 4, 38, { seed: 2, colors: pal[0] }); S('bush', 4, 44, { seed: 5, flowers: '#f07a9a' }, [0, 0, 0, 0]);
  // ---- the cloud critic's lawn (between the koi puddle and the statue)
  bed(62, 44, 1); bed(70, 47, 2); D('daisies', 64, 48, { seed: 4 }); S('bush', 61, 48, { seed: 2, size: 0.85 }, [1, 1, 1, 1]);
  // ---- east lawn by the woods (parrot + homework)
  bed(88, 26, 0); S('stump', 92, 25, {}, [1, 1, 1, 1]); D('mushroom', 93, 25, { color: '#f2d24a' });
  // ---- south-east lawn (the teddy bear's post)
  D('flowers', 80, 62, { seed: 5, colors: pal[2] }); D('clover', 77, 61, { seed: 1 });
}

// ============================================================ the woods: fill the dark-green patches with trees
function forests(K) {
  const R = rng(1891);
  const patches = [
    [3, 3, 10, 18],     // NW, west of the pond
    [79, 8, 97, 20],    // NE woods
    [3, 51, 21, 68],    // SW woods
    [86, 53, 97, 68],   // SE thicket
  ];
  const kinds = R2 => {
    const r = R2();
    if (r < 0.48) return ['tree', { size: 0.85 + R() * 0.45, leaf: R() < 0.55 ? 'dark' : (R() < 0.8 ? 'green' : 'autumn'), seed: 1 + Math.floor(R() * 6) }];
    if (r < 0.8) return ['pine', { size: 0.9 + R() * 0.35 }];
    return ['bush', { size: 0.8 + R() * 0.5, seed: 1 + Math.floor(R() * 6) }];
  };
  for (const [x0, y0, x1, y1] of patches) {
    for (let y = y0; y <= y1; y += 2) {
      const off = ((y - y0) / 2) & 1 ? 1 : 0;
      for (let x = x0 + off; x <= x1; x += 2) {
        const tx = x + (R() < 0.3 ? 1 : 0), ty = y;
        if (K.t(tx, ty) !== T.FOREST && R() < 0.75) continue;    // mostly inside the dark-green patch
        if (R() < 0.12) continue;                                 // natural clearings
        const [n, o] = kinds(R);
        K.solid(n, tx, ty, o, [2, 1, 2, 3]);
      }
    }
    // undergrowth: stumps, logs, mushrooms, leaves, tufts
    for (let k = 0; k < (x1 - x0) * (y1 - y0) / 9; k++) {
      const x = x0 + Math.floor(R() * (x1 - x0 + 1)), y = y0 + Math.floor(R() * (y1 - y0 + 1));
      const r = R();
      if (r < 0.1) K.solid('stump', x, y, {}, [1, 1, 1, 1]);
      else if (r < 0.16) K.solid('log', x, y, {}, [2, 1, 2, 1]);
      else if (r < 0.2) K.solid('rock', x, y, { size: 0.6 + R() * 0.5 }, [1, 1, 1, 1]);
      else if (r < 0.45) K.deco('mushroom', x, y, { color: R() < 0.6 ? '#e84a52' : '#f2d24a' });
      else if (r < 0.65) K.deco('leaves', x, y, { seed: 1 + Math.floor(R() * 4), color: R() < 0.5 ? '#e8963a' : '#c8a040' });
      else K.deco('tuft', x, y, { dark: true });
    }
  }
}

// ============================================================ shade trees along the main north-south path
function shadeTrees(K) {
  const R = rng(77);
  for (let y = 12; y <= 60; y += 4) {
    for (const x of [35, 36, 44, 45]) {
      if (R() < 0.45) continue;
      const n = R() < 0.8 ? 'tree' : 'pine';
      if (K.solid(n, x, y + Math.floor(R() * 2), { size: 0.95 + R() * 0.25, leaf: R() < 0.5 ? 'green' : 'dark', seed: 1 + Math.floor(R() * 6) }, [2, 3, 2, 1])) break;
    }
  }
}

// ============================================================ path edges: tufts, pebbles, little flowers
function pathEdges(K) {
  const { m } = K;
  const R = rng(9001);
  for (let y = 3; y < m.h - 3; y++) for (let x = 3; x < m.w - 3; x++) {
    if (K.t(x, y) !== T.PATH) continue;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (!GREEN.has(K.t(nx, ny)) || R() > 0.07) continue;
      const r = R();
      const o = { dx: -dx * 4 + Math.round((R() - 0.5) * 6), dy: -dy * 3 };
      if (r < 0.6) K.deco('tuft', nx, ny, o);
      else if (r < 0.8) K.deco('pebbles', nx, ny, { ...o, seed: 1 + Math.floor(R() * 4) });
      else K.deco('flowers', nx, ny, { ...o, seed: 1 + Math.floor(R() * 6) });
    }
  }
}

// ============================================================ seeded scatter of small non-solid decor
function scatter(K) {
  const { m } = K;
  const R = rng(1234567);
  for (let y = 3; y < m.h - 3; y++) for (let x = 3; x < m.w - 3; x++) {
    const tt = K.t(x, y);
    if (!GREEN.has(tt) || !K.free(x, y)) continue;
    if (inRect(x, y, [56, 15, 76, 33])) continue;     // keep the octagon interior for the royal court
    const r = R();
    const o = { dx: Math.round((R() - 0.5) * 8), dy: Math.round((R() - 0.5) * 6), seed: 1 + Math.floor(R() * 6) };
    if (tt === T.FOREST) {
      if (r < 0.07) K.deco('tuft', x, y, { ...o, dark: true });
      else if (r < 0.085) K.deco('mushroom', x, y, { ...o, color: R() < 0.6 ? '#e84a52' : '#f2d24a' });
      else if (r < 0.1) K.deco('leaves', x, y, o);
    } else if (tt === T.LAWN) {
      if (r < 0.02) K.deco('clover', x, y, o);
      else if (r < 0.035) K.deco('daisies', x, y, o);
      else if (r < 0.045) K.deco('tuft', x, y, o);
    } else {
      if (r < 0.028) K.deco('tuft', x, y, o);
      else if (r < 0.034) K.deco('flowers', x, y, o);
      else if (r < 0.04) K.deco('clover', x, y, o);
      else if (r < 0.045) K.deco('daisies', x, y, o);
      else if (r < 0.048) K.deco('pebbles', x, y, o);
      else if (r < 0.0495) K.deco('mushroom', x, y, { ...o, color: '#e84a52' });
    }
  }
}

// ============================================================ signs and things to look at
function examinables(K) {
  const { m } = K;
  const ex = (x, y, table, o) => m.check(x, y, narr(table), o);

  // ---- the signs park.js placed
  ex(33, 14, {
    0: ['BELLWETHER POND. No swimming. No fishing without a license. Please do not feed the ducks bread (it is bad for them).',
      'Ducks may feed YOU bread. That is their business.'],
    2: ['BELLWETHER POND. A royal notice is pasted over it: THIS WATER IS ROYAL. ALL SPLASHING BY PERMISSION OF THE CROWN.',
      "Under it, in pencil: \"what about rain\"", "Under that, in a goose's handwriting: \"RAIN HAS PERMISSION.\""],
    3: "BELLWETHER POND. The royal notice has been peeled off. A small sticker remains in the corner: a goose, saluting.",
    8: ['BELLWETHER POND. No swimming. No fishing without a license. Please do not feed the ducks bread.',
      'A new line has been painted underneath, very neatly: QUACK SAYS GOOD MORNING. 6:15 DAILY.'],
  });
  ex(14, 50, {
    0: ['THE OLD OAK. Older than the park. Older than the city. Older than this sign, which is also pretty old.', 'Please do not carve initials. The oak remembers.'],
    2: "THE OLD OAK. A royal notice: ROYAL FOREST. Underneath, in tiny squirrel handwriting: \"it was ALREADY a forest. — R.\"",
    5: 'THE OLD OAK. Someone has tied a ribbon around the signpost. A tag on the ribbon says: WE\'RE LISTENING.',
    8: ['THE OLD OAK. Older than the park. Older than the city.', 'A new line at the bottom, in careful handwriting: "and Steven (sprout). Est. this week."'],
  });
  ex(54, 16, {
    0: ['BELLWETHER PARK RANGER STATION. Ranger on duty: BEV.', 'Ranger off duty: also BEV. There is only Bev. Bev is always here.'],
    2: "RANGER STATION. A royal notice: THE RANGER IS HEREBY APPOINTED KEEPER OF THE ROYAL NOTICEBOARD. Bev has written \"no\" on it. Then \"fine.\" Then \"no.\"",
    8: "RANGER STATION. A hand-painted addition: ACTING CHIEF: BEV. TODAY'S MOOD: PROUD (STILL).",
  });
  ex(81, 27, {
    0: ['PLAYGROUND RULES: 1. Take turns. 2. No pushing. 3. Have fun or else. — Mgmt.', 'Someone has added, in crayon: "4. the slide is lava."'],
    2: ['PLAYGROUND RULES: 1. Take turns. 2. No pushing. 3. Have fun or else. 4. the slide is lava.', 'In bigger crayon, underlined three times: "5. NO GEESE."'],
    3: 'PLAYGROUND RULES: ...rule 4 has been crossed out. Underneath: "4. the SWINGS are lava. (updated)"',
    8: 'PLAYGROUND RULES: A new rule, in very careful crayon: "6. yesterday was parade day. all rules were on holiday except rule 3. rule 3 had a nice time."',
  });
  ex(45, 45, {
    0: 'PICNIC AREA. Please clean up after yourselves. The ants are volunteers.',
    2: 'PICNIC AREA. A royal notice: ROYAL BANQUET GROUNDS. TRIBUTE (SANDWICHES) ACCEPTED DAILY. CRUSTS PREFERRED.',
    3: 'PICNIC AREA. Please clean up after yourselves. Someone has added: "the raccoons also volunteer. they are less helpful."',
    8: ['PICNIC AREA. Please clean up after yourselves.', 'Underneath, in extremely small handwriting: "or don\'t. it\'s a holiday. — the ants"'],
  });
  ex(45, 67, {
    0: ['SOUTH GATE → DOWNTOWN BELLWETHER.', 'A printed notice is taped over it: CLOSED FOR ROADWORK — LUMEN DEVELOPMENT CORP. BUILDING A BETTER TOMORROW, TODAY!',
      'There is no road. There is grass. Very well-maintained grass.'],
    2: ['SOUTH GATE. A royal decree is nailed over the Lumen notice:', 'WHILE THE GROUND IS UPSET, NOBODY LEAVES. — G.G.G., SOVEREIGN OF THE FOUNTAIN.'],
    3: ['SOUTH GATE → DOWNTOWN BELLWETHER. Open.', 'The decree and the Lumen notice are gone. Someone has left a small note: "sorry about the honking." It is signed with a footprint.'],
    5: 'SOUTH GATE → DOWNTOWN. A new flyer: LUMEN BELLWETHER HEIGHTS — GROUNDBREAKING TOMORROW, DURING THE PARADE! Somebody has drawn a frowning face on the shovel.',
    8: 'SOUTH GATE. Under it, a leftover banner from yesterday: PARADE ROUTE. Everyone welcome. Even geese. ESPECIALLY geese. (The "especially" was added by a goose.)',
  });
  ex(43, 4, {
    0: 'NORTH EXIT → GREEN SHIRE. Please respect our neighbors\' lawns. Our neighbors\' lawns will respect you, within reason.',
    1: 'NORTH EXIT → GREEN SHIRE. A bumper sticker has been added: GNOME LOCAL 9 — ON STRIKE — HONK IF YOU SUPPORT DENTAL.',
    2: 'NORTH EXIT → GREEN SHIRE. A royal notice: THE NORTH IS ALSO ROYAL. (It isn\'t. Nobody has told him.)',
    8: 'NORTH EXIT → GREEN SHIRE. The gnome sticker now says: STRIKE OVER — WE GOT DENTAL — THANK YOU FOR HONKING.',
  });
  // ---- the founder's statue (plaque)
  ex(82, 51, {
    0: ['EZEKIEL BELLWETHER. FOUNDER. 1891. "HE GAVE US THIS PARK."',
      'He is pointing at something. Historians disagree about what. Leading theories: the river, the future, a bird, and a man who owed him money.'],
    2: ['EZEKIEL BELLWETHER. FOUNDER. 1891.', 'Someone has placed a bottle-cap crown on his head. A note: "HONORARY GOOSE." He looks fine with it.'],
    5: ['EZEKIEL BELLWETHER. FOUNDER. 1891.', 'Somebody has tied a string to his pointing finger. It runs across the lawn, toward the west, toward the Old Oak.'],
    8: ['EZEKIEL BELLWETHER. FOUNDER. 1891. "HE GAVE US THIS PARK."',
      'Today, for some reason, it really looks like he is pointing at the Old Oak. Where the sprout is. Historians are delighted. Historians are always delighted.'],
  });
  // ---- playground equipment
  ex(83, 31, {
    0: "The swings. They creak in a friendly way. One of them has a name tag: RESERVED FOR TUCKER (KING).",
    2: "The swings. A royal notice is tied to one: CROWN PROPERTY. Someone has tied a second notice under it: \"NO IT ISN'T. — TUCKER (KING)\"",
    3: "The swings. According to Bri, they are lava now. They look like swings. That's what lava would want you to think.",
    8: 'The swings are swinging all on their own. There is no breeze. Today, for once, nobody finds that spooky. The park is just having a go.',
  }, { w: 3 });
  ex(89, 31, {
    0: "The slide. It is, according to Bri, lava. You touch it. It's warm. ...It's the sun. Probably.",
    3: 'The slide. No longer lava (per Bri). It has been through a lot. It is just a slide again. It seems relieved.',
    8: 'The slide. Someone has tied a parade streamer to the top. It flutters all the way down, like it is going down the slide forever.',
  }, { w: 3 });
  // ---- the main-path trash cans
  ex(43, 13, {
    0: "A park trash can. Inside: one of Ranger Bev's notices about geese wearing clothing. Someone threw it away. Someone else took it out, smoothed it flat, and threw it away again.",
    2: 'A trash can. Inside: a royal decree, crumpled. Under it, an apology to the royal decree. Also crumpled.',
    8: 'A trash can. Empty. Someone has put a little sign on it: "ON BREAK (RECOVERING FROM PARADE)."',
  });
  ex(37, 33, {
    0: "A trash can. Something inside is rustling. It's a sparrow. It isn't looking for food. It's just in there, having a quiet morning.",
    3: "A trash can. Inside: a raccoon tax form, filled in with crayon. Line 7, TOTAL TRASH OWED, just says \"sorry.\"",
    8: 'A trash can. Inside: a single parade ticket stub, folded into a very small, very proud swan.',
  });
  ex(43, 47, {
    0: 'A trash can by the picnic area. It smells like forty years of potato salad. Respectfully.',
    2: 'A trash can. Someone has stuck a tiny paper crown on the lid. It is now the Royal Receptacle. It smells the same.',
    7: "A trash can. You lift the lid. It's quiet in there, too.",
  });
  ex(37, 62, {
    0: "A trash can by the south gate. Inside: a flyer for FRANK'S FRANKS, DOWNTOWN. Someone has drawn a little mustard smile on the hot dog.",
    5: "A trash can. Inside: a flyer for LUMEN BELLWETHER HEIGHTS, GROUNDBREAKING TOMORROW. Someone has carefully torn it into the shape of a tree.",
    8: 'A trash can. Inside: a parade program. Every float is circled once, except one, circled six times: "TURTLE (CARDBOARD)."',
  });
  // ---- the flagpole
  ex(56, 13, {
    0: ['The park flag: blue, gold, blue. The committee could not agree on a color, so they picked two and used one of them twice. They are still meeting about it.', 'It is flapping, even though there is no wind. It flaps from the bottom up.'],
    2: "The park flag has been replaced by a goose drawn on a napkin. The napkin is flying very, very proudly.",
    3: "The park flag is back. The napkin goose has been folded neatly and tucked at the foot of the pole. Somebody honored it properly.",
    8: 'The flag is at full height. Someone has drawn a little sprout on it in crayon. Nobody has admitted to it. Everybody is proud of it.',
  });

  // ---- extras: things you can look at
  const at = (h, table, o) => { if (h) ex(Math.floor(h.x / TS), Math.floor((h.y - 1) / TS), table, o); };
  at(K.rowboat, {
    0: "An old rowboat, pulled up on the bank. Painted on the side: THE S.S. MAYBE TOMORROW. It hasn't been in the water since 1988. It isn't ready.",
    8: "THE S.S. MAYBE TOMORROW. Someone has painted over MAYBE. It now says THE S.S. TOMORROW. It's still not in the water. But it's closer.",
  });
  at(K.birdbath, {
    0: 'A birdbath. A sparrow is bathing in it with the dignity of a duchess.',
    2: 'A birdbath. A royal notice: RESERVED FOR ROYAL BATHING. A sparrow is bathing in it anyway. Anarchy.',
    7: 'A birdbath. The water is perfectly still. A sparrow stands on the rim, waiting for one ripple before it gets in, like it needs permission.',
  });
  at(K.birdhouse, {
    0: 'A birdhouse on a post. A sign over the hole: VACANCY. Somebody inside has crossed it out and written NO.',
    8: 'A birdhouse. The sign now says: FULL. SLEEPING IN AFTER THE PARADE. A very small bird is peeking out anyway, in case there is another one.',
  });
  at(K.kitetree, {
    0: "A tree with a kite stuck in it. It's Wren's. The tree has been collecting them. It holds this one very gently.",
    7: 'A tree with a kite in it. The kite is completely still. So is the tree. They are waiting together.',
    8: "A tree with a kite in it. Wren says she's leaving this one up there. \"So the tree has something too.\"",
  });
  at(K.mitten, {
    0: "A single red mitten in the grass, palm up. It's been here since winter. It isn't lost. It's waiting. There's a difference, and the mitten knows it.",
    7: 'The red mitten. You have the strangest feeling that, somewhere deep down, a lot of other lost things are waiting too.',
    8: 'The red mitten. Somebody propped it up so it could wave at the parade. It is still waving. Nobody has told it.',
  });
  at(K.rock, {
    0: 'This is Rock. He is four. You get the strong feeling you should not pick him up.',
    2: 'Rock is wearing a tiny bottle-cap crown. He is a citizen now. He is so handsome.',
    8: 'Rock. He is still four. He looks like he had a nice parade.',
  });
  at(K.easel, PAINTING);
  at(K.flamingo, FLAMINGO);
  at(K.gardenbed, {
    0: "Ranger Bev's vegetable garden. The zucchini are enormous. A label says: \"I DIDN'T DO ANYTHING. — BEV.\" It looks like Bev is a little scared of the zucchini.",
    2: "Ranger Bev's garden. A royal notice: ROYAL VEGETABLES. The zucchini are bigger. Bev has stopped labeling anything.",
    8: "Ranger Bev's garden. The zucchini are back to a normal size. Bev has left a note: \"PHEW.\"",
  });
  at(K.stake, {
    0: "A little orange marker, stuck in the grass near the oak. Stenciled on the side: LUMEN DEV. CORP — SURVEY POINT 14. It's very close to the roots.",
    3: 'The survey marker again. Someone has put a tiny sock on it, like a hat. It looks a little less official now.',
    8: "The survey marker. Someone has planted a daisy in it. It's a flowerpot now. That seems right.",
  });
  at(K.cone, { 0: 'A traffic cone, serving as a goalpost. It takes the job very seriously. It has never let a duck through. It has let every duck through.' });
  ex(56, 53, {
    0: "A chessboard on the picnic table. The pigeon is winning. A little scorecard in Agnes's handwriting: PIGEON 206, AGNES 9.",
    2: 'The chessboard. Someone has replaced the white king with a bottle cap. A goose did it. The pigeon allowed it.',
    7: 'The chessboard. The pigeon\'s king is lying on its side.',
    8: 'The chessboard. The scorecard now reads: PIGEON 206, AGNES 10. The 10 has been underlined by a beak.',
  });
  at(K.stumpSW, {
    0: ['An old stump. You count the rings.', '...You lose count at 140, which is how old Mom is. You decide that is enough rings for one day.'],
    7: "The stump. You put your hand on it. It's cold. Stumps are always cold, probably. You've just never noticed before.",
  });
  for (const h of K.leafpiles || []) at(h, { 0: 'A pile of leaves. You have an overwhelming urge to jump in. You are a turtle. You would be in there for a week.',
    8: 'A pile of leaves. Someone has jumped in it recently. Several someones. There is a parade streamer in it.' });
  at(K.trailSign, {
    0: ['NATURE TRAIL.', "The trail goes about ten feet into the trees and stops. Someone has added: \"that's the trail. that was nature. hope you enjoyed it.\""],
    2: 'NATURE TRAIL. A royal notice: CLOSED FOR ROYAL OWL BUSINESS. There is no owl business. The owl did not ask for this.',
    8: 'NATURE TRAIL. Someone has extended the trail by one more foot with a line of pebbles. Progress.',
  });
  at(K.reggieCooler, { 0: "Reggie's cooler. Inside: worms, a sandwich, and a photo of a fish he caught in 2013. The fish looks surprised.", 3: "Reggie's cooler. Inside: worms, a sandwich, and a new photo: a fish wearing a tiny crown. Reggie looks surprised." });
  if (K.cart) ex(Math.floor(K.cart.x / TS), Math.floor((K.cart.y - 1) / TS), {
    0: "Peggy's Snack Cart. The menu board says: SNACKS FOR CREATURES OF ALL SIZES. A smaller board under it says: DUCKS EAT FREE. (NO DUCKS TODAY.)",
    6: "Peggy's Snack Cart. The smaller board says: DUCKS EAT FREE. (WELCOME BACK.)",
  }, { w: 2 });
  ex(K.sunflowerX, 6, {
    0: "Sunflowers along the creek. They're all facing the Old Oak instead of the sun. They've been doing that for nine days.",
    7: "Sunflowers. They're drooping toward the ground. All of them. Like they're trying to hear something.",
    8: 'Sunflowers. Facing the sun again. Mostly. One of them is still facing the Old Oak, just to keep an eye on the sprout.',
  });
}

// ============================================================ one Mr. Pell (late hook; see build())
function adoptSidequestPell(m) {
  const sq = m.npcs.find(n => n.id === 'sq_pell');
  const mine = m.npcs.find(n => n.id === 'pf_pell');
  if (!sq || !mine) return;
  const quest = sq.talk;
  Object.assign(sq, { x: mine.x, y: mine.y, dir: mine.dir });
  sq.talk = function* (g) {
    const done = g.flag('sq.pell.done'), started = g.flag('sq.pell.start'), named = g.flag('sq.pell.name');
    if (!quest) { yield* talk('Mr. Pell', done ? PELL_DOUG : PELL)(g); return; }
    if (!started || (named && !done)) { yield* quest(g); return; }     // quest intro / the payoff
    const L = pick(g.state, done ? PELL_DOUG : PELL);
    if (done && g.chance(0.4)) { yield* quest(g); return; }
    yield* sayL(g, 'Mr. Pell', L);
    if (!done) yield* quest(g);                                         // "any luck with his name?"
  };
  m.npcs.splice(m.npcs.indexOf(mine), 1);
  const sqDoug = m.npcs.find(n => n.id === 'sq_doug'), myDoug = m.npcs.find(n => n.id === 'pf_doug');
  if (sqDoug && myDoug) { Object.assign(sqDoug, { x: myDoug.x, y: myDoug.y, dir: myDoug.dir }); m.npcs.splice(m.npcs.indexOf(myDoug), 1); }
}
