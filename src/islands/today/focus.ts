import type { TodayContact } from '../../lib/today/contacts';

// The moving body gives the theme. The natal point gives the part of life
// it touches. Keep interpretation distinct from the numerical alignment.
const themes: Record<string, string> = {
  Sun: 'identity',
  Moon: 'feelings',
  Mercury: 'communication',
  Venus: 'affection',
  Mars: 'initiative',
  Jupiter: 'growth',
  Saturn: 'commitment',
  Uranus: 'change',
  Neptune: 'imagination',
  Pluto: 'power',
};
const points: Record<string, [string, string, string, string, string]> = {
  'North Node': [
    'the unfamiliar skills you are growing into',
    'Be a beginner.',
    'Ask someone to show you the first step of a skill you admire.',
    'Take a smaller risk.',
    'Try the unfamiliar part in private before you show anyone.',
  ],
  'South Node': [
    'the habits you fall back on',
    'Use an old skill.',
    'Which part of this have you solved once before?',
    'Catch the reflex.',
    'Pause before volunteering for the role you always end up with.',
  ],
  Sun: [
    'how you express yourself',
    'Choose for yourself.',
    'Say which option you want before you ask for a vote.',
    'Whose goal is this?',
    'Look at the promise you made most recently. Would you make it again?',
  ],
  Moon: [
    'your emotional needs',
    'Let someone in.',
    'Tell a friend what would make tonight easier.',
    'Give the feeling a name.',
    'Before you reply, ask yourself what you wanted to hear.',
  ],
  Mercury: [
    'the way you communicate',
    'Say the important part first.',
    'Start the conversation with the sentence you have been saving for the end.',
    'Leave room for a different answer.',
    'Ask what they meant before you decide how to respond.',
  ],
  Venus: [
    'what you value in relationships',
    'Make the invitation.',
    'Give that long-promised coffee a time and a place.',
    'Make the request plain.',
    'Tell someone what would make you feel appreciated.',
  ],
  Mars: [
    'how you take action',
    'Start with ten minutes.',
    'Give an idea a short trial before you judge it.',
    'Choose your moment.',
    'Which disagreement will still matter to you next week?',
  ],
  Jupiter: [
    'what you hope to explore',
    'Ask the bigger question.',
    'Talk to someone who has already tried what you are considering.',
    'Count the cost of yes.',
    'What would you have to give up to keep that promise?',
  ],
  Saturn: [
    'your responsibilities',
    'Keep one small promise.',
    'Repeat the part of yesterday that worked, even if it felt ordinary.',
    'Give one thing back.',
    'Name the part of a shared task you can reasonably take on.',
  ],
  Uranus: [
    'your need for independence',
    'Try another route.',
    'Make one small change to a routine you usually follow without thinking.',
    'Leave some room to change.',
    'Keep one part of the plan open until you know what you need.',
  ],
  Neptune: [
    'your creative instincts',
    'Catch the idea.',
    'Record a voice note while the details are still clear.',
    'Check the story.',
    'Which part did you hear directly, and which part did you fill in?',
  ],
  Pluto: [
    'your relationship with control',
    'Let an old rule expire.',
    'Choose one expectation you have outgrown.',
    'Loosen your grip.',
    'What could you let someone else decide today?',
  ],
  Ascendant: [
    'how you meet other people',
    'Go first.',
    'Introduce yourself to the person you keep noticing.',
    'Let your preference show.',
    'Say where you would like to go before everyone else decides.',
  ],
  Midheaven: [
    'your public life',
    'Let your work be seen.',
    'When you show someone what you made, leave out the apology.',
    'Set a clear limit.',
    'Say what you can finish today and what needs more time.',
  ],
};
const aspects = {
  trine: 'comes naturally',
  sextile: 'has room to develop',
  conjunction: 'takes center stage',
  square: 'meets resistance',
  opposition: 'competes with another priority',
};
type Contact = Pick<TodayContact, 'type' | 'natal' | 'transiting'>;
export function focusFor(contact?: Contact) {
  const point = contact && points[contact.natal];
  if (!contact || !point)
    return {
      title: 'A little room in the day.',
      line: 'What would you do with an hour nobody else has claimed?',
      why: contact
        ? 'Open the chart details for this alignment.'
        : 'No major transit is within 3° of a point in your chart in this edition.',
    };
  const theme = themes[contact.transiting];
  const tension = contact.type === 'square' || contact.type === 'opposition';
  const i = tension ? 3 : 1;
  if (contact.natal === 'Midheaven' && contact.transiting === 'Jupiter' && contact.type === 'trine') {
    return {
      title: point[1],
      line: point[2],
      why: 'Your Midheaven describes how others see your work. A trine from Jupiter suggests an opening for recognition.',
    };
  }
  const why = theme
    ? `Your ${contact.natal} relates to ${point[0]}. With ${contact.transiting} here, ${theme} ${aspects[contact.type]}.`
    : `Your ${contact.natal} is associated with ${point[0]}.`;
  return { title: point[i], line: point[i + 1], why };
}

// All phones fetch the same small set. The selected image is local to the page.
export const scenes = {
  Jupiter: 'jupiter-moon-shadow',
  Mercury: 'mercury-cratered',
  Saturn: 'saturn-rings',
  Moon: 'moonrise-sea',
  sky: 'star-nursery',
};
export const sceneUrl = (name: string) => '/assets/art/' + name + '-1200.webp';

// A second step for a continuing reading. Keep both the constructive and
// challenging interpretations tied to the part of the chart involved.
const followUps: Record<string, [string, string, string, string]> = {
  Sun: [
    'Back your choice.',
    'Leave one decision out of the group chat.',
    'Revisit the promise.',
    'What would you agree to if you were deciding now?',
  ],
  Moon: [
    'Let them help.',
    'Give someone a small, specific way to be there.',
    'Notice what lingers.',
    'Which part of the conversation are you replaying?',
  ],
  Mercury: [
    'Check what landed.',
    'Ask which part of your message stood out.',
    'Read it twice.',
    'Try reading the message in a kinder tone before answering.',
  ],
  Venus: [
    'Make time for them.',
    'Protect an hour for the person you keep missing.',
    'Watch for the effort.',
    'What small thing makes you feel cared for?',
  ],
  Mars: [
    'Go one step further.',
    'What could you finish in the next ten minutes?',
    'Pick your battle.',
    'Let the least important disagreement go unanswered.',
  ],
  Jupiter: [
    'Follow the lead.',
    'Find one example of someone doing what you want to try.',
    'Protect an open evening.',
    'Check your calendar before you offer more time.',
  ],
  Saturn: [
    'Make it repeatable.',
    'Pick a time to do the smallest part again.',
    'Share the load.',
    'Ask who can take the next turn.',
  ],
  Uranus: [
    'Keep the good surprise.',
    'Which change to your routine is worth repeating?',
    'Leave an exit.',
    'Agree on a time to reconsider the plan.',
  ],
  Neptune: [
    'Give it a shape.',
    'Turn the idea into a rough sketch or a first sentence.',
    'Ask for one fact.',
    'What could you check before you fill in the blanks?',
  ],
  Pluto: [
    'Retire a rule.',
    'What would you stop doing if nobody expected it?',
    'Let them choose.',
    'Hand over a decision and give the answer room to stand.',
  ],
  Ascendant: [
    'Keep the door open.',
    'Follow up with someone you enjoyed meeting.',
    'Speak for yourself.',
    'Make one request without explaining why you deserve it.',
  ],
  Midheaven: [
    'Ask what stood out.',
    'Show someone your work and ask which part they remember.',
    'Reset expectations.',
    'Tell someone what will be ready first and what can wait.',
  ],
  'North Node': [
    'Try a second time.',
    'Repeat the part you found hardest while it is still fresh.',
    'Ask for a pointer.',
    'Get feedback on just one part of your first attempt.',
  ],
  'South Node': [
    'Pass it on.',
    'Teach someone a shortcut you take for granted.',
    'Change the pattern.',
    'Let someone else take the role you usually fill.',
  ],
};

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
    const next = followUps[contact.natal];
    const i = contact.type === 'square' || contact.type === 'opposition' ? 2 : 0;
    const readings = [base];
    if (before && next) readings.push({ title: next[i], line: next[i + 1], why: base.why });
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
  const prompts = [
    ['What got easier?', 'Think about ' + topic + '. What takes less effort than it used to?'],
    ['Get another perspective.', 'Ask a friend what they notice about ' + topic + '.'],
    ['What would you keep?', 'Picture ' + topic + '. Which part would you choose all over again?'],
    reading.contact?.natal === 'Midheaven' && !['square', 'opposition'].includes(reading.contact.type)
      ? ['Find your first draft.', 'Put it beside the final version. Which change made it work?']
      : ['Make one small edit.', 'Pick one thing you could change about ' + topic + '.'],
    ['Give it a second look.', 'Come back to ' + topic + '. What do you see now that you missed before?'],
  ];
  const [title, line] = prompts[Math.floor(Date.parse(day.date) / 86400000) % prompts.length];
  return { ...reading, title, line };
}
