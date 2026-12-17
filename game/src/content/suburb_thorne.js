// Green Shire Suburb — Chief Ranger Thorne's house (Ch2 opening: Pip's rescue).
//   suburb_thorne   Thorne's house: garage of Korvac crates, a den of self-awarded plaques,
//                   Pip in a hamster cage, Meatloaf the basset hound on guard.
//                   door spawn 'door'; exit -> suburb:fromThorne (S2 on Hedgerow Court).
//                   Garage: the padlocked hatch down to the Korvac Test Kitchen (suburb_korvac.js) and the
//                   plate of its goods lift. Spawns 'fromLab' (by the hatch) and 'fromLift' (on the plate).
// Flags: thorne.entered, thorne.meatloafCalm, conspiracy.handshake, pip.rescued,
//        thorne.hatchSeen (Ch2 look), lab.key (+ item thorne_hatchkey), lab.hatchOpen,
//        lab.grumble + ch5.done (Ch5 end: Grumble collects Dr. Brine; docs/TEST_KITCHEN.md step 7)
// Battle: encounter 'meatloaf' (registered in game/data/enemies.js), canLose.
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, room, exitDoor, restScript, stage, aside } from './suburb_kit.js';
import { labObjective, BRINE_DUSTED } from './suburb_korvac.js';

const SH = 'Shelly';
const S = s => stage(s);
// the rescue is the Ch2 opener; old saves past Ch3 without it just find an empty cage
const CAGED = s => !s.flag('pip.rescued') && S(s) <= 3;
const GUARD = s => CAGED(s) && !s.flag('thorne.meatloafCalm');
const NAPPING = s => !GUARD(s) && S(s) < 9;
// the Test Kitchen hatch: Meatloaf hands over the key once Grumble has tipped them off (or on old saves past Ch5);
// after Ch8 the police have cut the padlock anyway
const HATCH = [5, 10];
const CAN_KEY = s => (s.flag('ch5.tip') || s.flag('ch5.done')) && S(s) < 9;
const OPEN = s => !!s.flag('lab.hatchOpen') || S(s) >= 9;
const LIFT_UP = s => !!s.flag('boss.brine') || S(s) >= 9;
const GRUMBLE = { skin: 'a', hair: '#6a4a3a', shirt: '#3a5aa8', pants: '#2a3a6a', hat: 'police', hatColor: '#2a3a6a', accent: '#f2d24a', accentStyle: 'badge' };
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
      if (CAN_KEY(g.state) && !g.flag('lab.key')) return yield* keyScene(g);
      if (g.flag('lab.key')) {
        yield g.say('Meatloaf', 'Zzz... (procedure... followed... zzz... good boy... unconditional...)');
        return;
      }
      yield g.say('Meatloaf', 'Zzz... (watching... the evidence... zzz...)');
      yield* aside(g, 'pip', "He's not a bad dog. He just had a bad boss. That's most dogs, honestly. Most people too.");
    } });
    m.trigger(12, 4, 7, 3, meatloafScene, { when: GUARD });   // anywhere near the cage

    // ---------------------------------------------------- the hatch to the Test Kitchen, and the goods-lift plate
    const [hx, hy] = HATCH;
    P(m, ['floor_hatch', 'manhole'], hx, hy, { solid: false, when: s => !OPEN(s) });
    P(m, ['floor_hatch_open', 'manhole'], hx, hy, { solid: false, when: OPEN });
    m.check(hx, hy, hatchCheck);
    const down = m.warp(hx, hy, 1, 1, 'suburb_korvac_lab', 'ladder');
    down.when = OPEN;
    down.blocked = hatchCheck;
    m.spawn('fromLab', hx + 1, hy, 'right');
    rug(m, 2, 4, 2, 2, '#7a7a88');
    m.check(2, 4, liftPlate, { w: 2, h: 2 });
    m.spawn('fromLift', 3, 5, 'right');

    m.onEnter(enterHouse);
    m.onEnter(grumbleArrives);
  },
});

// ------------------------------------------------------------------ the Test Kitchen hatch (Ch2 look, Ch5 key)
function* hatchCheck(g) {
  const s = g.state;
  if (OPEN(s)) {
    if (S(s) >= 9) yield g.say(null, ['The hatch is open, with a strip of POLICE LINE tape across it, tied in a neat bow. Somebody on Grumble\'s team has a craft hobby.', 'The ladder still goes down. The vinegar smell is nearly gone.']);
    else yield g.say(null, 'The hatch stands open. A ladder goes down into warm light that smells of salt and vinegar.');
    return;
  }
  if (!g.flag('thorne.hatchSeen')) {
    g.set('thorne.hatchSeen');
    yield g.say(null, [
      'A steel hatch set flush into the garage floor, with a padlock the size of a sandwich and a sticker: KORVAC FOODS — AUTHORIZED PERSONNEL ONLY.',
      "It's warm. It hums. It smells, very faintly, of vinegar.",
    ]);
    yield* aside(g, 'pip', "Vinegar. That's salt-and-vinegar. That's a FLAVOR. Why does a floor have a flavor?");
    yield* aside(g, 'hazel', 'Floors should NOT be warm! Floors should be floors! Shelly, put your ear on it. No, don\'t. Yes. No.');
    yield* aside(g, 'spike', "Padlocked. Whatever is down there, it's somebody's business. Korvac's, specifically.");
  } else if (!g.flag('lab.key')) {
    yield g.say(null, 'The hatch in the garage floor. Still padlocked. Still warm. Still humming, like a fridge with a secret.');
  }
  if (g.flag('lab.key')) {
    yield g.say(null, "Shelly tried Meatloaf's Key in the padlock. It turned with a happy little click, as if it had been waiting for somebody polite.");
    g.sfx('open');
    g.set('lab.hatchOpen');
    g.refresh();
    yield g.say(null, 'The hatch swung up. Underneath: a ladder, going down into warm light. The hum got louder. So did the vinegar.');
    yield* aside(g, 'hazel', 'A SECRET BASEMENT. Under a GARAGE. Under a RANGER. I knew rangers had basements. I did not know they had SECRET basements.');
    yield* aside(g, 'spike', 'After you. I mean that in the cowardly sense.');
    const o = labObjective(g); if (o) yield g.objective(o);
  } else if (CAN_KEY(s)) {
    yield g.say(null, 'From the den comes a jingle: Meatloaf, scratching in his sleep. His collar jingles twice. Once for his tag. Once for something that is not a tag.');
    yield* aside(g, 'hazel', "Shelly! The jingle! The DOG has something! Dogs don't jingle twice for NOTHING!");
  }
}

function* keyScene(g) {
  yield g.say(null, 'Meatloaf is asleep on his bed. On his collar, next to the tag that says MEATLOAF, hangs a second, smaller thing. It is not a tag. It is a key.');
  yield* aside(g, 'hazel', 'A KEY! On the DOG! The Chief hid a key on his DOG!');
  yield g.emote('meatloaf_nap', '!');
  yield g.say('Meatloaf', [
    'Woof. (Oh. The evidence people. Hello. I have been reassigned. I guard the couch now. It has not tried anything.)',
    'Woof. (The key? The Chief put it there. "Nobody searches a dog," he said. He was right. In six years, nobody has ever searched me.)',
  ]);
  yield g.say('Meatloaf', 'Woof... (I have always wanted to be searched.)');
  yield g.say(SH, 'Meatloaf. May we have the key?');
  yield g.say('Meatloaf', 'Woof. (There is a procedure. The procedure is one belly rub. I wrote the procedure myself. Just now.)');
  yield g.say(null, 'Meatloaf rolled over, slowly, and presented the belly. It was exactly where they had left it.');
  const r = yield g.ask('Follow the procedure?', ['Rub the belly.', 'Rub the belly, by the book.']);
  yield g.say(null, r === 1
    ? "Shelly rubbed the belly strictly according to procedure. Meatloaf's back leg went like a sewing machine, and then, for the record, like two."
    : "Shelly rubbed the belly. Meatloaf's back leg went like a sewing machine, then like two sewing machines.");
  yield g.say(null, 'The key slid off the collar. It was warm, and slightly damp.');
  g.set('lab.key');
  yield g.give('thorne_hatchkey');
  yield g.say('Meatloaf', [
    'Woof. (The vans come at two. Beep, beep, beep. Men carry drums up out of the garage floor. I bark once, for the record.)',
    'Woof. (Nobody reads the record.)',
  ]);
  yield* aside(g, 'pip', 'I heard those beeps every night from the cage. I thought it was a truck backing up. It was the FLOOR backing up.');
  yield* aside(g, 'spike', "A dog with a key, guarding a hole with a padlock, in the house of a man with a badge. It's turtles all the way down. No offence, Shelly.");
  yield g.say(SH, 'None taken.');
  const o = labObjective(g); if (o) yield g.objective(o);
}

function* liftPlate(g) {
  if (LIFT_UP(g.state)) {
    const r = yield g.ask('A square steel plate in the floor: the top of the Korvac goods lift. Ride it down to the Vat Room?', ['Ride down', 'Stay up here']);
    if (r !== 0) return;
    g.sfx('elevator');
    yield g.warp('suburb_korvac_vats', 'fromLift');
    return;
  }
  yield g.say(null, ['A square seam in the concrete, two tiles wide, with oil in the cracks and four bolt heads worn shiny.', 'Something big goes up and down here. At night, probably. Nobody wears bolts shiny in the daytime.']);
  yield* aside(g, 'spike', 'A floor that goes down. Every garage has secrets. Most of them are paint.');
}

// ------------------------------------------------------------------ Ch5 end: Grumble collects Dr. Brine (TEST_KITCHEN.md step 7)
function* grumbleArrives(g) {
  if (!g.flag('boss.brine') || g.flag('lab.grumble') || S(g.state) >= 9) return;
  const late = g.flag('ch5.done');   // an old save: Grumble opened the site gate back in Ch5, so no radio call
  const [hx, hy] = HATCH;
  yield g.wait(0.4);
  yield g.say(null, 'Clank. Clank. Clank. Something is coming up the ladder behind them, one polite rung at a time.');
  g.spawnNpc('brine_up', hx, hy, { look: BRINE_DUSTED, dir: 'down' });
  yield g.walk('brine_up', [[hx - 1, hy]]);
  yield g.face('player', 'left');
  yield g.emote('player', '!');
  yield g.say(null, 'Dr. Brine climbs out of the hatch, orange from head to toe, and stands politely in the garage. He was asked to come quietly. He came very quietly. All the way up.');
  yield* aside(g, 'hazel', 'HOW LONG HAS HE BEEN BEHIND US?!');
  yield g.say('Dr. Brine', 'The whole way. You said quietly. I was quiet. It sounded good.');
  yield* aside(g, 'pip', "I heard breathing on the ladder. I assumed it was me. I'm going to start counting my own breathing.");
  g.sfx('bump'); yield g.wait(0.35); g.sfx('bump'); yield g.wait(0.35); g.sfx('bump');
  yield g.say(null, 'Knock. Knock. Knock. Slow, official knocks, from the front door.');
  yield g.say('Officer Grumble', [
    "Bellwether Police. Officer Grumble. Off duty. Mostly.",
    "I'm not coming in. I don't have a warrant. I'm just a man, standing on a driveway, for no reason at all.",
  ]);
  yield g.say('Dr. Brine', 'Oh! A guest! Come in!');
  yield g.wait(0.7);
  g.sfx('door');
  g.spawnNpc('grumble_up', 15, 11, { look: GRUMBLE, dir: 'up' });
  yield g.walk('grumble_up', [[15, 8], [10, 8]]);
  yield g.face('grumble_up', 'left');
  yield g.say('Officer Grumble', ['...He invited me in.', "No warrant needed. He invited me in. He said 'Sounds good.'"]);
  yield g.say(null, 'Grumble looks at the open hatch. He looks down the ladder. He looks at Dr. Brine, who is orange. He takes out the small notebook and writes for a long time. He underlines something three times.');
  if (g.flag('lab.log')) {
    yield g.say(SH, 'There is a book downstairs. The drums go to Warehouse B. Every batch is signed "D."');
    yield g.say('Officer Grumble', [
      'Warehouse B. Site One. My gate.',
      "Two nights a week I've been guarding the mailbox of a chip factory. Waving the van through. Lonnie always waves back.",
      "...And 'D.' I know a lot of D's. I'll get to all of them. I've got a notebook.",
    ]);
  } else {
    yield g.say(SH, 'The orange powder goes in the chips.');
    yield g.say('Officer Grumble', ["And the chips go everywhere.", "There'll be a ledger down there. There's always a ledger. My people will find it. My people love a ledger."]);
  }
  yield g.say('Officer Grumble', 'Dr. Lyle Brine. You are coming with me.');
  yield g.say('Dr. Brine', 'Sounds good.');
  yield g.say('Officer Grumble', 'You have the right to remain silent. Do you understand?');
  yield g.say('Dr. Brine', 'Sounds good.');
  yield g.say('Officer Grumble', "...I'm going to need a different form for this.");
  if (!late) {
    yield g.say(null, 'He picks up his radio.');
    yield g.say('Officer Grumble', [
      'Site One, this is Grumble. Open the west gate. Four visitors coming through. Same four.',
      "...Yes. Them. No, I don't like it. I'm starting to respect it, though. Grumble out.",
    ]);
    g.set('ch5.done');
    yield g.say('Officer Grumble', ["Gate's open. Go find your duck.", '...And turtle. Thanks for filling out a basement correctly. Nobody ever does.']);
  } else {
    yield g.say('Officer Grumble', "The site gate's already open for you. I keep forgetting I did that. It was a weird day. They're all weird days.");
  }
  g.set('lab.grumble');
  yield g.walk('grumble_up', [[15, 8], [15, 11]]);
  g.removeNpc('grumble_up');
  yield g.walk('brine_up', [[8, 8], [15, 8], [15, 11]]);
  yield g.say('Dr. Brine', 'Goodbye! This was lovely! ...Was it? Sounds good.');
  g.removeNpc('brine_up');
  g.sfx('door');
  if (g.has('k7_jar') && !g.flag('plumb.k7')) yield* aside(g, 'spike', 'That jar we took. Professor Plumb would want a look. He likes anything with a lid and a mystery in it. He lives at the far end of the Drive.');
  if (!late) {
    yield* aside(g, 'hazel', 'The GATE! The gate is OPEN! Quack, we are COMING! Everybody walk fast! Shelly, walk medium!');
    yield g.say(SH, 'West, then. Through the park, through the city.');
    yield g.objective('Grumble opened the site gate. Head back through the park and the city, west to the Lumen construction site.');
  }
}

function* crateCheck(g) {
  yield g.say(null, 'Crates of Korvac Krisps, stacked to the ceiling. "JUST GO ALONG WITH IT." The shipping labels have been peeled off, carefully, by someone who owns a label maker.');
  yield* aside(g, 'pip', 'Those are the crates. From the handshake. Same ones. I sat on one. I know its texture.');
}
function* bagCheck(g) {
  yield g.say(null, 'A bag of Korvac Krisps. FREE SAMPLE. Under the logo, small: "Just Go Along With It."');
  if (g.inParty('pip')) yield g.say('Pip', "Don't eat those. I licked one in the vending machine. ONE lick. I agreed with a mop for an hour.");
  else yield* aside(g, 'hazel', "It smells like cheese powder and... agreeing. Is that a smell? It is now.");
}

