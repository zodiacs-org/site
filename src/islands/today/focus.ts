import type { TodayContact } from '../../lib/today/contacts';

// A reflection to try, never an additional forecast. The natal point
// chooses the situation, the aspect chooses the kind of question.
const prompts: Record<string, [string, string, string, string]> = {
  Sun: ['Own the room.', 'Say what you want before asking what everyone else wants.', 'Whose goal is it?', 'Drop one thing you’re doing just to impress someone.'],
  Moon: ['Let them help.', 'Ask for the one small thing that would make tonight easier.', 'Take a minute.', 'Name the feeling before you answer the message.'],
  Mercury: ['Send the text.', 'Say the thing you’ve rewritten three times. Keep it to one sentence.', 'Read it twice.', 'Ask what they meant before you decide how to reply.'],
  Venus: ['Make it a date.', 'Pick a time and a place for that “we should catch up.”', 'Skip the hint.', 'Tell them what would actually make you feel appreciated.'],
  Mars: ['Start messy.', 'Give the idea ten minutes before you give it a verdict.', 'Pick one fight.', 'Which disagreement will still matter next week?'],
  Jupiter: ['Ask for more.', 'Make the request you’ve been talking yourself out of.', 'Check the yes.', 'What would you have to give up to keep that promise?'],
  Saturn: ['Keep the streak.', 'Repeat one small thing that worked yesterday.', 'Cut the list.', 'Choose one promise you can keep and renegotiate the rest.'],
  Uranus: ['Break the pattern.', 'Try a different answer to the question you always get.', 'Leave some room.', 'Keep one part of the plan flexible today.'],
  Neptune: ['Follow the idea.', 'Record a voice note before the details slip away.', 'Check the story.', 'What do you know for sure, and what are you filling in?'],
  Pluto: ['Let it go.', 'Retire one rule you’ve outgrown.', 'Loosen your grip.', 'What could you let someone else decide today?'],
  Ascendant: ['Go first.', 'Introduce yourself to the person you keep noticing.', 'Drop the act.', 'Where could you stop performing and speak plainly?'],
  Midheaven: ['Take the credit.', 'Show someone what you made before you explain what’s missing.', 'Set a limit.', 'Say what you can finish today. Let the rest wait.'],
};
export function focusFor(contact?: Pick<TodayContact, 'type' | 'natal'>) {
  const words = contact && prompts[contact.natal];
  if (!words) return { title: 'Leave space.', line: 'What would you like to do with an hour nobody has claimed?' };
  const index = contact?.type === 'square' || contact?.type === 'opposition' ? 2 : 0;
  return { title: words[index], line: words[index + 1] };
}

// Two transits can suggest the same action. Show it once, and keep
// both explanations in the order returned by the calculation.
export function reflections<T extends Pick<TodayContact, 'type' | 'natal'>>(contacts: T[]) {
  const cards: { focus: ReturnType<typeof focusFor>; reasons: T[] }[] = [];
  for (const contact of contacts) {
    const focus = focusFor(contact);
    const match = cards.find(card => card.focus.title === focus.title);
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
