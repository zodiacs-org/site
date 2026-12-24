/**
 * What the total solar eclipse of 2 August 2027 means for each sign, printed
 * on /eclipses/2027-08-02/ under the countdown.
 *
 * The eclipse is in Leo. Counted from a reader's own sign, Leo is a different
 * part of life for each of the twelve, and that part is the `house` here; the
 * page prints its plain name (AREAS), never the number. The words follow the
 * reading style guide (src/lib/events/readings-2027.ts): advice first, what
 * astrologers read in it second, one small action last, in everyday words.
 * eclipse-2027-08-02.test.ts works the houses out again and holds the words
 * to the guide. The actions name no day, so they read the same months ahead
 * and the week after.
 */

import type { MapEclipse, MapLabels } from '../eclipse-visibility';

export const ECLIPSE_2027_08_02_ID = 'eclipse-2027-08-02';

/** The day the page gained its countdown and these readings: its "Updated" date and its sitemap date. */
export const ECLIPSE_2027_08_02_UPDATED = '2026-12-24';

export interface EclipseSignReading {
  sign: string;
  house: number;
  advice: string;
  why: string;
  start: string;
}

/** Each part of life in plain words. The first, fourth, seventh and tenth read as on the 2027 share cards. */
export const AREAS: Readonly<Record<number, string>> = Object.freeze({
  1: 'It lands on you: who you are and what you start.',
  2: 'It lands on what is yours: belongings, worth and what you value.',
  3: 'It lands on everyday talk: messages, siblings and neighbors.',
  4: 'It lands on home: family, roots and private life.',
  5: 'It lands on joy: creativity, romance and play.',
  6: 'It lands on your days: work, routines and habits.',
  7: 'It lands on your closest ties: partners and agreements.',
  8: 'It lands on what you share: trust, closeness and joint plans.',
  9: 'It lands on the wider world: travel, study and beliefs.',
  10: 'It lands on work: career, reputation and goals.',
  11: 'It lands on your people: friends, groups and plans ahead.',
  12: 'It lands on quiet: rest, privacy and unfinished things.',
});

/** The signs this eclipse is the biggest moment of 2027 for, by the rule of the 2027 share cards. */
export const BIGGEST_MOMENT_SIGNS: readonly string[] = Object.freeze(['taurus', 'leo', 'scorpio']);

export const ECLIPSE_SIGN_READINGS: readonly EclipseSignReading[] = Object.freeze([
  {
    sign: 'aries', house: 5,
    advice: 'Make something just because you love it.',
    why: 'Astrologers read a fresh start here as permission to enjoy yourself. The hobby, the date or the half serious idea counts as a real beginning.',
    start: 'Book one free hour for the thing you stopped doing when life got busy.',
  },
  {
    sign: 'taurus', house: 4,
    advice: 'Start the change at home you keep talking about.',
    why: 'Astrologers read this as a good point to clear out, repair or make peace. The ground under everything else gets a new beginning.',
    start: 'Change one corner of one room, then notice how it feels to come home to.',
  },
  {
    sign: 'gemini', house: 3,
    advice: 'Say it first, and say it simply.',
    why: 'Astrologers read a new chapter here as one that opens with a conversation. The people you see every day are part of it.',
    start: 'Send the message you have been rewriting in your head.',
  },
  {
    sign: 'cancer', house: 2,
    advice: 'Decide what is worth your time.',
    why: 'Astrologers read this one as a question of worth, not of luck. What you keep and what you let go of say what matters to you now.',
    start: 'Write down three things you would not give up, then look at where your week goes.',
  },
  {
    sign: 'leo', house: 1,
    advice: 'Introduce yourself as the person you are becoming.',
    why: 'The Sun and the Moon meet in your own sign, so this one is the most personal of the twelve. Astrologers read it as a new chapter with your name on it.',
    start: 'Change one thing people see first: the photo, the bio or the haircut.',
  },
  {
    sign: 'virgo', house: 12,
    advice: 'Put something down before you pick up anything new.',
    why: 'Astrologers read a fresh start here as an inner one. Nobody else needs to see it yet, and it does not have to be useful.',
    start: 'Close one loose end, then leave one evening empty.',
  },
  {
    sign: 'libra', house: 11,
    advice: 'Choose the people you want around you for the next part.',
    why: 'Astrologers read this as a new beginning among friends. A group you join, or one you gather, can carry a plan further than you can alone.',
    start: 'Ask one friend what they are hoping for, and offer to help.',
  },
  {
    sign: 'scorpio', house: 10,
    advice: 'Let people see the work you are proud of.',
    why: 'Astrologers read this as a new chapter in what you are known for. It is the most public of the twelve.',
    start: 'Put your name on one thing you usually do quietly.',
  },
  {
    sign: 'sagittarius', house: 9,
    advice: 'Go and see it for yourself.',
    why: 'Astrologers read a fresh start here as a wider view. A trip, a course or one good question can begin it.',
    start: 'Pick one place or subject and take a practical step: a date, a ticket or a library card.',
  },
  {
    sign: 'capricorn', house: 8,
    advice: 'Let someone carry part of the load.',
    why: 'Astrologers read this as a new beginning in trust. What you share with another person matters more here than what you manage alone.',
    start: 'Name one thing you have been carrying by yourself, and tell the person who could help.',
  },
  {
    sign: 'aquarius', house: 7,
    advice: 'Meet the other person halfway, and say where halfway is.',
    why: 'The eclipse happens in the sign across from yours, so this one is about the two of you. Astrologers read it as a fresh start between people.',
    start: 'Tell one person what you would like more of, and ask them the same.',
  },
  {
    sign: 'pisces', house: 6,
    advice: 'Change one small part of your day, and keep it.',
    why: 'Astrologers read a fresh start here as a practical one. It is the least dramatic of the twelve, and the easiest to use.',
    start: 'Move one thing you do for yourself to the start of the day.',
  },
]);

/** The page's description in search results. */
export const ECLIPSE_2027_08_02_DESCRIPTION = 'Countdown to the total solar eclipse in Leo on August 2, 2027, peak 10:06 UTC. What it means for each sign, where to see it and how to watch safely.';

/** The /eclipses/ map (EclipseVisibilityMap), for this eclipse alone. */
export const ECLIPSE_2027_08_02_MAP: { eclipse: Omit<MapEclipse, 'hue'>; labels: MapLabels } = {
  eclipse: {
    id: 'eclipse-2027-08-02-solar',
    title: 'From the Atlantic to the Indian Ocean',
    day: 'Aug 2',
    type: 'Solar',
    year: 2027,
    past: false,
  },
  labels: {
    heading: 'Its path across the world',
    pick: 'Choose an eclipse',
    visibleFrom: 'Some of it shows from',
    region: {
      solar: 'Part of the Sun is covered',
      total: '',
      partial: '',
      penumbral: '',
    },
    faint: 'Barely visible, if at all',
    pathTotal: 'The Sun is covered completely',
    pathAnnular: '',
    greatest: 'Greatest eclipse, near Luxor in Egypt',
    overhead: '',
    source: 'Land dots mark towns and cities of 15,000 people or more (GeoNames). Visibility: Astronomy Engine.',
    invisible: '',
    words: {
      all: 'all of',
      most: 'most of',
      parts: 'parts of',
      and: 'and',
      continents: {
        Europe: 'Europe',
        Africa: 'Africa',
        Asia: 'Asia',
        'North America': 'North America',
        'South America': 'South America',
        Oceania: 'Oceania',
      },
    },
  },
};
