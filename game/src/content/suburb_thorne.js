// Green Shire Suburb — Chief Ranger Thorne's house (Ch2 opening: Pip's rescue).
//   suburb_thorne   Thorne's house: garage of Korvac crates, a den of self-awarded plaques,
//                   Pip in a hamster cage, Meatloaf the basset hound on guard.
//                   door spawn 'door'; exit -> suburb:fromThorne (S2 on Hedgerow Court).
// Flags: thorne.entered, thorne.meatloafCalm, conspiracy.handshake, pip.rescued
// Battle: encounter 'meatloaf' (registered in game/data/enemies.js), canLose.
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, room, exitDoor, restScript, stage, aside } from './suburb_kit.js';

const SH = 'Shelly';
const S = s => stage(s);
// the rescue is the Ch2 opener; old saves past Ch3 without it just find an empty cage
const CAGED = s => !s.flag('pip.rescued') && S(s) <= 3;
const GUARD = s => CAGED(s) && !s.flag('thorne.meatloafCalm');
const NAPPING = s => !GUARD(s) && S(s) < 9;
const wallDecor = (m, name, x, o = {}) => P(m, name, x, 1, o);
const rug = (m, x, y, w, h, color) => P(m, 'rug', x, y, { w, h, color, dx: -8, dy: -16, solid: false });

// ------------------------------------------------------------------ scripts
function* enterHouse(g) {
  if (!CAGED(g.state) || g.flag('thorne.entered')) return;
  g.set('thorne.entered');
  yield g.wait(0.3);
  yield g.say(null, "Chief Ranger Thorne's house. Nobody home. It smells like floor polish and a large dog.");
  yield g.say('Small Voice', "HELLO? Is somebody there? If you're Thorne, I'm asleep. If you're not Thorne: HELLO.");
  yield* aside(g, 'hazel', "That's a hamster voice. I'd know a hamster voice anywhere. I've never heard one. But I'd know it.");
}

function* meatloafScene(g) {
  if (!GUARD(g.state)) return;
  yield g.emote('meatloaf', '!');
  if (g.flag('thorne.meatloafFought')) {
    yield g.say('Meatloaf', 'Woof. (You again. I have reviewed the footage. I am ready.)');
  } else {
    g.set('thorne.meatloafFought');
    yield g.say(null, 'A basset hound lies across the floor in front of the cage like a draft stopper. His tag says MEATLOAF. His eyes say THE JOB.');
    yield g.say('Meatloaf', ['Woof. (Halt.)', 'Woof woof. (The Chief said: watch the evidence. I am watching the evidence. I have watched it since Tuesday. I have not blinked. I have blinked twice.)']);
    yield* aside(g, 'hazel', "He's guarding the hamster! Shelly, he's guarding a HAMSTER. That's like guarding a muffin!");
    yield g.say('Small Voice', 'I can HEAR you calling me a muffin.');
    const r = yield g.ask('Meatloaf', 'Woof? (State your business.)', ["We're here for the hamster.", 'Good boy?']);
    if (r === 1) yield g.say('Meatloaf', 'Woof. (I AM a good boy. That is why I cannot let you pass. Good boys finish the job.)');
    else yield g.say('Meatloaf', 'Woof. (Then we have a problem. I do not like problems. I like the job.)');
    yield g.say(null, 'Meatloaf stood up. It took a while. There was a lot of him to organize.');
  }
  const res = yield g.battle('meatloaf', { canLose: true });
  if (res !== 'win') {
    g.heal();
    yield g.say(null, 'Meatloaf lay back down across the cage, exactly where he was, to the inch. He is a professional.');
    yield g.say('Meatloaf', 'Woof. (Come back with a better argument. Or a sandwich.)');
    yield* aside(g, 'hazel', "Regroup! He's very long, Shelly. We need a plan for the middle part.");
    yield g.walk('player', [[15, 8]]);   // step back out of the trigger, so walking up again is the rematch
    return;
  }
  yield g.say(null, 'Meatloaf sat down. Then he lay down. Then he rolled over, slowly, presenting a belly the size of a throw pillow.');
  const rub = yield g.ask('Rub the belly?', ['Rub it.', 'Rub it respectfully.']);
  yield g.say(null, rub === 1
    ? 'Shelly rubbed the belly with great respect. Meatloaf\'s back leg went like a sewing machine.'
    : 'Shelly rubbed the belly. Meatloaf\'s back leg went like a sewing machine.');
  yield g.say('Meatloaf', 'Woof... (The job... can wait... five minutes...)');
  g.set('thorne.meatloafCalm');
  g.refresh();
  yield g.say(null, 'Meatloaf shuffled to his bed, turned around three times, and was asleep before the third one finished.');
  yield g.walk('player', [[15, 6], [15, 4]]);
  yield g.face('player', 'up');
  yield* pipScene(g);
}

function* pipCage(g) {
  if (!CAGED(g.state)) return;
  if (!g.flag('thorne.meatloafCalm')) {
    yield g.say('Pip', "Psst. Turtle. The dog. Deal with the dog. I'd do it myself, but I'm in a cage and he's the size of a canoe.");
    return;
  }
  yield* pipScene(g);
}

// the rescue itself: runs straight on from the belly rub
function* pipScene(g) {
  yield g.say(null, 'A hamster cage on the floor. Someone has written EVIDENCE on it in Sharpie. Inside, a hamster is doing push-ups on the wheel to look busy.');
  yield g.say('Pip', ["FINALLY. Since Tuesday I've been in here. Do you know what's in here? A wheel. One wheel. I've done the wheel. I've done it backwards. I've done it as a bit.", "Pip. Room 4B class pet, formerly. Escaped. Professionally. Twice."]);
  yield* aside(g, 'hazel', "Hazel! That's Shelly! Why does the Chief of the Park Rangers have a hamster in a cage that says EVIDENCE?");
  yield g.say('Pip', [
    "Because I SAW something. Okay. Tuesday night. Ranger station. I'm inside the vending machine. Don't ask why. The why is pretzels.",
    "Three guys come in. The Mayor -- big hair, sash, smiling at nobody. Chief Thorne -- hat, sunglasses, at NIGHT. And Foreman Rex, from the construction site. Big hands.",
    "There's crates. Korvac Krisps. \"Just Go Along With It.\" Stacked to the ceiling. And the three of them shake hands over the crates, and the Mayor goes:",
  ]);
  yield g.say('Pip', '"We start tonight."');
  g.set('conspiracy.handshake');
  yield g.say('Pip', ["And I sneezed.", "Vending machines have great acoustics. Thorne pulled me out by the scruff, put me in a shoebox, said \"evidence,\" and drove me here. With the dog."]);
  yield g.say(SH, 'Start what?');
  yield g.say('Pip', "THAT'S WHAT I'VE BEEN SAYING. To the wheel. For DAYS.");
  const r = yield g.ask('Open the cage?', ['Open it.', 'Ask him to say please.']);
  if (r === 1) yield g.say('Pip', "...Please. ...Huh. Nobody ever asks the hamster for manners. That felt nice. Thank you.");
  yield g.say(null, 'Shelly lifted the latch. It took a while. Pip did not wait; he was out before it finished lifting.');
  g.heal();
  yield g.say(null, 'Pip shared his emergency sunflower seeds. Everyone felt much better. (HP and PP restored.)');
  g.set('pip.rescued');
  g.refresh();
  yield g.say('Pip', ["Okay. Okay okay okay. Here's the plan. We expose them. Big hair, sunglasses, big hands. All three.", "I don't know how yet. That's the fun part. It's definitely going to work."]);
  yield* aside(g, 'hazel', "We're kind of in the middle of finding a duck. And a professor who smells like lavender.");
  yield g.say('Pip', "Love a side quest. I'm in. You need a guy who fits through things. I'm the guy.");
  yield g.join('pip', 5);
  yield g.say(SH, 'Welcome, Pip.');
  yield g.objective('Find out who is in charge of these sprinklers. (Try Green Shire Drive, to the north.)');
}

// ------------------------------------------------------------------ map
defineMap('suburb_thorne', {
  name: "Chief Thorne's House", w: 22, h: 13, music: 'home', bg: 'suburb', ground: T.CARPET,
  build(m) {
    room(m, 22, 13, T.CARPET, { wall: 'wallpaper', exitX: 15 });
    exitDoor(m, 15, 13, 'suburb', 'fromThorne');

    // ---------------------------------------------------- garage (west), through a doorway at rows 7-8
    m.rect(T.CONCRETE, 1, 2, 8, 10);
    m.rect(T.VOID, 9, 2, 1, 5); m.rect(T.VOID, 9, 9, 1, 3);
    m.solid(9, 2, 1, 5); m.solid(9, 9, 1, 3);
    P(m, ['korvac_crate', 'crate'], 2, 3, { stack: 2 });
    P(m, ['korvac_crate', 'crate'], 5, 3, { stack: 2 });
    P(m, ['korvac_crate', 'crate'], 2, 6, { stack: 1 });
    P(m, ['korvac_crate', 'crate'], 7, 11, { stack: 2 });
    P(m, ['korvac_bag'], 5, 7, { solid: false });
    P(m, ['korvac_bag'], 3, 9, { flip: true, solid: false });
    P(m, ['closed_notice', 'sign'], 7, 4);
    P(m, 'toolbox', 2, 11);
    P(m, ['ladder_wall', 'ladder'], 8, 2);
    m.check(2, 3, crateCheck, { w: 2 }); m.check(5, 3, crateCheck, { w: 2 });
    m.check(2, 6, crateCheck, { w: 2 }); m.check(7, 11, crateCheck, { w: 2 });
    m.check(7, 4, function* (g) {
      yield g.say(null, ['A stack of signs, still in the plastic: PARK CLOSED FOR SAFETY REVIEW. Signed, CHIEF RANGER THORNE.', 'All of them are already signed. The review date is blank.']);
      yield* aside(g, 'pip', "He signs them before the review. That's efficient. That's evil, but it's efficient.");
    });
    m.check(5, 7, bagCheck); m.check(3, 9, bagCheck);
    m.check(2, 11, function* (g) { yield g.say(null, 'A toolbox. Every tool is labeled THORNE. The label maker is also labeled THORNE.'); });

    // ---------------------------------------------------- den (east)
    rug(m, 11, 6, 5, 3, '#4a6a4a');
    wallDecor(m, 'sign', 11, { color: '#6a4a2a', face: '#d8b84a' });
    wallDecor(m, 'sign', 13, { color: '#6a4a2a', face: '#d8b84a' });
    wallDecor(m, 'window', 17);
    wallDecor(m, 'sign', 19, { color: '#6a4a2a', face: '#d8b84a' });
    P(m, 'tv', 11, 3);
    P(m, 'sofa', 12, 9, { color: '#5a4a3a' });
    P(m, 'desk', 19, 3);
    P(m, 'filing_cabinet', 20, 6);
    P(m, 'plant', 10, 11, { seed: 4 });
    P(m, 'chair', 18, 4, { color: '#5a4a3a' });
    rug(m, 18, 9, 2, 1, '#8a6a4a');   // dog bed
    m.check(11, 1, function* (g) { yield g.say(null, 'A plaque: CHIEF RANGER OF THE YEAR. Presented by: Chief Ranger Thorne.'); });
    m.check(13, 1, function* (g) {
      yield g.say(null, 'A plaque: MOST TRUSTWORTHY RANGER. It is signed by a committee. The committee is Thorne in three different pens.');
      yield* aside(g, 'hazel', 'One of the pens is GLITTER. He wanted the committee to seem fun.');
    });
    m.check(19, 1, function* (g) { yield g.say(null, 'A framed photo: Chief Thorne and Mayor Johnson at a ribbon-cutting. Both are holding the scissors. Neither will let go.'); });
    m.check(17, 1, function* (g) { yield g.say(null, 'Through the window: Hedgerow Court. The lawns are 2.5 inches exactly. Thorne\'s is 2.4. He wanted to win.'); });
    m.check(11, 3, function* (g) { yield g.say(null, 'A TV. On top: a spare pair of mirrored aviators, in case the first pair gets tired.'); });
    m.check(19, 3, function* (g) {
      yield g.say(null, ['On the desk: SAFETY REVIEW -- BELLWETHER PARK. Findings: UNSAFE. Recommendation: CLOSE IT.', 'Date of inspection: (to be scheduled).']);
      yield* aside(g, 'hazel', "He wrote the answer before he asked the question! That's not how questions WORK!");
    });
    m.check(20, 6, function* (g) { yield g.say(null, 'A filing cabinet. LOCKED. A sticky note on it: "NOTHING IN HERE." Then, smaller: "ESPECIALLY NOT THE TOP DRAWER."'); });
    m.check(12, 9, function* (g) { yield* restScript(g, "A recliner with a dent in it shaped exactly like Chief Thorne. Shelly sat in the dent. It didn't fit. She stayed anyway."); }, { w: 2 });
    m.check(19, 9, function* (g) {
      if (S(g.state) >= 9) yield g.say(null, 'An empty dog bowl. A note: "MEATLOAF NOW LIVES WITH RANGER BEV. NEW JOB: LYING ACROSS HER DOORWAY. HE IS VERY GOOD AT IT."');
      else yield g.say(null, 'A dog bed, and next to it a dog bowl that says GOOD BOY. Underneath, smaller, in Thorne\'s handwriting: (CONDITIONAL).');
    });

    // ---------------------------------------------------- the evidence, and its guard
    P(m, 'hamster_cage', 15, 3, { dx: -4, when: CAGED });
    P(m, ['hamster_cage_empty', 'hamster_cage'], 15, 3, { dx: -4, when: s => !CAGED(s) });
    m.npc('pip_caged', 15, 3, { party: 'pip', dir: 'down', when: CAGED, talk: pipCage });
    m.check(15, 3, function* (g) {
      if (CAGED(g.state)) { yield* pipCage(g); return; }
      yield g.say(null, 'An empty hamster cage marked EVIDENCE. Pip left one sunflower seed in the wheel, "as a tip."');
    });
    m.npc('meatloaf', 15, 5, { critter: 'meatloaf', dir: 'left', when: GUARD, talk: function* (g) {
      yield g.say('Meatloaf', 'Woof. (Halt. Step back and approach the evidence properly. There is a procedure.)');
    } });
    m.npc('meatloaf_nap', 18, 9, { critter: 'meatloaf_sleep', dir: 'left', when: NAPPING, talk: function* (g) {
      yield g.say('Meatloaf', 'Zzz... (watching... the evidence... zzz...)');
      yield* aside(g, 'pip', "He's not a bad dog. He just had a bad boss. That's most dogs, honestly. Most people too.");
    } });
    m.trigger(12, 4, 7, 3, meatloafScene, { when: GUARD });   // anywhere near the cage

    m.onEnter(enterHouse);
  },
});

function* crateCheck(g) {
  yield g.say(null, 'Crates of Korvac Krisps, stacked to the ceiling. "JUST GO ALONG WITH IT." The shipping labels have been peeled off, carefully, by someone who owns a label maker.');
  yield* aside(g, 'pip', 'Those are the crates. From the handshake. Same ones. I sat on one. I know its texture.');
}
function* bagCheck(g) {
  yield g.say(null, 'A bag of Korvac Krisps. FREE SAMPLE. Under the logo, small: "Just Go Along With It."');
  if (g.inParty('pip')) yield g.say('Pip', "Don't eat those. I licked one in the vending machine. ONE lick. I agreed with a mop for an hour.");
  else yield* aside(g, 'hazel', "It smells like cheese powder and... agreeing. Is that a smell? It is now.");
}

