import type { TodayContact } from '../../lib/today/contacts';

const themes: Record<string, string> = {
  Sun: 'self-expression',
  Moon: 'feelings',
  Mercury: 'communication',
  Venus: 'affection',
  Mars: 'initiative',
  Jupiter: 'growth',
  Saturn: 'commitment',
  Uranus: 'change',
  Neptune: 'imagination',
  Pluto: 'power',
  'North Node': 'learning',
  'South Node': 'familiar patterns',
};

// Each prompt has its own first-person line for the share image.
type Prompt = [title: string, question: string, takeaway: string];
type Entry = [meaning: string, easy: Prompt, tension: Prompt, continuing: Prompt, continuingTension: Prompt];
const points: Record<string, Entry> = {
  'North Node': [
    'unfamiliar choices',
    [
      'The beginner’s question',
      'What are you curious about but embarrassed to ask?',
      'I’d rather spend 40 minutes figuring it out than ask a 10-second question.',
    ],
    [
      'The awkward part',
      'What would you try if nobody could see your first attempt?',
      'I want a little privacy while I’m bad at something new.',
    ],
    [
      'A second try',
      'What would you do differently on your next attempt?',
      'I’m more curious about my second try than my first.',
    ],
    [
      'Room to learn',
      'Whose company makes it easier to get something wrong?',
      'I learn best around people I can be wrong with.',
    ],
  ],
  'South Node': [
    'familiar habits',
    [
      'Second nature',
      'What do people ask you to teach them that feels effortless to you?',
      'It took me years to make this look easy.',
    ],
    [
      'The usual volunteer',
      'Which job finds its way to you before you even say yes?',
      'I can be good at something and still want a turn off.',
    ],
    [
      'An old shortcut',
      'What habit from home do you still swear by?',
      'I still do some things exactly the way I learned at home.',
    ],
    [
      'On autopilot',
      'When do you say yes before you even hear the whole question?',
      'Sometimes my yes gets there before I do.',
    ],
  ],
  Sun: [
    'your sense of self',
    [
      'Before the vote',
      'If you had to answer before hearing everyone else’s opinion, what would you pick?',
      'I want to know what I think before I ask the group chat.',
    ],
    [
      'Whose goal is it?',
      'If nobody knew you were working toward it, would you still want it?',
      'I’m sorting out what I want from what looks impressive.',
    ],
    [
      'Unmistakably you',
      'What small detail gives away that you made something?',
      'There’s a little bit of me in the details.',
    ],
    [
      'A change of heart',
      'What would you choose if you could change your mind without explaining?',
      'I’m allowed to outgrow an answer I once meant.',
    ],
  ],
  Moon: [
    'emotional needs',
    [
      'A soft landing',
      'What makes a place feel like home within five minutes?',
      'I know I’m home when my shoulders drop.',
    ],
    [
      'Under the reply',
      'What did you hope they would say back?',
      'I can tell what I wanted by the reply I hoped for.',
    ],
    [
      'Easy company',
      'Who can sit beside you in silence without making it feel awkward?',
      'My favorite people make silence feel like company.',
    ],
    [
      'The part that stayed',
      'Which moment are you still replaying, and what did you need then?',
      'I’m listening for what I needed in the moment I keep replaying.',
    ],
  ],
  Mercury: [
    'how you communicate',
    [
      'The real opening line',
      'Which sentence in the middle of your message says what you mean?',
      'The point of my message is usually hiding halfway down.',
    ],
    [
      'A missing tone',
      'How many ways could you read the same three words?',
      'I can put a whole tone of voice into three words on a screen.',
    ],
    [
      'What landed',
      'Which words would you want someone to remember after the conversation?',
      'I want the honest part to be the part they remember.',
    ],
    [
      'Between the lines',
      'What did they actually say, and what did you hear?',
      'I’m noticing the distance between what was said and what I heard.',
    ],
  ],
  Venus: [
    'affection',
    [
      'A time and a place',
      'Who would you like to see enough to trade “sometime soon” for an actual day?',
      'I want to put a date on “we should hang out.”',
    ],
    [
      'Feeling seen',
      'What tiny gesture means more to you than someone might guess?',
      'For me, being remembered in small ways is a big deal.',
    ],
    [
      'The easy hour',
      'Who makes an ordinary errand feel like time well spent?',
      'I know I like you when even errands sound fun together.',
    ],
    [
      'The quiet ask',
      'What would you love someone to offer without being asked?',
      'Sometimes the thing I want most is for someone to offer.',
    ],
  ],
  Mars: [
    'how you take action',
    [
      'The first ten minutes',
      'What would you start if you only had to give it ten minutes?',
      'I can talk myself out of a year, but I can give it ten minutes.',
    ],
    [
      'Worth the energy?',
      'Which disagreement will still matter to you next week?',
      'I’m saving my energy for what I’ll still care about next week.',
    ],
    [
      'In your stride',
      'When does getting started turn into wanting to keep going?',
      'Starting is the hard part for me. Then I hate stopping.',
    ],
    [
      'A little space',
      'What changes when you wait a minute before replying?',
      'Some of my best replies are my second drafts.',
    ],
  ],
  Jupiter: [
    'what you want to explore',
    [
      'A bigger table',
      'Who makes a possibility feel a little more real when you talk about it?',
      'I love the people who make my plans feel possible.',
    ],
    [
      'The other side of yes',
      'What would you have to give up to keep a new promise?',
      'Every yes takes a little space on my calendar.',
    ],
    [
      'Down the rabbit hole',
      'Which subject makes you open ten tabs without noticing?',
      'My open tabs say a lot about what I want to learn.',
    ],
    [
      'One free evening',
      'How much is an evening with no plans worth to you?',
      'I’m starting to count a free evening as a plan.',
    ],
  ],
  Saturn: [
    'responsibility',
    [
      'A promise to yourself',
      'Which tiny promise feels good to keep even when no one sees it?',
      'I trust myself a little more with every small promise I keep.',
    ],
    [
      'Whose turn is it?',
      'Which shared responsibility feels like yours alone?',
      'I’m noticing how often “ours” ends up on my list.',
    ],
    [
      'The steady part',
      'What small routine do you miss most when you skip it?',
      'I know a routine works for me when I miss it.',
    ],
    [
      'Carrying less',
      'What could someone take off your plate without needing instructions?',
      'I’d love to hand over the remembering, too.',
    ],
  ],
  Uranus: [
    'independence',
    [
      'A different route',
      'What part of your usual day would be fun to improvise?',
      'I’m leaving a little room for a better idea.',
    ],
    [
      'Room to move',
      'Which part of the plan do you wish were still open?',
      'I like plans with a little breathing room.',
    ],
    [
      'A good surprise',
      'When did a change of plans turn out better than the original?',
      'Some of my favorite days went completely off script.',
    ],
    [
      'Your own pace',
      'Where would you move faster or slower if the timing were yours?',
      'I want to find my own pace again.',
    ],
  ],
  Neptune: [
    'imagination',
    [
      'A picture that stays',
      'What image keeps coming back when your mind wanders?',
      'My daydreams keep returning to the same scene.',
    ],
    [
      'Filling in the blanks',
      'Which part of the story did you hear directly, and which part did you imagine?',
      'I can write a whole ending from one small clue.',
    ],
    [
      'A first sketch',
      'What would you draw if you had to explain your idea without words?',
      'Sometimes I see the picture before I find the words.',
    ],
    [
      'A closer look',
      'What would you want to know before you fell in love with an idea?',
      'I want to know what my dream looks like on a regular Tuesday.',
    ],
  ],
  Pluto: [
    'control',
    [
      'An old rule',
      'Which rule have you quietly stopped living by?',
      'I’ve outgrown a few rules I used to swear by.',
    ],
    [
      'The last word',
      'What feels hardest about letting someone else decide?',
      'I’m curious why I want the last word.',
    ],
    [
      'A little lighter',
      'What did you stop doing that you thought you would miss?',
      'I’m surprised by what I don’t miss.',
    ],
    [
      'Out of your hands',
      'Where are you still trying to choose how someone reacts?',
      'I can choose my words. Their reaction belongs to them.',
    ],
  ],
  Ascendant: [
    'first impressions',
    [
      'An opening line',
      'How do you let someone know you want to talk to them?',
      'My first move is usually a small one.',
    ],
    [
      'At first glance',
      'What do people often get wrong about you when you meet?',
      'My first impression only tells half the story.',
    ],
    [
      'Quick connections',
      'What makes a stranger feel familiar to you?',
      'I love meeting someone who already feels familiar.',
    ],
    [
      'The introduction',
      'Which part of yourself do you usually leave out when you introduce yourself?',
      'There’s a lot I leave out of an introduction.',
    ],
  ],
  Midheaven: [
    'work and reputation',
    [
      'The piece you love',
      'If someone asked to see your work today, what would you be glad to show them first?',
      'I want to lead with the thing I loved making.',
    ],
    [
      'What people expect',
      'What do people count on you for that you wish they’d ask about first?',
      'I’d like to be asked, even when everyone knows I can do it.',
    ],
    [
      'What stands out',
      'Which detail of your work would you love someone to notice?',
      'The part I’m proudest of might be the easiest to miss.',
    ],
    [
      'The invisible hours',
      'What takes far longer than people realize?',
      'I wish the work behind the work were easier to see.',
    ],
  ],
};

export const aspects = {
  trine: ['trines', 'A trine suggests ease between the two.'],
  sextile: ['forms a sextile with', 'A sextile suggests a chance to explore how the two fit together.'],
  conjunction: ['meets', 'A conjunction brings both themes into focus.'],
  square: ['squares', 'A square suggests friction between the two.'],
  opposition: ['opposes', 'An opposition asks how you balance the two.'],
};
type Contact = Pick<TodayContact, 'type' | 'natal' | 'transiting'>;
function copy([title, line, takeaway]: Prompt) {
  return { title, line, takeaway };
}
export function focusFor(contact?: Contact, continuing = false) {
  const point = contact && points[contact.natal];
  if (!contact || !point)
    return {
      ...copy([
        'A little room in the day',
        'What would you do with an hour nobody else has claimed?',
        'I’m keeping an hour for myself.',
      ]),
      reason: 'A quiet moment in your chart.',
      aspect: 'A quiet moment',
      why: contact
        ? 'See the measured alignment below.'
        : 'No major transit is within 3° of a point in your chart at noon UTC.',
    };
  const { transiting, natal, type } = contact;
  const tension = type === 'square' || type === 'opposition';
  const [verb, meaning] = aspects[type];
  const moving = ['Moon', 'Sun'].includes(transiting) ? 'The ' + transiting : transiting;
  const topic = themes[transiting] ?? 'change';
  const opening = moving + ' ' + verb;
  return {
    ...copy(point[continuing ? (tension ? 4 : 3) : tension ? 2 : 1]),
    aspect: `${opening} my ${natal}`,
    reason: `${opening} your ${natal}, linked to ${point[0]}.`,
    why: `In astrology, ${moving === transiting ? moving : 'the ' + transiting} represents ${topic}. Your natal ${natal} relates to ${point[0]}. ${meaning}`,
  };
}

// All phones fetch the same public set. Selection stays on the device.
export const solarTint = '#ffb56e';
export const scenes = {
  Jupiter: 'jupiter-moon-shadow',
  Mercury: 'mercury-cratered',
  Saturn: 'saturn-rings',
  Moon: 'moon-crescent',
  Sun: 'sun-limb',
  sky: 'star-nursery',
} as const;
export const sceneUrl = (name: string) => '/assets/art/' + name + '-1200.webp';

type Sample = { date: string; contacts: TodayContact[] };
function match(a: TodayContact, b: TodayContact) {
  return a.transiting === b.transiting && a.natal === b.natal && a.type === b.type;
}

// Compare complete sets within 3°. A change in rank alone cannot make a
// contact new. Only public sky samples are needed, never reading history.
function choose(day: Sample, prior: Sample | undefined, recent: string[]) {
  const previous =
    prior && Date.parse(day.date) - Date.parse(prior.date) === 86400000 ? prior.contacts : undefined;
  const options = day.contacts.slice(0, 3).flatMap((contact) => {
    const before = previous?.find((p) => match(contact, p));
    const base = focusFor(contact);
    const readings = [base];
    if (before) readings.push(focusFor(contact, true));
    return readings.map((reading) => ({
      ...reading,
      contact,
      before,
      status: !previous ? 'Your chart' : before ? 'Still active' : 'New alignment',
    }));
  });
  // Prefer a new alignment, then a fresh prompt for a continuing theme.
  // Ties stay in order of distance from exact. Reuse the oldest only if
  // every option has already appeared in the last four editions.
  options.sort(
    (a, b) =>
      recent.lastIndexOf(a.title) - recent.lastIndexOf(b.title) || Number(!!a.before) - Number(!!b.before),
  );
  return {
    date: day.date,
    contacts: day.contacts.slice(0, 3),
    ...(options[0] ?? {
      ...focusFor(),
      status: 'Quiet day',
      before: undefined,
      contact: undefined,
    }),
  };
}

// Anchor each five-day run to UTC so a date has the same lead when
// previewed and when opened on the day. Warm up with the previous run,
// which keeps the choice independent of a visitor's local history.
function lead(day: Sample, previous?: Sample, earlier: Sample[] = []) {
  const offset = Math.floor(Date.parse(day.date) / 86400000) % 5;
  const days = [...earlier.slice(-(5 + offset)), ...(previous ? [previous] : []), day];
  const recent: string[] = [];
  for (let i = 1; i < days.length - 1; i++) {
    recent.push(choose(days[i], days[i - 1], recent).title);
    if (recent.length > 4) recent.shift();
  }
  return choose(day, previous, recent);
}

// When a slow transit spans two runs, the primary prompt can recur. In
// that case ask about a concrete part of the same theme. Each question
// occupies a different day in a five-day window, including on quiet days.
const subjects: Record<string, string> = {
  Sun: 'a choice you made for yourself',
  Moon: 'what helps you feel at home',
  Mercury: 'an unfinished conversation',
  Venus: 'a friendship you value',
  Mars: 'a project you started',
  Jupiter: 'something you want to learn',
  Saturn: 'a responsibility you carry',
  Uranus: 'a routine you want to change',
  Neptune: 'an idea you keep picturing',
  Pluto: 'a decision you want to control',
  Ascendant: 'a first impression you made',
  Midheaven: 'work you want people to notice',
  'North Node': 'a skill you are still learning',
  'South Node': 'a familiar habit',
};
export function dailyFocus(day: Sample, previous?: Sample, earlier: Sample[] = []) {
  const reading = lead(day, previous, earlier);
  if (!previous) return reading;
  const past = [...earlier, previous];
  const repeated = past.slice(-4).some((d, i, window) => {
    const index = past.length - window.length + i;
    return lead(d, past[index - 1], past.slice(0, Math.max(0, index - 1))).title === reading.title;
  });
  if (!repeated) return reading;
  const topic = subjects[reading.contact?.natal] ?? 'an hour you have to yourself';
  const mine = topic
    .replace('you have to yourself', 'I have to myself')
    .replace('you made for yourself', 'I made for myself')
    .replace('helps you', 'helps me')
    .replace('you are', 'I am')
    .replace('you', 'I');
  const prompts: Prompt[] = [
    [
      'What got easier?',
      'Thinking about ' + topic + ', what takes less effort now?',
      'I’m noticing small signs of progress with ' + mine + '.',
    ],
    [
      'A friend’s view',
      'What would a friend notice about ' + topic + '?',
      'I wonder how a friend would see ' + mine + '.',
    ],
    [
      'What would you keep?',
      'When it comes to ' + topic + ', what would you choose all over again?',
      'When I think about ' + mine + ', I know what I’d choose again.',
    ],
    reading.contact?.natal === 'Midheaven' && !['square', 'opposition'].includes(reading.contact.type)
      ? [
          'Which part was yours?',
          'When you tell the story of a shared win, where do you say “we” but mean “I”?',
          'I can be proud of my part and still say “we.”',
        ]
      : [
          'One small difference',
          'What would you change about ' + topic + ' if you could?',
          'I’m rethinking one small part of ' + mine + '.',
        ],
    [
      'A second look',
      'What do you see now about ' + topic + ' that you missed at first?',
      'I’m seeing ' + mine + ' a little differently.',
    ],
  ];
  return { ...reading, ...copy(prompts[Math.floor(Date.parse(day.date) / 86400000) % prompts.length]) };
}

// Compare every contact, even when it falls below the three featured ones.
// Each mark represents a noon sample. Never connect across a missing date.
export function timingFor(contact: TodayContact | undefined, days: Sample[]) {
  const ranges: { start: number; end: number }[] = [];
  if (!contact || days.length < 2) return null;
  days.forEach(({ date, contacts }, i) => {
    if (!contacts.some((c) => match(contact, c) && c.orb <= 3)) return;
    const last = ranges.at(-1);
    if (last && last.end === i - 1 && Date.parse(date) - Date.parse(days[i - 1].date) === 86400000)
      last.end = i;
    else ranges.push({ start: i, end: i });
  });
  if (!ranges.length) return null;
  const stamp = (i: number) =>
    new Date(days[i].date + 'T12:00:00Z').toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    });
  const label = ranges
    .map(({ start, end }) =>
      start === end
        ? stamp(start)
        : stamp(start) +
          ' to ' +
          (days[start].date.slice(0, 7) === days[end].date.slice(0, 7)
            ? Number(days[end].date.slice(-2))
            : stamp(end)),
    )
    .join(', ');
  const single = ranges.length === 1 && ranges[0].start === ranges[0].end;
  return {
    ranges,
    label:
      ranges.length === 1 && ranges[0].end - ranges[0].start === 4 && days.length === 5
        ? 'All five days'
        : label + (single ? ' only' : ''),
  };
}
