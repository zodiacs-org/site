/**
 * The words of the 48-hour sky alert that need no engine (0.7.4): what an alert is, and whether an answer's own lines
 * already name its event, so it is never said twice. The search that finds the event is ./sky-alerts.ts, which
 * re-exports these; the feature cards' panel reads them through ./features/sky-fact.ts without loading the engine.
 */
const SIGN_NAMES = ['Aries', 'Taurus', 'Gemini', 'Cancer', 'Leo', 'Virgo', 'Libra', 'Scorpio', 'Sagittarius', 'Capricorn', 'Aquarius', 'Pisces'] as const;
/** "Cancer" for cancer: the English sign names are the slugs capitalised. */
const signName = (slug: string) => SIGN_NAMES.find((name) => name.toLowerCase() === slug) ?? slug;

export type SkyAlertKind = 'solar-eclipse' | 'lunar-eclipse' | 'full-moon' | 'new-moon' | 'station' | 'ingress';

export interface SkyAlertEvent {
  kind: SkyAlertKind;
  /** The instant, ISO 8601 in UTC, as the search or the eclipse table gives it. */
  at: string;
  /** The sign it happens in: the sign entered, the sign of the station, the Moon's or the eclipse's sign. */
  sign: string;
  /** The planet that stations or changes sign, or the Sun entering a sign; null for an eclipse or a new or full Moon. */
  body: string | null;
  /** An eclipse's type (total, annular, partial or penumbral), or a station's direction (retrograde or direct). */
  type: string | null;
  /** A sign change made while the planet is retrograde: it moves back into the sign. */
  backward: boolean;
  /** 0 for an eclipse, 1 for a new or full Moon, 2 for a station, 3 for an outer planet's sign change, 4 for an inner one's. */
  rank: number;
}

export interface SkyAlert extends SkyAlertEvent {
  /** The event in a few words, such as Full Moon in Cancer or Mars turns retrograde in Virgo. */
  title: string;
  /** The one sentence an answer carries. */
  sentence: string;
  /**
   * A new or full Moon's sign and time, for an answer that already mentions that Moon, so neither is lost ("The new Moon
   * in Sagittarius this reading mentions arrives in about 18 hours, tomorrow at 07:52 Bangkok time (00:52 UTC)."; in the
   * reading's own sign, "The new Moon in your sign arrives ..."); null for any other event.
   */
  timing: string | null;
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');

/**
 * Whether any of these texts already names the alert's event, so an answer never says it twice: the same eclipse,
 * the same new or full Moon, a station of the same planet, or the same planet entering the same sign.
 */
export function namesEvent(texts: readonly string[], event: SkyAlertEvent): boolean {
  const sign = escape(signName(event.sign));
  const body = event.body ? escape(event.body) : '';
  const sentence = '[^.]*';
  const pattern = event.kind === 'solar-eclipse' || event.kind === 'lunar-eclipse'
    ? /\beclipse/iu
    : event.kind === 'full-moon' || event.kind === 'new-moon'
      ? new RegExp(`\\b${event.kind === 'full-moon' ? 'full' : 'new'} moon\\b${sentence}\\b${sign}\\b|\\b${sign}\\b${sentence}\\b${event.kind === 'full-moon' ? 'full' : 'new'} moon\\b`, 'iu')
      : event.kind === 'station'
        // The planet and its turn in one sentence, or in the next one when that sentence opens on "It".
        ? new RegExp(`\\b${body}\\b${sentence}(?:\\.\\s+Its?\\b${sentence})?\\b(?:turns|turned|turning|stations?|stationing|goes|went) (?:retrograde|direct)\\b`, 'iu')
        : new RegExp(`\\b${body}\\b${sentence}\\b(?:enters|entered|entering|moves (?:back )?into|moved (?:back )?into|arrives in)\\b${sentence}\\b${sign}\\b`, 'iu');
  return texts.some((text) => pattern.test(text));
}

const ANY_SIGN = new RegExp(`\\b(?:${SIGN_NAMES.join('|')})\\b`, 'iu');

/**
 * Whether any of these texts mentions a new or full Moon of the alert's own kind, in a sentence that names its sign or
 * no sign at all ("The new moon puts ..."): one that names only another sign is about another Moon.
 */
export function mentionsMoon(texts: readonly string[], event: SkyAlertEvent): boolean {
  if (event.kind !== 'full-moon' && event.kind !== 'new-moon') return false;
  const phase = event.kind === 'full-moon' ? /\bfull moon\b/iu : /\bnew moon\b/iu;
  const own = new RegExp(`\\b${escape(signName(event.sign))}\\b`, 'iu');
  return texts.some((text) => text.split(/[.!?]/u).some((sentence) => phase.test(sentence) && (own.test(sentence) || !ANY_SIGN.test(sentence))));
}
