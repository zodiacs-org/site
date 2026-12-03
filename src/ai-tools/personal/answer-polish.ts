/**
 * The hosted answers' finish on the personal tools, applied in each tool's run after the shared calculation.
 *
 * personalDay(), retrogradeForMe() and vedicSigns() stay word for word what the /your-day/, /retrogrades/for-you/
 * and /vedic-signs/ pages show (their tests compare the two). The answer an assistant reads then gets the
 * server-only polish: the under-18 phrases the shared softenMinor leaves in place, one reading-confidence sentence
 * instead of the label on every line, transit wording that does not contradict itself, and a Vedic summary that
 * does not repeat each line word for word. Pure: nothing is stored or logged.
 */
import { MINOR_NOTE } from '../features/reading-guards';
import { CONFIDENCE_MEANING, confidenceSentence, softenMinorServer } from '../server-tone';
import { polishTransitLine } from '../transit-words';
import type { PersonalDayData } from './personal-day';
import type { RetrogradeForMeData } from './retrograde-for-me';
import type { VedicSignsData } from './vedic-signs';

/** A line without the "Reading confidence NN%." its own confidenceLabel field already carries. */
export function withoutLabel(line: string, label: string): string {
  const tail = ` ${label}.`;
  return line.endsWith(tail) ? line.slice(0, -tail.length) : line;
}

/** get_personal_day's answer: one confidence sentence, transit wording put right, and the under-18 phrases softened. */
export function polishPersonalDay(data: PersonalDayData): PersonalDayData {
  const soft = (text: string) => (data.under18 ? softenMinorServer(text) : text);
  const sentence = confidenceSentence(data.contacts.map((contact) => contact.confidence));
  return {
    ...data,
    theme: soft(data.theme),
    moon: { ...data.moon, line: soft(data.moon.line), house: data.moon.house ? { ...data.moon.house, line: soft(data.moon.house.line) } : null },
    contacts: data.contacts.map((contact) => ({
      ...contact,
      title: soft(contact.title),
      line: soft(polishTransitLine(withoutLabel(contact.line, contact.confidenceLabel))),
    })),
    limits: sentence ? [...data.limits, sentence] : data.limits,
  };
}

/** get_retrograde_for_me's answer: for someone under 18, no partnership, relationship or children wording. */
export function polishRetrogradeForMe(data: RetrogradeForMeData): RetrogradeForMeData {
  if (!data.limits.includes(MINOR_NOTE)) return data;
  return {
    ...data,
    periods: data.periods.map((period) => ({
      ...period,
      houses: period.houses.map((house) => ({ ...house, theme: softenMinorServer(house.theme), line: softenMinorServer(house.line) })),
      reading: softenMinorServer(period.reading),
    })),
    summary: softenMinorServer(data.summary),
  };
}

const NAME_OF: Readonly<Record<string, string>> = {
  aries: 'Aries', taurus: 'Taurus', gemini: 'Gemini', cancer: 'Cancer', leo: 'Leo', virgo: 'Virgo',
  libra: 'Libra', scorpio: 'Scorpio', sagittarius: 'Sagittarius', capricorn: 'Capricorn', aquarius: 'Aquarius', pisces: 'Pisces',
};
/** Where each placement's line hands over to the sign's own description (RASHI_LINE), as src/lib/vedic-signs/reading.ts writes it. */
const MOON_LEAD = 'as the mind and the emotional nature: ';
const SUN_LEAD = 'the soul and the sense of self: ';
const RISING_LEAD = 'and it sets the first house: ';

const tailAfter = (line: string, lead: string) => {
  const at = line.indexOf(lead);
  return at < 0 ? null : line.slice(at + lead.length);
};

/** Small grammar the Vedic wording needs in a sentence: the Sun and the Moon as rulers, compound ordinals and words, closed appositives. */
export function vedicGrammar(line: string): string {
  return line
    .replace(/, ruled by (Sun|Moon), with /gu, ', ruled by the $1, with ')
    .replace(/\b(twenty) (first|second|third|fourth|fifth|sixth|seventh)\b/gu, '$1-$2')
    .replace(/\bone footed\b/gu, 'one-footed')
    .replace(/\b(S|s)trong willed\b/gu, '$1trong-willed')
    .replace(/\bself control\b/gu, 'self-control')
    .replace(/, with ([^,]+), ([^.]+?) as its deity and /gu, ', with $1, $2, as its deity and ');
}

/**
 * get_vedic_signs' answer: a Sun or lagna in the same sign as the Moon, or a lagna in the Sun's sign, says so instead
 * of repeating the sign's whole description word for word, the nakshatra line reads as a sentence, and the summary,
 * built from those lines as the page builds it, ends on the reading confidence and what it means.
 */
export function polishVedicSigns(data: VedicSignsData): VedicSignsData {
  const settledTail = (line: string, lead: string) => (line.startsWith('Provisional') ? null : tailAfter(line, lead));
  const moonTail = data.moon ? tailAfter(data.moon.line, MOON_LEAD) : null;
  const sunTail = data.sun ? settledTail(data.sun.line, SUN_LEAD) : null;
  const same = (line: string, lead: string, tail: string | null) => tail !== null && settledTail(line, lead) === tail;
  const sun = data.sun && same(data.sun.line, SUN_LEAD, moonTail)
    ? { ...data.sun, line: `Your Vedic Sun is also in ${data.sun.rashi}, ${NAME_OF[data.sun.sign]} in the sidereal zodiac, the same sign as your Moon. In Jyotish the Sun is the soul and the sense of self.` }
    : data.sun;
  const risingAlso = (planet: 'Moon' | 'Sun') => `Your lagna (rising sign) is also ${data.rising!.rashi}, ${NAME_OF[data.rising!.sign]}, the same sign as your ${planet}. The lagna is the body and the path through life, and it sets the first house.`;
  const rising = data.rising && same(data.rising.line, RISING_LEAD, moonTail)
    ? { ...data.rising, line: risingAlso('Moon') }
    : data.rising && same(data.rising.line, RISING_LEAD, sunTail)
      ? { ...data.rising, line: risingAlso('Sun') }
      : data.rising;
  const moonNakshatra = data.moonNakshatra ? { ...data.moonNakshatra, line: vedicGrammar(data.moonNakshatra.line) } : null;

  // The summary is the lines in the page's order (the Moon, its nakshatra, the Sun, the lagna), each said once, then
  // the confidence with what it means; the panel's copy of the card carries it whole.
  const lines = [data.moon?.line, moonNakshatra?.line, sun?.line, rising?.line].filter((line): line is string => !!line);
  const summary = `${[...lines, `${data.confidenceLabel}: ${CONFIDENCE_MEANING}.`].join(' ')}`;
  const polished = { ...data, sun, rising, moonNakshatra, summary };
  // The page already softens the nakshatra for someone under 18; the server pass covers every line the same way.
  if (!data.limits.includes(MINOR_NOTE)) return polished;
  const soft = <S extends { line: string } | null>(entry: S): S => (entry ? { ...entry, line: softenMinorServer(entry.line) } : entry);
  return { ...polished, sun: soft(polished.sun), moon: soft(polished.moon), rising: soft(polished.rising), moonNakshatra: soft(polished.moonNakshatra), summary: softenMinorServer(polished.summary) };
}
