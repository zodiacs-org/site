/**
 * The longer readings a Spanish, Portuguese, French or Italian sign page lists
 * under "More for {sign}" (src/components/localized/LocalizedHoroscope.astro),
 * in the order the English sign page lists them (src/components/HoroscopeProgramPage.astro):
 * tomorrow, the week, the month, love, work and 2027. The English page also
 * lists 2026, which the release record has no family for and which is never
 * built in another language, so it is left out here.
 *
 * A reading the release record has released in the language links this
 * language's page, under the switch label, the date line and the opening
 * that page prints. One it has not links the English page with the
 * English-only cue, and nothing of the English text. Server only, like the
 * record it reads through localizePath.
 */
import { ENGLISH_ONLY_COPY, LOCALE_PATH_PREFIX, localizePath } from '../i18n';
import { horoscopeHubTeaser } from '../horoscope-page-data';
import type { HoroscopeSign } from '../horoscope-program-types';
import type { ToolsHoroscopeLocale } from './english-only-horoscopes';
import { localizedMonthlyReading, localizedPeriodReading } from './horoscope/engine';
import { cap, dayMonthYear, monthYear } from './horoscope/format';
import { expansionMonth } from './horoscope/month';
import { horoscopeModule } from './horoscope/modules';
import type { ExpansionLocale, PeriodSurface } from './horoscope/types';
import { HOROSCOPE_PERIODS } from './policy.mjs';

type HoroscopePeriod = 'tomorrow' | 'weekly' | 'monthly' | 'love' | 'career' | '2027';

export interface SignPeriodRow {
  key: HoroscopePeriod;
  /** The period switch's label ("Mañana", "Semaine", "2027"). */
  label: string;
  href: string;
  /** The language has no page for it yet: the English page, with the cue. */
  english: boolean;
  /** The period page's date line, or the English-only cue; empty when it would only repeat the label. */
  note: string;
  /** The period page's opening, cut as the English sign page cuts its own (132 characters). */
  teaser: string;
}

export interface PeriodKickerContext {
  surface: PeriodSurface | 'monthly';
  from: string;
  through: string;
  month?: string;
}

/**
 * The date line over a localized period page's title (LocalizedHoroscopePeriod.astro):
 * the month names itself ("Diciembre de 2026"), as the week gives its dates;
 * a year page reads its switch label. Italian writes the first of a month
 * "1° febbraio", as the rest of the Italian copy does.
 */
export function periodKicker(locale: ExpansionLocale, ctx: PeriodKickerContext, yearLabel: string): string {
  const date = (at: string) => (locale === 'it' ? dayMonthYear(locale, at).replace(/^1 /u, '1° ') : dayMonthYear(locale, at));
  if (ctx.surface === 'monthly') return cap(monthYear(locale, ctx.month!));
  if (ctx.surface.startsWith('yearly')) return yearLabel;
  return ctx.from === ctx.through ? date(ctx.from) : `${date(ctx.from)} · ${date(ctx.through)}`;
}

const SURFACE: Record<Exclude<HoroscopePeriod, 'monthly'>, PeriodSurface> = {
  tomorrow: 'tomorrow', weekly: 'weekly', love: 'love', career: 'career', '2027': 'yearly-2027',
};

/**
 * `built` says whether the language has its own copy of an English path; by
 * default the site's link rule (a link that stays on the English path is
 * English only).
 */
export function signPeriodRows(
  locale: ToolsHoroscopeLocale,
  sign: HoroscopeSign,
  built: (path: string) => boolean = (path) => localizePath(locale, path) !== path,
): SignPeriodRow[] {
  const mod = horoscopeModule(locale);
  return (HOROSCOPE_PERIODS as readonly HoroscopePeriod[]).map((key) => {
    const english = `/horoscopes/${sign}/${key}/`;
    const label = mod.chrome.periodLabel[key === '2027' ? 'yearly-2027' : key];
    if (!built(english)) {
      return { key, label, href: english, english: true, note: ENGLISH_ONLY_COPY[locale].aria, teaser: '' };
    }
    let opening: string;
    let ctx: PeriodKickerContext;
    if (key === 'monthly') {
      const { month, transits } = expansionMonth();
      opening = localizedMonthlyReading(mod, sign, transits).passages[0]?.text ?? '';
      ctx = { surface: 'monthly', from: `${month}-01`, through: `${month}-28`, month };
    } else {
      const reading = localizedPeriodReading(mod, sign, SURFACE[key]);
      opening = reading.passages[0]?.text ?? '';
      ctx = { surface: SURFACE[key], from: reading.from, through: reading.through };
    }
    const note = periodKicker(locale, ctx, label);
    return {
      key,
      label,
      href: `${LOCALE_PATH_PREFIX[locale]}${english}`,
      english: false,
      note: note === label ? '' : note,
      teaser: opening ? horoscopeHubTeaser(opening, 132) : '',
    };
  });
}
