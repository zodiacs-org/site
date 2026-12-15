/**
 * Copy contract for the localized single full and new Moon pages
 * (/es/full-moon/2026-11-24/ and the like). The facts come from the events
 * catalog (src/lib/events/catalog.ts), the same records the English pages
 * print; each locale writes its own sentences from them.
 */
import type { ExpansionLocale } from '../horoscope/types';

export type LunationKind = 'full' | 'new';

export interface LunationFacts {
  kind: LunationKind;
  /** Sign slug of the Moon at the exact instant. */
  sign: string;
  /** ISO instant of the exact lunation. */
  at: string;
  /** Degree within the sign, 0 to 30. */
  degree: number;
  /**
   * True when `at` is NASA JPL's instant (DE441, src/lib/nasa-event-times-2027.ts)
   * rather than the engine's: the catalog event carries `committed`, the rule
   * under which the English page prints "This time is NASA JPL's, from its
   * DE441 ephemeris." (src/components/events/EventFactsBand.astro).
   */
  nasaTime: boolean;
  /** Present when the lunation is also an eclipse. */
  eclipse?: { type: 'solar' | 'lunar'; kind?: string };
}

export interface LunationCopy {
  locale: ExpansionLocale;
  /** Under 60 characters for the longest sign name. */
  title(facts: LunationFacts): string;
  h1(facts: LunationFacts): string;
  description(facts: LunationFacts): string;
  /** "Luna llena" or "Luna nueva", for the kicker and breadcrumb. */
  kindLabel(kind: LunationKind): string;
  /**
   * The UTC day as the page's kicker, fact tile and previous and next links
   * print it, for a locale whose first of the month differs from the shared
   * dayMonthYear() ("1° febbraio 2026" in Italian). Without it the page uses
   * dayMonthYear().
   */
  day?(at: string): string;
  /** The hub the page sits under, e.g. the full Moon calendar. */
  crumbsRoot: string;
  /** One opening paragraph with the date, the UTC time and the degree. */
  lead(facts: LunationFacts): string;
  /** When it is an eclipse, one sentence saying so. */
  eclipseNote(facts: LunationFacts): string;
  factLabels: { exact: string; position: string; phase: string };
  /** Two or three short paragraphs: what this phase in this sign is about. */
  meaning(facts: LunationFacts): string[];
  signNotesHeading: string;
  signNotesIntro: string;
  /** One line per Sun sign: the solar house it falls in, and what that area covers. */
  signNote(sunSign: string, house: number, facts: LunationFacts): string;
  previous: string;
  next: string;
  calendarLink: string;
  moonPhaseLink: string;
  horoscopesLink: string;
  confidence(value: number): string;
  confidenceNote: string;
  /** The method line where the exact moment and the position are both the engine's. */
  method: string;
  /**
   * The method line where the exact moment is NASA JPL's (facts.nasaTime): the
   * position from the engine, then the English page's "This time is NASA
   * JPL's, from its DE441 ephemeris." Written for every released locale; the
   * page prints whichever applies through lunationMethod() (modules.ts).
   */
  nasaMethod?: string;
  faqHeading: string;
  faq(facts: LunationFacts): Array<{ q: string; a: string }>;
}
