import type { HoroscopeProgramEvent } from './horoscope-program-types';

/**
 * What a today reading opens with from SKY_FIRST_FROM (horoscope-program.ts): the day's biggest
 * sky event in one plain sentence, said to the reader. Each event has a line for the day it is
 * exact and one for the day before, while it is still building. The renderer puts the sign's name
 * in front ("Aries, not everything is clear today, so check before you act.") and names the event
 * in the sentence after it. The phone dial shows the line in two rows, so with "Sagittarius, "
 * it stays within LEAD_LINE_MAX characters.
 */
export const LEAD_LINE_MAX = 74;

export type LeadTone = 'join' | 'ease' | 'friction';
export interface SkyLead {
  event: HoroscopeProgramEvent;
  /** 'exact' on the event's own UTC day, 'before' on the day ahead of it. */
  when: 'exact' | 'before';
  tone: LeadTone;
  line: string;
}
interface Lines { exact: string; before: string }

const TONE: Record<string, LeadTone> = {
  conjunction: 'join', sextile: 'ease', trine: 'ease', square: 'friction', opposition: 'friction',
};

const line = (exact: string, before: string): Lines => ({ exact, before });

/** The Sun, Mercury, Venus and Mars meeting a slower planet: most of the year's events. */
const PERSONAL: Record<string, Record<LeadTone, Lines>> = {
  'Sun-Jupiter': {
    join: line('say yes to the bigger version of the plan today', 'think a size bigger, tomorrow has room for it'),
    ease: line('doors open easily today, so ask for what you want', 'the mood is lifting, so save the big ask for tomorrow'),
    friction: line('it is easy to promise too much today, so pick one yes', 'keep tomorrow half empty, you may want to say yes a lot'),
  },
  'Sun-Saturn': {
    join: line('today rewards the slow, careful way of doing it', 'clear the small jobs now, tomorrow asks for real focus'),
    ease: line('steady work goes further than usual today', 'set aside one solid hour for tomorrow and guard it'),
    friction: line('today may feel heavy, so do one thing and count it', 'go easy on yourself, the pressure peaks tomorrow'),
  },
  'Sun-Uranus': {
    join: line('today can break the routine, and that may be welcome', 'keep tomorrow loose, plans may change for the better'),
    ease: line('try it a new way today, it is easier than it looks', 'tomorrow suits a small experiment, so choose one now'),
    friction: line('plans can flip without warning today, so stay flexible', 'do not pack tomorrow tight, plans may flip'),
  },
  'Sun-Neptune': {
    join: line('feelings are louder than facts today, so go gently', 'daydreams grow stronger into tomorrow, so write one down'),
    ease: line('follow the quiet hint today, it may know something', 'leave some quiet in tomorrow, good ideas come sideways'),
    friction: line('not everything is clear today, so check before you act', 'the fog thickens into tomorrow, so get the facts now'),
  },
  'Sun-Pluto': {
    join: line('today goes deeper than usual, so begin with the truth', 'tomorrow goes deep, so decide now what really matters'),
    ease: line('you can change something for good today, quietly', 'one honest look now makes tomorrow easier'),
    friction: line('someone may push today, and you need not push back', 'choose your battles now, tomorrow tests your patience'),
  },
  'Mercury-Jupiter': {
    join: line('good news travels well today, so share yours', 'save the big conversation for tomorrow'),
    ease: line('say the hopeful thing out loud today', 'draft the big message now, tomorrow is good for sending it'),
    friction: line('big talk comes easily today, so check the details too', 'read the small print now, tomorrow talks big'),
  },
  'Mercury-Saturn': {
    join: line('fewer words land better today, so choose them well', 'think it through now, tomorrow wants a clear answer'),
    ease: line('today is good for the serious talk you keep putting off', 'make your notes now, tomorrow suits a serious talk'),
    friction: line('a short answer today is not always a cold one', 'answers may come slowly tomorrow, so ask early'),
  },
  'Mercury-Uranus': {
    join: line('a strange idea may be the right one today', 'keep a pen close, tomorrow thinks fast'),
    ease: line('a quick chat can loosen an old problem today', 'leave the question open, tomorrow is good for new ideas'),
    friction: line('read it twice before you hit send today', 'save the sharp reply, tomorrow is jumpy enough'),
  },
  'Mercury-Neptune': {
    join: line('listen for what is not being said today', 'tomorrow is better for daydreams than for deadlines'),
    ease: line('kind words do more than clever ones today', 'tomorrow suits a gentle talk, so think who needs one'),
    friction: line('messages get muddled today, so ask what they meant', 'confirm the time and place now, tomorrow gets hazy'),
  },
  'Mercury-Pluto': {
    join: line('one good question can get to the bottom of it today', 'know what you want to ask, tomorrow digs deep'),
    ease: line('you can say the difficult thing well today', 'find the words now, tomorrow is good for honest talk'),
    friction: line('not every argument needs a winner today', 'let the old argument rest, tomorrow is touchy'),
  },
  'Venus-Jupiter': {
    join: line('enjoy the good thing today without earning it first', 'make room for something lovely tomorrow'),
    ease: line('a little generosity goes a long way today', 'plan something nice for tomorrow, the mood is with you'),
    friction: line('enough is a good amount today, even of a good thing', 'set the budget now, tomorrow wants dessert twice'),
  },
  'Venus-Saturn': {
    join: line('love looks practical today: a lift, a meal, a call', 'make one promise for tomorrow that you can keep'),
    ease: line('small, steady kindness counts the most today', 'call someone you rely on, tomorrow suits old friends'),
    friction: line('if someone seems distant today, ask before you assume', 'warmth may take some effort tomorrow, so start it now'),
  },
  'Venus-Uranus': {
    join: line('you may like something new today, and that is allowed', 'say yes to a change of scene tomorrow'),
    ease: line('a change of scene does you good today', 'let someone new into the plans for tomorrow'),
    friction: line('you may want some space today, so say it kindly', 'hold tomorrow lightly, moods can change fast'),
  },
  'Venus-Neptune': {
    join: line('beauty is worth stopping for today', 'leave an hour for music or art tomorrow'),
    ease: line('a gentle word reaches people today', 'tomorrow suits romance, art, or doing very little'),
    friction: line('see people as they are today, not as you wish they were', 'keep one foot on the ground, tomorrow is dreamy'),
  },
  'Venus-Pluto': {
    join: line('you may know what you really want today, so admit it', 'tomorrow can show you what you care about most'),
    ease: line('an honest talk can bring you closer today', 'tomorrow is a good day to let someone know you better'),
    friction: line('wants run strong today, so ask instead of hinting', 'stop keeping score, tomorrow is tender'),
  },
  'Mars-Jupiter': {
    join: line('there is plenty of energy today, so aim it', 'pick one big job for tomorrow, the energy is coming'),
    ease: line('start the thing today, the wind is behind you', 'line up the first step, tomorrow moves quickly'),
    friction: line('you can do a lot today, only not all of it', 'do not overbook tomorrow, even if you feel like it'),
  },
  'Mars-Saturn': {
    join: line('slow and stubborn does it today', 'pick the hard job for tomorrow and rest tonight'),
    ease: line('today is good for the job that takes patience', 'sort your tools now, tomorrow suits careful work'),
    friction: line('today can feel like driving with the brake on', 'expect a few red lights tomorrow, and leave early'),
  },
  'Mars-Uranus': {
    join: line('the urge to bolt is strong today, so take a walk first', 'tomorrow is restless, so plan something active'),
    ease: line('do the brave little thing today', 'tomorrow suits a quick, bold move, so choose one'),
    friction: line('take it slowly today, rushing is what trips people up', 'clear the rush out of tomorrow while you still can'),
  },
  'Mars-Neptune': {
    join: line('work on what you believe in today, the rest may drag', 'find your reason now, tomorrow runs on it'),
    ease: line('help someone quietly today', 'tomorrow suits helping out, so see who needs a hand'),
    friction: line('if your energy dips today, do less and do it well', 'turn in early, tomorrow may be short on drive'),
  },
  'Mars-Pluto': {
    join: line('your will is strong today, so point it at one thing', 'save your strength for what matters tomorrow'),
    ease: line('you can finish something hard today', 'pick the hard job now, tomorrow has staying power'),
    friction: line('you do not have to win anything today', 'step back from the power game before tomorrow'),
  },
};

/** Two slow planets: a few days a year, felt over months. */
const SLOW: Record<string, Record<LeadTone, string>> = {
  'Jupiter-Saturn': {
    join: 'one chapter closes and a longer one opens today',
    ease: 'a big plan and a real schedule fit together today',
    friction: 'grow or hold steady: today asks which comes first',
  },
  'Jupiter-Uranus': {
    join: 'today can open something nobody planned',
    ease: 'today is kind to people who try something new',
    friction: 'freedom sounds good today, so check what it costs',
  },
  'Jupiter-Neptune': {
    join: 'hope comes easily today, so give it something to do',
    ease: 'today is good for faith, art, and helping out',
    friction: 'a lovely promise deserves a second look today',
  },
  'Jupiter-Pluto': {
    join: 'a small start can grow large from today',
    ease: 'you may have more influence than you think today',
    friction: 'more is not always stronger today',
  },
  'Saturn-Uranus': {
    join: 'the old way and the new way share a desk today',
    ease: 'you can update an old habit without a fight today',
    friction: 'part of you wants change today, and part wants calm',
  },
  'Saturn-Neptune': {
    join: 'a dream asks for a real plan today',
    ease: 'give the dream a date in the diary today',
    friction: 'if a plan feels vague today, make it smaller',
  },
  'Saturn-Pluto': {
    join: 'today is about what can carry weight for years',
    ease: 'hard work digs in and holds today',
    friction: 'if something feels stuck today, change your grip',
  },
  'Uranus-Neptune': {
    join: 'the times are changing today, and so may your taste',
    ease: 'the mood of the times is shifting today, gently',
    friction: 'new ideas and old dreams rub together today',
  },
  'Uranus-Pluto': {
    join: 'today has the feel of a turning point',
    ease: 'change that lasts can start small today',
    friction: 'change is in the air today, so keep your footing',
  },
  'Neptune-Pluto': {
    join: 'today belongs to a very long story',
    ease: 'slow, deep change is on your side today',
    friction: 'today asks, gently, what you really believe',
  },
};
const SLOW_BEFORE: Record<LeadTone, string> = {
  join: 'something slow and important peaks tomorrow',
  ease: 'a slow, helpful current is strongest tomorrow',
  friction: 'a slow tension comes to a point tomorrow, so stay calm',
};

const INGRESS: Record<string, string> = {
  Sun: 'the light moves to a new part of your life today',
  Mercury: 'the talk changes subject today, so listen for it',
  Venus: 'what you enjoy shifts a little today, so follow it',
  Mars: 'your energy has a new target today',
  Jupiter: 'a new year of growth begins today in one part of life',
  Saturn: 'today starts a long lesson, and you have time',
  Uranus: 'today starts years of change, one step at a time',
  Neptune: 'a long, dreamy chapter opens today',
  Pluto: 'today opens a very long chapter, so take it slowly',
};
const INGRESS_BACK = 'something you thought was settled comes back today';

const STATION: Record<'retrograde' | 'direct', Record<string, string>> = {
  retrograde: {
    Mercury: 'double check the plan today, Mercury is turning back',
    Venus: 'look again at what and who you love today',
    Mars: 'pause before you push today, the pace is changing',
    Jupiter: 'growth turns inward today, so review before you add',
    Saturn: 'go back over the foundations today',
    Uranus: 'the change you want starts on the inside today',
    Neptune: 'an old dream asks for an honest look today',
    Pluto: 'something deep gets a second look today',
  },
  direct: {
    Mercury: 'things start moving again today, so send the reply',
    Venus: 'the heart finds its direction again today',
    Mars: 'the engine starts again today, so ease it into gear',
    Jupiter: 'good things can grow outward again from today',
    Saturn: 'slow progress begins to show from today',
    Uranus: 'a change you have prepared can begin today',
    Neptune: 'the fog starts to lift today',
    Pluto: 'a slow change starts to move forward today',
  },
};
const STATION_BEFORE = {
  retrograde: 'finish what you can, the pace changes tomorrow',
  direct: 'hold on one more day, things start moving tomorrow',
} as const;
const MERCURY_BACK_BEFORE = 'send the important message now, Mercury turns tomorrow';

const LUNATION: Record<'new' | 'full', Lines> = {
  new: line('today is a clean page, so write one line on it', 'clear the table tonight, a fresh start comes tomorrow'),
  full: line('something comes to a head today, so let it', 'feelings run high into tomorrow, so be kind first'),
};
const ECLIPSE: Record<string, string> = {
  solar: 'one door closes today and another opens',
  lunar: 'something is ready to be let go today',
};

const QUICK = new Set(['Sun', 'Mercury', 'Venus', 'Mars']);

/** How much of the day an event is worth. Rarer and more widely felt comes first. */
function weight(event: HoroscopeProgramEvent): number {
  if (event.kind === 'eclipse') return 100;
  if (event.kind === 'lunation') return 90;
  if (event.kind === 'ingress') return !QUICK.has(event.planet ?? '') ? 95 : event.planet === 'Sun' ? 80 : 45;
  if (event.kind === 'station') return QUICK.has(event.planet ?? '') ? 85 : 70;
  const friction = TONE[event.type ?? ''] === 'ease' ? 0 : 6;
  if (!QUICK.has(event.a ?? '')) return 60 + friction;
  return ({ Sun: 60, Mars: 56, Venus: 52, Mercury: 48 }[event.a!] ?? 48) + friction;
}

/** Something exact today beats something still building, unless that is much bigger. */
const BUILDING = 24;

function linesFor(event: HoroscopeProgramEvent): { tone: LeadTone; exact?: string; before?: string } {
  if (event.kind === 'aspect') {
    const tone = TONE[event.type ?? ''];
    const pair = `${event.a}-${event.b}`;
    const personal = PERSONAL[pair]?.[tone];
    if (personal) return { tone, ...personal };
    const slow = SLOW[pair]?.[tone];
    return { tone, exact: slow, before: slow && SLOW_BEFORE[tone] };
  }
  if (event.kind === 'ingress') {
    // The day before, the planet is not in the new area yet, so there is nothing to read.
    return { tone: 'join', exact: event.retrograde ? INGRESS_BACK : INGRESS[event.planet ?? ''] };
  }
  if (event.kind === 'station') {
    const way = event.type as 'retrograde' | 'direct';
    return {
      tone: 'join',
      exact: STATION[way]?.[event.planet ?? ''],
      before: way === 'retrograde' && event.planet === 'Mercury' ? MERCURY_BACK_BEFORE : STATION_BEFORE[way],
    };
  }
  if (event.kind === 'lunation') return { tone: 'join', ...LUNATION[event.type as 'new' | 'full'] };
  return { tone: 'join', exact: ECLIPSE[event.type ?? ''] };
}

/**
 * The body already standing, today, in the sign tomorrow's new or full Moon falls in. The Moon
 * itself on most days. When it has yet to enter that sign, the Sun, which a new Moon always joins.
 * A full Moon has no one there yet, so like an ingress it has nothing to read until its own day.
 */
export function lunationHolder(
  event: HoroscopeProgramEvent,
  bodies: readonly { body: string; sign: string }[],
): 'Moon' | 'Sun' | undefined {
  return (['Moon', 'Sun'] as const).find((name) => (
    bodies.some((item) => item.body === name && item.sign === event.sign)
  ));
}

/**
 * The event a today reading opens with, or null on a day with none exact on it or the next.
 * `bodies` are today's positions, which say whether tomorrow's lunation can be read already.
 */
export function skyLead(
  today: readonly HoroscopeProgramEvent[],
  tomorrow: readonly HoroscopeProgramEvent[] = [],
  bodies: readonly { body: string; sign: string }[] = [],
): SkyLead | null {
  let best: (SkyLead & { score: number }) | null = null;
  const consider = (event: HoroscopeProgramEvent, when: SkyLead['when']) => {
    const { tone, [when]: text } = linesFor(event);
    if (!text) return;
    if (when === 'before' && event.kind === 'lunation' && !lunationHolder(event, bodies)) return;
    const score = weight(event) - (when === 'before' ? BUILDING : 0);
    if (!best || score > best.score) best = { event, when, tone, line: text, score };
  };
  today.forEach((event) => consider(event, 'exact'));
  tomorrow.forEach((event) => consider(event, 'before'));
  if (!best) return null;
  const { score: _score, ...lead } = best as SkyLead & { score: number };
  return lead;
}

/** Every line a reader can meet, for the tests and for reading them all in one place. */
export function allLeadLines(): string[] {
  const pairs = (record: Record<LeadTone, Lines>) => Object.values(record).flatMap(({ exact, before }) => [exact, before]);
  return [
    ...Object.values(PERSONAL).flatMap(pairs),
    ...Object.values(SLOW).flatMap((record) => Object.values(record)),
    ...Object.values(SLOW_BEFORE),
    ...Object.values(INGRESS), INGRESS_BACK,
    ...Object.values(STATION).flatMap((record) => Object.values(record)),
    ...Object.values(STATION_BEFORE), MERCURY_BACK_BEFORE,
    ...Object.values(LUNATION).flatMap(({ exact, before }) => [exact, before]),
    ...Object.values(ECLIPSE),
  ];
}
