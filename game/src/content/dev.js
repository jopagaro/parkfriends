// Engine test room (lead-owned). ?map=dev
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { PROP_NAMES } from '../art/props.js';

const P = (m, n, x, y, o) => PROP_NAMES.includes(n) ? m.prop(n, x, y, o) : null;
defineMap('dev', {
  name: 'Test Lawn', w: 40, h: 30, music: 'park', ground: T.GRASS,
  build(m) {
    m.path(T.PATH, [[2, 15], [20, 15], [20, 4], [36, 4]], 3);
    m.ellipse(T.WATER, 30, 20, 6, 4);
    for (let x = 0; x < 40; x += 2) { P(m, 'tree', x, 0); P(m, 'tree', x, 29); }
    for (let y = 2; y < 29; y += 2) { P(m, 'tree', 0, y); P(m, 'tree', 39, y); }
    P(m, 'bench', 8, 13); m.bench(8, 13);
    m.phone(12, 13);
    m.present(5, 18, 'cookie', 'dev.p1');
    m.npc('bev', 16, 12, { look: { hat: 'ranger', hatColor: '#6a8a4a', shirt: '#8aa060', hairStyle: 'bun', hair: '#8a5a3a' }, wander: 2,
      talk: function* (g) { yield g.say('Ranger Bev', 'This is a test lawn. Everything here is a test. Even me. Especially me.'); const r = yield g.ask('Ranger Bev', 'Want to fight a pigeon?', ['Yes', 'No']); if (r === 0) yield g.battle('pigeon'); } });
    m.npc('hazel', 18, 17, { party: 'hazel', talk: function* (g) { yield g.emote('hazel', '!'); yield g.say('Hazel', 'Steven? Have you seen Steven? He is an acorn.'); yield g.walk('hazel', [[22, 17], [22, 19]]); } });
    m.check(4, 13, function* (g) { yield g.say(null, '"KEEP OFF THE GRASS." The sign is standing on the grass.'); });
    m.spawns([{ x: 22, y: 8, w: 14, h: 6 }], [['pigeon', 3], ['wasp', 1]], 4);
    m.warp(39, 14, 1, 3, 'dev', 'west');
    m.spawn('west', 2, 15, 'right');
    m.start(4, 15, 'right');
  },
});
