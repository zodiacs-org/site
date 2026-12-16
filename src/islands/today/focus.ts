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

// Public edition art only. Asset requests do not identify chart placements.
export function editionArt(date: string, page: number) {
  const art = ['moonrise-sea', 'solar-eclipse', 'saturn-rings', 'star-nursery', 'jupiter-moon-shadow'];
  const day = new Date(date + 'T12:00:00Z').getUTCDate();
  return '/assets/art/' + art[(day + 3 + page) % art.length] + '-1200.webp';
}
