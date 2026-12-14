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
 * that page prints. The teaser leaves out the opening's sentences that would
 * only repeat: one that starts with the date line already shown ("Diciembre
 * de 2026 para Leo.") and one every sign's page prints word for word (the
 * monthly reading's note on how houses are counted, the 2027 reading's first
 * date). A sentence after one left out that opens with words pointing back at
 * it is kept without them ("O mês gira em torno…"). So the row shows what is
 * particular to the sign, as the English rows do. A reading the record has
 * not released links the English page with the English-only cue, and nothing
 * of the English text. Server only, like the record it reads through
 * localizePath.
 */
import { ENGLISH_ONLY_COPY, LOCALE_PATH_PREFIX, localizePath } from '../i18n';
import { horoscopeHubTeaser } from '../horoscope-page-data';
import type { HoroscopeSign } from '../horoscope-program-types';
import { SIGN_SLUGS } from '../signs';
import { englishOnlyHoroscopesLine, type ToolsHoroscopeLocale } from './english-only-horoscopes';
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

/** A reading's opening and the date line its page prints over it. */
function periodOpening(locale: ToolsHoroscopeLocale, sign: HoroscopeSign, key: HoroscopePeriod, label: string) {
  const mod = horoscopeModule(locale);
  if (key === 'monthly') {
    const { month, transits } = expansionMonth();
    const opening = localizedMonthlyReading(mod, sign, transits).passages[0]?.text ?? '';
    return { opening, note: periodKicker(locale, { surface: 'monthly', from: `${month}-01`, through: `${month}-28`, month }, label) };
  }
  const reading = localizedPeriodReading(mod, sign, SURFACE[key]);
  const opening = reading.passages[0]?.text ?? '';
  return { opening, note: periodKicker(locale, { surface: SURFACE[key], from: reading.from, through: reading.through }, label) };
}

/** The opening's sentences, split after a full stop, question mark or ellipsis. */
export function sentences(text: string): string[] {
  return text.split(/(?<=[.!?…])\s+/u).map((sentence) => sentence.trim()).filter(Boolean);
}

/**
 * The words that open a sentence only to point back at the one before it: the
 * Portuguese month's theme follows the note on how houses are counted with
 * "Por essa contagem," ("by that count"). The Spanish, French and Italian
 * openings have none. Where the teaser leaves the note out, it keeps the theme
 * without these words, its next letter capitalised ("O mês gira em torno…").
 */
export const POINTS_BACK: Partial<Record<ToolsHoroscopeLocale, RegExp>> = { pt: /^Por essa contagem,\s+/u };

const sharedCache = new Map<string, Set<string>>();

/** The sentences every sign's opening for this reading has word for word, for this date line. */
function sharedSentences(locale: ToolsHoroscopeLocale, key: HoroscopePeriod, label: string, note: string): Set<string> {
  const cacheKey = `${locale}|${key}|${note}`;
  const cached = sharedCache.get(cacheKey);
  if (cached) return cached;
  const sets = SIGN_SLUGS.map((slug) => new Set(sentences(periodOpening(locale, slug as HoroscopeSign, key, label).opening)));
  const shared = new Set([...sets[0]].filter((sentence) => sets.every((set) => set.has(sentence))));
  sharedCache.set(cacheKey, shared);
  return shared;
}

/**
 * The opening as the row's teaser: without a sentence that starts with the
 * date line the row already shows or one every sign's page shares, and
 * without the words pointing back at a sentence so left out, then cut as the
 * English sign page cuts its own (132 characters).
 */
export function rowTeaser(locale: ToolsHoroscopeLocale, opening: string, note: string, shared: ReadonlySet<string>): string {
  const date = note.toLocaleLowerCase(locale);
  const back = POINTS_BACK[locale];
  const kept: string[] = [];
  let left = false;
  for (const sentence of sentences(opening)) {
    if (shared.has(sentence) || (date !== '' && sentence.toLocaleLowerCase(locale).startsWith(date))) {
      left = true;
      continue;
    }
    kept.push(left && back?.test(sentence) ? cap(sentence.replace(back, '')) : sentence);
    left = false;
  }
  const text = kept.join(' ');
  return text ? horoscopeHubTeaser(text, 132) : '';
}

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
    const { opening, note } = periodOpening(locale, sign, key, label);
    return {
      key,
      label,
      href: `${LOCALE_PATH_PREFIX[locale]}${english}`,
      english: false,
      note: note === label ? '' : note,
      teaser: rowTeaser(locale, opening, note === label ? '' : note, sharedSentences(locale, key, label, note)),
    };
  });
}

/**
 * The note beside the sign page's period switch (today, week, month): the
 * switch labels the record has not released in the language, with the
 * English-only cue ("Mes, por ahora en inglés"), or nothing when both are
 * released. It names exactly the held ones, so a held month alone is not
 * called "week and month".
 */
export function signSwitchNote(
  locale: ToolsHoroscopeLocale,
  sign: HoroscopeSign,
  built: (path: string) => boolean = (path) => localizePath(locale, path) !== path,
): string {
  const held = (['weekly', 'monthly'] as const).filter((key) => !built(`/horoscopes/${sign}/${key}/`));
  return englishOnlyHoroscopesLine(locale, held);
}
