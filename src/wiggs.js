// Old Wiggs: what he says and when. Pure data and functions, no DOM.
//
// `ctx` comes from game.wiggsContext(): the hour, weather, what is on its way, and what you have done
// since you last dropped by. He leads with news, never repeats himself until he has run out, and tells
// a longer tale about his own past when you have earned it.

/** Longer stories, told over a few pages. `when` opens them; `ask` is a reply you choose part-way through. */
export const TALES = [
  { id: 't1', title: 'The Day It Glowed', hint: 'Finish his first job.', when: (c) => c.quest >= 1,
    pages: [
      'You ever wonder why they glow? Everybody does. I was there the morning it started, if you want to hear it.',
      'I was about your age. Came down to the dock before sunup, same as always. And the water was… humming. You could feel it in the planks.',
      'Then one little perch comes up right by my boot, green as a traffic light, and blows a bubble at me. I about swallowed my hat.',
    ],
    ask: { q: 'So what would you have done, kid?', a: [['Thrown it back', 'That’s what I did. Said “pardon me” to it, too. Then I ran all the way home to tell my sister.'], ['Kept it', 'Ha! Honest, at least. I threw mine back, then ran home to tell my sister. She made me draw it for her.']] },
    end: 'Her name’s Nell. She was the clever one. I’ll tell you about her some time.' },
  { id: 't2', title: 'The Gloopy Gale', hint: 'Fill 8 GoopDex entries.', when: (c) => c.dex >= 8,
    pages: [
      'You’re getting a feel for this pond. Reminds me of when Nell and I got the boat.',
      'She was a wreck before she was a wreck, if you follow. We paid eleven dollars and a bicycle. Nell painted the name on: Gloopy Gale. I wanted something dignified.',
      'I steered. Nell read the water. She could look at a flat patch of nothing and say “big one, asleep, don’t cough.” Never wrong. Not once.',
    ],
    ask: { q: 'You’ve got a bit of that yourself. Who taught you to fish?', a: [['Someone I miss', 'Mm. Then they’re in every cast you make. That’s how it works, far as I can tell.'], ['You did', 'Oh, now. …Well. You hold the rod better than I ever did, so don’t go blaming me.']] },
    end: 'We had nine good summers on that boat. That’s more than most people get of anything.' },
  { id: 't3', title: 'Handwriting', hint: 'Find 3 notes in bottles.', when: (c) => c.notes >= 3,
    pages: [
      'You’ve been picking up those bottles. Let me see one of the notes a second. …No, go on, hand it here.',
      'See how the g’s curl under, like a hook? I’d know that anywhere. I sat next to those g’s in school.',
      'That’s Nell. My sister’s been writing these. I used to think they were old ones, washing about. But this ink isn’t old, kid.',
    ],
    ask: { q: 'I don’t rightly know what to do with that.', a: [['She wants you to know', 'She could just say so. …Though I suppose I’m not easy to say things to.'], ['Maybe write back', 'With what address? “Nell, Somewhere Upriver”? …Hm. Hm. It’s not the worst idea.']] },
    end: 'You keep finding them. I’ll keep pretending I’m not asking.' },
  { id: 't4', title: 'The One That Let Go', hint: 'Land 25 Goops.', when: (c) => c.caught >= 25,
    pages: [
      'Everyone’s got a one-that-got-away story. Mine’s backwards. Mine let ME get away.',
      'Went over the side one autumn. Boots full, water like knives. I was going down, and I remember thinking it was awful pretty down there.',
      'Then something took hold of my coat. Not teeth. Just… held on. Pushed me up under the dock like I was something it had dropped. Biggest eye I ever saw, and then nothing but dark.',
    ],
    ask: { q: 'Nobody believed me but Nell.', a: [['I believe you', 'You know, I think you do. That’s worth more than a Legendary, that is.'], ['Was it a Goop?', 'It was THE Goop, kid. But we’re not at that part yet.']] },
    end: 'So when you let one go, do it gently. You never know who’s keeping score down there.' },
  { id: 't5', title: 'Low Tide', hint: 'Find the Moonlit Sandbar.', when: (c) => c.secrets.includes('sandbar'),
    pages: [
      'So you found the sandbar. Nell and I called it the Living Room. We’d drag two chairs out and wait for the moon.',
      'We’d split one thermos and argue about which star was which. She made half of them up. I still call that bright one Gerald.',
      'Last time we sat out there, she said, “Wiggs, there’s a whole river past this pond.” And I said, “What’s wrong with the pond?”',
    ],
    ask: { q: 'I’ve had a while to think about that answer.', a: [['Nothing’s wrong with it', 'No. There isn’t. But that wasn’t what she was asking me, was it?'], ['You could’ve gone too', 'I could’ve. I know it. Somebody had to mind the shop, I said. There wasn’t a shop yet.']] },
    end: 'If you’re out there on a clear night, say hello to Gerald.' },
  { id: 't6', title: 'Behind the Water', hint: 'Find Hidden Falls Cave.', when: (c) => c.secrets.includes('cave'),
    pages: [
      'You’ve been behind the falls. Did you see the marks on the back wall? Two columns, low down, scratched in.',
      'That’s our score. W and N. Biggest catch of the day got a line. She’s ahead by four, and I’d like it noted that two of those are disputed.',
      'She used to say the crystals sing the fish to sleep. I told her that was nonsense. I’ve been in there on quiet days since. It isn’t nonsense.',
    ],
    ask: { q: 'Should I go in and even up the score, d’you think? She’d never know.', a: [['She’d know', 'She would. She’d walk in, take one look, and say “four.” You’re right. Leave it.'], ['Go for it', 'You’re a bad influence. …I’ll do one. ONE. For the disputed ones.']] },
    end: 'You can scratch your own column in there, if you like. There’s room.' },
  { id: 't7', title: 'The Night She Went Down', hint: 'Find the Sunken Wreck.', when: (c) => c.secrets.includes('wreck'),
    pages: [
      'You found her. The Gale. I suppose I’d better tell you the whole of it, then.',
      'I wanted the Sleeper. I’d seen that eye, and I couldn’t leave it be. Nell said not in this weather. I took the boat out anyway, and she came along because she wasn’t about to let me drown on my own.',
      'It wasn’t the Sleeper that sank us. That’s what I tell folks. It was me. I turned her side-on to a wave because I was looking down instead of ahead.',
      'We both got to shore. She sat there wringing out her hair and said, “I’m going upriver, Wiggs.” Not angry. That was the worst of it.',
    ],
    ask: { q: 'I’ve let people think that creature took my boat for thirty years.', a: [['Thanks for telling me', 'You brought the old girl’s mast back into my life. Seemed only fair.'], ['It was a long time ago', 'It was. It’s funny how it keeps being this morning.']] },
    end: 'Goops live in her now. Whole families. She always did want passengers.' },
  { id: 't8', title: 'A Bottle From Upriver', hint: 'Bring up the Sleeper.', when: (c) => c.quest >= 13,
    pages: [
      'Sit down, kid. No, sit. A bottle came in this morning. It didn’t have a clue in it. It had my name on it.',
      '“Wiggs. Word travels downriver AND up. They say somebody woke the old fellow, and was gentle about it. They say you’ve been telling the truth about the boat.”',
      '“I’ve got a spare chair and a thermos. I’ll be at the Living Room on the full moon. Don’t be late, and don’t say anything about the score. — N.”',
    ],
    ask: { q: 'Thirty years. What do I even say to her?', a: [['Say sorry', 'Yeah. …Yeah. Simple as that, isn’t it? It always was.'], ['Say “four”', 'HA! Oh, she’ll push me in the lake. That’s perfect. That’s exactly what I’ll say.']] },
    end: 'I spent all that time looking for something at the bottom of this pond, and you’re the one who found it. Thank you, kid. Go on, now. I’ve got to find a clean shirt.' },
];
export const TALE_REWARD = 60;

const pick = (list, rng) => list[Math.floor(rng() * list.length) % list.length];
const an = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

/** Tales you have earned but not heard yet, in order. */
export const openTales = (c) => TALES.filter((t) => t.when(c) && !c.told.includes(t.id));

/**
 * Small talk. Each line has an id so it is not repeated, an optional `if`, and a weight `w`:
 * lines about right now outrank general chatter.
 */
export const CHAT = [
  // the sky and the hour
  { id: 'c-front-storm', w: 5, if: (c) => c.front === 'storm', t: () => 'My knee’s talking. Storm coming in. The nervous ones will hide, and the mean ones will come up to see what the fuss is about.' },
  { id: 'c-front-rain', w: 5, if: (c) => c.front === 'rain', t: () => 'Smell that? Rain within the hour. Good. Rain knocks the bugs down, and the Goops know it.' },
  { id: 'c-front-fog', w: 5, if: (c) => c.front === 'fog', t: () => 'The far bank’s going soft. Fog soon. Some folk pack up. Some of us know better.' },
  { id: 'c-front-clear', w: 4, if: (c) => c.front === 'clear', t: () => 'It’ll blow over. You can see the light under it, there, past the ridge.' },
  { id: 'c-storm', w: 4, if: (c) => c.weather === 'storm', t: () => 'Hear that roof? I patched it with an old sail. Holds better than the boat did.' },
  { id: 'c-storm2', w: 3, if: (c) => c.weather === 'storm' && !c.secrets.includes('wreck'), t: () => 'In weather like this you can sometimes see a mast out past the deep water. I don’t look, myself.' },
  { id: 'c-rain', w: 4, if: (c) => c.weather === 'rain', t: () => 'They bite faster in the rain. I think it covers up the sound of us.' },
  { id: 'c-fog', w: 4, if: (c) => c.weather === 'fog', t: () => 'In fog, stop looking for the bobber and start listening for it. You’ll hook more than you think.' },
  { id: 'c-dawn', w: 3, if: (c) => c.time === 'Dawn', t: () => 'Dawn’s the only hour the pond hasn’t made its mind up yet. I like that about it.' },
  { id: 'c-dusk', w: 3, if: (c) => c.time === 'Dusk', t: () => 'The shift’s changing. Day Goops heading down, night ones on their way up. For about ten minutes they’re all in the hallway together.' },
  { id: 'c-night', w: 3, if: (c) => c.time === 'Night' && c.weather === 'clear', t: () => 'If you hear something long and sad out there, that’s only the loons. If you hear something short and sad, that’s me. I’ve run out of coffee.' },
  { id: 'c-moon', w: 6, if: (c) => c.fullMoon, t: () => 'Full moon. Don’t you dare spend it in here talking to me.' },
  { id: 'c-moon-next', w: 4, if: (c) => c.moonIn === 1, t: () => 'Moon’s full tomorrow night. Sharpen your hooks and get some sleep.' },
  { id: 'c-frenzy', w: 6, if: (c) => c.frenzy, t: (c) => `The water’s boiling over at ${c.frenzy}! What are you still doing here?` },
  { id: 'c-visitor', w: 4, if: (c) => c.visitor, t: (c) => `Somebody saw ${an(c.visitor.goop)} ${c.visitor.goop} over at ${c.visitor.spot}. Doesn’t live there. Must be on holiday.` },
  // you
  { id: 'c-buddy', w: 3, if: (c) => c.buddy, t: (c) => `That ${c.buddy} of yours has been eyeing my biscuits. It’s all right. I left one down there on purpose.` },
  { id: 'c-rich', w: 3, if: (c) => c.essence >= 1500, t: () => 'You’re jingling, kid. Either buy something or stop walking up behind me.' },
  { id: 'c-broke', w: 3, if: (c) => c.essence < 20 && c.caught > 5, t: () => 'Pockets empty? Worms are free, always will be. Nobody goes without a line in the water, not on this pond.' },
  { id: 'c-tank', w: 2, if: (c) => c.residents >= 6, t: (c) => `I looked in on your aquarium. ${c.residents} of them in there, all getting along. That’s better than my family managed.` },
  { id: 'c-tanks', w: 2, if: (c) => c.tanks >= 3, t: () => 'That’s a lot of glass you’ve got going. You’ll be charging admission next. …Are you? You should.' },
  { id: 'c-rod', w: 2, if: (c) => c.rod && c.rod !== 'Willow Twig', t: (c) => `How’s the ${c.rod} treating you? Don’t tell me, tell it. They like to be told.` },
  { id: 'c-twig', w: 3, if: (c) => c.rod === 'Willow Twig' && c.caught >= 15, t: () => 'Still using the Twig? I’m not laughing. I caught my best fish on a twig. I also caught my own ear.' },
  { id: 'c-dex-half', w: 3, if: (c) => c.dex >= 43 && c.dex < 80, t: (c) => `${c.dex} different Goops. I’ve known professors who couldn’t name that many. One of them couldn’t name his own dog.` },
  { id: 'c-dex-near', w: 5, if: (c) => c.dex >= 80, t: () => 'You’ve nearly met everybody. What happens when you do? …Same as always, I suppose. You go and see how they’re getting on.' },
  { id: 'c-100', w: 2, if: (c) => c.caught >= 100, t: (c) => `${c.caught} landed. You stop counting around a thousand. Then you start again, because what else is there to do in February?` },
  { id: 'c-legend', w: 3, if: (c) => c.legends >= 1, t: () => 'Once you’ve landed a Legendary you can’t un-know it. You’ll be washing dishes and there it’ll be, looking at you.' },
  { id: 'c-shiny', w: 3, if: (c) => c.shinies >= 1, t: () => 'The shiny ones know they’re shiny. Watch how they turn. Pure theatre.' },
  { id: 'c-lost', w: 5, if: (c) => c.lost, t: (c) => `Heard about the ${c.lost}. Don’t sulk. It’s telling its friends about you right now, and you come out of it very well.` },
  { id: 'c-friend', w: 4, if: (c) => c.friend, t: (c) => `That ${c.friend} came back to you? On purpose? …I’ve waited forty years for one to do that. No, no, I’m happy for you. Pass me that rag.` },
  { id: 'c-trust2', w: 3, if: (c) => c.trust >= 2, t: () => 'I’ve noticed they don’t scatter when you walk down the dock any more. They do when I do.' },
  { id: 'c-trust5', w: 4, if: (c) => c.trust >= 5, t: () => 'Nell had that, you know. What you’ve got with them. I never told her how much I envied it.' },
  { id: 'c-plaque', w: 3, if: (c) => c.plaques?.length, t: (c) => `I dust your ${c.plaques[0]} every morning. I dust Harold too, so he doesn’t get jealous.` },
  { id: 'c-wall', w: 1, if: (c) => c.caught >= 10 && !c.plaques?.length, t: () => 'See that bare bit of wall? I’ve been saving it. Bring me something worth hanging.' },
  { id: 'c-keep1', w: 4, if: (c) => c.keepsakes >= 1 && !c.keepsakesAll, t: () => 'Where did you find that? The Hollow? …She said she’d never go back in there. Put it on the shelf. Gently.' },
  { id: 'c-keepall', w: 5, if: (c) => c.keepsakesAll, t: () => 'Every one of them. You know she left those for somebody to find. She just didn’t say who. That paint’s the exact blue, you know. We mixed it in a bucket.' },
  { id: 'c-hollow', w: 1, if: (c) => c.dex >= 6 && !c.keepsakes, t: () => 'There’s a boardwalk behind the cattails. I built half of it. The good half. Mind the mist.' },
  // the craft
  { id: 'c-tip-bait', w: 1, t: () => 'Bait matters. Match what they like to eat and they’ll come running. Same as people.' },
  { id: 'c-tip-green', w: 1, t: () => 'Keep that needle in the green. The longer you hold it there, the faster they tire. You’re not pulling, you’re persuading.' },
  { id: 'c-tip-lunge', w: 1, t: () => 'When a big one flashes red, let go of the reel. Meeting it head-on never works. I’ve got the splints to prove it.' },
  { id: 'c-tip-hook', w: 1, t: () => 'Hook them the instant the bobber dips. A clean hook’s half the fight, and the other half’s pretending you meant to.' },
  { id: 'c-tip-shore', w: 1, t: () => 'You don’t need to stand on a spot to fish it. Between two spots you get a bit of both. Nell called that “the gravy”.' },
  { id: 'c-tip-shadow', w: 1, t: () => 'At the dock, look for the shadow before you do anything else. Put your bobber over it and hold your breath.' },
  { id: 'c-tip-grade', w: 1, t: () => 'Anybody can land one rough. Land it so it hardly noticed, and that’s a Flawless.' },
  { id: 'c-tip-style', w: 1, t: () => 'They’ve all got a trick, and it’s always the same trick. A darter bolts, a sleeper fakes. Learn the trick, not the fish.' },
  { id: 'c-tip-totem', w: 1, if: (c) => c.dex >= 10, t: () => 'If the weather won’t cooperate, there’s a totem on that shelf that’s very persuasive. Don’t ask where I got it.' },
  // him
  { id: 'c-hat', w: 1, t: () => 'This hat? Came with the shop. I came with the hat.' },
  { id: 'c-bass', w: 1, t: () => 'The bass on the wall? That’s Harold. He’s wood. Folks keep asking what I caught him on. A saw, mostly.' },
  { id: 'c-lantern', w: 1, t: () => 'I keep that lantern lit all night. If you’re ever turned around out there, look for it.' },
  { id: 'c-coffee', w: 1, t: () => 'Coffee’s on. It’s been on since Tuesday, mind you.' },
  { id: 'c-sign', w: 1, t: () => 'A fella came by wanting to put a parking lot in. I took him out to the reeds at dusk. He left me his umbrella and we never spoke of it again.' },
  { id: 'c-quiet', w: 1, t: () => '…Sorry, I was listening. You can hear the falls from here if the wind’s right. Go on, what were you saying?' },
  { id: 'c-why', w: 1, if: (c) => c.caught >= 40, t: () => 'People ask what the point is. You sit by the water, and now and then the water says hello. I don’t know what else they want.' },
  { id: 'c-nell', w: 2, if: (c) => c.told.includes('t3') && !c.told.includes('t8'), t: () => 'You haven’t… found any more bottles, have you? No reason. Just asking.' },
  { id: 'c-nell2', w: 3, if: (c) => c.told.includes('t8'), t: () => 'Nell says your knots are better than mine. She’s been here a week and she’s already reorganised the hooks. By “mood”.' },
  { id: 'c-gerald', w: 2, if: (c) => c.told.includes('t5') && c.time === 'Night', t: () => 'Gerald’s out tonight. Bright as anything.' },
];

/** His next bit of small talk: the most timely thing he has not said lately. */
export function chatLine(c, rng = Math.random) {
  const ok = CHAT.filter((l) => !l.if || l.if(c));
  let fresh = ok.filter((l) => !c.heard.includes(l.id));
  if (!fresh.length) fresh = ok.filter((l) => l.id !== c.heard.at(-1));
  const top = Math.max(...fresh.map((l) => l.w));
  const l = pick(top >= 4 ? fresh.filter((x) => x.w >= top - 1) : fresh, rng);
  return { id: l.id, text: l.t(c) };
}

/** The biggest thing that happened since you last came in, or null. */
export function newsLine(c) {
  const n = c.news;
  if (!n) return null;
  if (n.goop === 'sleeper') return 'I felt it. Whole shack shook. You brought him UP? …Is he all right?';
  if (n.shiny) return `Is it true? A shiny ${n.name}? Hold it up to the lamp. No, slower. Oh, that’s lovely, that is.`;
  if (n.rarity === 'Legendary') return `${n.name}. You landed ${n.name}. I had to go and sit on the step for a minute when I heard.`;
  if (n.grade === 'Flawless' && n.rank >= 2) return `A Flawless ${n.name}! I couldn’t have done it cleaner. Don’t tell anyone I said so.`;
  if (n.record) return `They tell me your ${n.name} went ${n.size} centimetres. Biggest you’ve had. The dock’s still wet.`;
  if (n.rarity === 'Epic') return `Word is you went a few rounds with ${an(n.name)} ${n.name} and won. How are the arms?`;
  if (n.firstTime && n.rank >= 1) return `First ${n.name} I’ve heard of in a while! They’re shy. You must’ve been polite.`;
  if (c.away >= 3) return 'There you are! I was starting to think the reeds had got you.';
  return null;
}

/** How he greets you at the door. */
export function helloLine(c, rng = Math.random) {
  const news = newsLine(c);
  if (news) return news;
  if (c.weather === 'storm') return pick(['Get in, get in! You’re letting the weather have the good chair.', 'You came through THAT? Sit by the lamp, you daft thing.'], rng);
  if (c.weather === 'rain') return pick(['Wipe your boots. Or don’t. The floor’s seen worse.', 'Proper fishing weather, this. Come in and drip.'], rng);
  if (c.weather === 'fog') return pick(['Thought you were a coat stand coming up the path. Morning! Or whatever it is.', 'Found us, then? Good. I leave the lamp on for that.'], rng);
  return pick({
    Dawn: ['Mornin’, early bird!', 'You’re up before the kettle. Come in.', 'Mornin’. The pond’s all yours for an hour yet.'],
    Day: ['Well hey there, kid!', 'There’s my best customer. Also my only one today.', 'Come in out of the sun a minute.'],
    Dusk: ['Evenin’! Good light for it.', 'Evenin’. They’ll be coming up soon.', 'Just lighting the lamp. Good timing.'],
    Night: ['Up late, are we? So are they.', 'Couldn’t sleep either? Pull up a stool.', 'Shh. Harold’s asleep. …The bass. Never mind.'],
  }[c.time] || ['Well hey there, kid!'], rng);
}
