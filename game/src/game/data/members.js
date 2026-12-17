// Party members: base stats at Lv1, growth per level, skill learn levels, text voice.
// Growth is linear (statsAt in state.js) with a small random +1 on level-up.
import { MEMBERS, register } from './registry.js';

register(MEMBERS, {
  shelly: {
    name: 'Shelly', species: 'Box turtle',
    // tank / leader: huge HP + DEF, slow
    base: { hp: 40, pp: 8, off: 7, def: 9, spd: 3, guts: 5, luck: 4 },
    grow: { hp: 7.2, pp: 2.0, off: 1.7, def: 2.0, spd: 0.9, guts: 0.6, luck: 0.4 },
    skills: [[1, 'shellslam'], [3, 'withdraw'], [6, 'nap'], [10, 'slowwisdom'], [16, 'grudge'], [24, 'shellslam_o']],
    voice: 0.62,
    bash: 'bonked',
  },
  hazel: {
    name: 'Hazel', species: 'Gray squirrel',
    // fast striker / debuffs
    base: { hp: 28, pp: 10, off: 8, def: 5, spd: 10, guts: 6, luck: 6 },
    grow: { hp: 5.2, pp: 2.3, off: 2.0, def: 1.3, spd: 2.0, guts: 0.8, luck: 0.6 },
    skills: [[1, 'acorn_a'], [3, 'chitter'], [5, 'spotweakness'], [8, 'snackrun'], [12, 'acorn_b'], [14, 'acornstorm'], [25, 'acornstorm_o']],
    voice: 1.45,
    bash: 'swatted',
  },
  spike: {
    name: 'Spike', species: 'Hedgehog',
    // burst damage / taunts
    base: { hp: 32, pp: 10, off: 9, def: 7, spd: 6, guts: 9, luck: 4 },
    grow: { hp: 5.8, pp: 2.5, off: 2.3, def: 1.5, spd: 1.3, guts: 1.0, luck: 0.4 },
    skills: [[1, 'curlroll'], [4, 'monologue'], [7, 'needles'], [11, 'prickleguard'], [17, 'showstopper'], [26, 'needles_o']],
    voice: 0.9,
    bash: 'jabbed',
  },
  pip: {
    name: 'Pip', species: 'Hamster',
    // luck / chaos / items
    base: { hp: 26, pp: 12, off: 6, def: 5, spd: 8, guts: 5, luck: 12 },
    grow: { hp: 5.0, pp: 2.7, off: 1.7, def: 1.3, spd: 1.7, guts: 0.7, luck: 1.2 },
    skills: [[1, 'chaostoss'], [3, 'wheeldash'], [6, 'cheekpouch'], [10, 'luckybreak'], [15, 'jackpot']],
    voice: 1.75,
    bash: 'nibbled',
  },
  quack: {
    name: 'Quack', species: 'White duck',
    // healer / support
    base: { hp: 30, pp: 16, off: 6, def: 6, spd: 7, guts: 5, luck: 7 },
    grow: { hp: 5.4, pp: 3.3, off: 1.5, def: 1.4, spd: 1.5, guts: 0.6, luck: 0.7 },
    skills: [[1, 'quack'], [3, 'pondsong'], [5, 'wingbuffet'], [8, 'paddle'], [12, 'calmwaters'], [22, 'pondsong_o'], [27, 'quack_o']],
    voice: 1.2,
    bash: 'flapped at',
  },
});
