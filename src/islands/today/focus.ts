import type { TodayContact } from '../../lib/today/contacts';

// A reflection to try, never an additional forecast. The natal point
// chooses the situation, the aspect chooses the kind of question.
const prompts: Record<string, [string, string, string, string]> = {
  Sun: [
    'I keep asking the group chat to vote on a decision I already made.',
    'I know which answer I’m hoping for.',
    'I’m very booked for someone who wanted a quiet week.',
    'Who said yes to all this? Oh.',
  ],
  Moon: [
    'I want someone to bring me soup without having to explain the soup situation.',
    'Sending my order anyway.',
    'I thought my life was falling apart. Then I ate lunch.',
    'Revisiting the crisis after a nap.',
  ],
  Mercury: [
    'Six drafts, two screenshots, one consultation with my best friend.',
    'The text says “hey”.',
    'I just read a whole breakup into a full stop.',
    'Asking before I write season two.',
  ],
  Venus: [
    'We’ve said “we should get coffee” for long enough to grow the beans.',
    'Thursday at four?',
    'My flirting technique is getting quieter every time I like someone more.',
    'Trying actual words today.',
  ],
  Mars: [
    'I spent longer picking the playlist than the thing was going to take.',
    'One song. Starting now.',
    'I have an excellent comeback for a conversation that ended on Tuesday.',
    'It can stay in the shower.',
  ],
  Jupiter: [
    'I’ve talked three friends into applying for jobs I’d talk myself out of.',
    'Sending my application first.',
    'I said “I’m free then” like those weren’t my only free hours this week.',
    'Checking with future me first.',
  ],
  Saturn: [
    'Nobody claps for the fifth boring Tuesday you showed up anyway.',
    'I’m counting it.',
    'I said “no rush” and opened the chat again before the screen went dark.',
    'Next time I’ll give a deadline.',
  ],
  Uranus: [
    'My most out-of-character decision might be the first one I actually wanted.',
    'Keeping the plot twist.',
    'I want a completely new life every time my routine gets boring.',
    'Starting with a different way home.',
  ],
  Neptune: [
    'My best ideas arrive in the shower and leave before I find a towel.',
    'Voice memo, dripping wet.',
    'I fell for the version of them I cast in the music video in my head.',
    'What did they actually say?',
  ],
  Pluto: [
    'I’ve been saving a seat for someone who stopped showing up.',
    'I know who I want to invite.',
    'I’m calling it “being helpful” but I’ve already rewritten their entire plan.',
    'Taking my hands off the keyboard.',
  ],
  Ascendant: [
    'I nearly skipped the thing where I met half my favorite people.',
    'Going for one hour counts.',
    'I’m exhausted from being the easiest person in the room to please.',
    'Actually, I do care where we eat.',
  ],
  Midheaven: [
    'I’ll hype my friends’ work all day and call mine “a little thing I made.”',
    'Deleting “little” today.',
    'Somehow “I can help” turned into “I’ll do the whole thing.”',
    'Giving half of it back.',
  ],
};
export function focusFor(contact?: Pick<TodayContact, 'type' | 'natal'>) {
  const words = contact && prompts[contact.natal];
  if (!words)
    return {
      title: 'My calendar has a gap and I’m fighting the urge to give it away.',
      line: 'Keeping this one for me.',
    };
  const index = contact?.type === 'square' || contact?.type === 'opposition' ? 2 : 0;
  return { title: words[index], line: words[index + 1] };
}

// Two transits can suggest the same action. Show it once, and keep
// both explanations in the order returned by the calculation.
export function reflections<T extends Pick<TodayContact, 'type' | 'natal'>>(contacts: T[]) {
  const cards: { focus: ReturnType<typeof focusFor>; reasons: T[] }[] = [];
  for (const contact of contacts) {
    const focus = focusFor(contact);
    const match = cards.find((card) => card.focus.title === focus.title);
    if (match) match.reasons.push(contact);
    else cards.push({ focus, reasons: [contact] });
  }
  if (!cards.length) cards.push({ focus: focusFor(), reasons: [] });
  return cards;
}

// Art follows the public edition, so asset requests reveal no chart placements.
export function editionArt(date: string, page: number) {
  const art = ['moonrise-sea', 'solar-eclipse', 'saturn-rings', 'star-nursery', 'jupiter-moon-shadow'];
  const day = new Date(date + 'T12:00:00Z').getUTCDate();
  return '/assets/art/' + art[(day + 3 + page) % art.length] + '-1200.webp';
}
