/**
 * The 2027 almanac's fixed facts: its year, its route, its file names and the
 * calendar months it is read in. Engine-free and storage-free, so the page,
 * the island, the server handler's tests and the composer share one edition.
 */

/** The year this edition reads. A later edition changes this and its route. */
export const ALMANAC_YEAR = 2027;

/** The English page. Every other language's page is almanacPath(locale). */
export const ALMANAC_PATH = '/2027-yearbook/';

/**
 * The languages the almanac is written in (ZOD-537). Each has its words in
 * ./copy.ts (English) or ./copy-{es,pt,fr,it,de}.ts, which register themselves
 * when imported, so a page carries only the language it shows.
 */
export const ALMANAC_LOCALES = ['en', 'es', 'pt', 'fr', 'it', 'de'] as const;
export type AlmanacLocale = (typeof ALMANAC_LOCALES)[number];

/** The languages with a page of their own: src/pages/2027-yearbook/ and src/pages/{es,pt,fr,it}/2027-yearbook/. */
export const ALMANAC_PAGE_LOCALES = ['en', 'es', 'pt', 'fr', 'it'] as const;
export type AlmanacPageLocale = (typeof ALMANAC_PAGE_LOCALES)[number];

/** Written and unit-tested, with no page yet: German waits for the site's German release. */
export const ALMANAC_STAGED_LOCALES = ['de'] as const;

const hasPage = (locale: AlmanacLocale): locale is AlmanacPageLocale => (ALMANAC_PAGE_LOCALES as readonly string[]).includes(locale);

/**
 * The almanac's page in a language: "/2027-yearbook/", "/es/2027-yearbook/".
 * A staged language has no page, so everything it writes (the calendar file's
 * link, the cover card's address) points at the English page, which exists.
 */
export function almanacPath(locale: AlmanacLocale = 'en'): string {
  return locale !== 'en' && hasPage(locale) ? `/${locale}${ALMANAC_PATH}` : ALMANAC_PATH;
}

/** The page's absolute address in a language. */
export function almanacUrl(locale: AlmanacLocale = 'en'): string {
  return `https://zodiacs.org${almanacPath(locale)}`;
}

/** Each language's BCP 47 tag, as the calendar file's PRODID and the page's structured data name it. */
export const ALMANAC_LANGUAGE_TAGS: Readonly<Record<AlmanacLocale, string>> = Object.freeze({ en: 'en', es: 'es', pt: 'pt-BR', fr: 'fr', it: 'it', de: 'de' });

/**
 * The languages the checkout speaks: its words (./copy-checkout.ts), the
 * offer, the code box and the gift card exist in English only. Every other
 * language's page is the January edition in either build, and a gift card's
 * or a reopen link's address is always the English page, where its code can
 * be used. Translating the checkout is a decision of its own (prices and
 * claims): it adds a language here.
 */
export const ALMANAC_OFFER_LOCALES: readonly AlmanacLocale[] = Object.freeze(['en']);

/** The language a code opens in: the reader's own where the checkout speaks it, else English. */
export function almanacOfferLocale(locale: AlmanacLocale = 'en'): AlmanacLocale {
  return ALMANAC_OFFER_LOCALES.includes(locale) ? locale : 'en';
}

/**
 * The language the calculations the almanac arranges speak for a reader of
 * this one (Your 2027 sky's moments, the birth form, the site's own errors):
 * their own where the site has it, English for a staged language.
 */
export function almanacSiteLocale(locale: AlmanacLocale = 'en'): AlmanacPageLocale {
  return hasPage(locale) ? locale : 'en';
}

/** The month that is open to everyone: January. */
export const FREE_MONTH = 0;

/** The months in English: the keys the tables are read by. A page prints its own language's names (almanacWords(locale).monthNames). */
export const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] as const;
export const MONTH_INDEXES: readonly number[] = MONTH_NAMES.map((_, index) => index);

/** The calendar files carry the same names for everyone. */
export const ALMANAC_CALENDAR_FILENAME = `zodiacs-${ALMANAC_YEAR}-almanac.ics`;
export const ALMANAC_PREVIEW_CALENDAR_FILENAME = `zodiacs-${ALMANAC_YEAR}-almanac-january.ics`;

/** "2027-01" for month 0. */
export function monthKey(month: number): string {
  if (!Number.isInteger(month) || month < 0 || month > 11) throw new RangeError('A month is 0 to 11.');
  return `${ALMANAC_YEAR}-${String(month + 1).padStart(2, '0')}`;
}

/** The first and last day of a month of the edition year, YYYY-MM-DD, both included. */
export function monthWindow(month: number): { from: string; to: string } {
  const key = monthKey(month);
  const last = new Date(Date.UTC(ALMANAC_YEAR, month + 1, 0)).getUTCDate();
  return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, '0')}` };
}

/** The month of a YYYY-MM-DD date in the edition year, or null for any other year. */
export function monthOfDate(date: string): number | null {
  const match = /^(\d{4})-(\d{2})-\d{2}$/u.exec(date);
  if (!match || Number(match[1]) !== ALMANAC_YEAR) return null;
  return Number(match[2]) - 1;
}

/** The Sun's sign for most of each month, whose pastel hue the month's mark wears: January is Capricorn's. */
export const MONTH_SEASON_SIGNS = [
  'capricorn', 'aquarius', 'pisces', 'aries', 'taurus', 'gemini',
  'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius',
] as const;
