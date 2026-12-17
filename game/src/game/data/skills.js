// Skills (PP moves). Schema (see ARCHITECTURE.md) plus:
//   pct: heal power is a fraction of max HP (else flat)   hits: [min,max] multi-hit
//   stat/amount: buff/debuff stages (±1 stage = ±25%)       chance: status chance
//   priority: acts first this round                         field: usable from the pause menu
//   who: owner member id (for menus/docs)                   desc: menu help line
// Kinds: damage | heal | status | buff | debuff | guard | counter | revive | cure | special
// Text tokens: {user} {target}
import { SKILLS, register } from './registry.js';

register(SKILLS, {
  // ------------------------------------------------------------ Shelly (tank)
  shellslam: {
    who: 'shelly', name: 'Shell Slam', pp: 3, target: 'enemy', kind: 'damage', power: 1.6,
    text: '{user} pulled in and slammed into {target}, shell-first!', anim: 'slam',
    desc: 'A heavy, deliberate shell hit.',
  },
  withdraw: {
    who: 'shelly', name: 'Withdraw', pp: 4, target: 'ally', kind: 'guard', stat: 'def', amount: 2,
    text: '{user} withdrew into her shell in front of {target}.', anim: 'buff',
    desc: 'Big DEF up. Takes hits meant for an ally.',
  },
  nap: {
    who: 'shelly', name: 'Nap', pp: 5, target: 'self', kind: 'heal', power: 0.5, pct: true, field: true,
    text: '{user} took a short, dignified nap.', anim: 'heal',
    desc: 'Restores about half of Shelly\'s HP.',
  },
  slowwisdom: {
    who: 'shelly', name: 'Slow Wisdom', pp: 8, target: 'allAllies', kind: 'buff', stat: 'def', amount: 1,
    text: '{user} said, very slowly, "Fountains come and go." Everyone felt more solid.', anim: 'buff',
    desc: 'Party DEF up.',
  },
  grudge: {
    who: 'shelly', name: 'Ancient Grudge', pp: 14, target: 'enemy', kind: 'damage', power: 3.1,
    text: '{user} remembered something {target} did in 1974. It was not forgiven.', anim: 'slam',
    desc: 'A very large, very old hit.',
  },
  shellslam_o: {
    who: 'shelly', name: 'Shell Slam Ω', pp: 18, target: 'allEnemies', kind: 'damage', power: 1.7,
    text: '{user} spun across the whole field like a hockey puck with opinions!', anim: 'slam',
    desc: 'Shell Slam, but everyone.',
  },
  listen: {
    who: 'shelly', name: 'Listen', pp: 0, target: 'enemy', kind: 'special', power: 0,
    text: '{user} put her head to the ground and listened.', anim: 'listen',
    desc: 'Just listen.',
  },

  // ------------------------------------------------------------ Hazel (striker / debuffs)
  acorn_a: {
    who: 'hazel', name: 'Acorn Toss α', pp: 2, target: 'enemy', kind: 'damage', power: 1.45,
    text: '{user} threw an acorn at {target}! (It was named Kevin.)', anim: 'acorn',
    desc: 'Throw a named acorn.',
  },
  acorn_b: {
    who: 'hazel', name: 'Acorn Toss β', pp: 5, target: 'enemy', kind: 'damage', power: 2.4,
    text: '{user} threw a very large acorn at {target}! (It was named Big Kevin.)', anim: 'acorn',
    desc: 'Throw a bigger named acorn.',
  },
  chitter: {
    who: 'hazel', name: 'Chitter', pp: 4, target: 'enemy', kind: 'status', status: 'weird', chance: 0.7,
    text: '{user} chittered at {target} extremely fast about seventeen topics.', anim: 'zap',
    desc: 'Confuse an enemy.',
  },
  spotweakness: {
    who: 'hazel', name: 'Spot Weakness', pp: 3, target: 'enemy', kind: 'debuff', stat: 'def', amount: 2,
    text: '{user} pointed out that {target}\'s left side was "kind of a lot."', anim: 'debuff',
    desc: 'Enemy DEF down a lot.',
  },
  snackrun: {
    who: 'hazel', name: 'Snack Run', pp: 6, target: 'ally', kind: 'heal', power: 0.4, pct: true, field: true,
    text: '{user} sprinted off and back with a snack for {target}. She ate one on the way.', anim: 'heal',
    desc: 'Heal an ally a good amount.',
  },
  acornstorm: {
    who: 'hazel', name: 'Acorn Storm', pp: 12, target: 'allEnemies', kind: 'damage', power: 1.35,
    text: '{user} emptied the emergency acorn reserve! (Not Steven. Never Steven.)', anim: 'acorn',
    desc: 'Pelt every enemy with acorns.',
  },
  acornstorm_o: {
    who: 'hazel', name: 'Acorn Storm Ω', pp: 22, target: 'allEnemies', kind: 'damage', power: 2.3,
    text: '{user} called in every acorn she has ever named. They all came.', anim: 'acorn',
    desc: 'The full acorn archive.',
  },

  // ------------------------------------------------------------ Spike (burst / taunt)
  curlroll: {
    who: 'spike', name: 'Curl & Roll', pp: 3, target: 'enemy', kind: 'damage', power: 1.75,
    text: '{user} curled into a ball and rolled into {target}, very theatrically!', anim: 'slam',
    desc: 'A prickly rolling hit.',
  },
  monologue: {
    who: 'spike', name: 'Dramatic Monologue', pp: 6, target: 'allEnemies', kind: 'debuff', stat: 'off', amount: 1,
    status: 'distracted', chance: 0.45,
    text: '{user} delivered a monologue about his third Best In Show. It had an intermission.', anim: 'wave',
    desc: 'All enemies OFF down. They may lose a turn.',
  },
  needles: {
    who: 'spike', name: 'Needle Barrage', pp: 7, target: 'randomEnemies', kind: 'damage', power: 0.7, hits: [3, 4],
    text: '{user} launched a flurry of (very clean) quills!', anim: 'multi',
    desc: 'Several quick hits on random enemies.',
  },
  needles_o: {
    who: 'spike', name: 'Needle Barrage Ω', pp: 16, target: 'randomEnemies', kind: 'damage', power: 1.0, hits: [5, 6],
    text: '{user} achieved full porcupine. He would never say that out loud.', anim: 'multi',
    desc: 'Many hits on random enemies.',
  },
  prickleguard: {
    who: 'spike', name: 'Prickle Guard', pp: 6, target: 'self', kind: 'counter', power: 0.8,
    text: '{user} bristled. "Look, don\'t touch. This is a show coat."', anim: 'buff',
    desc: 'Counterattack when hit for a few turns.',
  },
  showstopper: {
    who: 'spike', name: 'Show Stopper', pp: 16, target: 'enemy', kind: 'damage', power: 3.6,
    text: '{user} struck his championship pose. {target} was simply not ready for it.', anim: 'star',
    desc: 'A huge hit. Ta-da.',
  },

  // ------------------------------------------------------------ Pip (luck / chaos / items)
  chaostoss: {
    who: 'pip', name: 'Chaos Toss', pp: 3, target: 'enemy', kind: 'special', power: 1.6,
    text: '{user} threw something at {target}. Pip doesn\'t know what it was either.', anim: 'chaos',
    desc: 'Throw... something. Results vary wildly.',
  },
  wheeldash: {
    who: 'pip', name: 'Wheel Dash', pp: 2, target: 'enemy', kind: 'damage', power: 1.3, priority: true,
    text: '{user} ran a full marathon on an invisible wheel and crashed into {target}!', anim: 'slam',
    desc: 'A fast hit that goes first.',
  },
  cheekpouch: {
    who: 'pip', name: 'Cheek Pouch', pp: 5, target: 'self', kind: 'special',
    text: '{user} reached deep into his cheek pouch...', anim: 'sparkle',
    desc: 'Pull a random item out of storage.',
  },
  luckybreak: {
    who: 'pip', name: 'Lucky Break', pp: 12, target: 'ally', kind: 'revive', power: 0.5, field: true,
    text: '{user} flipped a coin over {target}. It landed on "get up."', anim: 'heal',
    desc: 'Revive a fainted ally with half HP.',
  },
  jackpot: {
    who: 'pip', name: 'Jackpot', pp: 15, target: 'allEnemies', kind: 'special', power: 4.0,
    text: '{user} pulled an imaginary slot machine lever...', anim: 'chaos',
    desc: 'Spin the reels. Anything can happen.',
  },

  // ------------------------------------------------------------ Quack (healer / support)
  quack: {
    who: 'quack', name: 'Quack', pp: 4, target: 'allAllies', kind: 'buff', stat: 'off', amount: 1,
    text: '{user} quacked encouragingly. Everyone felt like they could do it!', anim: 'buff',
    desc: 'Party OFF up.',
  },
  quack_o: {
    who: 'quack', name: 'Quack Ω', pp: 12, target: 'allAllies', kind: 'buff', stat: 'off', amount: 2,
    text: '{user} quacked so encouragingly that a nearby pipe started cheering too.', anim: 'buff',
    desc: 'Party OFF up a lot.',
  },
  pondsong: {
    who: 'quack', name: 'Pond Song', pp: 8, target: 'allAllies', kind: 'heal', power: 0.3, pct: true, field: true,
    text: '{user} sang the song the pond sings at 6 a.m.', anim: 'heal',
    desc: 'Heal the whole party.',
  },
  pondsong_o: {
    who: 'quack', name: 'Pond Song Ω', pp: 18, target: 'allAllies', kind: 'heal', power: 0.65, pct: true, field: true,
    text: '{user} sang the whole pond album, including the B-sides.', anim: 'heal',
    desc: 'Heal the whole party a lot.',
  },
  wingbuffet: {
    who: 'quack', name: 'Wing Buffet', pp: 6, target: 'allEnemies', kind: 'damage', power: 1.15,
    text: '{user} flapped as hard as a scared duck can flap, which is very hard!', anim: 'wave',
    desc: 'Flap at every enemy.',
  },
  paddle: {
    who: 'quack', name: 'Paddle', pp: 5, target: 'allAllies', kind: 'buff', stat: 'spd', amount: 1,
    text: '{user} paddled in place. Somehow it made everyone faster.', anim: 'buff',
    desc: 'Party SPD up.',
  },
  calmwaters: {
    who: 'quack', name: 'Calm Waters', pp: 6, target: 'allAllies', kind: 'cure', field: true,
    text: '{user} smoothed the water. Everyone took a breath.', anim: 'heal',
    desc: 'Cure everyone\'s status problems.',
  },
});
