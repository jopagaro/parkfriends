// Green Shire Suburb — interiors.
//   suburb_lab       Professor Plumb's secret lab        (door spawn 'door'; exit -> suburb:fromLab)
//   suburb_spike     Spike's house (Gloria)              (-> suburb:fromSpike)
//   suburb_hoa       HOA clubhouse + master valve        (-> suburb:fromHOA)
//   suburb_feldman   the Feldmans + Mr. Buttons          (-> suburb:fromFeldman)
//   suburb_doug      Doug & Linda (Doug is mowing)        (-> suburb:fromDoug)
//   suburb_nguyen    Nora, kid detective                 (-> suburb:fromNguyen)
//   suburb_gnome_hq  Gnome Local 9, under the shed       (-> suburb:fromShed)
import { defineMap } from '../world/map.js';
import { T } from '../art/terrain.js';
import { P, room, exitDoor, restScript, st, aside, LOOK } from './suburb_kit.js';

const SH = 'Shelly';
const said = (g, who, t) => g.say(who, t);
// wall-mounted decor sits on the floor line of row 1 (sorts in front of the wallface)
const wallDecor = (m, name, x, o = {}) => P(m, name, x, 1, o);
// flat rug with its top-left at tile (x, y)
const rug = (m, x, y, w, h, color) => P(m, 'rug', x, y, { w, h, color, dx: -8, dy: -16, solid: false });
// left-anchored props (counter/shelf): place so they start at tile x
const left = (m, name, x, y, o = {}) => P(m, name, x, y, { dx: -8, ...o });
// a check that reads one of several lines, in order, then repeats the last
function cycle(key, lines) {
  return function* (g) {
    const i = g.flag(key) || 0;
    yield g.say(null, lines[Math.min(i, lines.length - 1)]);
    g.set(key, i + 1);
  };
}

// =====================================================================================
//  PROFESSOR PLUMB'S SECRET LAB
// =====================================================================================
function* labCutscene(g) {
  if (!g.flag('suburb.spikePassword') || g.flag('ch2.rootphone')) return;
  yield g.wait(0.4);
  yield g.say('???', "If you're from the HOA, the gnomes aren't mine. If you're from Lumen, I have a hedgehog.");
  yield g.walk('player', [[11, 7]]);
  yield g.say('Spike', "He has a hedgehog. Hello.");
  yield g.face('plumb', 'down');
  yield g.emote('plumb', '!');
  yield g.say('Professor Plumb', "...Oh. Oh! The turtle from the pond! Shelly. I call you Shelly. In my head. I hope that's-- it IS? Good heavens. I've been calling a turtle by her correct name for six years and I didn't know.");
  yield g.say(null, 'Professor Plumb applied lavender hand cream. The whole room got about four percent more lavender.');
  yield g.emote('hazel', '!');
  yield* aside(g, 'hazel', "THAT'S THE SMELL! The feather by the reeds! Engine oil and THAT! I KNEW it! I knew it in my nose!");
  yield g.say('Professor Plumb', "I haven't left the house in nine days. Except once. We'll get to once. I've gone through eleven tubes. It helps me think. ...It does not help me think. I just like it.");
  yield g.say(SH, 'You stopped coming. To the pond.');
  yield g.say('Professor Plumb', "I know. I'm sorry. Come here. Let me show you why. I built a telephone for dirt.");
  yield g.walk('plumb', [[12, 5]]);
  yield g.face('plumb', 'right');
  yield g.say('Professor Plumb', [
    "The park has been humming. You've felt it. Everything with feet has felt it. The gnomes walked off their lawns. The sprinklers started writing tickets.",
    "My neighbor Doug hasn't stopped mowing since March, but that's unrelated. I thought: something down there is trying to say something.",
    "So I built this. The Rootphone. It listens to soil vibration and translates it into the nearest English. It has never once worked. Let's try it with an audience.",
  ]);
  yield g.face('plumb', 'down');
  g.sfx('blip', 0.6);
  yield g.music('mystery');
  yield g.shake(0.8, 2);
  yield g.say(null, 'The Rootphone crackled. The floor hummed. A cable down the hole in the floor went taut, then slack. Then, from very far down, very politely:');
  yield g.shake(0.5, 1);
  yield g.say('The Ground', '...ow.');
  yield g.wait(0.8);
  yield g.say('The Ground', '...ow.');
  yield g.wait(0.6);
  yield* aside(g, 'hazel', "...Did the ground just say \"ow\"?");
  yield g.say('Professor Plumb', 'Nine days. One word. Very politely.');
  const hurt = yield g.ask('What do you say?', ["It's hurt.", '(Listen.)']);
  if (hurt === 0) yield g.say(SH, "It's hurt.");
  else yield g.say(null, 'Shelly put her ear to the floor and listened. Under the hum, something was hurting.');
  yield g.say('Professor Plumb', [
    "Something under the park is hurt. The old surveys call it the Heartroot: one root knot, older than the town. Every tree in the neighborhood grows from it. And something has been making it worse.",
    "Then last night -- Tuesday -- I finally went back to the pond. First time in nine days. I brought peas. I was going to apologize to Quack.",
    "Your neighbor. White duck, blue wingtips, says good morning to absolutely everyone. She'd waited up.",
    "The ground shook. Hard. And Quack flew. South. Fast. Faster than I've ever seen a duck fly. Ducks are not built for urgency.",
    "And behind Quack, with its headlights off: a white pickup truck. LUMEN DEVELOPMENT on the door.",
  ]);
  yield g.emote('player', '...');
  yield g.say(SH, '...Quack.');
  yield* aside(g, 'hazel', "A TRUCK? Chasing a DUCK? That's -- you can't -- there are RULES. Probably! Somewhere!");
  if (g.inParty('pip')) {
    yield g.say('Pip', 'Tuesday night. A truck at the pond. A handshake at the ranger station. Same night.');
    yield g.say('Professor Plumb', '...What handshake? And -- forgive me -- who is the hamster?');
    yield g.say('Pip', "Pip. Witness. Big hair, sunglasses, big hands. I'll draw you a diagram later. I'm great at diagrams. They're mostly arrows.");
  }
  yield g.say('Professor Plumb', "I came home and built this instead of telling anyone. Who would believe a man who talks to ducks? ...Don't answer that. The squirrel is making a face.");
  yield g.say('Professor Plumb', "Take the Rootphone. Hold it near anything old and big and rooted, and listen. I'm slow now, Shelly. ...Yes. I heard it. I said it to a turtle. But you have a shell, and this needs a shell.");
  const ok = yield g.give('rootphone');
  g.set('ch2.rootphone');
  if (!ok) g.set('suburb.rootphoneOwed');
  yield g.say('Professor Plumb', "Quack went south. Past the fountain, past the South Gate. Whatever's in your way, be polite to it first.");
  yield g.walk('spike', [[10, 11], [10, 7]]);
  yield g.face('spike', 'right');
  yield g.say('Spike', "I'm coming.");
  yield g.face('plumb', 'left');
  yield g.say('Professor Plumb', "Spike! You're security!");
  yield g.say('Spike', [
    "I'm bored of security. Security is standing next to a door. I have stood next to a great many doors, Professor. I would like to go stand next to something important.",
    "Also, the turtle needs someone with presence. No offense.",
  ]);
  yield g.say(SH, 'None taken. I have patience. You have presence.');
  yield* aside(g, 'hazel', "And I have SPEED. And Steven! We're a whole thing now!");
  yield* aside(g, 'pip', "And I fit through things. Big team, small door? I'm your guy.");
  yield g.join('spike', 6);
  g.set('ch2.spikeJoined');
  g.set('ch2.done');
  yield g.face('plumb', 'down');
  yield g.say('Professor Plumb', "Take care of each other. And -- wait. Here.");
  const ok2 = yield g.give('suburb_handcream');
  if (ok2) g.set('suburb.handcream');
  yield g.say('Professor Plumb', "For luck. It's not luck. It's moisturizer.");
  yield g.objective('Return to Bellwether Park and head for the South Gate. Quack went south.');
}

// Ch5 part 2 (optional): the jar of K-7 from the Test Kitchen, under the microscope. Sets plumb.k7.
function* plumbK7(g) {
  yield g.say(SH, 'Professor. This was under Chief Thorne\'s garage.');
  yield g.say(null, 'Shelly sets the jar of ZESTY (K) on the bench. It is very orange. It is the orange of a smile that wants something.');
  yield g.say('Professor Plumb', [
    "Under his GARAGE? Good heavens. I've had a cable in the ground for nine days and I thought half that hum was his dishwasher.",
    "Gloves. Goggles. Hand cream. ...The hand cream isn't protocol. The hand cream is me.",
  ]);
  if (g.inParty('pip')) {
    yield g.say(g.name('pip'), 'Can I lick it? For science?');
    yield g.say('Professor Plumb', 'No.');
  }
  yield g.say(null, 'He taps one grain onto a glass slide and tucks it under a brass microscope with a duck sticker on it. He looks for a long time. He says "hm" eleven times.');
  yield g.say('Professor Plumb', [
    "Oh, that's clever. That's horrible and clever. Mostly horrible.",
    "It doesn't make you obedient. It makes you agreeable. Which is worse.",
    "Obedient people know somebody's giving the orders. Agreeable people think it was their own idea. They agree with you, and then with whoever spoke last.",
  ]);
  yield g.say(null, "He hands the jar back to Shelly very gently, the way you'd hand back a sleeping wasp.");
  yield g.say('Professor Plumb', "Keep it sealed. It's evidence. And if anyone offers you a free snack with a slogan on it, Shelly, be a turtle about it. Slowly. Read the bag.");
  g.set('plumb.k7');
}

function* plumbTalk(g) {
  const s = st(g);
  if (!g.flag('suburb.spikePassword') && !g.flag('ch2.rootphone')) {
    yield g.say('Professor Plumb', "NOT NOW. BUSY. ...How did you get in here? Spike doesn't let ANYONE in. Spike barely lets ME in.");
    return;
  }
  if (!g.flag('ch2.rootphone')) { yield* labCutscene(g); return; }
  if (g.flag('suburb.rootphoneOwed') && !g.has('rootphone')) {
    yield g.say('Professor Plumb', "You forgot the Rootphone! Your bag was full. Of snacks, I assume. Good. Here.");
    if (yield g.give('rootphone')) g.unset('suburb.rootphoneOwed');
    return;
  }
  if (!g.flag('suburb.handcream')) {
    yield g.say('Professor Plumb', "You didn't take the hand cream. Take the hand cream. I have forty more. I counted. Forty-one.");
    if (yield g.give('suburb_handcream')) g.set('suburb.handcream');
    return;
  }
  if (g.has('k7_jar') && !g.flag('plumb.k7')) { yield* plumbK7(g); return; }
  if (s <= 3) {
    yield g.say('Professor Plumb', g.random([
      "The South Gate. Quack went south. Whatever's in your way, be polite to it first. Then be a turtle about it.",
      "If the Rootphone says anything besides \"ow,\" write it down. Or remember it. Turtles have wonderful memories. I read that. I hope it's true.",
      "I'm going to sleep for fourteen hours now. On the cot. It's labeled COT, so I'll find it.",
      "There's a man at the fountain who feeds one pigeon. Every morning, same bench. We used to nod at each other. ...If you see him, tell him I'm all right. He won't ask. He'd want to.",
    ]));
    yield* aside(g, 'spike', "Professor. Water the lavender. Don't let the gnomes do it. They over-water out of solidarity.");
  } else if (s === 4) {
    yield g.say('Professor Plumb', [
      "A goose. With a crown. Sealing a gate. I fed that goose for six years and he never once said thank you. In hindsight, that was the first sign of royalty.",
      "The park copies what it sees, Shelly. And it has seen a great many people put on hats and tell other people where they can't go.",
    ]);
  } else if (s === 5) {
    yield g.say('Professor Plumb', [
      "Quack's tag! The raccoons had it? Then Quack was in the city. Alive. Ducks shed tags under stress. I've read papers.",
      "I've WRITTEN a paper. Nobody read it. It was called \"Ducks: An Appreciation.\" Eleven pages. Four were pictures.",
    ]);
  } else if (s === 6) {
    yield g.say('Professor Plumb', "A permit! Stamped three times! You've navigated municipal bureaucracy. I once spent three years appealing a library fine. I lost. I still have the book.");
  } else if (s === 7) {
    yield g.say('Professor Plumb', [
      "Quack! Oh, Quack. You're all right. You're thinner. You're braver. Both, I think.",
      "And the splinter... in the Rootphone it speaks in sentences now? \"They want to take out my heart.\"",
      "...Oh, Shelly. Go. Go, go, go. I'll keep the kettle on. I don't have a kettle. I'll buy one.",
    ]);
    yield* aside(g, 'quack', "Good morning, Professor. ...Sorry. I've been saving it for nine days. Good morning.");
  } else if (s === 8) {
    yield g.say('Professor Plumb', [
      "Victor Lumen. I knew him, a little. He designed the fountain plaza. He cried at the ribbon cutting.",
      "He loves that park. That's the problem. People will do anything to something they love if they've stopped listening to it.",
    ]);
  } else {
    yield g.say('Professor Plumb', [
      "The ground doesn't say \"ow\" anymore. Mostly it says \"hm.\" Contentedly. Like a cat on a warm car.",
      "I've used two tubes of hand cream celebrating. That's a normal amount.",
    ]);
  }
}

defineMap('suburb_lab', {
  name: "Plumb's Lab", w: 22, h: 14, music: 'lab', bg: 'suburb', ground: T.TILE,
  build(m) {
    room(m, 22, 14, T.TILE, { wall: 'lab', exitX: 11 });
    exitDoor(m, 11, 14, 'suburb', 'fromLab');
    // back wall: machines left and right, Quack's photo wall in the middle
    for (const x of [2, 4, 6]) P(m, 'labmachine', x, 2, { seed: x });
    P(m, 'bookshelf', 8, 2);
    wallDecor(m, 'window', 10);
    P(m, ['noticeboard', 'sign'], 12, 2);
    P(m, 'bookshelf', 14, 2, { seed: 4 });
    for (const x of [16, 18]) P(m, 'labmachine', x, 2, { seed: x + 3 });
    P(m, 'plant', 20, 2, { kind: 'lavender', color: '#b48ad8' });
    // the Rootphone bench, and the hole he dug through his own floor
    P(m, 'table', 14, 5, { color: '#8a8aa8' });
    m.rect(T.SOIL, 15, 6, 3, 2);
    P(m, 'manhole', 16, 7, { solid: false });
    // his desk, the cot, the fridge, the hand cream, the backup rootphone
    P(m, 'desk', 4, 6); P(m, 'chair', 4, 7);
    P(m, 'bed', 19, 7, { color: '#7a6a9a' });
    P(m, 'fridge', 2, 10);
    left(m, ['shelf'], 16, 11, { w: 2, color: '#e8dcf0' });
    P(m, 'trashcan', 19, 11, { color: '#b48ad8' });
    P(m, 'labmachine', 3, 12, { seed: 9, small: true });
    P(m, 'plant', 20, 12);
    P(m, 'watercooler', 7, 12);
    P(m, 'printer', 7, 5);
    m.check(7, 5, function* (g) { yield g.say(null, 'A printer, connected to the Rootphone, printing readouts. Page after page: "ow." "ow." "ow." He has been three-hole-punching them. There are four binders.'); });
    m.npc('labmouse', 18, 9, { critter: 'mouse', wander: 2, talk: function* (g) {
      yield g.say('Lab Mouse', st(g) >= 9 ? "The ground says \"hm\" now. I've moved my bed closer to the hole. It's like a heater, but for feelings." : "I'm not an experiment. I just live here. I pay rent in crumbs. He has never once collected.");
    } });
    m.npc('protoduck', 6, 9, { critter: 'rubberduck', dir: 'right', talk: function* (g) {
      yield g.say(null, 'A rubber duck with a label: QUACK (PROTOTYPE). You press it. It squeaks. It sounds a lot like "good morning."');
      yield g.say(SH, '...It is not a very good likeness. Keep it anyway.');
    } });
    rug(m, 9, 8, 5, 3, '#7a5aa8');

    m.onEnter(labCutscene);
    m.npc('plumb', 11, 5, { look: LOOK.plumb, dir: 'up', talk: plumbTalk });
    m.npc('spike', 9, 11, { party: 'spike', dir: 'up',
      when: s => s.flag('suburb.spikePassword') && !s.flag('ch2.spikeJoined'),
      talk: function* (g) { yield g.say('Spike', "I'm not here. I'm security. Security is a state of mind. Go talk to him."); } });

    // ---- examine everything
    const machines = [
      'A cabinet of dials. One dial is labeled LOUDER. One is labeled LOUDER (CAREFUL). One is labeled DO NOT.',
      'A machine with a screen showing a single wavy line. Every few seconds the line flinches.',
      'A tall machine with a bubbling glass tube on top. The tube contains lavender hand cream. "For thermal reasons," says a sticky note. A second note: "Not really."',
    ];
    for (const [i, x] of [2, 4, 6].entries()) m.check(x - 1, 2, function* (g) { yield g.say(null, machines[i]); }, { w: 2 });
    m.check(15, 2, function* (g) { yield g.say(null, 'A machine humming at exactly the same pitch as the ground. It has been doing that for nine days. So has the ground.'); }, { w: 2 });
    m.check(17, 2, function* (g) { yield g.say(null, 'A big friendly button. The label underneath has been scratched out and replaced with: "PROBABLY FINE."'); }, { w: 2 });
    m.check(8, 2, function* (g) {
      yield g.say(null, 'Books: "Soil: A Listener\'s Guide." "Roots & Their Feelings (Second Edition, Fewer Feelings)." "Ducks: An Appreciation" by Prof. P. Plumb. There are nine copies.');
    });
    m.check(14, 2, function* (g) {
      yield g.say(null, '"Bellwether Park: A History." A bookmark at the chapter on the 1890s fountain, which was "removed, or perhaps simply covered over."');
    });
    m.check(10, 1, function* (g) {
      yield g.say(null, 'Photos pinned around the window. Quack, 2019. Quack, 2020. Quack, eating. Quack, judging someone else\'s bread. Quack, saying good morning (blurry).');
      yield g.say(SH, 'That is a good one.');
    });
    m.check(12, 2, function* (g) {
      yield g.say(null, 'A whiteboard. DIRT + LISTENING = ? Below it, in different ink: "ask the turtle." Below that: "the turtle can\'t talk, Percival." Below that: "TRY."');
    });
    m.check(13, 5, function* (g) {
      if (!g.flag('ch2.rootphone')) yield g.say(null, 'A brass handset wired to a car battery, a hearing aid and a garden trowel. A label: ROOTPHONE (DO NOT ANSWER).');
      else yield g.say(null, 'An empty cradle where the Rootphone used to sit. A note: "Gone with Shelly. Good."');
    }, { w: 2 });
    m.check(15, 6, function* (g) {
      yield g.say(null, 'Four floor tiles pried up, and a neat round hole dug into the soil underneath. A cable runs down into the dark. You can feel the hum through your feet.');
      if (g.has('rootphone')) {
        const s = st(g);
        yield g.say(null, 'Shelly holds the Rootphone over the hole.');
        if (s >= 9) yield g.say('The Ground', '...hm.');
        else if (s >= 7) yield g.say('The Ground', 'ow. stop. please. they want to take out my heart.');
        else yield g.say('The Ground', '...ow.');
      }
    }, { w: 3, h: 2 });
    m.check(4, 6, function* (g) {
      yield g.say(null, 'His computer. 214 unread emails. 211 are from the Green Shire HOA. Subject lines: "Re: Gnomes." "Re: Re: Gnomes." "URGENT: Lavender Odor Complaint (Doug)."');
    });
    m.check(19, 6, function* (g) {
      yield g.say(null, 'A camp cot with a lavender blanket. A label on the frame reads: COT. Another, smaller: "(so I can find it)." A third, in shakier handwriting: "found it."');
      if (st(g) >= 3) yield g.say(null, 'There is a Professor-shaped dent in it now. He found it.');
    }, { h: 2 });
    m.check(2, 10, cycle('suburb.labFridge', [
      'A mini fridge. One yogurt, labeled DO NOT EAT (EXPERIMENT). The same yogurt is also labeled DO NOT EAT (YOGURT).',
      'The yogurt is still there. Both labels are still true.',
    ]));
    m.check(16, 11, function* (g) {
      yield g.say(null, 'A pyramid of Lavender Hand Cream tubes. 31. No -- 32. Someone just put one back. Nobody is near it.');
      yield* aside(g, 'hazel', "It's like a SHRINE. To SMELLING NICE.");
    }, { w: 2 });
    m.check(19, 11, function* (g) { yield g.say(null, 'A bin of empty hand cream tubes, each one rolled up from the bottom with surgical precision.'); });
    m.check(3, 12, function* (g) { yield g.say(null, 'THE BACKUP ROOTPHONE. It is a toaster with a funnel taped to it. It has never worked either, but in a different way.'); });
    m.check(7, 12, function* (g) { yield g.say(null, 'A water cooler full of iced tea. A sign: PLEASE DO NOT TELL THE HOA THIS IS A TEA COOLER. Taped beneath it, already: a citation from the HOA.'); });
    m.check(20, 2, function* (g) { yield g.say(null, 'A pot of lavender. He grows his own now, "to cut out the middleman." The middleman is the hand cream company. They sent a card. It says WE MISS YOU.'); });
    m.check(20, 12, function* (g) { yield g.say(null, 'A fern. A label: "FERN (CONTROL GROUP)." It looks very calm. It has never been asked anything.'); });
  },
});

// =====================================================================================
//  SPIKE'S HOUSE
// =====================================================================================
function* gloriaTalk(g) {
  const s = st(g), spikeHere = g.inParty('spike');
  if (s <= 2 || !spikeHere) {
    if (g.flag('ch2.spikeJoined')) {
      yield g.say('Gloria', "Where's Spike? Out with you, I hope. He's been so restless. He used to pace around the trophies. Now he paces around the neighborhood.");
      return;
    }
    yield g.say('Gloria', [
      "Oh! Visitors. I'm Gloria. Have you seen Spike? Small, round, faintly disappointed in you?",
      "He goes out at night now. He comes back smelling like lavender and vigilance.",
      "Retirement's been hard on him. Three Best In Shows and then -- nothing. You can't just STOP being magnificent. Where does it go?",
    ]);
    return;
  }
  if (s === 3) {
    yield g.say('Gloria', "Spike! You've brought friends! He's never had friends. He had judges.");
    yield g.say('Spike', 'I had admirers.');
    yield g.say('Gloria', 'He had judges. Bring him home for supper. He eats one mealworm and pretends it\'s beneath him.');
  } else if (s === 4) {
    yield g.say('Gloria', "I saw on the news a goose crowned himself. They never crowned Spike. They don't crown hedgehogs. Spike wrote a letter.");
    yield g.say('Spike', 'Two letters. The second one was shorter and more hurtful.');
  } else if (s <= 6) {
    yield g.say('Gloria', "Downtown? Spike hasn't been downtown since the 2017 Exhibition. He came back changed. He'd seen a revolving door.");
    yield g.say('Spike', 'It went around, Gloria. It just kept going around.');
  } else if (s <= 8) {
    yield g.say('Gloria', "There's a duck now? Spike has always said ducks have no stage presence. He's going to be insufferable about it. Supportively.");
    yield* aside(g, 'quack', "...Good morning, Gloria.");
    yield g.say('Spike', "...She has some stage presence. A little. Don't tell her.");
  } else {
    yield g.say('Gloria', "He's marching in the parade! I've pressed his ribbon. I pressed it twice. He made me do it a third time.");
  }
}
defineMap('suburb_spike', {
  name: "Spike's House", w: 16, h: 11, music: 'home', bg: 'suburb', ground: T.CARPET,
  build(m) {
    room(m, 16, 11, T.CARPET, { wall: 'wallpaper', exitX: 8 });
    exitDoor(m, 8, 11, 'suburb', 'fromSpike');
    P(m, 'plant', 1, 2);
    // trophy case: three bookshelves shoulder to shoulder (each shows a trophy)
    P(m, 'bookshelf', 2, 2, { seed: 1 });
    P(m, 'bookshelf', 3, 2, { seed: 2, dx: 8 });
    P(m, 'bookshelf', 5, 2, { seed: 3 });
    wallDecor(m, 'window', 7);
    wallDecor(m, 'window', 10);
    P(m, 'tv', 11, 2);
    P(m, 'stove', 13, 2);
    P(m, 'fridge', 14, 2);
    P(m, 'sofa', 11, 5, { color: '#2a8a6a' });
    rug(m, 5, 5, 5, 3, '#c8504a');
    P(m, 'chair', 4, 7, { color: '#a85a4a' });
    P(m, 'table', 11, 8, { color: '#a87a4a' });
    rug(m, 1, 9, 2, 1, '#a83a5a');
    m.present(14, 9, 'suburb_ribbon', 'suburb.ribbon');
    P(m, 'plant', 14, 5, { seed: 3 });
    P(m, 'piano', 5, 9, { color: '#4a2a2a' });
    P(m, 'plant', 1, 6, { seed: 8 });
    P(m, 'chair', 10, 8, { color: '#a87a4a' });

    m.npc('gloria', 13, 6, { look: LOOK.gloria, dir: 'left', talk: gloriaTalk });

    m.check(2, 2, function* (g) {
      yield g.say(null, 'BEST IN SHOW, 2014. Greater Bellwether Small Mammal Exhibition. Spike\'s first. The engraver spelled SPIKE correctly. Spike still seems suspicious about it.');
    });
    m.check(3, 2, function* (g) {
      yield g.say(null, 'BEST IN SHOW, 2015. The judges\' notes, framed beside it: "Posture: commanding. Quills: immaculate. Attitude: noted."');
    });
    m.check(4, 2, function* (g) {
      yield g.say(null, 'An empty spot on the shelf. It is dusted daily. A tiny card reads: 2016.');
      if (g.inParty('spike')) {
        yield g.say('Spike', "We don't talk about 2016.");
        yield* aside(g, 'hazel', "You said that at the gate! You can't keep not-talking about it! What HAPPENED?");
        yield g.say('Spike', "...A guinea pig. In a cape. The judges were weak, Hazel. The judges were WEAK.");
      }
    });
    m.check(5, 2, function* (g) {
      yield g.say(null, 'BEST IN SHOW, 2017. The comeback. Spike retired the next morning by refusing, with great dignity, to get into the carrier.');
    });
    m.check(7, 1, function* (g) { yield g.say(null, 'Through the window: Hedgerow Court. A gnome walks past carrying a sign. It looks in, nods professionally, and keeps walking.'); });
    m.check(8, 1, function* (g) {
      yield g.say(null, 'A framed photo: Spike at the 2015 Exhibition on a velvet pillow, looking past the camera at something only he could see.');
      yield* aside(g, 'spike', 'It was the exit. I was looking at the exit. It\'s called composure.');
    });
    m.check(9, 1, function* (g) { yield g.say(null, 'A cross-stitch: "HOME IS WHERE THE QUILLS ARE." There are a few actual quills in the cushion underneath it.'); });
    m.check(10, 1, function* (g) { yield g.say(null, 'Through the other window: the purple house. Spike\'s nose prints are on the glass at exactly the height of "vigilant." Gloria has stopped cleaning them. She says they\'re his work.'); });
    m.check(11, 2, function* (g) { yield g.say(null, 'A TV with a VCR blinking 12:00. On top: a tape labeled "EXHIBITION 2017 (FINALS) (DO NOT TAPE OVER) (GLORIA)."'); });
    m.check(13, 2, function* (g) { yield g.say(null, 'A pot of mealworm soup on low. Gloria makes it every Sunday. Spike eats one spoonful, sighs like a man who has seen Paris, and leaves the room.'); });
    m.check(14, 2, function* (g) { yield g.say(null, 'On the fridge: a calendar. Every square says "walk Spike." Every square is crossed out with "Spike declined."'); });
    m.check(11, 5, function* (g) { yield g.say(null, 'A green sofa. There\'s a hedgehog-shaped dent at one end, exactly in the middle of the best cushion.'); }, { w: 2 });
    m.check(4, 7, function* (g) {
      yield* restScript(g, 'Shelly settled into Gloria\'s good armchair. It is the most comfortable chair in Green Shire. Spike knows. Spike has tested them all.');
    });
    m.check(11, 8, function* (g) { yield g.say(null, 'A grooming kit: a soft brush, a tiny comb, and a bottle of Quill Shine labeled "COMPETITION ONLY." The seal is broken. Recently.'); });
    m.check(1, 9, function* (g) {
      yield g.say(null, 'Spike\'s bed: a velvet pillow on top of another velvet pillow. A third velvet pillow sits nearby, on standby.');
    }, { w: 2 });
    m.check(4, 9, function* (g) {
      yield g.say(null, 'Gloria\'s piano. She plays the Exhibition processional every morning at eight. Spike pretends not to know it. Spike hums the harmony.');
    }, { w: 3 });
    m.check(1, 6, function* (g) { yield g.say(null, 'A fern in a pot shaped like a hedgehog. Spike has never acknowledged it. He walks around it the long way.'); });
    m.check(1, 2, function* (g) { yield g.say(null, 'A spiky little cactus. Gloria bought it to keep Spike company. They have not spoken in four years.'); });
    m.check(14, 5, function* (g) { yield g.say(null, 'A rubber plant. Its pot has a ribbon on it that says PARTICIPANT. Spike gave it to the plant. It was not a kindness.'); });
  },
});

// =====================================================================================
//  HOA CLUBHOUSE
// =====================================================================================
function* marjorieTalk(g) {
  const s = st(g);
  if (s <= 2 && !g.flag('suburb.valveOff')) {
    if (g.flag('suburb.valveBeaten')) {
      yield g.say('Loretta', "You got past the -- staff! Go on, the valve's right there. In the back. Righty tighty. Lefty... also tighty, I think. It's a strange valve.");
      return;
    }
    yield g.say('Loretta', [
      "Welcome to the Green Shire Homeowners' Association Clubhouse. Are you a homeowner?",
      "...You live in a shell? That's technically a homeowner. Darlene would disagree. Darlene disagrees professionally.",
      "The sprinklers in the back room have locked us out of our own irrigation. They're enforcing bylaws we haven't even written yet.",
      "The master valve's back there. Past the... staff. I'd go, but I'm the secretary. If I stop taking minutes, the meeting might end. Nobody in there is ready for that.",
    ]);
    yield g.objective('Get past the sprinklers in the HOA back room and shut off the master valve.');
    return;
  }
  if (s <= 2) {
    yield g.say('Loretta', "The sprinklers are off. It's so quiet. I can hear the committee now. Oh no. I can hear the committee now.");
    if (!g.flag('suburb.guestPass')) yield g.say('Loretta', "Go tell Darlene! She's at the fence on Green Shire Drive. She'll want to laminate something.");
  } else if (s === 3) yield g.say('Loretta', "Day ten of the mailbox meeting. I've filled four steno pads. I've started drawing little ducks in the margins. Bert moved to enter the ducks into the record. Motion carried.");
  else if (s === 4) yield g.say('Loretta', "Darlene asked me to draft a letter to the goose. \"Dear Your Majesty, re: honking.\" I've been stuck on the second sentence since lunch.");
  else if (s === 5) yield g.say('Loretta', "We received a tax bill from the raccoons. Darlene paid it out of spite. She said, \"At least it's a system.\"");
  else if (s === 6) yield g.say('Loretta', "You completed a Form 27B/6? With all three stamps? I've only ever dreamed. May I... may I hold it? No. No, that would be unprofessional. ...Later, maybe.");
  else if (s <= 8) yield g.say('Loretta', "Lumen sent the HOA a gift basket. Darlene sent it back unopened. With notes. Footnotes, actually. It came back heavier.");
  else yield g.say('Loretta', "We're in the parade! The committee finally agreed on a float height. It's 42 inches. Like a mailbox. That's not a coincidence. Nothing is anymore.");
}
const COMMITTEE = {
  bert: function* (g) {
    const s = st(g);
    if (s <= 2) yield g.say('Chairman Bert', "The motion on the floor: mailboxes shall be no taller than 42 inches. I move we amend to 42 and one half. ...Discussion?");
    else if (s <= 6) yield g.say('Chairman Bert', `Day ${s + 7}. We're at 42 and three-eighths. That's progress. Don't let anyone tell you that isn't progress.`);
    else if (s <= 8) yield g.say('Chairman Bert', 'A Lumen fellow came in and said "the future doesn\'t have mailboxes." We adjourned for the first time in two weeks. To yell.');
    else yield g.say('Chairman Bert', 'We passed it! Forty-two inches. Exactly what it was in 1987. Democracy is a circle.');
  },
  edna: function* (g) {
    const s = st(g);
    if (s <= 2 && !g.flag('suburb.valveOff')) yield g.say('Edna', "Point of order: the gnomes have walked off the lawns, the sprinklers have seized the valve, and we are discussing MAILBOXES. ...Seconded, by the way. I like mailboxes.");
    else if (s <= 2) yield g.say('Edna', "The turtle turned off the valve? Move to give the turtle a plaque. ...No second? Bert. BERT.");
    else if (s <= 6) yield g.say('Edna', "I've proposed we recognize the gnomes as garden staff. Bert says it's out of order. Bert says everything's out of order. Bert is out of order.");
    else yield g.say('Edna', "My mailbox has been 42 inches since 1987. I measured it this morning. It's 41. It's shrinking, or I'm growing. At my age, either is news.");
    yield* aside(g, 'spike', 'Edna judged the 2014 bake-off. She was fair. Terrifyingly fair.');
  },
  walt: function* (g) {
    const s = st(g);
    if (s <= 2) yield g.say('Walt', "I've been in this meeting nine days. My wife thinks I'm at the hardware store. I wish I were at the hardware store. I'd buy a hinge. Just to hold something that moves.");
    else if (s <= 6) yield g.say('Walt', "My wife found out about the meeting. She brought me a sandwich and left. I think she's proud? It's hard to tell through the window.");
    else yield g.say('Walt', "I finally went to the hardware store. Bought the hinge. It's on nothing. I just open and close it. It's the best purchase I've made.");
  },
};
function* guardTalk(g) {
  if (g.flag('suburb.valveBeaten')) return;
  if (!g.flag('pip.rescued') && st(g) < 2) {
    yield g.say('HOA Sprinkler', 'HSSSST. RESTRICTED AREA. STATE YOUR LAWN.');
    yield* aside(g, 'hazel', "Not now, sprinkler! Hamster first. Chief Thorne's house, Shelly. Then we come back and argue with the plumbing.");
    return;
  }
  yield g.say('HOA Sprinkler', "HSSSST. RESTRICTED AREA. AUTHORIZED IRRIGATION PERSONNEL ONLY. STATE YOUR LAWN.");
  yield g.say(SH, 'I live in a pond.');
  yield g.say('HOA Sprinkler', 'A POND IS A LAWN THAT HAS GIVEN UP. VIOLATION 22-F.');
  const r = yield g.ask('The sprinklers spray a warning arc across the doorway.', ['Stand your ground', 'Back away']);
  if (r !== 0) { yield g.say('HOA Sprinkler', 'COMPLIANCE NOTED. HSSST.'); return; }
  const res = yield g.battle('suburb_valve', { canLose: true });
  if (res === 'lose') {
    g.heal();
    yield g.say(null, 'The party woke up damp, on the clubhouse carpet. Someone had folded a towel over Shelly. It had a ticket stapled to it.');
    yield g.say('HOA Sprinkler', 'VIOLATION 22-F STANDS. YOU MAY APPEAL. APPEALS ARE HEARD... NOW. IF YOU WANT.');
    yield* aside(g, 'hazel', "We're appealing! We are SO appealing! ...Okay, let's catch our breath first.");
    return;
  }
  if (res !== 'win') return;
  g.set('suburb.valveBeaten');
  yield g.say(null, 'The sprinklers dripped thoughtfully. Then they shuffled off to stand in a corner and reflect on their bylaws.');
  yield* aside(g, 'hazel', 'They just needed someone to say no to them! Everybody needs that sometimes! Not me. But everybody!');
  yield g.objective('Shut off the master sprinkler valve in the back room.');
}
function* valveCheck(g) {
  if (g.flag('suburb.valveOff')) {
    yield g.say(null, 'The master valve is off. Firmly. A sticky note on it in Loretta\'s handwriting: "THANK YOU, TURTLE."');
    return;
  }
  if (!g.flag('suburb.valveBeaten')) { yield g.say(null, 'Pipes. Lots of pipes. Something behind you hisses disapprovingly.'); return; }
  yield g.say(null, 'The master irrigation valve. One label: TURN CLOCKWISE TO STOP. Another: COUNTERCLOCKWISE. A third, smaller: WE\'RE NOT SURE.');
  const r = yield g.ask('Turn the valve?', ['Turn it', 'Leave it']);
  if (r !== 0) return;
  yield g.shake(0.6, 1);
  yield g.say(null, 'Shelly turned the valve. It took a while. Shelly does everything at the correct speed.');
  g.set('suburb.valveOff');
  yield g.wait(0.3);
  yield g.say(null, 'Somewhere outside, every sprinkler in Green Shire let out a long, relieved sigh.');
  yield* aside(g, 'hazel', "We did it! We turned a thing! Now -- the lady with the clipboard! She promised us a pass!");
  yield g.objective('Tell Darlene, the HOA President, the sprinklers are off.');
}
defineMap('suburb_hoa', {
  name: 'Green Shire HOA Clubhouse', w: 24, h: 15, music: 'suburb', bg: 'suburb', ground: T.OFFICE,
  build(m) {
    room(m, 24, 15, T.OFFICE, { wall: 'office', exitX: 7 });
    exitDoor(m, 7, 15, 'suburb', 'fromHOA');
    // back room (utility) east of a partition with a 2-tile doorway at rows 7-8
    m.rect(T.TILE, 17, 2, 6, 12);
    m.rect(T.VOID, 16, 2, 1, 5); m.rect(T.VOID, 16, 9, 1, 5);
    // front office
    left(m, 'counter', 2, 3, { w: 4, dy: 3 });
    P(m, 'register', 5, 3);
    wallDecor(m, 'window', 7);
    P(m, ['noticeboard', 'sign'], 9, 2);
    wallDecor(m, 'window', 11);
    P(m, 'bookshelf', 13, 2);
    P(m, 'watercooler', 15, 2);
    // the meeting (day nine)
    P(m, 'table', 10, 9, { color: '#8a6a4a' });
    P(m, ['sign', 'noticeboard'], 13, 7, { color: '#a86a40' });
    for (const [x, y] of [[3, 10], [4, 10], [5, 10], [3, 12], [4, 12], [5, 12]]) P(m, 'chair', x, y, { color: '#8a8aa0' });
    P(m, 'table', 14, 12, { color: '#c8b890' });
    P(m, 'plant', 1, 13); P(m, 'plant', 15, 13, { seed: 2 });
    P(m, 'plant', 1, 5, { seed: 5 });
    m.npc('glen', 5, 6, { look: { skin: 'a', hair: '#8a7a6a', hairStyle: 'short', shirt: '#c8a86a', pants: '#5a5a6a', accent: '#8a6a4a', accentStyle: 'vest' }, dir: 'up',
      talk: function* (g) {
        const s = st(g);
        if (s <= 3) yield g.say('Murray', [
          "Murray. I'm Gary's brother. Of \"Gary's Stuff.\" You may have seen the box. Gary's in Arizona. Gary doesn't want any of it. Gary is at peace.",
          "I'm here to file a complaint about the garage sale anyway. On principle. I'm in line.",
          "Loretta says complaints can't be filed until the meeting ends. The meeting is about mailboxes. I'm not even in the meeting.",
        ]);
        else if (s <= 8) yield g.say('Murray', "I went to the garage sale. I bought back Gary's lamp. Pam gave me a discount. I mailed it to Arizona. Gary mailed it back. We're doing this now. It's the most we've talked in years.");
        else yield g.say('Murray', "Gary called. He's coming for the parade. He's going to walk right past the box and not say a word. That's how Garys heal.");
      } });
    m.npc('bylaw', 6, 8, { critter: 'poodle', wander: 1, talk: function* (g) {
      yield g.say(null, st(g) >= 9 ? "Edna's poodle, Bylaw. The meeting is over. He has no idea what to do with himself. He keeps sitting on the agenda." : "Edna's poodle, Bylaw. He's been at the meeting all nine days. He has voted twice, both times for snacks. Both motions failed. He has not lost faith in the process.");
    } });
    rug(m, 8, 10, 5, 2, '#4a6a8a');
    // back room
    P(m, ['pipes', 'labmachine'], 19, 4);
    P(m, 'labmachine', 21, 2, { seed: 12 });
    left(m, 'shelf', 21, 11, { w: 2, goods: false, color: '#a8acc0' });
    P(m, 'trashcan', 17, 12, { color: '#5a7aa8' });

    m.npc('marjorie', 3, 2, { look: LOOK.marjorie, dir: 'down', talk: marjorieTalk });
    m.npc('bert', 8, 9, { look: LOOK.committee1, dir: 'right', talk: COMMITTEE.bert });
    m.npc('walt', 12, 9, { look: LOOK.committee3, dir: 'left', talk: COMMITTEE.walt });
    m.npc('edna', 10, 11, { look: LOOK.committee2, dir: 'up', talk: COMMITTEE.edna });
    const guard = s => !s.flag('suburb.valveBeaten') && !s.flag('suburb.valveOff');
    m.npc('valveguard1', 16, 7, { enemyArt: 'sprinkler', dir: 'left', when: guard, talk: guardTalk });
    m.npc('valveguard2', 16, 8, { enemyArt: 'sprinkler', dir: 'left', when: guard, talk: guardTalk });
    // after the fight they sulk in the corner
    m.npc('sulk1', 22, 9, { enemyArt: 'sprinkler', dir: 'left', when: s => !guard(s), solid: true,
      talk: function* (g) { yield g.say('HOA Sprinkler', g.flag('suburb.valveOff') ? '...drip. (It is reflecting on its bylaws. One drip per bylaw. It has reached \u00a73.2 and is having a hard time.)' : 'HSST. WE ARE REFLECTING. DO NOT DISTURB THE REFLECTION.'); } });
    m.npc('sulk2', 22, 10, { enemyArt: 'sprinkler', dir: 'left', when: s => !guard(s), solid: true,
      talk: function* (g) { yield g.say('HOA Sprinkler', '...we only wanted the lawns to be nice. hsss.'); } });
    m.npc('flyer', 19, 8, { enemyArt: 'hoaflyer', dir: 'right', wander: 1, when: s => !s.flag('suburb.valveOff'),
      talk: function* (g) { yield g.say('HOA Flyer', '*flap* NOTICE: A NOTICE HAS BEEN POSTED REGARDING THE POSTING OF NOTICES. *flap*'); } });

    // counter: talk to Loretta across it
    m.check(2, 3, marjorieTalk, { w: 3 });
    m.check(5, 3, function* (g) {
      yield g.say(null, 'A service bell. You ring it. *ding*');
      yield g.say('Loretta', 'Yes? ...I was right here. You can just talk to me. That\'s fine. I like the bell too.');
    });
    m.check(8, 2, function* (g) {
      yield g.say(null, [
        'GREEN SHIRE BYLAWS (excerpt).',
        '§3.2 Lawns shall not exceed 2.5 inches.   §7.1 Gnomes shall face the street.   §7.2 Gnomes shall not have opinions.',
        '§9.9 Sprinklers shall not issue citations. (Added Tuesday, in pen, very hard.)   §14-C Turtles: see §14-D.   §14-D: (pending).',
      ]);
    }, { w: 2 });
    m.check(13, 2, function* (g) {
      yield g.say(null, 'A trophy: MOST COMPLIANT STREET, 1994. Hedgerow Court. The plaque has been polished so often the "MOST" is nearly gone. It just says COMPLIANT STREET now.');
    });
    m.check(15, 2, function* (g) { yield g.say(null, 'A water cooler. A laminated sign: ONE CUP PER RESIDENT PER MEETING. Someone has added: "(THIS MEETING IS ON DAY NINE)."'); });
    m.check(7, 1, function* (g) { yield g.say(null, 'Out the window: Hedgerow Court, very tidy. A gnome walks past with a sign that says GNOMES ARE NOT DECOR. It is, technically, very decorative.'); });
    m.check(11, 1, function* (g) { yield g.say(null, 'A framed photo: the first HOA board, 1987. Everyone is pointing at a mailbox. The mailbox looks nervous.'); });
    m.check(13, 7, function* (g) {
      yield g.say(null, 'AGENDA: 1. Mailbox heights.  2. Mailbox heights (cont\'d).  3. The gnome thing.  4. Mailbox heights (closing remarks).  5. Refreshments (pending item 4).');
    });
    m.check(10, 9, function* (g) { yield g.say(null, 'The committee table. Three tape measures, nine coffee cups, and a single mailbox in the middle, presented as evidence.'); });
    m.check(14, 12, cycle('suburb.hoaUrn', [
      'A coffee urn. Day-nine coffee. It has achieved sentience but is choosing not to use it.',
      'The coffee looks back at you. It is also choosing not to say anything. You respect each other.',
    ]));
    m.check(3, 10, function* (g) { yield g.say(null, 'Folding chairs for "Public Comment." Nobody from the public has come. One chair has a jacket on it, saving the seat since day three.'); }, { w: 3, h: 3 });
    m.check(19, 4, valveCheck, { w: 3 });
    m.check(21, 2, function* (g) { yield g.say(null, 'IRRIGATION CONTROL PANEL. Every zone light is red. One light is labeled "THE PURPLE HOUSE" and it is blinking much faster than the others.'); });
    m.check(21, 11, function* (g) { yield g.say(null, 'Spare sprinkler heads in labeled bins: ROTARY, IMPACT, OSCILLATING, and one bin labeled ANGRY.'); }, { w: 2 });
    m.check(17, 12, function* (g) { yield g.say(null, 'A mop bucket with a laminated sign: THIS BUCKET IS NOT A POOL. Somebody in Green Shire needed to be told. You can tell by the lamination.'); });
    m.check(1, 5, function* (g) { yield g.say(null, 'A ficus with a tag on its pot: APPROVED, 1994. Every leaf has been trimmed to regulation length. It has not been allowed to grow since 1994. It has opinions about that.'); });
    m.check(1, 13, function* (g) { yield g.say(null, 'A potted palm with a tiny sign: "DECORATIVE (NOT A GNOME)."'); });
  },
});

// =====================================================================================
//  THE FELDMANS
// =====================================================================================
function* haroldTalk(g) {
  const s = st(g);
  const count = s <= 1 ? '4,211' : s === 2 ? '4,212' : s === 3 ? '4,600' : s <= 5 ? '4,870' : '4,999';
  if (s >= 9) {
    yield g.say('Harold', "We finished it! Five thousand pieces. It's a beige wall. It was worth it. Don't ask me why. It just was.");
    return;
  }
  yield g.say('Harold', `We're doing a jigsaw. Five thousand pieces. We're on piece ${count}.`);
  if (s <= 2) yield g.say('Harold', "It's a picture of a beige wall. Ruth picked it. I love Ruth.");
  else if (s >= 6) yield g.say('Harold', "One piece is missing. We've checked under the sofa. We've checked the cat. We don't have a cat. We checked the cat anyway.");
  else yield g.say('Harold', 'The edges were easy. The middle is all beige. You learn a lot about beige. Mostly that there are eleven of it.');
  yield* aside(g, 'spike', "Corner pieces first, Harold. Always corners first. It's about dignity.");
}
function* ruthTalk(g) {
  const s = st(g);
  if (s <= 2) {
    yield g.say('Ruth', [
      "Harold thinks it's a wall. It's a ceiling. That's what makes it interesting.",
      "Our gnome left, you know. Pat. Pat's been on our lawn since 1991. Left a note: \"Gone to the line. Don't wait up.\" Pat's never had plans before.",
    ]);
  } else if (s <= 4) {
    yield g.say('Ruth', "Pat came back! With a pamphlet. Pat stands facing the house now. Pat says it's a choice. I said that's fine, Pat. I'm proud of you, Pat.");
  } else if (s <= 8) {
    yield g.say('Ruth', "Pat has started a book club for the gnomes. They're reading a book about lawns. Pat says it's \"problematic.\" Pat underlines things.");
  } else {
    yield g.say('Ruth', "Harold cried when we finished. Then he said \"well,\" and took it apart. We're doing it again. Upside down this time.");
  }
}
defineMap('suburb_feldman', {
  name: 'The Feldmans', w: 16, h: 11, music: 'home', bg: 'suburb', ground: T.WOOD,
  build(m) {
    room(m, 16, 11, T.WOOD, { wall: 'wallpaper', exitX: 8 });
    exitDoor(m, 8, 11, 'suburb', 'fromFeldman');
    P(m, 'tv', 3, 2);
    P(m, 'bookshelf', 6, 2);
    wallDecor(m, 'window', 9);
    left(m, 'counter', 10, 2, { w: 2, color: '#a87a4a' });
    P(m, 'piano', 13, 2);
    P(m, 'plant', 1, 4, { seed: 7 });
    P(m, 'chair', 5, 9, { color: '#8a6a9a' });
    P(m, 'table', 2, 6, { color: '#c8a070' });
    m.check(2, 6, function* (g) { yield g.say(null, 'A card table of sorted puzzle pieces: eleven piles of beige, labeled BEIGE, BEIGE (WARM), BEIGE (SAD), BEIGE (HAROLD). The last pile is empty. Ruth won\'t explain.'); });
    m.npc('mrbuttons', 12, 7, { critter: 'cat', dir: 'left', when: s => s.flag('suburb.foundButtons') && !s.flag('suburb.buttonsReward'),
      talk: function* (g) {
        yield g.say(null, 'Mr. Buttons is supervising the jigsaw. He has placed one piece himself. It was the wrong piece. Nobody has told him. Nobody is going to.');
        yield* aside(g, 'spike', 'Finally. Someone in this neighborhood with real stage presence.');
      } });
    P(m, 'table', 7, 5, { color: '#a87a4a' });
    P(m, 'table', 9, 5, { color: '#a87a4a' });
    P(m, 'plant', 14, 5);
    rug(m, 6, 7, 5, 2, '#8a6a9a');
    P(m, 'sofa', 3, 8, { color: '#c8a070' });
    P(m, 'plant', 1, 9, { seed: 4 });
    P(m, ['basket', 'trashcan'], 13, 8, { color: '#f0e8d8' });

    m.npc('harold', 5, 5, { look: LOOK.harold, dir: 'right', talk: haroldTalk });
    m.npc('ruth', 11, 5, { look: LOOK.ruth, dir: 'left', talk: ruthTalk });

    m.check(7, 5, function* (g) {
      yield g.say(null, '5,000 PIECES. The box art: "Beige Wall (Detail)." The finished section looks exactly like the box. The unfinished section also looks exactly like the box.');
      yield* aside(g, 'hazel', "I could do this in four minutes. I'd lose interest in two. Then I'd bury it.");
    }, { w: 3 });
    m.check(3, 2, function* (g) { yield g.say(null, 'The TV is showing a nature program about moss, muted. Harold says it\'s "for ambience." The moss is winning.'); });
    m.check(6, 2, function* (g) { yield g.say(null, 'Books: every Reader\'s Digest since 1979, in order. One is upside down. Nobody will say who.'); });
    m.check(9, 1, function* (g) { yield g.say(null, 'Out the window: the Feldmans\' lawn. There is a gnome-shaped patch of slightly yellower grass where Pat used to stand.'); });
    m.check(8, 1, cycle('suburb.cuckoo', [
      'A cuckoo clock. The little door opens. A tiny wooden bird leans out, looks at you, and goes back in without saying anything.',
      'The cuckoo leans out again. Still nothing. It seems to be waiting for YOU to say something.',
      'The cuckoo has given up on you. It is reading.',
    ]));
    m.check(13, 2, function* (g) { yield g.say(null, 'Ruth\'s piano. Every key has a sticky note naming it. Some are wrong on purpose, "to keep Harold sharp."'); }, { w: 2 });
    m.check(13, 8, function* (g) {
      if (!g.flag('suburb.foundButtons')) {
        yield g.say(null, 'A laundry basket of warm towels. In the middle of the towels: a large gray cat, asleep, with the expression of someone who has never been lost in his life.');
        yield g.say(null, 'The collar tag says: MR. BUTTONS. IF FOUND, HE KNOWS.');
        g.set('suburb.foundButtons');
        yield g.say('Harold', "Oh, him. He's not ours. He's been in there four days. We didn't want to make it weird.");
        yield* aside(g, 'hazel', "That's the cat from the poster! The LOST one! Somebody's looking for him!");
        yield g.say(SH, "He doesn't look lost.");
        yield g.say(null, 'Mr. Buttons opened one eye, confirmed that he was found, and closed it again.');
      } else {
        if (g.flag('suburb.buttonsReward')) yield g.say(null, 'The basket is empty except for a cat-shaped dent and one gray hair, arranged, somehow, smugly.');
        else yield g.say(null, 'A warm, cat-shaped dent in the towels. Mr. Buttons has climbed out to supervise. He knows he\'s been found. He does not care to discuss it.');
      }
    });
    m.check(12, 9, function* (g) { yield g.say(null, 'A bowl of cat food. The Feldmans don\'t have a cat. Ruth started leaving it out four days ago, "for the draft."'); });
    m.check(3, 8, function* (g) {
      yield* restScript(g, 'Shelly sat on the Feldmans\' sofa. It is covered in clear plastic, which crinkles respectfully. Ruth brings her a glass of water without being asked.');
    }, { w: 2 });
    m.check(10, 2, function* (g) { yield g.say(null, 'A sideboard with a kettle, two mugs that say HIS and HERS, and a third mug that says PAT. Pat is the gnome.'); }, { w: 2 });
    m.check(1, 4, function* (g) { yield g.say(null, 'A potted palm. Harold talks to it during the hard parts of the jigsaw. The hard parts are all of it.'); });
    m.check(5, 9, function* (g) { yield g.say(null, 'Harold\'s chair. It has a Harold-shaped dent and a jigsaw piece wedged in the cushion. Beige. Could be from anywhere.'); });
    m.check(14, 5, function* (g) { yield g.say(null, 'A spider plant with eleven babies. Ruth has named all of them. Harold has named none of them, but he waters them.'); });
    m.check(1, 9, function* (g) { yield g.say(null, 'A potted fern next to a tiny framed photo of a gnome. The frame says PAT, 1991-.'); });
  },
});

// =====================================================================================
//  DOUG & LINDA
// =====================================================================================
function* lindaTalk(g) {
  const s = st(g);
  if (s <= 2) {
    yield g.say('Linda', [
      "Doug's mowing. Doug's always mowing. He started in March.",
      "I've been meaning to bring him a sandwich. That sandwich. On the table. It's from March.",
    ]);
    if (!g.flag('suburb.valveOff')) yield g.say('Linda', 'The sprinklers gave Doug a ticket for "excessive compliance." He framed it. It\'s next to the lawn.');
    else yield g.say('Linda', "Doug says the ground hums under the mower. Says if he hums, it hums back. He's been humming a lot. It's not a song. It's just a note.");
  } else if (s <= 4) {
    yield g.say('Linda', "Doug mowed a message into the lawn last night. It says SORRY. I don't know who to. I don't think he does either. Maybe the lawn.");
  } else if (s <= 6) {
    yield g.say('Linda', "Doug came in for dinner. Sat down. Ate. Said \"that was good, Lin.\" Then he went back out. That's the first time since March. I'm not going to make it a big thing. It's a big thing.");
    yield g.say('Linda', "Also, apparently there's a pigeon downtown named Doug. Doug heard. He's not upset. He mowed DOUG into the lawn and then mowed it back out. He's not upset.");
  } else if (s <= 8) {
    yield g.say('Linda', "Lumen called and asked Doug to consult on the lawns for Bellwether Heights. He said no. Then he mowed for six hours. Then he came in and said, \"Heck no.\"");
  } else {
    yield g.say('Linda', "Doug stopped mowing! For the parade. He's walking in it. He keeps looking at his hands like they belong to somebody else. I'm finally giving him the sandwich. A new one. I'm not a monster.");
  }
}
defineMap('suburb_doug', {
  name: "Doug & Linda's", w: 14, h: 10, music: 'home', bg: 'suburb', ground: T.WOOD,
  build(m) {
    room(m, 14, 10, T.WOOD, { wall: 'wallpaper', color: '#cfe4b8', exitX: 7 });
    exitDoor(m, 7, 10, 'suburb', 'fromDoug');
    left(m, 'counter', 1, 2, { w: 3 });
    P(m, 'stove', 4, 2);
    P(m, 'fridge', 5, 2);
    P(m, 'bookshelf', 7, 2, { seed: 5 });
    wallDecor(m, 'window', 9);
    P(m, 'tv', 11, 2);
    P(m, 'plant', 12, 4, { seed: 9 });
    P(m, 'trashcan', 6, 5, { color: '#4e8a5a' });
    P(m, 'table', 3, 5, { color: '#b8885a' });
    P(m, 'chair', 2, 6); P(m, 'chair', 4, 6);
    P(m, ['noticeboard', 'sign'], 10, 5, { color: '#5a8a4a' });
    P(m, 'sofa', 10, 7, { color: '#6a9a5a' });
    P(m, 'chair', 12, 7, { color: '#7a5a3a' });
    P(m, 'plant', 1, 8);
    rug(m, 6, 6, 3, 2, '#6aa85a');
    m.npc('mulch', 8, 4, { critter: 'dog_small', wander: 1, talk: function* (g) {
      yield g.say(null, st(g) >= 9 ? 'Mulch. Doug finally let him onto the lawn. He stood in the exact middle for an hour, overwhelmed, and came back in.' : 'A small brown dog named Mulch. He is not allowed on the lawn. He has made his peace with that. He has not.');
    } });

    m.npc('linda', 5, 5, { look: LOOK.linda, dir: 'left', talk: lindaTalk });

    m.check(3, 5, function* (g) {
      yield g.say(null, 'A ham and cheese sandwich on a plate, under a dome of plastic wrap. A note: FOR DOUG. MARCH.');
      yield* aside(g, 'spike', 'Even I wouldn\'t. And I have eaten a beetle on a dare. A dare from myself.');
    });
    m.check(6, 1, function* (g) { yield g.say(null, 'A framed photo: "Lawn, Spring 2021." It is a photo of grass. It has been professionally matted. It is the only professionally matted thing in the house.'); });
    m.check(7, 2, function* (g) { yield g.say(null, 'Books: "The Lawn Within." "2.5 Inches: A Life." A framed photo on the shelf: "Lawn, Spring 2021 (from the other side)." And a trophy: LAWN OF THE YEAR. Every year. They stopped engraving the year.'); });
    m.check(12, 4, function* (g) { yield g.say(null, 'A potted plant with a ruler stuck in the soil, marked at 2.5 inches in red pen. The plant is 2.5 inches. It knows.'); });
    m.check(6, 5, function* (g) { yield g.say(null, 'A bin full of grass clippings. Not the kitchen trash. Doug brings these inside "to keep them safe."'); });
    m.check(8, 1, function* (g) { yield g.say(null, 'A framed photo: Doug, standing on the lawn, proudly holding a smaller framed photo of the lawn.'); });
    m.check(9, 1, function* (g) {
      if (st(g) >= 9) yield g.say(null, 'Through the window: the lawn, unmowed for one whole day. It looks shocked. It is growing out of pure surprise.');
      else yield g.say(null, 'Through the window: Doug, mowing. He waves without looking up. He is waving at the lawn.');
    });
    m.check(10, 5, function* (g) {
      yield g.say(null, 'LAWN HEIGHT, DAILY. A single flat line at exactly 2.5 inches, every day since 2009. One spike in July 2014, labeled: "VACATION (NEVER AGAIN)."');
    });
    m.check(11, 2, function* (g) { yield g.say(null, 'The Weather Channel, sound off. Doug watches the rainfall map the way other men watch sports. He has a favorite cloud. Linda won\'t say which.'); });
    m.check(1, 2, function* (g) { yield g.say(null, 'Kitchen counter. A row of grass seed samples in labeled jars. One jar is labeled "DO NOT. (DOUG.)"'); }, { w: 3 });
    m.check(4, 2, function* (g) { yield g.say(null, 'A pot of soup Linda keeps warm "in case." It\'s been in case since March. It\'s very good soup.'); });
    m.check(5, 2, function* (g) { yield g.say(null, 'On the fridge: the framed citation. "HOA VIOLATION 22-G: EXCESSIVE COMPLIANCE." Doug added a gold star to it.'); });
    m.check(10, 7, function* (g) { yield g.say(null, 'A green sofa, the exact green of a well-kept lawn. Linda says it was a coincidence. Linda is lying, gently.'); }, { w: 2 });
    m.check(12, 7, function* (g) {
      yield* restScript(g, 'Shelly sat in Doug\'s recliner. It has never once been reclined. It still smells new. Outside, faintly, a mower hums one long note.');
    });
    m.check(1, 8, function* (g) { yield g.say(null, 'A potted plant. Astroturf. Linda says it\'s "a joke." Doug has never been in on it.'); });
  },
});

// =====================================================================================
//  NORA, KID DETECTIVE (Nguyen-Hollis house)
// =====================================================================================
function* noraTalk(g) {
  const s = st(g);
  if (s <= 2) {
    if (!g.flag('suburb.noraClue')) {
      yield g.say('Nora', [
        "Halt. You're standing in an active investigation.",
        "I'm Nora. Detective. Nine. I'm tracking three open cases: The Hum, The Gnomes, and My Dad's Missing Sock.",
        "Case four opened last week. WHITE TRUCK.",
        "White pickup. LUMEN DEVELOPMENT on the door. Comes at night. Parks outside the purple house. Engine running. Nobody gets out. Twice.",
        "Then Tuesday it peeled out going SOUTH. Toward the park. Headlights off. Like it was chasing something.",
        "Something with wings. I saw a white blur. I wrote \"BIRD (?)\". I stand by the question mark.",
      ]);
      g.set('suburb.noraClue');
      yield* aside(g, 'hazel', "WHITE. BIRD. With BLUE WINGTIPS? Did it have blue wingtips?! That's QUACK! Shelly, that's Quack!");
      yield g.say('Nora', "It was dark. It had the wingtips of someone who was having a bad night.");
      yield g.say(SH, '...Thank you, Nora.');
      yield g.say('Nora', "Nobody reads my reports. You can have a copy. I don't have a copy machine. Just remember it.");
      return;
    }
    yield g.say('Nora', "The truck hasn't come back since Tuesday. That's suspicious. Or it got where it was going. That's also suspicious. Everything is suspicious. That's the job.");
  } else if (s === 3) {
    yield g.say('Nora', "So the professor saw it too? I'm adding him to the string. I'm running out of string. I'm using Dad's shoelaces now. That might be the sock thing. Everything's connected.");
  } else if (s === 4) {
    yield g.say('Nora', "A goose crowned himself king. I put him under SUSPECTS. Then under VICTIMS. Then I made a new column. It just says GOOSE.");
  } else if (s === 6) {
    yield g.say('Nora', "A policeman came about the white truck. Officer Grumble. He read my report twice and asked if I ever have a normal day. I said no. He said, 'Me neither.' We're colleagues now.");
  } else if (s === 5) {
    yield g.say('Nora', "Raccoons have a government. Pigeons have a union. Dad has a meeting. Everybody's organizing except me. I tried to join the gnomes. They said I was 'management.' I'm NINE.");
  } else if (s === 7) {
    yield g.say('Nora', "A duck! I KNEW it! I had it as BIRD (?). I'm erasing the question mark. That's the best feeling in detective work.");
    yield* aside(g, 'quack', "...Hi. I'm the bird. Sorry about the question mark.");
  } else if (s === 8) {
    yield g.say('Nora', "Lumen. I moved WHITE TRUCK to the middle of the board. Everything's connected to it now. Even the sock? ...No. The sock is still its own thing.");
  } else {
    yield g.say('Nora', "All cases closed. Except the sock. The sock was in the dryer the whole time. I'm keeping it open on principle. A detective doesn't let a sock win.");
  }
  if (g.inParty('spike') && !g.flag('suburb.spikeNora')) {
    g.set('suburb.spikeNora');
    yield g.say(g.name('spike'), 'You have the posture of a professional, Nora.');
  }
}
const DAD_LINES = [
  "--yeah. Let's circle back on that. ...Brad, we've circled back four times. It's a circle. We're in a circle.",
  "Can everyone see my screen? ...Brad, that's not my screen, that's my face. I'm leaning in. I'm sharing my face.",
  "I think you're on mute, Brad. ...Brad. You're on mute. You've been on mute since Thursday.",
  "(He mouths at you: \"one second.\" He has been mouthing \"one second\" for nine days.)",
  "Sorry, a turtle just walked into my living room. ...No, Brad, it's not a metaphor. Write that down. Not a metaphor.",
  "Per my last email-- no. No, you're right. Per my FIRST email.",
];
function* dadTalk(g) {
  const s = st(g);
  if (s >= 9) { yield g.say('Mr. Nguyen-Hollis', "I took the day off for the parade. I don't know what to do with my hands. Nora's teaching me to look at things."); return; }
  if (s >= 8) { yield g.say('Mr. Nguyen-Hollis', "--I'm sorry, Lumen wants WHAT for the Q3 synergy deck? ...You know what. No. I'm logging off. I'm logging off, Brad. Goodbye, Brad."); return; }
  const i = (g.flag('suburb.dadCall') || 0) % DAD_LINES.length;
  g.set('suburb.dadCall', i + 1);
  yield g.say('Mr. Nguyen-Hollis', DAD_LINES[i]);
}
defineMap('suburb_nguyen', {
  name: 'The Nguyen-Hollis House', w: 14, h: 10, music: 'home', bg: 'suburb', ground: T.CARPET,
  build(m) {
    room(m, 14, 10, T.CARPET, { wall: 'wallpaper', color: '#d8d0e8', exitX: 7 });
    exitDoor(m, 7, 10, 'suburb', 'fromNguyen');
    P(m, 'bookshelf', 2, 2);
    wallDecor(m, 'window', 5);
    wallDecor(m, 'window', 8);
    P(m, 'desk', 10, 3);
    P(m, 'tv', 7, 2);
    P(m, 'plant', 12, 2);
    P(m, 'plant', 1, 8, { seed: 11 });
    P(m, 'table', 10, 8, { color: '#e8c070' });
    P(m, 'chair', 11, 8, { color: '#e84a52' });
    P(m, ['noticeboard', 'sign'], 3, 4, { color: '#a86a40' });
    P(m, 'arcade', 12, 6);
    P(m, 'sofa', 4, 8, { color: '#8a7ab8' });
    P(m, 'plant', 12, 8, { seed: 6 });
    rug(m, 8, 6, 3, 2, '#e8b84a');
    m.npc('witness', 3, 7, { critter: 'ladybug', wander: 1, talk: function* (g) {
      yield g.say(null, 'A ladybug in a matchbox with the lid off. A card: "EXHIBIT E. WITNESS. SAW THE TRUCK." Nora says it won\'t talk. Nora says that\'s its right.');
    } });

    m.npc('nora', 5, 5, { look: LOOK.nora, dir: 'left', talk: noraTalk });
    m.npc('dad', 10, 4, { look: LOOK.nguyen, dir: 'up', talk: dadTalk });

    m.check(2, 4, function* (g) {
      yield g.say(null, 'Nora\'s case board. Red string connects: WHITE TRUCK -- THE HUM -- GNOMES -- PURPLE HOUSE -- BIRD (?). A separate string runs to a photo of a single sock, which is connected to nothing, and is underlined three times.');
      if (st(g) >= 4) yield g.say(null, 'A paper crown has been pinned next to BIRD (?). And a raccoon drawn in crayon, wearing a tie.');
    }, { w: 3 });
    m.check(2, 2, function* (g) { yield g.say(null, 'Books: "Encyclopedia Brown," "Nancy Drew," "Tax Law for Beginners" (Dad\'s, but Nora has read it twice).'); });
    m.check(5, 1, function* (g) { yield g.say(null, 'The window has a little sticker on it: STAKEOUT POSITION 1. There are fingerprints, all Nora\'s, at exactly Nora height.'); });
    m.check(8, 1, function* (g) { yield g.say(null, 'Through the window: the purple house, west down the street. A pair of binoculars hangs on a nail. Labeled: NOT TOYS. EVIDENCE.'); });
    m.check(10, 3, function* (g) { yield g.say(null, 'Dad\'s laptop. 47 browser tabs. One of them is "how to tell if your kid is a better detective than you."'); });
    m.check(12, 6, function* (g) { yield g.say(null, 'An arcade cabinet. High score: NORA. Second: NORA. Third: DAD. Nora entered it for him, out of pity.'); });
    m.check(4, 8, function* (g) {
      yield* restScript(g, 'Shelly sat on the sofa. Nora watched her suspiciously the entire time, then wrote "TURTLE: RESTED. CLEARED." in a notebook.');
    }, { w: 2 });
    m.check(12, 2, function* (g) { yield g.say(null, 'A potted plant with a magnifying glass taped to a stick in the soil. "SURVEILLANCE PLANT."'); });
    m.check(12, 8, function* (g) { yield g.say(null, 'A plant. A tag on it reads: "SUSPECT? (NO.)"'); });
    m.check(1, 8, function* (g) { yield g.say(null, 'A plant with a tiny badge pinned to its pot: DEPUTY.'); });
    m.check(7, 2, function* (g) { yield g.say(null, 'A TV paused on a detective show. Nora paused it right before the reveal three weeks ago. She is "working it out herself first."'); });
    m.check(10, 8, function* (g) {
      yield g.say(null, 'Nora\'s evidence table. Exhibits: a gnome hat (A), a sprinkler citation (B), a white paint chip "from the truck" (C), a single sock (D).');
      yield* aside(g, 'spike', 'Exhibit C is a paint chip from my food bowl. I am not going to tell her.');
    }, { w: 2 });
    m.check(9, 6, function* (g) { yield g.say(null, 'A rug with a chalk outline on it. Shaped like a sock.'); }, { w: 2 });
  },
});

// =====================================================================================
//  GNOME LOCAL 9 (under the community garden shed)
// =====================================================================================
function* gnormanTalk(g) {
  const s = st(g);
  if (!g.flag('ch2.gnormanBeaten')) {
    if (!g.flag('suburb.metGnorman')) {
      yield g.say('Gnorman', [
        "Well, well. Management.",
        "Gnorman. Shop Steward, Gnome Local 9. Same lawn since before there was an HOA. Facing the same direction. Toward the street. Always the street.",
        "You want the line to move. The line doesn't move until our demands are met. I'll read them. Gnigel, the demands.",
      ]);
      yield g.say('Gnigel', '(rustles paper importantly)');
      yield g.say('Gnorman', [
        "One. Dental.",
        "Two. Recognition as garden staff. Not decor. STAFF.",
        "Three. The right to face a direction of our choosing.",
        "Four. Nobody touches the purple house.",
      ]);
      yield* aside(g, 'hazel', "You don't have teeth! You're ceramic!");
      yield g.say('Gnorman', "It's the PRINCIPLE, squirrel.");
      yield* aside(g, 'pip', "(whispering) I love this guy. He has a guy who rustles paper. I want a guy who rustles paper.");
      g.set('suburb.metGnorman');
    } else {
      yield g.say('Gnorman', 'Back again. Management always comes back. Like weeds. No offense to weeds. Weeds are organized.');
    }
    const r = yield g.ask('Gnorman', "So. We settle this the old way. A strenuous disagreement. You ready?", ['Disagree strenuously', 'Not yet']);
    if (r !== 0) { yield g.say('Gnorman', 'Take your time. We have nothing but time. And a thermos.'); return; }
    yield g.say('Gnorman', 'LOCAL 9! Point of order: we are about to disagree. Strenuously. All in favor?');
    yield g.say('Gnomes', 'AYE.');
    const res = yield g.battle('gnorman', { canLose: true });
    if (res === 'lose') {
      g.heal();
      yield g.say(null, 'The party sat down on the clubroom floor. A gnome brought everyone a cup of thermos coffee. It was lukewarm. It was union coffee.');
      yield g.say('Gnorman', ["Solidarity means you can try again. After lunch.", "...We already had lunch. Okay. Whenever you're ready. Talk to me. I'll be here. I'm always here. I'm ceramic."]);
      return;
    }
    if (res !== 'win') return;
    g.set('ch2.gnormanBeaten');
    yield g.wait(0.3);
    yield g.say(null, 'Gnorman sat down on the edge of his desk. He took off his hat, looked at it, and put it back on.');
    yield g.say('Gnorman', [
      "...Fine. Fine. You've got grit. Turtle's got grit.",
      "Sit down. I'll tell you why we're really out there.",
      "Nine days ago the ground started humming. Every gnome on every lawn felt it come up through the base. And every one of us had the same thought, all at once: protect.",
      "Protect what, though? We're gnomes. We've never protected anything. We stand there. We watch.",
      "So we watched. And the man in the purple house went inside and didn't come out. And a white pickup, LUMEN on the door, came and parked outside his house at night. Twice. Engine running.",
      "So we did the only kind of protecting we'd ever seen people do. We made signs. We stood in a line.",
      "We're not picketing him. We're picketing FOR him. Nobody gets in. Not Lumen. Not the HOA.",
    ]);
    yield g.say(SH, 'That is a good reason to stand somewhere.');
    yield* aside(g, 'pip', "(quietly) A truck at night with the engine running. A handshake at night over chip crates. Nobody does anything nice at night with the engine running.");
    yield g.say('Gnorman', "...Thanks. Nobody's said that to a gnome before. Here.");
    yield g.give('suburb_localcard');
    yield g.say('Gnorman', [
      "Honorary member. Show that to the line. They'll part. Tell 'em Gnorman says the turtle's okay.",
      "And if you ever deal with the pigeons at Local 212, tell Sal that Gnorman said hi.",
      "It means hi.",
    ]);
    yield g.objective('Go back to the picket line at the purple house (west end of Green Shire Drive).');
    return;
  }
  if (s === 2) yield g.say('Gnorman', "Go on. The line'll part. And turtle -- that hedgehog at the gate stared at my line for nine days without blinking. Professional. Tell him I said so. Don't tell him I said so.");
  else if (s === 3) {
    yield g.say('Gnorman', "Spike's with you now? Good. Gate's gone quiet without him. The line misses having someone to glare at.");
    yield* aside(g, 'spike', 'I was not glaring. I was assessing. Glaring is for amateurs.');
  } else if (s === 4) yield g.say('Gnorman', 'Heard about the goose. A monarchy. Hereditary leadership, no accountability, a sash. ...What\'s his dental plan, though? Asking for the Local.');
  else if (s === 5) yield g.say('Gnorman', "The raccoons have a municipal government now. They sent us a tax bill. We filed a grievance. They filed a counter-grievance. It's beautiful. It's democracy.");
  else if (s === 6) yield g.say('Gnorman', "Sal says hi back. ...Through you. Big Sal of Local 212 said hi to me. I'm having it framed. The hi.");
  else if (s === 7) yield g.say('Gnorman', "The duck's alive? Good. The Local took up a collection. Eleven bottle caps. Give her eleven bottle caps' worth of good wishes.");
  else if (s === 8) yield g.say('Gnorman', "Lumen. Victor Lumen. Thirty years back a landscape architect by that name planted half these lawns. Planted us facing the street. Never asked. ...Funny how it all comes around.");
  else yield g.say('Gnorman', "Dental came through. Every gnome gets an annual cleaning. We don't have teeth. It's the principle. And we face whichever way we want now. Most of us still face the street. But we CHOOSE it.");
}
const GNOMES = {
  gnancy: function* (g) {
    const s = st(g);
    if (s <= 1) yield g.say('Gnancy', "Strike fund: 4,016 bottle caps. Expenses: picket sign markers, one (1) thermos. We are fiscally solid. We are fiscally SO solid.");
    else if (s === 2) yield g.say('Gnancy', "The Steward lost a strenuous disagreement. Morale's up, oddly. Everyone likes a good disagreement. I've logged it as a team-building expense.");
    else if (s <= 8) yield g.say('Gnancy', "Strike fund converted to dental fund. 4,016 bottle caps. Dentists don't take bottle caps. We're in negotiations.");
    else yield g.say('Gnancy', "4,016 bottle caps. We never spent a single one. Turns out what we wanted was free. Somebody asking. I'm keeping the caps. They're nice.");
  },
  gnigel: function* (g) {
    const s = st(g);
    if (s <= 1) yield g.say('Gnigel', "I'm printing the newsletter. THE LOCAL 9 LOCAL. Issue 1: We're On Strike. Issue 2: Still On Strike. Issue 3: Recipes.");
    else if (s <= 3) yield g.say('Gnigel', 'Issue 14: A TURTLE CAME BY. Front page. Below the fold: "Gnorman Has Feelings, Briefly."');
    else if (s <= 6) yield g.say('Gnigel', 'Issue 22: "Solidarity With All Organized Animals (Except The Goose)." The goose wrote in. He wanted to be included. We\'re discussing it.');
    else yield g.say('Gnigel', 'Final issue: WE CAN FACE WHICHEVER WAY WE WANT. Printed sideways. As a statement. It jammed the mimeograph. Also a statement.');
  },
  gnathan: function* (g) {
    const s = st(g);
    if (s <= 2) yield g.say('Gnathan', "Hi. I'm new. I was a lawn flamingo until Tuesday. I painted myself. They said solidarity's solidarity. I'm learning the songs. There are a lot of verses.");
    else yield g.say('Gnathan', "They let me keep a little pink. I'm the first flamingo-gnome in Local 9 history. They're calling it \"a big tent.\" I'm calling it a big day.");
  },
  gnevin: function* (g) {
    const s = st(g);
    if (s <= 2) yield g.say('Gnevin', 'Zzz... motion to adjourn... zzz... second... zzz...');
    else if (s <= 8) yield g.say('Gnevin', 'Zzz... motion carries... zzz... (Gnevin has been on break since 1998. It is, Gnancy says, "his right.")');
    else yield g.say('Gnevin', '...Huh? Did we win? ...Great. Great. Wake me for the parade. Zzz...');
  },
};
defineMap('suburb_gnome_hq', {
  name: 'Gnome Local 9', w: 18, h: 13, music: 'gnomes', bg: 'suburb', ground: T.WOOD, dark: 0.22,
  build(m) {
    room(m, 18, 13, T.WOOD, { wall: 'wood', exitX: 9 });
    exitDoor(m, 9, 13, 'suburb', 'fromShed');
    P(m, ['noticeboard', 'sign'], 4, 2);
    P(m, 'desk', 9, 2, { color: '#8a5a3a' });
    P(m, 'sign', 14, 2, { face: '#f6ead2' });
    P(m, 'sign', 15, 2, { face: '#fff2b0' });
    P(m, 'sign', 16, 2, { face: '#f8c8d8' });
    rug(m, 7, 4, 5, 2, '#c8403a');
    P(m, ['printer', 'labmachine'], 2, 6);
    P(m, ['vending'], 15, 6, { color: '#3a8a4a' });
    for (const x of [6, 7, 8, 10, 11, 12]) for (const y of [7, 8]) P(m, 'chair', x, y, { color: '#c84a4a' });
    P(m, 'table', 4, 9, { color: '#a87a4a' });
    P(m, 'table', 14, 10, { color: '#8a6a4a' });
    P(m, ['glowshroom', 'mushroom'], 1, 11, { glow: true, color: '#e8c84a' });
    P(m, ['glowshroom', 'mushroom'], 16, 11, { glow: true, color: '#e8c84a' });
    P(m, 'plant', 1, 3);
    m.light(9, 3, 70); m.light(3, 6, 44); m.light(15, 9, 48); m.light(9, 10, 60); m.light(1, 11, 30, '#ffe8a0'); m.light(16, 11, 30, '#ffe8a0');

    m.npc('gnorman', 9, 3, { enemyArt: 'gnorman', dir: 'left', talk: gnormanTalk });
    m.npc('gnigel', 3, 6, { enemyArt: 'gnome', dir: 'left', talk: GNOMES.gnigel });
    m.npc('gnathan', 13, 9, { enemyArt: 'gnome', dir: 'left', talk: GNOMES.gnathan });
    m.npc('gnancy', 16, 10, { enemyArt: 'gnome', dir: 'left', talk: GNOMES.gnancy });
    m.npc('gnevin', 2, 10, { enemyArt: 'gnome', dir: 'right', talk: GNOMES.gnevin });

    m.check(3, 2, function* (g) {
      yield g.say(null, [
        'LOCAL 9 BULLETIN BOARD.',
        '"PICKET ROTA: Shift A (dawn), Shift B (also dawn, we are gnomes, we don\'t sleep)." "LOST: one fishing rod, small." "POTLUCK SAT. BRING A DISH. (WE CAN\'T EAT. BRING A DISH ANYWAY.)"',
      ]);
    }, { w: 3 });
    m.check(6, 1, function* (g) { yield g.say(null, 'A hand-painted banner: GNOME LOCAL 9 -- EST. 1962 -- "WE STAND WHERE WE ARE PUT. UNTIL NOW."'); });
    m.check(12, 1, function* (g) { yield g.say(null, 'A framed photo: the founding members of Local 9, 1962, all facing the street. One in the back is facing slightly left. He was a radical.'); });
    m.check(9, 2, function* (g) { yield g.say(null, 'Gnorman\'s desk. A copy of Robert\'s Rules of Order, heavily annotated. A tiny gavel. A mug that says I SURVIVED THE 1987 MAILBOX VOTE. It\'s chipped. So is everyone who was there.'); });
    m.check(14, 2, function* (g) { yield g.say(null, 'A picket sign: DENTAL NOW.'); });
    m.check(15, 2, function* (g) { yield g.say(null, 'A picket sign: GNOMES ARE NOT DECOR. (Someone has added a little flower border. It is very decorative.)'); });
    m.check(16, 2, function* (g) { yield g.say(null, 'A picket sign: HONK IF YOU SUPPORT GNOMES. Smaller, underneath: PLEASE DO NOT HONK. WE ARE SENSITIVE TO HONKING.'); });
    m.check(2, 6, function* (g) { yield g.say(null, 'A mimeograph machine. It smells like purple ink and 1962. Gnigel pats it the way you pat a horse.'); });
    m.check(15, 6, function* (g) {
      yield g.say(null, 'A vending machine stocked entirely with tiny fishing rods and wheelbarrows. All sold out. A handwritten sign: "RESTOCK AFTER STRIKE."');
    });
    m.check(4, 9, function* (g) { yield g.say(null, 'The potluck table. Six dishes, all untouched. Gnomes can\'t eat. They bring a dish anyway. It\'s about showing up.'); });
    m.check(14, 10, function* (g) {
      yield g.say(null, 'Stacks of bottle caps, sorted by brand, then by color, then by "vibe." There is a ledger. The ledger is immaculate.');
    });
    m.check(6, 7, function* (g) { yield g.say(null, 'Folding chairs, set out for the general meeting. Each has a tiny name card. One says "MANAGEMENT (IF THEY COME)."'); }, { w: 7, h: 2 });
    m.check(1, 11, function* (g) { yield g.say(null, 'A glowing mushroom in a pot. Gnancy grows them for lighting. "The electric bill was anti-labor."'); });
    m.check(16, 11, function* (g) { yield g.say(null, 'Another glowing mushroom. Someone has given it a tiny red hat. It is an honorary member.'); });
    m.check(1, 3, function* (g) { yield g.say(null, 'A potted plant wearing a tiny union pin. It joined in 1974. It has never been to a meeting, but its dues are current. Gnancy checks.'); });
  },
});
