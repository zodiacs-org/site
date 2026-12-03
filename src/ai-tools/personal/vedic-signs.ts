/**
 * get_vedic_signs: the person's Sun, Moon and rising signs in the sidereal
 * zodiac Vedic astrology (Jyotish) uses, and the nakshatra (lunar mansion)
 * their Moon was in.
 *
 * A thin adapter over src/lib/vedic-signs/, which the /vedic-signs/ page runs
 * in the browser: the chart engine's tropical longitudes of date, less the
 * true ayanamsa (Lahiri, the Indian government's Chitrapaksha standard, by
 * default) from @zodiacs/engine/vedic, and nakshatraOf for the Moon's
 * nakshatra and pada. The words are pre-written there; nothing is generated.
 *
 * Without a birth time there is no rising sign, no degree and no pada, and
 * the Moon's sign and nakshatra, and each Western sign, are given only when
 * the whole birth day keeps them; otherwise every candidate the day passed
 * through is listed. Pure: no network, storage or logging.
 */
import { z } from 'zod';
import { earliestToday } from '../../lib/birth-date-policy';
import { SIGNS } from '../../lib/signs';
import { computeVedicSigns } from '../../lib/vedic-signs/compute';
import { vedicSignsShareUrl } from '../../lib/vedic-signs/share';
import { SkippedBirthTimeError, birthTimeOnClock, withClockLimit } from '../../lib/vedic-signs/clock';
import { untimedInstant } from '../../lib/vedic-signs/untimed';
import { RASHIS, VEDIC_AYANAMSAS, type VedicAyanamsa } from '../../lib/vedic-signs/wording';
import { isUnderAge } from '../features/reading-guards';
import { birthDayEnds, birthFields, definePersonalTool, refineBirth, resolveBirth, withCheckedZone, type BirthArgs } from './shared';
import { polishVedicSigns } from './answer-polish';
import { skippedTimeNote } from '../clock-notes';

export { NAKSHATRA_LORE, RASHIS, RASHI_LINE, VEDIC_AYANAMSAS, VEDIC_NOTE, type VedicAyanamsa } from '../../lib/vedic-signs/wording';

export const vedicSignsInput = z.strictObject({
  ...birthFields,
  latitude: birthFields.latitude.describe("Optional. The birthplace's latitude; with a birth time it adds the rising sign (lagna). Give it with longitude and zone. Nothing is stored."),
  ayanamsa: z.enum(VEDIC_AYANAMSAS).optional().describe('The sidereal zodiac to use. lahiri (the default, the Indian government standard), raman, krishnamurti, fagan-bradley, yukteswar or true-chitra.'),
}).superRefine(refineBirth);
export type VedicSignsInput = z.infer<typeof vedicSignsInput>;

const sign = z.object({
  /** The Western sign name for the sidereal sign, such as aries. */
  sign: z.enum(SIGNS.map((entry) => entry.slug) as [string, ...string[]]),
  rashi: z.enum(RASHIS),
  /** Degrees into the sidereal sign, 0 to 30, to two decimals; null without a birth time. */
  degree: z.number().min(0).max(30).nullable(),
  /** The sign the same body is in on the tropical (Western) zodiac; null when an untimed birth day changed it. */
  tropicalSign: z.string().nullable(),
  /** The Western signs an untimed birth day passed through, when it changed sign that day; otherwise empty. */
  tropicalCandidates: z.array(z.string()),
  /** True when a timed placement sits close enough to a sign boundary that birth-time precision or ayanamsa convention can flip it. */
  cusp: z.boolean().optional(),
  line: z.string(),
});
const nakshatra = z.object({
  name: z.string(),
  /** 1 for Ashwini to 27 for Revati. */
  number: z.number().int().min(1).max(27),
  /** The quarter of the nakshatra; null without a birth time. */
  pada: z.number().int().min(1).max(4).nullable(),
  /** Its ruling planet in the Vimshottari order. */
  lord: z.string(),
  deity: z.string(),
  symbol: z.string(),
  /** True when a timed Moon sits close enough to a nakshatra boundary that birth-time precision or ayanamsa convention can flip it. */
  cusp: z.boolean().optional(),
  line: z.string(),
});
/** No birth detail is repeated back: the assistant already has what the person gave it. */
export const vedicSignsData = z.object({
  timeKnown: z.boolean(),
  placed: z.boolean(),
  ayanamsa: z.object({ name: z.enum(VEDIC_AYANAMSAS), label: z.string(), degrees: z.number() }),
  sun: sign.nullable(),
  /** Sun signs the birth day touched, when it changed sign that day without a birth time. */
  sunCandidates: z.array(z.string()),
  moon: sign.nullable(),
  moonCandidates: z.array(z.string()),
  rising: sign.nullable(),
  moonNakshatra: nakshatra.nullable(),
  nakshatraCandidates: z.array(z.string()),
  /** One plain paragraph, built from the lines above. */
  summary: z.string(),
  confidence: z.number().int().min(40).max(95),
  confidenceLabel: z.string(),
  limits: z.array(z.string()),
  note: z.string(),
  /** The /vedic-signs/ page; null while the website's page is switched off (PUBLIC_VEDIC_SIGNS_ENABLED). */
  pageUrl: z.url().nullable(),
  /**
   * The share card: the sidereal Sun sign and the ayanamsa only, never a Moon or rising sign, nakshatra or birth
   * detail. Null when the Sun changed sign on an untimed birth day, or while the website's page is switched off.
   */
  shareUrl: z.url().nullable(),
});
export type VedicSignsData = z.infer<typeof vedicSignsData>;

/** The sidereal signs and Moon nakshatra for one birth. Throws RangeError for details it cannot use. */
export async function vedicSigns(args: BirthArgs & { ayanamsa?: VedicAyanamsa | undefined }, clock: Parameters<typeof resolveBirth>[1], origin: string, pageOn = false, now: Date = new Date(), options: { readSkippedTime?: boolean } = {}): Promise<{ data: VedicSignsData; links: { title: string; url: string }[] }> {
  const ayanamsa = args.ayanamsa ?? 'lahiri';
  // The instant only: computeVedicSigns casts the one chart at it (and at the day's ends untimed).
  const birth = await resolveBirth(args, clock);
  // A birth time the clock skipped is refused, never read at the time the clock jumped to; a repeated one is read at
  // its first pass, and the limits say so.
  const onClock = birthTimeOnClock(birth.flags, birth.timeKnown);
  // The page refuses a skipped time; with readSkippedTime the hosted tool reads it on the new clock and says so first.
  if (onClock.skipped && !options.readSkippedTime) throw new SkippedBirthTimeError();
  const skipped = onClock.skipped
    ? skippedTimeNote(args.birthDate, args.time!, birth.longitude !== undefined
      ? clock.resolveLocalToUtc(args.birthDate, args.time!, args.zone!, { longitude: birth.longitude })
      : clock.resolveLocalToUtc(args.birthDate, args.time!, args.zone!))
    : null;
  const dayEnds = birth.timeKnown ? undefined : await birthDayEnds(args, clock);
  // Untimed on a birthplace clock, local noon only when the clock showed it on the date (not skipped, not moved off it);
  // else the middle of the date,
  // as the page reads it (src/lib/vedic-signs/untimed.ts).
  const birthUtc = dayEnds && args.zone ? untimedInstant(birth.birthUtc, dayEnds, birth.flags) : birth.birthUtc;
  const minor = isUnderAge(args.birthDate, earliestToday(now), 18);
  const reading = withClockLimit(computeVedicSigns({
    birthUtc, timeKnown: birth.timeKnown, latitude: birth.latitude, longitude: birth.longitude, ayanamsa, dayEnds, minor,
  }), onClock.limit ?? skipped);
  return {
    // The page and its share card are linked only while the website's page is on: with it off they would be a 404.
    data: { ...reading, pageUrl: pageOn ? `${origin}/vedic-signs/` : null, shareUrl: pageOn ? vedicSignsShareUrl(origin, reading) : null },
    links: [
      ...(pageOn ? [{ title: 'Your Vedic signs on Zodiacs', url: `${origin}/vedic-signs/` }] : []),
      { title: 'Your birth chart on Zodiacs (Western zodiac)', url: `${origin}/birth-chart/` },
      { title: 'How we calculate', url: `${origin}/methodology/` },
    ],
  };
}

export const vedicSignsTool = definePersonalTool({
  name: 'get_vedic_signs',
  title: 'Vedic signs',
  summary: 'sidereal Sun, Moon and rising signs and the Moon nakshatra, Lahiri by default',
  description: "Gives the person's Vedic (sidereal) Sun, Moon and rising signs and the nakshatra their Moon was in, with its pada when a birth time is given, its ruling planet, deity and symbol, and what each is traditionally read as in Jyotish. Use it for my Vedic sign, my sidereal sign, my rashi, my lagna or my nakshatra, once the person has given a birth date. Give the birth date, and the time, birthplace time zone and coordinates only as the person gives them; never guess a birth time. Without a birth time there is no rising sign, no degree and no pada, and the Moon's sign and nakshatra come back only when the whole birth day settles them, otherwise as candidates. When they name a town or city instead of coordinates, use find_birthplace first. The zodiac is Lahiri unless the person asks for raman, krishnamurti, fagan-bradley, yukteswar or true-chitra. For the Western (tropical) chart use get_natal_chart. Share the readings plainly as Vedic astrology's reading, with the reading-confidence label.",
  input: vedicSignsInput,
  data: vedicSignsData,
  clockDependent: true,
  pageFlag: 'PUBLIC_VEDIC_SIGNS_ENABLED',
  example: { birthDate: '1990-05-03', time: '08:30', zone: 'Asia/Kolkata', latitude: 28.61, longitude: 77.21 },
  // vedicSigns() stays what the /vedic-signs/ page shows; the hosted answer gets the server-only finish (./answer-polish.ts).
  run: async (args, context) => {
    const result = await vedicSigns(await withCheckedZone(args, context), context.localTime, context.origin, context.pageOn === true, context.now, { readSkippedTime: true });
    return { ...result, data: polishVedicSigns(result.data) };
  },
});
