/**
 * The plain words of the chart reader (src/lib/chart-words/reader.ts).
 *
 * A birth chart has three kinds of mark, and each gets one plain meaning: the
 * symbol says what, its place on the wheel says where, the sign on the rim
 * says how. Read from the middle out, that is a sentence. So every card is
 * made of two halves written to fit any partner: a lead for the symbol in one
 * of the twelve places, and a clause for the symbol in one of the twelve
 * signs. A chart without a birth time has no places, and its cards open with
 * `alone` instead.
 *
 * Marks in the text: *these words* came from the place and _these_ from the
 * sign, and the card sets them the way the wheel does. `{you}` is the reader
 * as the object of a verb ("luck finds you"), because someone else's chart is
 * read as "they" and "them" (`voice`).
 *
 * A famous person's chart is not read as a description of that person. Its
 * cards say what astrology says of everyone with the symbol in that sign
 * (`everyone`, `everyoneLine`), and ask whether it sounds like the reader.
 *
 * Under 18 nothing is read as romance or attraction (birth-date-policy.ts):
 * `young` replaces whatever a reading would say about a partner or a job, and
 * Venus has a set of its own. copy.test.ts reads every combination.
 *
 * English only, like the cards that open the reader.
 */

export type SymbolId =
  | 'Sun' | 'Rising' | 'Moon' | 'Venus' | 'Mercury' | 'Mars'
  | 'Pluto' | 'Jupiter' | 'Uranus' | 'Neptune' | 'Saturn';
export type PlacedSymbol = Exclude<SymbolId, 'Rising'>;

/** What each place on the wheel is about, first to twelfth. */
export const PLACES = [
  'yourself', 'money', 'talk', 'home', 'fun', 'routine',
  'partners', 'trust', 'travel', 'career', 'friends', 'rest',
] as const;
/** Two places have another word under 18: no partners, and school instead of a career. */
export const YOUNG_PLACES: Readonly<Record<number, string>> = { 7: 'others', 10: 'school' };

/** How each sign does it, in zodiac order. */
export const MANNERS = [
  'bold', 'steady', 'curious', 'tender', 'warm', 'precise',
  'fair', 'intense', 'free', 'serious', 'original', 'dreamy',
] as const;

interface Reading {
  /** The question the symbol answers. */
  label: string;
  /** Before the sign's clause, by place, first to twelfth. */
  lead: readonly string[];
  /** Before the sign's clause when the chart has no places. */
  alone: string;
  /** The sign's clause, in zodiac order. */
  say: readonly string[];
  /** In a famous person's chart: what the symbol is about, and the opening for everyone who has it in that sign. */
  everyone: { label: string; lead: string };
  /** Places that say something else under 18. */
  young?: Readonly<Record<number, string>>;
}

export const READINGS: Readonly<Record<PlacedSymbol, Reading>> = {
  Sun: {
    label: 'Who you are',
    lead: [
      '*From the first hello*, people see the real {you}.',
      '*When it’s time to pay*, people see the real {you}.',
      '*When you talk*, people see the real {you}.',
      '*At home*, people see the real {you}.',
      '*When you’re having fun*, people see the real {you}.',
      '*On an ordinary day*, people see the real {you}.',
      '*A partner* gets to see the real {you}.',
      '*The people you trust* see the real {you}.',
      '*When you travel*, people see the real {you}.',
      '*At work*, people see the real {you}.',
      '*Your friends* see the real {you}.',
      '*When things are quiet*, people see the real {you}.',
    ],
    young: {
      7: '*One on one*, people see the real {you}.',
      10: '*At school*, people see the real {you}.',
    },
    alone: '',
    everyone: { label: 'Character', lead: 'People with this Sun' },
    say: [
      'You _go first_ and work it out on the way.',
      'You _take your time_, and nobody can rush {you}.',
      'You _want to know everything_, and you ask.',
      'You _notice who needs something_, and you bring it.',
      'You _put your whole heart into things_, and it shows.',
      'You _get the small things right_, even the ones nobody checks.',
      'You _keep things fair_, even when it costs {you}.',
      'You _want the whole truth_, even the part that hurts.',
      'You _never sit still for long_, and you say what you think.',
      'You _aim high_, and you’re patient about it.',
      'You _think for yourself_, whatever everyone else is doing.',
      'You _go by feeling_, and you’re usually right.',
    ],
  },
  Moon: {
    label: 'How you feel',
    lead: [
      '*You* let your feelings out',
      '*When money comes up*, your feelings come out',
      '*When you talk*, your feelings come out',
      '*At home*, your feelings come out',
      '*When you’re having fun*, your feelings come out',
      '*On an ordinary day*, your feelings come out',
      '*With a partner*, your feelings come out',
      '*With people you trust*, your feelings come out',
      '*Far from home*, your feelings come out',
      '*At work*, your feelings come out',
      '*With friends*, your feelings come out',
      '*When things are quiet*, your feelings come out',
    ],
    young: {
      7: '*One on one*, your feelings come out',
      10: '*At school*, your feelings come out',
    },
    alone: 'Your feelings come out',
    everyone: { label: 'Feelings', lead: 'With this Moon, people’s feelings come out' },
    say: [
      '_fast and loud_, and then it’s over.',
      '_slowly_, and it takes a lot to shake {you}.',
      '_in a flood of words_, and it’s hard to stop.',
      '_in waves_, and you never forget a kindness.',
      '_big and warm_, with nothing held back.',
      '_as a list of things to fix_.',
      '_gently_, because you like things calm.',
      '_all at once_, after a long silence.',
      '_as a joke_ first, and the truth right after.',
      '_calmly_, on your own schedule.',
      '_a day late_, once you’ve thought it over.',
      '_as a mood_ you can’t always explain.',
    ],
  },
  Venus: {
    label: 'How you love',
    lead: [
      'You fall for people who *let {you} be yourself*.',
      'You fall for people who *know what things are worth*.',
      'You fall for people who *can talk for hours*.',
      'You fall for people who *feel like home*.',
      'You fall for people who *make {you} laugh*.',
      'You fall for people who *make an ordinary day better*.',
      'You fall for people who *want to be a team*.',
      'You fall for people who *tell {you} the truth*.',
      'You fall for people who *take {you} somewhere new*.',
      'You fall for people who *are working toward something*.',
      'You fall for people who *were friends first*.',
      'You fall for people who *help {you} slow down*.',
    ],
    alone: '',
    everyone: { label: 'Love', lead: 'People with this Venus' },
    say: [
      'You _make the first move_, and you mean it.',
      'You _love slowly_, and for a long time.',
      'You _never run out of things to say_.',
      'You _love tenderly_, and you keep every card and photo.',
      'You _love out loud_, and you like to be adored.',
      'You _show love by helping_, before anyone asks.',
      'You _want an equal_, and you share everything.',
      'You _love with everything you have_.',
      'You _need your freedom_, and you give the same back.',
      'You _take it seriously_, and you keep your promises.',
      'You _give plenty of space_, and you want the same.',
      'You _love like it’s a movie_, and you see the best in everyone.',
    ],
  },
  Mercury: {
    label: 'How you think',
    lead: [
      '*When you’re just being yourself*, you',
      '*When the talk turns to money*, you',
      '*In any conversation*, you',
      '*With family*, you',
      '*At a party*, you',
      '*On a busy day*, you',
      '*With a partner*, you',
      '*With someone you trust*, you',
      '*On vacation*, you',
      '*In a meeting*, you',
      '*With friends*, you',
      '*Late at night*, you',
    ],
    young: {
      7: '*One on one*, you',
      10: '*In class*, you',
    },
    alone: 'You',
    everyone: { label: 'Thinking', lead: 'People with this Mercury' },
    say: [
      '_say it out loud_, then think about it.',
      '_think it over_, then never change your mind.',
      '_think about five things_ at the same time.',
      '_remember how it felt_, not just what was said.',
      '_tell it like a story_, and it gets better every time.',
      '_spot the mistake_ before anyone else does.',
      '_hear both sides_ before you answer.',
      '_notice what nobody mentioned_.',
      '_see the big picture_ and skip the details.',
      '_think ten steps ahead_.',
      '_come up with ideas_ that sound odd and then work.',
      '_think in pictures_ more than words.',
    ],
  },
  Mars: {
    label: 'What drives {you}',
    lead: [
      '*Proving it to yourself* gets {you} moving. Then you',
      '*Earning your own money* gets {you} moving. Then you',
      '*Hearing a good idea* gets {you} moving. Then you',
      '*Looking after your home* gets {you} moving. Then you',
      '*A game* gets {you} moving. Then you',
      '*A job that needs doing* gets {you} moving. Then you',
      '*Someone to team up with* gets {you} moving. Then you',
      '*Earning someone’s trust* gets {you} moving. Then you',
      '*A trip somewhere new* gets {you} moving. Then you',
      '*A big goal at work* gets {you} moving. Then you',
      '*Helping a friend* gets {you} moving. Then you',
      '*A good rest* gets {you} moving. Then you',
    ],
    young: { 10: '*A big goal at school* gets {you} moving. Then you' },
    alone: 'When you want something, you',
    everyone: { label: 'Drive', lead: 'When people with this Mars want something, they' },
    say: [
      '_start right away_, at full speed.',
      '_keep going_ long after others stop.',
      '_start talking_, and people start helping.',
      '_work at it quietly_, and never give up.',
      '_make a show of it_, and people join in.',
      '_go step by step_, and miss nothing.',
      '_bring everyone along_, so nobody is left out.',
      '_think about nothing else_ until it’s done.',
      '_jump in_, and figure it out as you go.',
      '_put in the work_, and don’t complain.',
      '_find a way nobody has tried_.',
      '_go with the flow_, and it carries {you} there.',
    ],
  },
  Pluto: {
    label: 'What changes {you}',
    lead: [
      '*One hard look at yourself* can change {you}',
      '*Money*, made or lost, can change {you}',
      '*One honest talk* can change {you}',
      '*Going home* can change {you}',
      '*Something you do for fun* can change {you}',
      '*One new habit* can change {you}',
      '*The right partner* can change {you}',
      '*Trusting someone* can change {you}',
      '*One big trip* can change {you}',
      '*The right job* can change {you}',
      '*A few close friends* can change {you}',
      '*Time alone* can change {you}',
    ],
    young: {
      7: '*One other person* can change {you}',
      10: '*The right class* can change {you}',
    },
    alone: 'Life can change {you}',
    everyone: { label: 'Change', lead: 'Life can change people with this Pluto' },
    say: [
      '_overnight_.',
      '_slowly_, and for good.',
      '_one question at a time_.',
      '_right down to the roots_.',
      'and _make {you} shine_.',
      '_bit by bit_, in ways only you notice.',
      'and _make {you} fairer_ to everyone.',
      '_completely_, from the inside out.',
      'and _make {you} freer_ than before.',
      'and _make {you} stronger_ than before.',
      '_into someone nobody predicted_.',
      '_before you even notice_.',
    ],
  },
  Jupiter: {
    label: 'Where luck finds {you}',
    lead: [
      'Luck finds {you} *wherever you go*, usually when you',
      'Luck finds {you} *where money isn’t the point*, usually when you',
      'Luck finds {you} *in a good conversation*, usually when you',
      'Luck finds {you} *at home*, usually when you',
      'Luck finds {you} *in the middle of the fun*, usually when you',
      'Luck finds {you} *on an ordinary day*, usually when you',
      'Luck finds {you} *through a partner*, usually when you',
      'Luck finds {you} *with people you trust*, usually when you',
      'Luck finds {you} *far from home*, usually when you',
      'Luck finds {you} *at work*, usually when you',
      'Luck finds {you} *through friends*, usually when you',
      'Luck finds {you} *in a quiet moment*, usually when you',
    ],
    young: {
      7: 'Luck finds {you} *through other people*, usually when you',
      10: 'Luck finds {you} *at school*, usually when you',
    },
    alone: 'Luck finds {you} when you',
    everyone: { label: 'Luck', lead: 'Luck finds people with this Jupiter when they' },
    say: [
      '_stop waiting for it_.',
      '_stay a little longer_.',
      '_ask one more question_.',
      '_look after someone_.',
      '_share what you enjoy_.',
      '_fix one small thing_.',
      '_make peace with someone_.',
      '_look a little deeper_.',
      '_leave the plan behind_.',
      '_stick to the plan_.',
      '_ask why not_.',
      '_follow a daydream_.',
    ],
  },
  Uranus: {
    label: 'Where you rebel',
    lead: [
      '*You* make your own rules',
      '*With money*, you make your own rules',
      '*In conversation*, you make your own rules',
      '*At home*, you make your own rules',
      '*For fun*, you make your own rules',
      '*In your daily routine*, you make your own rules',
      '*As a couple*, you make your own rules',
      '*When it comes to trust*, you make your own rules',
      '*When you travel*, you make your own rules',
      '*At work*, you make your own rules',
      '*With friends*, you make your own rules',
      '*When it’s time to rest*, you make your own rules',
    ],
    young: {
      7: '*With other people*, you make your own rules',
      10: '*At school*, you make your own rules',
    },
    alone: 'You make your own rules',
    everyone: { label: 'Rules', lead: 'People with this Uranus make their own rules' },
    say: [
      '_on the spot_, and explain them later.',
      '_quietly_, and you never go back to the old ones.',
      '_every week_, because new ones are more fun.',
      '_to take better care_ of people.',
      '_out in the open_, with a big smile.',
      '_only where the old ones don’t work_.',
      '_if the old ones aren’t fair_.',
      ', and you _mean every one_.',
      '_as you go along_. Maps are for other people.',
      ', and you _keep them_, every single day.',
      '_from scratch_, and other people copy them.',
      '_without even noticing the old ones_.',
    ],
  },
  Neptune: {
    label: 'What you dream of',
    lead: [
      'You secretly dream about *who you could be*. In the dream,',
      'You secretly dream about *never worrying about money*. In the dream,',
      'You secretly dream about *the perfect thing to say*. In the dream,',
      'You secretly dream about *the perfect home*. In the dream,',
      'You secretly dream about *having more fun*. In the dream,',
      'You secretly dream about *a calmer routine*. In the dream,',
      'You secretly dream about *a love that lasts*. In the dream,',
      'You secretly dream about *people you can trust*. In the dream,',
      'You secretly dream about *faraway places*. In the dream,',
      'You secretly dream about *the perfect job*. In the dream,',
      'You secretly dream about *finding your kind of people*. In the dream,',
      'You secretly dream about *a whole week off*. In the dream,',
    ],
    young: { 7: 'You secretly dream about *a friend who understands {you}*. In the dream,' },
    alone: 'You daydream more than people know. In the dream,',
    everyone: { label: 'Dreams', lead: 'People with this Neptune daydream a lot. In the dream,' },
    say: [
      '_you get there first_.',
      '_nobody is in a hurry_.',
      '_everyone is talking_, and it’s all interesting.',
      '_everyone is looked after_.',
      '_everyone is clapping_.',
      '_everything is finally in order_.',
      '_everybody gets along_.',
      '_there are no secrets left_.',
      '_you can go anywhere you like_.',
      '_the hard part is over_, and it was worth it.',
      '_nobody has to act normal_.',
      '_there is music_, and time stands still.',
    ],
  },
  Saturn: {
    label: 'Your hardest lesson',
    lead: [
      '*Being yourself* in front of people. You',
      'Feeling you have *enough money*. You',
      '*Saying* what you mean. You',
      'Feeling *at home*. You',
      'Letting yourself *have fun*. You',
      'Finding a *routine* that works. You',
      'Letting a *partner* really know {you}. You',
      '*Trusting* someone with the real story. You',
      'Feeling comfortable *somewhere new*. You',
      'Feeling good enough *at work*. You',
      'Asking a *friend* for help. You',
      '*Resting* without feeling guilty. You',
    ],
    young: {
      7: 'Letting *other people* in. You',
      10: 'Feeling good enough *at school*. You',
    },
    alone: 'When it gets hard, you',
    everyone: { label: 'Hard lessons', lead: 'When it gets hard, people with this Saturn' },
    say: [
      '_rush it_, then learn to wait.',
      '_hold on tight_, then learn to let go.',
      '_overthink it_, then learn to keep it simple.',
      '_go quiet_, then learn to speak up.',
      '_act like it’s easy_, then learn to say it isn’t.',
      '_want it perfect_, then learn that good is enough.',
      '_keep everyone happy_, then learn to ask for what you want.',
      '_keep it all in_, then learn to share it.',
      '_run from it_, then learn to stay.',
      '_carry everything alone_, then learn to lean on someone.',
      '_act like you don’t care_, then learn to say you do.',
      '_wait and see_, then learn to decide.',
    ],
  },
};

/** Venus under 18: what the reader enjoys, with nothing about love. */
export const YOUNG_VENUS: Omit<Reading, 'everyone'> = {
  label: 'What you enjoy',
  lead: [
    'You’re happiest *being yourself*.',
    'You’re happiest *with your own things* around {you}.',
    'You’re happiest *talking*.',
    'You’re happiest *at home*.',
    'You’re happiest *having fun*.',
    'You’re happiest *when the day has a routine*.',
    'You’re happiest *with one good friend*.',
    'You’re happiest *with people you trust*.',
    'You’re happiest *somewhere new*.',
    'You’re happiest *working on something big*.',
    'You’re happiest *with friends*.',
    'You’re happiest *when it’s quiet*.',
  ],
  alone: '',
  say: [
    'You like _games and races_, and you like to win.',
    'You like _cozy places_ and good food.',
    'You like _a new hobby every month_.',
    'You like _looking after_ pets, plants and people.',
    'You like _bright colors and a good show_.',
    'You like _everything in its place_, neat and ready.',
    'You like _things to be fair_, and you like to share.',
    'You pick _one favorite thing_ and learn all about it.',
    'You like _a small adventure_ every day.',
    'You like _making something that lasts_.',
    'You like _what nobody else has found yet_.',
    'You like _music and daydreams_.',
  ],
};

/** The rising sign is always the first place, so its card is one sentence per sign. */
export const RISING = {
  label: 'How you seem',
  say: [
    '*You* come across as _bold_: the one who walks right in.',
    '*You* come across as _steady_: the one people lean on.',
    '*You* come across as _curious_: the one who talks to everybody.',
    '*You* come across as _tender_: the one people tell their secrets to.',
    '*You* come across as _warm_: the one everybody remembers.',
    '*You* come across as _precise_: the one who checks twice.',
    '*You* come across as _fair_: the one who splits the last slice evenly.',
    '*You* come across as _intense_: the one who says little and sees everything.',
    '*You* come across as _free_: the one who knows a better place to go.',
    '*You* come across as _serious_: the one who reads the contract.',
    '*You* come across as _original_: the one who says what nobody else was thinking.',
    '*You* come across as _dreamy_: the one who is half somewhere else.',
  ],
} as const;

/**
 * Someone else's chart says they, them and their. "You" and "they" take the
 * same verbs, so only the pronouns change.
 */
export function voice(text: string, subject: 'self' | 'other'): string {
  if (subject === 'self') return text.replaceAll('{you}', 'you');
  // Letters, not \b: a word that starts a marked phrase follows an underscore.
  return text
    .replaceAll('{you}', 'them')
    .replace(/yourself/gu, 'themselves')
    .replace(/(?<![a-z])your(?![a-z])/gu, 'their').replace(/Your(?![a-z])/gu, 'Their')
    .replace(/(?<![a-z])you(?![a-z])/gu, 'they').replace(/You(?![a-z])/gu, 'They');
}

export function labelFor(symbol: SymbolId, young = false): string {
  if (symbol === 'Rising') return RISING.label;
  return symbol === 'Venus' && young ? YOUNG_VENUS.label : READINGS[symbol].label;
}

/** The place's word, 1 to 12. */
export function placeWord(house: number, young = false): string {
  return (young ? YOUNG_PLACES[house] : undefined) ?? PLACES[house - 1];
}

/**
 * The whole card: the lead for the place, then the clause for the sign, still
 * carrying its marks. `house` is null when the chart has no places.
 */
export function cardLine(symbol: SymbolId, sign: number, house: number | null, young = false): string {
  if (symbol === 'Rising') return RISING.say[sign];
  const reading = symbol === 'Venus' && young ? YOUNG_VENUS : READINGS[symbol];
  const lead = house === null ? reading.alone : (young ? reading.young?.[house] : undefined) ?? reading.lead[house - 1];
  const say = reading.say[sign];
  return `${lead}${say.startsWith(',') ? '' : ' '}${say}`.trim();
}

/**
 * The card in a famous person's chart: what astrology says of everyone with
 * the symbol in that sign. Such a chart has no birth time, so no places.
 */
export function everyoneLine(symbol: PlacedSymbol, sign: number): string {
  const { everyone, say } = READINGS[symbol];
  const clause = say[sign].replace(/^You /u, '');
  return voice(`${everyone.lead}${clause.startsWith(',') ? '' : ' '}${clause}`, 'other');
}

const article = (word: string) => (/^[aeiou]/u.test(word) ? 'an' : 'a');

/** "A fair Libra with a bold Aries heart and a serious Capricorn front." */
export function signature(names: readonly string[], sun: number, moon: number, rising: number): string {
  const part = (sign: number) => `${article(MANNERS[sign])} ${MANNERS[sign]} ${names[sign]}`;
  const opening = part(sun);
  return `${opening[0].toUpperCase()}${opening.slice(1)} with ${part(moon)} heart and ${part(rising)} front.`;
}

/** "9 of 11 sound like you", the line a finished reading ends on. */
export function soundsLike(yes: number, of: number, subject: 'self' | 'other' | 'famous'): string {
  const who = subject === 'other' ? 'them' : 'you';
  if (!yes) return `None sound like ${who}`;
  if (yes === of && of > 2) return `All ${of} sound like ${who}`;
  return `${yes} of ${of} sound${yes === 1 ? 's' : ''} like ${who}`;
}
