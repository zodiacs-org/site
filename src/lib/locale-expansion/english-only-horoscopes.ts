/**
 * The Spanish, Portuguese, French and Italian Tools pages
 * (src/pages/{es,pt,fr,it}/tools/index.astro) and horoscope hubs
 * (src/components/localized/LocalizedHoroscopeHub.astro) name the horoscope
 * readings that are still English only in their language, and only those.
 * Which they are comes from the release record
 * (src/data/locale-expansion-publication.json) through localizePath, the same
 * test the localized sign and period pages use for their links, never from a
 * list kept on the page: a release takes its readings off the line, and the
 * line goes when nothing is left. Server only, like the record it reads.
 */
import { ENGLISH_ONLY_COPY, localizePath } from '../i18n';
import { SIGN_SLUGS } from '../signs';
import { horoscopeModule } from './horoscope/modules';
import { HOROSCOPE_PERIODS } from './policy.mjs';

export type ToolsHoroscopeLocale = 'es' | 'pt' | 'fr' | 'it';

type HoroscopePeriod = 'tomorrow' | 'weekly' | 'monthly' | 'love' | 'career' | '2027';
export type ToolsHoroscopeKey = 'today' | HoroscopePeriod;

/** The daily edition (the hub and the twelve sign pages), then each longer period the record names, in the order the period switch shows them. */
export const TOOLS_HOROSCOPE_KEYS: readonly ToolsHoroscopeKey[] = ['today', ...(HOROSCOPE_PERIODS as readonly HoroscopePeriod[])];

/** The English pages behind one key. */
export function horoscopePaths(key: ToolsHoroscopeKey): string[] {
  return key === 'today'
    ? ['/horoscopes/', ...SIGN_SLUGS.map((sign) => `/horoscopes/${sign}/`)]
    : SIGN_SLUGS.map((sign) => `/horoscopes/${sign}/${key}/`);
}

/**
 * The keys with at least one page this language does not have, in reading
 * order. `built` says whether the language has its own copy of an English
 * path; by default the site's link rule (a link that stays on the English
 * path is English only).
 */
export function englishOnlyHoroscopes(
  locale: ToolsHoroscopeLocale,
  built: (path: string) => boolean = (path) => localizePath(locale, path) !== path,
): ToolsHoroscopeKey[] {
  return TOOLS_HOROSCOPE_KEYS.filter((key) => !horoscopePaths(key).every(built));
}

const AND: Record<ToolsHoroscopeLocale, string> = { es: 'y', pt: 'e', fr: 'et', it: 'e' };

/** The list and the English-only cue apart, for a sentence that links the list itself; null when nothing is English only. */
export function englishOnlyHoroscopesParts(
  locale: ToolsHoroscopeLocale,
  keys: readonly ToolsHoroscopeKey[] = englishOnlyHoroscopes(locale),
): { list: string; cue: string } | null {
  if (keys.length === 0) return null;
  const label = horoscopeModule(locale).chrome.periodLabel;
  const words = keys.map((key, index) => {
    const word = label[key === '2027' ? 'yearly-2027' : key];
    return index === 0 ? word : word.toLocaleLowerCase(locale);
  });
  const list = words.length === 1 ? words[0] : `${words.slice(0, -1).join(', ')} ${AND[locale]} ${words.at(-1)}`;
  const cue = ENGLISH_ONLY_COPY[locale].suffix.trim().replace(/^\((.*)\)$/u, '$1');
  return { list, cue };
}

/**
 * "Mañana, amor, trabajo y 2027, por ahora en inglés": the period switch's
 * labels and the English-only cue, in the shape of the sign pages' period
 * note ("Semana y mes, por ahora en inglés"). Empty when nothing is English
 * only.
 */
export function englishOnlyHoroscopesLine(
  locale: ToolsHoroscopeLocale,
  keys: readonly ToolsHoroscopeKey[] = englishOnlyHoroscopes(locale),
): string {
  const parts = englishOnlyHoroscopesParts(locale, keys);
  return parts ? `${parts.list}, ${parts.cue}` : '';
}
