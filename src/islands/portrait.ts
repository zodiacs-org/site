// First-person interpretations. The order follows a first impression,
// the person your friends know, and what happens when you get home.
const voices: Record<string, { Rising: string; Sun: string; Moon: string }> = {
  aries: {
    Rising: 'I look like I know where we’re going.',
    Sun: 'I say “let’s go” before I ask where.',
    Moon: 'I need a fast walk and ten minutes to be dramatic.',
  },
  taurus: {
    Rising: 'I make a borrowed room look like home.',
    Sun: 'I will cross town for the right loaf of bread.',
    Moon: 'I know I’m okay when I start cooking again.',
  },
  gemini: {
    Rising: 'I leave the elevator with a new friend.',
    Sun: 'I tell three stories to explain one text.',
    Moon: 'I hear how I feel halfway through a voice note.',
  },
  cancer: {
    Rising: 'I’m the one people sit next to when they’re sad.',
    Sun: 'I remember your order from the first time we met.',
    Moon: 'I miss people while they’re still in the room.',
  },
  leo: {
    Rising: 'People assume I’m hosting. Sometimes I am.',
    Sun: 'I turn my friends’ birthdays into national holidays.',
    Moon: 'I save every card anyone’s ever written me.',
  },
  virgo: {
    Rising: 'I get handed the itinerary before I say hello.',
    Sun: 'I show love by fixing the thing you mentioned once.',
    Moon: 'I clean one drawer when my life feels out of control.',
  },
  libra: {
    Rising: 'Both sides of the breakup think I’m on their side.',
    Sun: 'I introduce two friends and take credit for years.',
    Moon: 'I rehearse apologies in the shower.',
  },
  scorpio: {
    Rising: 'Everyone thinks I know something. I usually do.',
    Sun: 'I hear the part of the story you left out.',
    Moon: 'I can forgive you and still remember the exact wording.',
  },
  sagittarius: {
    Rising: 'I give off “we could just leave” energy.',
    Sun: 'I say what the whole table is thinking.',
    Moon: 'I check flight prices when I need to feel better.',
  },
  capricorn: {
    Rising: 'People ask me for directions in cities I’m visiting.',
    Sun: 'I turn a joke in the group chat into a reservation.',
    Moon: 'I make a plan before I let myself cry.',
  },
  aquarius: {
    Rising: 'I’m the friend you have to explain first.',
    Sun: 'I ask the question that derails dinner.',
    Moon: 'I need to disappear for a bit to miss everyone.',
  },
  pisces: {
    Rising: 'Strangers tell me their life story.',
    Sun: 'I make playlists for things that almost happened.',
    Moon: 'I need a whole song to get out of the car.',
  },
};
export type CardSign = { label: 'Sun' | 'Moon' | 'Rising'; name: string; slug: string };
export function portrait(signs: CardSign[]) {
  return (['Rising', 'Sun', 'Moon'] as const).flatMap((label) => {
    const sign = signs.find((item) => item.label === label);
    return sign && voices[sign.slug]?.[label]
      ? [{ placement: label, label: sign.name + ' ' + label, line: voices[sign.slug][label] }]
      : [];
  });
}
