/**
 * The almanac in every language it speaks: English, the four translated pages
 * (Spanish, Brazilian Portuguese, French, Italian) and German, which is staged
 * (words and tests only, no page).
 *
 * What is held here: every language fills English's shape; each one's copy
 * keeps the house rules (no dashes, no English left over, none of the advice
 * the site never gives); no price, payment or locked month can reach a
 * translated page, its structured data or its calendar file, whatever the
 * checkout switch says; the calendar file is a well-formed RFC 5545 file in
 * the reader's language; and German has no route.
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { h } from 'preact';
import { render as renderHtml } from 'preact-render-to-string';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLocalTimeModule } from '../../../api/_compute/local-time.mjs';
import { frenchTypographyProblems } from '../../../scripts/lib/french-typography.mjs';
import { useBrowserEphemeris } from '../../../tests/helpers/browser-ephemeris';
import { readingConfidenceText } from '../../ai-tools/reading-confidence';
import eclipsesData from '../../data/eclipses.json';
import { OG_YEARBOOK_LOCALES } from '../../strings/og-yearbook.mjs';
import ingressesData from '../../data/ingresses.json';
import skyData from '../../data/sky.json';
import Yearbook2027, { AlmanacBook } from '../../islands/Yearbook2027';
import { computeChart } from '../engine/full';
import type { BirthDetails } from '../good-days/personal';
import { BANNED, DASHES, ENGLISH_LEFTOVER, copyProblems } from '../locale-expansion/copy-rules';
import { CONTACT_CONFIDENCE_NOTE } from '../reading-confidence-note';
import { refineRetrogradeWindows } from '../nasa-instants';
import type { EclipseRecord } from '../upcoming';
import { driverTitle } from '../year-score/reading';
import { scoreTier } from '../year-score/tier';
import { yearSkyWords } from '../year-sky/copy';
import { generalSky, type IngressWindowRecord } from '../year-sky/general';
import { personalYear } from '../year-sky/moments';
import { scanYearSky, type YearSkyNatal } from '../year-sky/scan';
import { almanacCalendar, almanacCalendarEvents, almanacCalendarFilename, almanacCalendarProdId } from './calendar';
import { composeAlmanac, type AlmanacEdition, type MonthDays } from './compose';
import { almanacMonthDays, almanacYearScore } from './compute';
import { ALMANAC_WORDS, almanacWords, almanacWordsLoaded, type AlmanacWords } from './copy';
import './copy-es';
import './copy-pt';
import './copy-fr';
import './copy-it';
import './copy-de';
import {
  ALMANAC_LANGUAGE_TAGS,
  ALMANAC_LOCALES,
  ALMANAC_OFFER_LOCALES,
  ALMANAC_PAGE_LOCALES,
  ALMANAC_PATH,
  ALMANAC_PREVIEW_CALENDAR_FILENAME,
  ALMANAC_STAGED_LOCALES,
  almanacOfferLocale,
  almanacPath,
  almanacSiteLocale,
  almanacUrl,
  type AlmanacLocale,
} from './edition';
import { giftCardUrl, reopenUrl } from './gift-card';
import { minorGuard } from './guards';
import { almanacCheckout, almanacPage } from './page';
import CoverPlate from '../../components/yearbook/CoverPlate';
import { yearbookCoverCardModel } from './cover-layout';
import { plateWords } from './plate-words';
import { yearbookCoverBasis, yearbookCoverShareText, yearbookCoverSignsLine } from './share';
import { eclipseMarks, retrogradeLoops } from './sky-marks';
import { composeLocalSpecimens, localSpecimensFile, SPECIMEN_LOCALES, type LocalSpecimens } from './specimen';

// The island computes on astronomy-engine in the browser, and so do these.
useBrowserEphemeris();
const clock = createLocalTimeModule();
afterAll(() => clock.dispose());

const TRANSLATED = ['es', 'pt', 'fr', 'it'] as const;
const NON_ENGLISH = [...TRANSLATED, 'de'] as const;
type Translated = (typeof TRANSLATED)[number];
type NonEnglish = (typeof NON_ENGLISH)[number];

const ECLIPSES = (eclipsesData as { eclipses: EclipseRecord[] }).eclipses;
const INGRESSES = (ingressesData as { windows: IngressWindowRecord[] }).windows;
const TABLES = { eclipses: ECLIPSES, ingresses: INGRESSES };
const TODAY = '2026-12-07';
const READER_ZONE = 'Europe/Madrid';
const GENERATED = '2026-12-07T00:00:00Z';

/** 20 March 1998, 06:00 on the London clock, at 51.5° N 0.12° W. */
const BIRTH = { utc: '1998-03-20T06:00:00.000Z', latitude: 51.5, longitude: -0.12 };
const BIRTH_DETAILS: BirthDetails = { date: '1998-03-20', time: '06:00', zone: 'Europe/London' };
const FORBIDDEN = ['1998-03-20', '19980320', '1998', 'T06:00', 'Europe/London', 'London', '51.5', '-0.12', 'Test Person'];

/** A stem as a whole word, whatever letters surround it: "precio", "precios", never "aprecio". */
const words = (...stems: string[]) => new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${stems.join('|')})(?![\p{L}\p{N}])`, 'iu');

/** A currency, an amount, or the checkout's own nouns, in any language. */
const SELLING_ANY = /[$€£]|US\$|\bUSD\b|\b12[.,]00\b|\bcheckout\b|\bstripe\b|\bOffer\b/iu;
/** Price, payment, purchase, unlocking and locked months, said in each language. */
const SELLING: Record<AlmanacLocale, RegExp> = {
  en: /\$\s?\d|\b12\.00\b|\bUSD\b|\bdollars?\b|\bcheckout\b|\bpa(?:y|id|ying|yments?)\b|\bstripe\b|\bsubscription\b|\bunlock\w*|\bfull (?:almanac|year)\b|\bpreview\b|\blocked\b|\bgift codes?\b|\bbuy\b|\bpurchase\w*|\bteaser\b/iu,
  es: words(String.raw`precio\p{L}*`, 'pagos?', String.raw`pagar\p{L}*`, 'pagad[oa]s?', String.raw`compra\p{L}*`, String.raw`desbloque\p{L}*`, String.raw`bloquead\p{L}*`, String.raw`suscripci\p{L}*`, String.raw`dólar\p{L}*`, 'código de regalo', 'vista previa'),
  pt: words(String.raw`preço\p{L}*`, String.raw`pagamento\p{L}*`, String.raw`pagar\p{L}*`, 'pag[oa]s?', 'pague', 'compras?', String.raw`comprar(?! briga)`, 'comprad[oa]s?', 'compre', String.raw`desbloque\p{L}*`, String.raw`bloquead\p{L}*`, String.raw`assinatura\p{L}*`, String.raw`dólar\p{L}*`, 'dólares', 'código de presente', 'prévia'),
  fr: words('prix', String.raw`paiement\p{L}*`, String.raw`payer\p{L}*`, String.raw`payé\p{L}*`, String.raw`achat\p{L}*`, String.raw`achet\p{L}*`, String.raw`débloqu\p{L}*`, String.raw`déverrouill\p{L}*`, String.raw`verrouillé\p{L}*`, String.raw`abonnement\p{L}*`, String.raw`dollar\p{L}*`, 'code cadeau', 'aperçu'),
  it: words(String.raw`prezz\p{L}*`, String.raw`pagament\p{L}*`, String.raw`pagar\p{L}*`, 'pagat[oaie]', String.raw`acquist\p{L}*`, String.raw`compra\p{L}*`, String.raw`sblocc\p{L}*`, String.raw`bloccat\p{L}*`, String.raw`abbonament\p{L}*`, String.raw`dollar\p{L}*`, 'codice regalo', 'anteprima'),
  de: words(String.raw`Preis\p{L}*`, String.raw`bezahl\p{L}*`, String.raw`Zahlung\p{L}*`, String.raw`kauf\p{L}*`, String.raw`Käuf\p{L}*`, String.raw`freischalt\p{L}*`, String.raw`freigeschalt\p{L}*`, String.raw`gesperrt\p{L}*`, String.raw`entsperr\p{L}*`, String.raw`Abonnement\p{L}*`, 'Abo', String.raw`Dollar\p{L}*`, String.raw`Geschenkcode\p{L}*`, String.raw`Gutschein\p{L}*`, 'Vorschau'),
};

/** What German staging keeps out, denials included (docs/i18n and the German deck). */
const BANNED_DE = words(
  String.raw`investier\p{L}*`, String.raw`Investition\p{L}*`, String.raw`Rendite\p{L}*`, String.raw`Aktie\p{L}*`, String.raw`Börse\p{L}*`,
  String.raw`Wette\p{L}*`, String.raw`wetten`, String.raw`Lotto\p{L}*`, String.raw`Lotterie\p{L}*`, String.raw`Casino\p{L}*`,
  String.raw`Garantie\p{L}*`, String.raw`garantier\p{L}*`,
  String.raw`Diagnose\p{L}*`, String.raw`Krankheit\p{L}*`, String.raw`heilen`, String.raw`Heilung\p{L}*`, String.raw`Therapie\p{L}*`,
  String.raw`Tokens?`, String.raw`Markt\p{L}*`, String.raw`Märkte\p{L}*`, String.raw`Krypto\p{L}*`, 'Geld', String.raw`Gesundheit\p{L}*`,
);
/** German speaks to the reader as du: never the formal address. */
const FORMAL_DE = /(?<![\p{L}])(?:Sie|Ihnen|Ihre[mnrs]?|Ihr)(?![\p{L}])/u;

/** Every string in a words object, its lists and nested objects included. */
function stringsIn(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(stringsIn);
  if (value && typeof value === 'object') return Object.values(value).flatMap(stringsIn);
  return [];
}

/** What each of a language's functions says, for arguments the page really passes. */
function spoken(W: AlmanacWords): string[] {
  const month = W.monthNames[4];
  const dates = ['2027-05-03', '2027-05-11', '2027-05-20'];
  const leads = (['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'] as const).flatMap((planet) => (['support', 'mixed', 'pressure'] as const).flatMap((tone) => (['conjunction', 'sextile', 'square', 'trine', 'opposition'] as const).map((aspect) => ({ planet, tone, aspect }))));
  const points = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'] as const;
  return [
    W.savedLede(null), W.savedLede('Ana'), W.monthTitle(month), W.pace(W.decimal('6.4')),
    W.coverSigns({ sun: 'pisces', moon: 'leo', rising: 'libra' }), W.coverSigns({ sun: 'virgo', moon: null, rising: null }),
    W.coverBasis(70, true), W.coverBasis(55, false),
    W.ribbonMonth(month, W.decimal('6.4'), W.characterInline.focus), W.ribbonShared(month),
    ...(['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'] as const).flatMap((sign) => [W.season(sign), W.signName(sign)]),
    W.calendarButton(true), W.calendarButton(false), W.calendarNote('x.ics'), W.toolsWaiting(true), W.toolsWaiting(false), W.printNote(true), W.printNote(false),
    W.shareText(W.decimal('6.4'), W.tierInline.supportive), W.shareBasis(W.confidence(70)),
    W.fillingMonth(month, 4), W.mechanicsTitle(month), W.plateRest(4, 3), W.specimenBasis(W.coverSigns({ sun: 'leo', moon: null, rising: null }), 55),
    W.monthEvent(month, W.decimal('6.4')), W.calendarMore(almanacUrl(W.locale as AlmanacLocale)),
    W.mechanicsPace(W.decimal('6.4'), '0.10', '0.05'), W.mechanicsLead('X', null),
    W.mechanicsLead('X', { from: W.dayName('2027-05-02'), to: W.dayName('2027-05-29'), peak: W.dayName('2027-05-14') }), W.mechanicsZone(READER_ZONE),
    W.dayName('2027-05-01'), W.dayName('2027-05-08'), W.dayName('2027-05-11'), W.weekdayName('2027-05-11'), W.dayList(dates), W.dayList([dates[0]]), W.shortDay('2027-05-11'),
    W.list(['a', 'b']), W.list(['a', 'b', 'c']), W.decimal('6.4'), W.confidence(70), ...(W.shareCard ? [W.shareCard.linkIs('https://zodiacs.org/x/')] : []),
    ...(['focus', 'balanced', 'reset'] as const).flatMap((character) => [W.characterSentence(month, character), W.reflection(null, character)]), W.characterSentence(month, 'balanced', true),
    ...leads.flatMap((lead) => points.map((point) => W.leadSentence({ ...lead, point }))),
    ...leads.flatMap((lead) => points.map((point) => W.driverTitle({ ...lead, point }))),
    ...points.flatMap((point) => (['support', 'mixed', 'pressure'] as const).map((tone) => W.reflection({ point, tone }, 'balanced'))),
    W.daysSentence(dates, [dates[0]]), W.daysSentence([dates[0]], dates), W.daysSentence(dates, []), W.daysSentence([], dates), W.daysSentence(['2027-05-08'], ['2027-05-11']),
  ];
}

/** The shape of a words object: each key with the kind of thing it holds. */
function shapeOf(value: unknown, skip: readonly string[] = [], path = ''): string[] {
  if (Array.isArray(value)) return [`${path}: list`];
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => (skip.includes(key) ? [] : shapeOf(item, skip, path ? `${path}.${key}` : key)));
  }
  return [`${path}: ${typeof value}`];
}

function natalFor(): YearSkyNatal {
  const chart = computeChart({ utc: new Date(BIRTH.utc), latitude: BIRTH.latitude, longitude: BIRTH.longitude, houseSystem: 'whole', timeKnown: true });
  return {
    bodies: chart.bodies.filter((b) => !b.body.includes('Node')).map(({ body, lon }) => ({ body, lon })),
    asc: chart.angles!.asc,
    mc: chart.angles!.mc,
    utc: chart.input.utc.toISOString(),
    timeKnown: true,
  };
}

let january: MonthDays;
const editions = new Map<AlmanacLocale, AlmanacEdition>();

/** The January edition one chart opens, in a language: what its page shows and its calendar file holds. */
function editionIn(locale: AlmanacLocale, minor = false): AlmanacEdition {
  const site = almanacSiteLocale(locale);
  const natal = natalFor();
  const sky = generalSky({ eclipses: ECLIPSES, retrogrades: refineRetrogradeWindows(skyData.retrogrades), ingresses: INGRESSES }, site, 2027);
  return composeAlmanac({
    score: almanacYearScore(natal.utc, true),
    personal: personalYear(scanYearSky(natal, 2027, sky.retrogrades), natal, TABLES, site),
    general: sky.moments,
    days: new Map([[0, january]]),
    unlocked: false,
    zone: READER_ZONE,
    minor,
    locale,
  });
}

/** Every string an edition shows or prints. */
function editionText(edition: AlmanacEdition): string[] {
  return [
    edition.tier.label, edition.tier.summary,
    ...edition.highlights.flatMap((item) => [item.title, item.when]),
    ...edition.allYear.map((item) => item.line),
    ...edition.months.flatMap((month) => [
      month.name,
      ...month.shared.flatMap((line) => [line.when, line.title]),
      ...(month.spread ? [
        month.spread.takeaway, month.spread.reflection, month.spread.lead ?? '', ...month.spread.mechanics,
        ...month.spread.turns.flatMap((turn) => [turn.when, turn.title, turn.line, turn.detail]),
        ...(typeof month.spread.days === 'object' ? [...month.spread.days.focus, ...month.spread.days.reset].flatMap((day) => [day.when, day.verdict ?? '', day.reason]) : []),
      ] : []),
    ]),
  ].filter(Boolean);
}

beforeAll(async () => {
  january = await almanacMonthDays(0, { birth: BIRTH_DETAILS, zone: READER_ZONE, today: TODAY }, clock);
  for (const locale of ALMANAC_LOCALES) editions.set(locale, editionIn(locale));
}, 240_000);

const unfold = (ics: string) => ics.replace(/\r\n /gu, '');
/** An iCalendar text value as it was before escaping. */
const unescape = (value: string) => value.replace(/\\([\\;,nN])/gu, (_, char: string) => (char === 'n' || char === 'N' ? '\n' : char));
const valuesOf = (ics: string, property: string) => [...unfold(ics).matchAll(new RegExp(`^${property}(?:;[^:\r\n]*)?:([^\r\n]*)`, 'gmu'))].map((match) => unescape(match[1]));

describe('the almanac’s languages', () => {
  it('speaks six: English, four translated pages, and German staged with no page', () => {
    expect([...ALMANAC_LOCALES]).toEqual(['en', 'es', 'pt', 'fr', 'it', 'de']);
    expect([...ALMANAC_PAGE_LOCALES]).toEqual(['en', 'es', 'pt', 'fr', 'it']);
    expect([...ALMANAC_STAGED_LOCALES]).toEqual(['de']);
    for (const locale of ALMANAC_LOCALES) {
      expect(almanacWordsLoaded(locale), locale).toBe(true);
      expect(almanacWords(locale).locale, locale).toBe(locale);
    }
    expect(almanacWords()).toBe(ALMANAC_WORDS);
    expect(() => almanacWords('ru' as AlmanacLocale)).toThrow(RangeError);
    expect(ALMANAC_LANGUAGE_TAGS).toEqual({ en: 'en', es: 'es', pt: 'pt-BR', fr: 'fr', it: 'it', de: 'de' });
  });

  it('gives each translated page its own address, and German none', () => {
    expect(almanacPath()).toBe(ALMANAC_PATH);
    expect(almanacPath('en')).toBe('/2027-yearbook/');
    for (const locale of TRANSLATED) {
      expect(almanacPath(locale)).toBe(`/${locale}/2027-yearbook/`);
      expect(almanacUrl(locale)).toBe(`https://zodiacs.org/${locale}/2027-yearbook/`);
      expect(readFileSync(resolve(`src/pages/${locale}/2027-yearbook/index.astro`), 'utf8')).toContain(`<AlmanacPage locale="${locale}" image={OG_YEARBOOK_LOCALES.${locale}.image} imageAlt={OG_YEARBOOK_LOCALES.${locale}.alt} />`);
      const island = readFileSync(resolve(`src/islands/Yearbook2027${locale[0].toUpperCase()}${locale[1]}.tsx`), 'utf8');
      expect(island).toContain(`import '../lib/year-sky/copy-${locale}';`);
      expect(island).toContain(`import '../lib/yearbook/copy-${locale}';`);
      expect(island).toContain("export { default } from './Yearbook2027';");
    }
    // German is words and tests only: no page, no island of its own, and its links fall back to the English page.
    expect(almanacPath('de')).toBe(ALMANAC_PATH);
    expect(almanacSiteLocale('de')).toBe('en');
    expect(existsSync(resolve('src/pages/de/2027-yearbook'))).toBe(false);
    expect(existsSync(resolve('src/islands/Yearbook2027De.tsx'))).toBe(false);
    const template = readFileSync(resolve('src/components/yearbook/AlmanacPage.astro'), 'utf8');
    expect(template).not.toMatch(/import[^;\n]*copy-de|Yearbook2027De/u);
  });

  it('keeps the English page as it was: the one-line page with its own share card, the site’s own share panel and no language named', () => {
    // Every language's page names its own share card, and its headline is the page's own.
    for (const [locale, card] of Object.entries(OG_YEARBOOK_LOCALES)) {
      const words = almanacWords(locale as 'es' | 'pt' | 'fr' | 'it');
      expect(card.titleLines.join(' ')).toBe(words.heroTitle);
      expect(card.alt.startsWith(card.titleLines.join(' '))).toBe(true);
      expect(`${card.line} ${card.alt}`).not.toMatch(/[\u2013\u2014]/u);
    }
    const englishPage = readFileSync(resolve('src/pages/2027-yearbook/index.astro'), 'utf8');
    expect(englishPage).toContain('<AlmanacPage image={OG_EN.yearbook.image} imageAlt={OG_EN.yearbook.alt}>');
    // "Where the dates come from" is written on the English page itself, as it was, in the template's slot.
    expect(englishPage).toContain('<Fragment slot="method-more">');
    expect(englishPage.match(/^    <p>.+<\/p>$/gmu)).toHaveLength(3);
    expect(englishPage).toContain('<p>Sign changes and retrograde stations in the shared sky are NASA JPL Horizons times, the same ones the site’s event pages print.</p>');
    expect(englishPage).toContain('<p>Your own dates, scores and days are worked out on this device by the site’s chart engine, from the planet positions of your chart.</p>');
    const template = readFileSync(resolve('src/components/yearbook/AlmanacPage.astro'), 'utf8');
    expect(template).toContain('image={image} imageAlt={imageAlt}');
    expect(template).toContain('<slot name="method-more">{W.methodMore.map((line) => <p>{line}</p>)}</slot>');
    expect(template).not.toContain('OG_EN');
    // Every language's page is open to search, and its questions carry a heading in its own words.
    expect(template).not.toMatch(/\bnoindex\b/u);
    expect(template).toContain('<Faq items={page.faq} heading={W.faqTitle} />');
    expect(template).toContain('<Yearbook2027 client:load {...island} />');
    const island = readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8');
    expect(island).toContain("{locale === 'en' ? <StoryCardShare {...panel} /> : <CoverShare {...panel} words={W.shareCard!} />}");
    const page = almanacPage(false);
    expect(page.jsonLd[0]).not.toHaveProperty('inLanguage');
    expect(almanacCalendarProdId()).toBe('-//Zodiacs.org//2027 Almanac 1.0//EN');
  });

  it('keeps English’s own copies of the site’s words equal to the site’s', () => {
    const W = ALMANAC_WORDS;
    for (let score = 0; score <= 100; score += 1) {
      const tier = scoreTier(score / 10);
      expect(W.tierLabel[tier.key]).toBe(tier.label);
      expect(W.tierInline[tier.key]).toBe(tier.label.charAt(0).toLowerCase() + tier.label.slice(1));
    }
    expect(W.confidenceNote).toBe(CONTACT_CONFIDENCE_NOTE);
    for (const value of [40, 55, 60, 70, 75]) expect(W.confidence(value)).toBe(readingConfidenceText(value));
    for (const aspect of ['conjunction', 'sextile', 'square', 'trine', 'opposition'] as const) {
      for (const point of ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars'] as const) {
        const lead = { planet: 'Saturn' as const, aspect, point };
        expect(W.driverTitle(lead)).toBe(driverTitle(lead));
      }
    }
    const english = yearSkyWords('en');
    expect(W.unknownTime).toBe(english.unknownTime);
    expect(W.underWay).toBe(english.underWay);
    // The site's share panel says its own words on the English page, so English keeps no copy of them; a translated page's panel reads its language's.
    expect(W.shareCard).toBeNull();
    // English's "where the dates come from" lines are written on its page, where the claims ledger lists them.
    expect(W.methodMore).toEqual([]);
    expect(W.monthNames).toEqual(['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']);
    expect(W.shortDay('2027-01-10')).toBe('Jan 10');
    expect(W.decimal('6.4')).toBe('6.4');
    expect(W.minorRules).toEqual([]);
    expect(W.days).toBeNull();
  });
});

describe.each(NON_ENGLISH)('the almanac’s words in %s', (locale: NonEnglish) => {
  const W = almanacWords(locale);
  const all = () => [...stringsIn(W), ...spoken(W)];

  it('fills English’s shape key for key', () => {
    // English has no phrasebook, no softening rules of its own here and no share panel words: its page uses the site's.
    const skip = ['days', 'minorRules', 'shareCard'];
    expect(shapeOf(W, skip)).toEqual(shapeOf(ALMANAC_WORDS, skip));
    expect(W.faq).toHaveLength(ALMANAC_WORDS.faq.length);
    // Three lines under "where the dates come from", as on the English page.
    expect(W.methodMore).toHaveLength(3);
    expect(W.shareCard).not.toBeNull();
    expect(Object.keys(W.shareCard!)).toEqual(['note', 'make', 'making', 'share', 'save', 'copyLink', 'preparing', 'ready', 'failed', 'shared', 'saved', 'notShared', 'linkShared', 'linkCopied', 'linkIs']);
    expect(W.shareCard!.linkIs('X')).toContain('X');
    // The shared sky's source is named in English only: that sentence is claim wording, listed for the English page (docs/claims/ledger.json).
    for (const text of all()) expect(text, text).not.toMatch(/\b(?:NASA|JPL|Horizons)\b/u);
    for (const list of [W.monthNames, W.monthShort, W.monthInitials]) expect(list).toHaveLength(12);
    expect(new Set(W.monthNames).size).toBe(12);
    // Three method cards, as on the English page, each naming the one page its calculation comes from, in the same order.
    expect(W.methodSteps).toHaveLength(ALMANAC_WORDS.methodSteps.length);
    for (const step of W.methodSteps) expect(Object.keys(step)).toEqual(['title', 'text', 'from']);
    expect(W.methodSteps.map((step) => step.from.filter((part) => typeof part !== 'string').map((part) => (part as { to: string }).to))).toEqual([['year-score'], ['year-sky'], ['good-days']]);
    expect(W.cursorPattern).toContain('{day}');
    expect(W.cursorPattern).toContain('{month}');
    expect(W.days).not.toBeNull();
    expect(W.minorRules.length).toBeGreaterThan(3);
    const plate = plateWords(W, 4, 3);
    expect(plate.titles).toHaveLength(12);
    expect(plate.cursor).toBe(W.cursorPattern);
  });

  it('says nothing in English, uses no dash and leaks no template', () => {
    const spokenEnglish = new Set([...stringsIn(ALMANAC_WORDS), ...spoken(ALMANAC_WORDS)]);
    // What is the same in any language: a number, a file name, an address, a name the site keeps.
    const shared = /^[\d\s.,:%]*$|^[A-Z]$|^x\.ics$|^https:|^Zodiacs\.org|^[ab]$|^\{day\}/u;
    const sameEverywhere = new Set(['year-score', 'year-sky', 'good-days', 'Sam', 'Eclipses', 'Venus', 'Leo', 'Virgo', 'Aries', 'Libra', 'Pluto', 'Saturn', 'Jupiter', 'Uranus', 'Mars', 'Sagittarius', 'Capricorn', 'Cancer', 'Gemini', 'Taurus', 'Pisces', 'Scorpio', 'Aquarius', 'April', 'August', 'September', 'November', 'Mai', 'Juni', 'Juli', 'Nov', 'Sep', 'Jan', 'Apr', 'Aug', 'Mar', 'mar', 'Dez', 'X']);
    // A method card's source line is cut around its link, so its parts keep the spaces at their edges.
    const cut = new Set(W.methodSteps.flatMap((step) => step.from).filter((part): part is string => typeof part === 'string'));
    for (const text of all()) {
      expect(text, text).not.toMatch(DASHES);
      expect(text, text).not.toMatch(/undefined|NaN|\[object|\$\{/u);
      expect(text, text).not.toMatch(/ {2,}/u);
      if (!cut.has(text)) expect(text, text).not.toMatch(/^\s|\s$/u);
      expect(text, text).not.toMatch(ENGLISH_LEFTOVER);
      if (text.length > 3 && !shared.test(text) && !sameEverywhere.has(text)) expect(spokenEnglish.has(text), `still English: ${text}`).toBe(false);
    }
  });

  it('keeps clear of prices, payments and locked months, and of the advice the site never gives', () => {
    for (const text of all()) {
      expect(text, text).not.toMatch(SELLING_ANY);
      expect(text, text).not.toMatch(SELLING[locale]);
      expect(text, text).not.toMatch(SELLING.en);
    }
    if (locale === 'de') {
      for (const text of all()) {
        expect(text, text).not.toMatch(BANNED_DE);
        expect(text, text).not.toMatch(FORMAL_DE);
      }
      return;
    }
    const upstream = yearSkyWords(locale);
    // The forecast line is Your 2027 sky's own sentence, which says what the reading is not; its own tests hold it.
    expect(W.calendarForecast).toBe(upstream.calendarForecast);
    expect(W.confidenceNote).toBe(upstream.confidenceNote);
    expect(W.unknownTime).toBe(upstream.unknownTime);
    expect(W.underWay).toBe(upstream.underWay);
    expect(W.confidence(70)).toBe(upstream.confidence(70));
    for (const text of all()) {
      if (text === W.calendarForecast) continue;
      expect(copyProblems(locale, text), text).toEqual([]);
    }
  });

  it('writes dates, numbers and lists its own way', () => {
    expect(W.decimal('6.4')).toBe('6,4');
    expect(W.dayList(['2027-01-25', '2027-01-06', '2027-01-12'])).toMatch(/^6\b.*12\b.*25\b/u);
    expect(W.dayName('2027-01-12')).toContain('12');
    expect(W.weekdayName('2027-01-12')).toMatch(/^\p{Lu}/u);
    expect(W.shortDay('2027-01-10')).toMatch(/10/u);
    expect(W.monthNames.every((name) => /^\p{Lu}/u.test(name))).toBe(true);
    for (const character of ['focus', 'balanced', 'reset'] as const) {
      expect(W.reflection(null, character)).toMatch(/\?$/u);
      expect(W.characterSentence(W.monthNames[0], character)).toMatch(/^\p{Lu}.*\.$/u);
    }
    expect(W.leadSentence(null)).toBe('');
    expect(W.daysSentence([], [])).toBe('');
    expect(W.confidence(70)).toMatch(/70\s?%/u);
  });

  it('softens romantic wording for a reader under 18 with its own rules', () => {
    for (const [found, instead] of W.minorRules) {
      expect(found.length, found).toBeGreaterThan(3);
      expect(minorGuard(`x ${found} y`, locale), found).not.toContain(found);
      expect(instead, instead).not.toMatch(DASHES);
    }
    // Longer phrases are replaced before the words inside them.
    W.minorRules.forEach(([found], index) => {
      for (const [later] of W.minorRules.slice(index + 1)) expect(found.includes(later) || !later.includes(found), `${later} must come before ${found}`).toBe(true);
    });
    const edition = editionIn(locale, true);
    const softened = editionText(edition).join('\n');
    for (const [found] of W.minorRules) expect(softened.toLowerCase(), found).not.toContain(found.toLowerCase());
    expect(softened).not.toMatch(/\b(?:romance|romantic|attraction|intimacy|sexual)\b/iu);
  });
});

describe.each(TRANSLATED)('the %s edition, composed', (locale: Translated) => {
  const W = almanacWords(locale);

  it('says the whole January in its own language: the cover, the month, its days and turning points', () => {
    const edition = editions.get(locale)!;
    expect(edition.locale).toBe(locale);
    expect(edition.unlocked).toBe(false);
    expect(edition.months.filter((month) => month.open).map((month) => month.name)).toEqual([W.monthNames[0]]);
    expect(edition.months.map((month) => month.name)).toEqual([...W.monthNames]);
    const spread = edition.months[0].spread!;
    expect(typeof spread.days).toBe('object');
    const text = editionText(edition);
    expect(text.length).toBeGreaterThan(40);
    const english = new Set(editionText(editions.get('en')!));
    for (const line of text) {
      expect(line, line).not.toMatch(DASHES);
      expect(line, line).not.toMatch(/undefined|NaN|\[object|\$\{/u);
      expect(line, line).not.toMatch(ENGLISH_LEFTOVER);
      expect(line, line).not.toMatch(SELLING_ANY);
      expect(line, line).not.toMatch(SELLING[locale]);
      // Nothing long enough to be a sentence is the English edition's own line.
      if (line.length > 24) expect(english.has(line), `still English: ${line}`).toBe(false);
    }
    // The same chart and the same days as the English edition, said again.
    const base = editions.get('en')!;
    expect(edition.score).toBe(base.score);
    expect(edition.confidence).toBe(base.confidence);
    const days = spread.days as Exclude<typeof spread.days, string>;
    const baseDays = base.months[0].spread!.days as Exclude<typeof spread.days, string>;
    expect(days.focus.map((day) => day.date)).toEqual(baseDays.focus.map((day) => day.date));
    expect(days.reset.map((day) => day.date)).toEqual(baseDays.reset.map((day) => day.date));
    for (const day of [...days.focus, ...days.reset]) {
      expect(day.reason, day.date).not.toBe(W.days!.fallback.focus);
      expect(day.reason, day.date).not.toBe(W.days!.fallback.reset);
    }
    expect(spread.turns.map((turn) => turn.date)).toEqual(base.months[0].spread!.turns.map((turn) => turn.date));
    expect(spread.takeaway.startsWith(W.monthNames[0])).toBe(true);
  });

  it('writes the cover card and its share line in the same language, with the page’s own address', () => {
    const edition = editions.get(locale)!;
    const cover = { ...edition.signs, score: edition.score, confidence: edition.confidence, paces: [] as number[] };
    expect(yearbookCoverSignsLine(cover as never, locale)).toBe(W.coverSigns(edition.signs));
    expect(yearbookCoverBasis(70, locale)).toBe(W.shareBasis(W.confidence(70)));
    const share = yearbookCoverShareText(cover, locale);
    expect(scoreTier(edition.score).key).toBe(edition.tier.key);
    expect(share).toBe(W.shareText(W.decimal(edition.score.toFixed(1)), W.tierInline[edition.tier.key]));
    expect(share).not.toMatch(ENGLISH_LEFTOVER);
    // The story card drawn on the device says the same in the page's language: the placements beside their discs,
    // the month initials, the score, the tier and the basis. Asked for no language, as the server's pictures do, it is English.
    const model = yearbookCoverCardModel({ ...cover, paces: Array<number>(12).fill(6) } as never, null, locale);
    const settled = [W.coverPlacements.sun, W.coverPlacements.moon, W.coverPlacements.rising].slice(0, model.signs.length);
    expect(model.signs.map((sign) => sign.label)).toEqual(settled);
    expect([model.kicker, model.title, model.scoreLabel, model.outOf]).toEqual([W.kicker, W.shareImageTitle, W.yearScoreLabel, W.outOfTen]);
    expect(model.strip.months.map((month) => month.initial)).toEqual([...W.monthInitials]);
    expect(model.score).toBe(W.decimal(Math.max(0, Math.min(10, edition.score)).toFixed(1)));
    expect(model.tier).toBe(W.tierLabel[edition.tier.key]);
    expect(model.basis).toBe(yearbookCoverBasis(edition.confidence, locale));
    const english = yearbookCoverCardModel({ ...cover, paces: Array<number>(12).fill(6) } as never, null);
    expect(english.signs.map((sign) => sign.label)).toEqual(['Sun', 'Moon', 'Rising'].slice(0, english.signs.length));
    expect(english.tier).toBe(scoreTier(edition.score).label);
    const drawing = readFileSync(resolve('src/lib/yearbook/cover-card.ts'), 'utf8');
    expect(drawing).toContain('W.signName(slug)');
    expect(drawing).toContain('text(ctx, W.coverEclipses,');
    expect(drawing).toContain('text(ctx, W.ribbonKey.mercury,');
    expect(drawing).not.toMatch(/'Eclipses'|'Mercury retrograde'|signBySlug\(slug\)\.name/u);
    // The cover's sign discs on the page: each placement's label and its sign's name, in the page's language.
    const html = renderHtml(h(CoverPlate, { edition, paces: [edition.pace[0]?.score ?? null], dedication: '', marks: { eclipses: [], loops: [] } as never }));
    const discs = [...html.matchAll(/<span class="yb-cover__sign" aria-hidden="true"><img [^>]*><span><small>([^<]*)<\/small>([^<]*)<\/span><\/span>/gu)].map((match) => [match[1], match[2]]);
    const placed = ([['sun', edition.signs.sun], ['moon', edition.signs.moon], ['rising', edition.signs.rising]] as const).filter(([, slug]) => slug);
    expect(placed.length).toBeGreaterThan(0);
    expect(discs).toEqual(placed.map(([key, slug]) => [W.coverPlacements[key], W.signName(slug!)]));
    // A gift or reopen link belongs to the checkout, which speaks English: it never points at a translated page.
    expect(giftCardUrl('Z27G-0000-0000-0000-0000', locale)).toBe(giftCardUrl('Z27G-0000-0000-0000-0000'));
    expect(reopenUrl('Z27S-0000-0000-0000-0000', locale)).toBe(reopenUrl('Z27S-0000-0000-0000-0000'));
  });
});

/** What a drawn page shows or says aloud: its text, and its labels, alt texts, titles and placeholders. */
function shownText(html: string): string[] {
  const decode = (text: string) => text.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/gu, (_, name: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': '’', apos: '’', nbsp: ' ' })[name] ?? ' ');
  const said = [...html.matchAll(/\s(?:aria-label|alt|title|placeholder)="([^"]*)"/gu)].map((match) => match[1]);
  const text = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gu, ' ').split(/<[^>]+>/u);
  return [...said, ...text].map((line) => decode(line).replace(/\s+/gu, ' ').trim()).filter((line) => /\p{L}{2}/u.test(line));
}

describe('the almanac as its page draws it', () => {
  const retrogrades = refineRetrogradeWindows(skyData.retrogrades);
  const sky = (locale: AlmanacLocale) => generalSky({ eclipses: ECLIPSES, retrogrades, ingresses: INGRESSES }, almanacSiteLocale(locale), 2027);
  const marks = { eclipses: eclipseMarks(ECLIPSES), loops: retrogradeLoops(retrogrades) };
  const ignore = () => {};
  const book = (locale: AlmanacLocale) => renderHtml(h(AlmanacBook, {
    edition: editions.get(locale)!, sky: marks, dedication: '', onDedication: ignore, status: '', onCalendar: ignore, onPrint: ignore, origin: 'https://zodiacs.org',
  }));
  const chooser = (locale: AlmanacLocale) => renderHtml(h(Yearbook2027, {
    ...(locale === 'en' ? {} : { locale: locale as Translated }), eclipses: ECLIPSES.filter((eclipse) => eclipse.peak.startsWith('2027')), ingresses: INGRESSES, retrogrades: sky(locale).retrogrades, general: sky(locale).moments,
  }));

  // A view that is not handed its words says English ones: this is what a missing `words` looks like on a page.
  it.each(TRANSLATED)('draws the book and the chooser in %s with no English line left in them', (locale: Translated) => {
    const english = new Set([...shownText(book('en')), ...shownText(chooser('en'))]);
    const shown = [...shownText(book(locale)), ...shownText(chooser(locale))];
    expect(shown.length).toBeGreaterThan(80);
    // Two words or more: a planet or a month can share its name with English, a label or a sentence cannot.
    expect(shown.filter((line) => /\p{L}\s+\p{L}/u.test(line) && english.has(line))).toEqual([]);
    for (const line of shown) {
      expect(line, line).not.toMatch(ENGLISH_LEFTOVER);
      expect(line, line).not.toMatch(SELLING_ANY);
      expect(line, line).not.toMatch(SELLING[locale]);
    }
  });

  it('draws the page’s hero, chapters and method cards from the words, with room for a longer date', () => {
    const template = readFileSync(resolve('src/components/yearbook/AlmanacPage.astro'), 'utf8');
    for (const use of ['{W.methodLede}', 'W.methodSteps.map(', '{W.chapterJanuary}', 'season={W.season(MONTH_SEASON_SIGNS[index])}', '<time datetime={line.date}>{W.shortDay(line.date)}</time>']) expect(template, use).toContain(use);
    const folio = readFileSync(resolve('src/components/yearbook/SpecimenFolio.astro'), 'utf8');
    for (const use of ['{W.specimenFocus}', '{W.specimenReset}', '{W.specimenTurn}', '{W.dayList(focus)}', '{W.dayList(reset)}', '{W.dayName(lead.date)}']) expect(folio, use).toContain(use);
    // The crest is handed its season in the page's language; it reads no words of its own.
    const crest = readFileSync(resolve('src/components/yearbook/ChapterCrest.tsx'), 'utf8');
    expect(crest).not.toMatch(/ALMANAC_WORDS|lib\/yearbook\/copy/u);
    // A language whose short dates run longer than English's ("15 sept.") widens the chapters' date column, a card at a time.
    const css = readFileSync(resolve('src/styles/yearbook.css'), 'utf8');
    expect(css).toContain('.yb-chapter__lines { grid-template-columns: 22px minmax(52px, max-content) minmax(0, 1fr); column-gap: 8px; }');
    expect(css).toContain('.yb-chapter__row:not([data-undated]) { grid-template-columns: subgrid; }');
  });

  it('keeps the site’s French typography: a narrow no-break space before : ; ? ! and inside « »', () => {
    // The house rule for French prose (scripts/lib/french-typography.mjs). It keeps a question mark or a colon
    // from starting a line of its own, on a phone and in the print edition's columns.
    const W = almanacWords('fr');
    // Your 2027 sky's own sentences, which the almanac repeats word for word, are that page's to space.
    const shared = stringsIn(yearSkyWords('fr')).filter((line) => line.length > 24).sort((a, b) => b.length - a.length);
    const own = (line: string) => shared.reduce((rest, sentence) => rest.replaceAll(sentence, ''), line);
    const spread = editions.get('fr')!.months[0].spread!;
    const days = spread.days as Exclude<typeof spread.days, string>;
    const lines = [...stringsIn(W), ...spoken(W), ...[...days.focus, ...days.reset].flatMap((day) => [day.when, day.verdict ?? '', day.reason])].map(own).filter(Boolean);
    expect(lines.length).toBeGreaterThan(400);
    expect(lines.filter((line) => / [:;?!]/u.test(line)).length).toBeGreaterThan(60);
    const problems = lines.flatMap((line) => frenchTypographyProblems(line).map((problem: { rule: string; mark: string }) => `${problem.rule} ${problem.mark} in: ${line}`));
    expect(problems).toEqual([]);
  });

  it('adds nothing to the script files every page of the site shares: no almanac view uses a Preact context', () => {
    // createContext and useContext are not in the site's shared Preact files; one use here would put them on every page.
    const files = [
      ...readdirSync(resolve('src/components/yearbook')).map((name) => `src/components/yearbook/${name}`),
      ...readdirSync(resolve('src/islands')).filter((name) => name.startsWith('Yearbook2027')).map((name) => `src/islands/${name}`),
    ].filter((file) => /\.(?:tsx?|astro)$/u.test(file));
    expect(files.length).toBeGreaterThan(12);
    for (const file of files) expect(readFileSync(resolve(file), 'utf8'), file).not.toMatch(/\b(?:createContext|useContext)\b/u);
  });
});

describe('the calendar file in every language', () => {
  it.each(ALMANAC_LOCALES)('is a well-formed RFC 5545 file in %s: CRLF, folded at 75 octets, its text escaped', (locale) => {
    const edition = editions.get(locale)!;
    const ics = almanacCalendar(edition, { generatedAt: GENERATED, pageUrl: almanacUrl(locale) })!;
    expect(ics).not.toBeNull();
    // Every line ends CRLF and no bare CR or LF is left inside one.
    expect(ics.endsWith('\r\n')).toBe(true);
    const lines = ics.slice(0, -2).split('\r\n');
    for (const line of lines) {
      expect(line, line).not.toMatch(/[\r\n]/u);
      // 75 octets a line, counted in UTF-8, and no character cut in half by a fold.
      expect(Buffer.byteLength(line, 'utf8'), line).toBeLessThanOrEqual(75);
      expect(line, line).not.toMatch(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u);
      expect(Buffer.from(line, 'utf8').toString('utf8')).toBe(line);
    }
    // A continuation line starts with one space; unfolding gives whole properties back.
    const whole = unfold(ics).slice(0, -2).split('\r\n');
    for (const line of whole) expect(line, line).toMatch(/^[A-Z][A-Z0-9-]*(?:;[^:]+)?:/u);
    expect(whole[0]).toBe('BEGIN:VCALENDAR');
    expect(whole.at(-1)).toBe('END:VCALENDAR');
    expect(whole).toContain('VERSION:2.0');
    expect(whole).toContain('CALSCALE:GREGORIAN');
    expect(whole).toContain(`PRODID:${almanacCalendarProdId(locale)}`);
    expect(almanacCalendarProdId(locale)).toBe(`-//Zodiacs.org//2027 Almanac 1.0//${ALMANAC_LANGUAGE_TAGS[locale].toUpperCase()}`);
    // What Apple Calendar, Google Calendar and Outlook each need of an event: an id, a stamp, a start, and an all-day event's end on the next day.
    const events = unfold(ics).split('BEGIN:VEVENT\r\n').slice(1).map((block) => block.slice(0, block.indexOf('END:VEVENT')));
    expect(events.length).toBeGreaterThan(5);
    expect(events).toHaveLength(almanacCalendarEvents(edition, { generatedAt: GENERATED, pageUrl: almanacUrl(locale) }).length);
    const uids = events.map((event) => /^UID:(\S+)/mu.exec(event)![1]);
    expect(new Set(uids).size).toBe(uids.length);
    for (const event of events) {
      expect(event).toMatch(/^DTSTAMP:\d{8}T\d{6}Z\r\n/mu);
      expect(event).toMatch(/^SUMMARY:\S/mu);
      const allDay = /^DTSTART;VALUE=DATE:(\d{8})\r\nDTEND;VALUE=DATE:(\d{8})\r\n/mu.exec(event);
      if (allDay) {
        const next = new Date(Date.UTC(Number(allDay[1].slice(0, 4)), Number(allDay[1].slice(4, 6)) - 1, Number(allDay[1].slice(6, 8)) + 1));
        expect(allDay[2]).toBe(next.toISOString().slice(0, 10).replaceAll('-', ''));
      } else {
        expect(event).toMatch(/^DTSTART:\d{8}T\d{6}Z\r\n/mu);
      }
      // A comma, a semicolon or a line break inside text is escaped, never bare.
      for (const property of ['SUMMARY', 'DESCRIPTION']) {
        for (const [, value] of event.matchAll(new RegExp(`^${property}:([^\r\n]*)`, 'gmu'))) expect(value, value).not.toMatch(/(?<!\\)[,;]/u);
      }
    }
    // A January edition holds January alone, in any language.
    expect(almanacCalendarFilename(edition)).toBe(ALMANAC_PREVIEW_CALENDAR_FILENAME);
    for (const [, date] of unfold(ics).matchAll(/DTSTART(?:;VALUE=DATE)?:(\d{8})/gu)) expect(date.startsWith('202701')).toBe(true);
  });

  it.each(NON_ENGLISH)('names the calendar, its events and their notes in %s, accents intact', (locale: NonEnglish) => {
    const W = almanacWords(locale);
    const edition = editions.get(locale)!;
    const url = almanacUrl(locale);
    const ics = almanacCalendar(edition, { generatedAt: GENERATED, pageUrl: url })!;
    expect(valuesOf(ics, 'X-WR-CALNAME')).toEqual([W.calendarName]);
    const summaries = valuesOf(ics, 'SUMMARY');
    const spread = edition.months[0].spread!;
    expect(summaries).toContain(W.monthEvent(W.monthNames[0], W.decimal(spread.score.toFixed(1))));
    expect(summaries).toContain(W.focusEvent);
    expect(summaries).toContain(W.resetEvent);
    expect(summaries).not.toContain('Focus day');
    expect(summaries).not.toContain('Reset day');
    const descriptions = valuesOf(ics, 'DESCRIPTION');
    // Every event of the almanac's own ends with the reading's confidence, the forecast line and the page's address.
    const own = descriptions.filter((text) => text.includes(W.calendarForecast));
    expect(own.length).toBeGreaterThan(3);
    for (const text of own) {
      expect(text).toContain(`${W.confidence(edition.confidence)}. ${W.calendarForecast}`);
      expect(text.endsWith(W.calendarMore(url))).toBe(true);
    }
    expect(descriptions.join('\n')).toContain(`${W.reflectionTitle}: ${spread.reflection}`);
    // The reminder the day before says the event's own name.
    const alarms = [...unfold(ics).matchAll(/BEGIN:VALARM\r\nACTION:DISPLAY\r\nTRIGGER:-(?:PT15H|P1D)\r\nDESCRIPTION:([^\r\n]*)\r\n/gu)].map((match) => unescape(match[1]));
    expect(alarms).toContain(W.focusEvent);
    expect(alarms).toContain(W.resetEvent);
    // Folding and unfolding give every accented letter back as it was written.
    const days = spread.days as Exclude<typeof spread.days, string>;
    for (const day of [...days.focus, ...days.reset]) expect(descriptions.some((text) => text.includes(day.reason)), day.reason).toBe(true);
    expect(descriptions.some((text) => text.includes(spread.takeaway))).toBe(true);
    // German is staged: its shared sky still arrives in English until Your 2027 sky speaks German (docs/YEARBOOK_2027.md).
    if (locale !== 'de') {
      for (const text of [...summaries, ...descriptions, ...alarms]) {
        for (const line of text.split('\n')) expect(line, line).not.toMatch(ENGLISH_LEFTOVER);
        expect(text, text).not.toMatch(/Reading confidence|Focus day|Reset day|\bpace\b|The dates are computed/u);
      }
    }
  });

  it.each(ALMANAC_LOCALES)('carries no price, no checkout word, no birth detail and no link but its own page in %s', (locale) => {
    const edition = editions.get(locale)!;
    const url = almanacUrl(locale);
    const ics = unfold(almanacCalendar(edition, { generatedAt: GENERATED, pageUrl: url })!);
    expect(ics).not.toMatch(SELLING_ANY);
    expect(ics).not.toMatch(SELLING[locale]);
    if (locale !== 'en') expect(ics).not.toMatch(SELLING.en);
    for (const forbidden of FORBIDDEN) expect(ics, forbidden).not.toContain(forbidden);
    for (const found of ics.matchAll(/https?:\/\/[^\s\\]+/gu)) expect(found[0]).toBe(url);
    const printed = JSON.stringify(edition);
    for (const forbidden of FORBIDDEN) expect(printed, forbidden).not.toContain(forbidden);
    expect(printed).not.toMatch(SELLING_ANY);
  });
});

describe('the checkout switch and the translated pages', () => {
  const pageStrings = (page: ReturnType<typeof almanacPage>) => [
    page.description, page.heroLede, page.chaptersLede, page.cta.label, page.cta.href,
    ...page.chapterTags.filter((tag): tag is string => tag !== null),
    ...page.faq.flatMap(({ q, a }) => [q, a]),
    JSON.stringify(page.jsonLd),
  ];
  const prices = (value: unknown): unknown[] => (Array.isArray(value) ? value.flatMap(prices)
    : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, item]) => (key === 'price' || key === 'offers' || key === 'priceCurrency' ? [item] : prices(item))) : []);

  it('is read for English alone: the checkout speaks no other language', () => {
    expect([...ALMANAC_OFFER_LOCALES]).toEqual(['en']);
    expect(almanacCheckout(true)).toBe(true);
    expect(almanacCheckout(false)).toBe(false);
    for (const locale of NON_ENGLISH) {
      expect(almanacCheckout(true, locale), locale).toBe(false);
      expect(almanacOfferLocale(locale), locale).toBe('en');
    }
    const island = readFileSync(resolve('src/islands/Yearbook2027.tsx'), 'utf8');
    expect(island).toContain('const CHECKOUT_ENABLED = CHECKOUT_BUILT && ALMANAC_OFFER_LOCALES.includes(locale);');
    // The code panel a codes-only build keeps (PUBLIC_YEARBOOK_CODES_ENABLED) follows the same rule.
    expect(island).toContain('const CODES_ENABLED = CODES_BUILT && ALMANAC_OFFER_LOCALES.includes(locale);');
    // Nothing in the island reads either build constant past those two lines, but the printed appendix's lede, which needs the checkout's words.
    expect(island.match(/\bCODES_BUILT\b/gu)).toHaveLength(2);
    expect(island.match(/\bCHECKOUT_BUILT\b/gu)).toHaveLength(3);
    // The checkout's and the code panel's words stay in one English file each; no translated copy of them exists.
    for (const locale of NON_ENGLISH) {
      expect(existsSync(resolve(`src/lib/yearbook/copy-checkout-${locale}.ts`))).toBe(false);
      expect(existsSync(resolve(`src/lib/yearbook/copy-codes-${locale}.ts`))).toBe(false);
    }
  });

  it.each(NON_ENGLISH)('prints the %s page as the January edition in either build: no price, no offer, nothing locked', (locale: NonEnglish) => {
    const W = almanacWords(locale);
    const off = almanacPage(false, locale);
    const on = almanacPage(true, locale);
    expect(on).toEqual(off);
    for (const text of pageStrings(off)) {
      expect(text, text).not.toMatch(SELLING_ANY);
      expect(text, text).not.toMatch(SELLING[locale]);
      expect(text, text).not.toMatch(SELLING.en);
    }
    expect(off.description).toBe(W.pageDescription);
    expect(off.heroLede).toBe(W.heroLede);
    expect(off.cta).toEqual({ href: '#almanac', label: W.heroCta });
    expect(off.chapterTags).toEqual([W.chapterOpen, ...Array(11).fill(null)]);
    expect(off.faq).toEqual([...W.faq, { q: W.confidenceQuestion, a: W.confidenceNote }]);
    const [application, faqPage] = off.jsonLd as [Record<string, unknown>, { mainEntity: { name: string; acceptedAnswer: { text: string } }[] }];
    expect(application).toMatchObject({ '@type': 'WebApplication', name: W.heroTitle, url: almanacUrl(locale), inLanguage: ALMANAC_LANGUAGE_TAGS[locale], isAccessibleForFree: true });
    expect(application).not.toHaveProperty('offers');
    expect(prices(off.jsonLd)).toEqual([]);
    expect(faqPage.mainEntity.map((entry) => entry.name)).toEqual(off.faq.map(({ q }) => q));
  });

  it('answers the forecast question the same way everywhere: timing, never an event', () => {
    for (const locale of NON_ENGLISH) {
      const W = almanacWords(locale);
      const forecast = W.faq.at(-1)!;
      expect(forecast.q, locale).toMatch(/\?$/u);
      expect(forecast.a, locale).toMatch(/^(?:No|Non|Não|Nein)\b/u);
      if (locale !== 'de') expect(forecast.a, locale).not.toMatch(BANNED[locale]);
    }
  });
});

// The built pages, when a build is there (CI builds before it runs the tests).
// scripts/check-dist.mjs reads the English page only, so the four translated
// pages are held here to its rule, and to it whatever the checkout switch
// says: no $12 and no checkout in anything a visitor or a search engine reads,
// structured data included, and no price but the zero one SEO.astro gives
// every free application.
describe.skipIf(!TRANSLATED.every((locale) => existsSync(resolve(`dist/${locale}/2027-yearbook/index.html`))))('the built translated pages', () => {
  const prices = (value: unknown): unknown[] => (Array.isArray(value) ? value.flatMap(prices)
    : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, item]) => (key === 'price' ? [item] : prices(item))) : []);

  it.each(TRANSLATED)('prints /%s/2027-yearbook/ with no price, no checkout and nothing locked, and opens it to search', (locale: Translated) => {
    const W = almanacWords(locale);
    const html = readFileSync(resolve(`dist/${locale}/2027-yearbook/index.html`), 'utf8');
    const jsonLd = [...html.matchAll(/<script\b[^>]*\btype=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/giu)].map((match) => match[1]);
    const readable = html.replace(/<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/giu, ' ');
    expect(jsonLd.length).toBeGreaterThan(0);
    for (const text of [readable, ...jsonLd]) {
      expect([...text.matchAll(/\$\s?12\b|\bcheckout\b/giu)].map(([leak]) => leak)).toEqual([]);
    }
    for (const block of jsonLd) {
      for (const price of prices(JSON.parse(block))) expect(Number(price)).toBe(0);
    }
    // Nothing of the offer is drawn: no code box, no gift card, no locked month.
    expect(readable).not.toMatch(/data-yearbook-(?:unlock|offer|gift|locked)/u);
    expect(readable).not.toMatch(SELLING[locale]);
    // Its own language and address, open to search, and offered beside the English page.
    expect(html).toMatch(new RegExp(`<html[^>]*\\blang="${ALMANAC_LANGUAGE_TAGS[locale]}"`, 'u'));
    expect(html).toContain(`<link rel="canonical" href="${almanacUrl(locale)}"`);
    expect(html).not.toMatch(/<meta name="robots" content="[^"]*noindex/u);
    expect(html).toContain(W.faqTitle);
    expect(html).not.toContain(ALMANAC_WORDS.faqTitle);
    expect(html).toContain(W.heroTitle);
    const english = readFileSync(resolve('dist/2027-yearbook/index.html'), 'utf8');
    for (const page of [html, english]) {
      expect(page).toMatch(new RegExp(`<link rel="alternate" hreflang="${ALMANAC_LANGUAGE_TAGS[locale]}" href="${almanacUrl(locale)}"`, 'iu'));
    }
    expect(existsSync(resolve('dist/de/2027-yearbook/index.html'))).toBe(false);
  });
});

describe('the example January on each translated page', () => {
  const FILE = 'src/lib/yearbook/specimen-locales.json';

  it('is what the composer gives now in each language, byte for byte (UPDATE_YEARBOOK_SPECIMENS=1 rewrites it)', async () => {
    const file = localSpecimensFile(await composeLocalSpecimens(clock));
    if (process.env.UPDATE_YEARBOOK_SPECIMENS === '1') writeFileSync(resolve(FILE), file);
    expect(file, `${FILE} is stale: run UPDATE_YEARBOOK_SPECIMENS=1 npx vitest run src/lib/yearbook/locales.test.ts`).toBe(readFileSync(resolve(FILE), 'utf8'));
  }, 240_000);

  it('holds the English example’s chart and days, said in each language, and names no one', () => {
    const committed = readFileSync(resolve(FILE), 'utf8');
    const specimens = JSON.parse(committed) as LocalSpecimens;
    const english = JSON.parse(readFileSync(resolve('src/data/yearbook-specimen.json'), 'utf8')) as LocalSpecimens['es'];
    expect(Object.keys(specimens)).toEqual([...SPECIMEN_LOCALES]);
    expect([...SPECIMEN_LOCALES]).toEqual([...TRANSLATED]);
    expect(committed).not.toMatch(DASHES);
    for (const locale of SPECIMEN_LOCALES) {
      const W = almanacWords(locale);
      const specimen = specimens[locale];
      expect(specimen.score).toBe(english.score);
      expect(specimen.confidence).toBe(english.confidence);
      expect(specimen.character).toBe(english.character);
      expect(specimen.focus).toEqual(english.focus.map((day) => ({ date: day.date, verdict: day.verdict === null ? null : W.focusCaution })));
      expect(specimen.reset).toEqual(english.reset);
      expect(specimen.turns.map((turn) => [turn.date, turn.body, turn.personal])).toEqual(english.turns.map((turn) => [turn.date, turn.body, turn.personal]));
      expect(specimen.lead).toBe(english.lead);
      expect(specimen.takeaway.startsWith(W.monthNames[0])).toBe(true);
      expect(specimen.takeaway).not.toBe(english.takeaway);
      for (const text of [specimen.signs, specimen.takeaway, ...specimen.turns.flatMap((turn) => [turn.when, turn.title, turn.detail])]) {
        expect(text, text).not.toMatch(ENGLISH_LEFTOVER);
        expect(text, text).not.toMatch(SELLING_ANY);
      }
    }
    const folio = readFileSync(resolve('src/components/yearbook/SpecimenFolio.astro'), 'utf8');
    expect(folio).toContain("locale === 'en' ? specimenData as YearbookSpecimen : (localSpecimens as LocalSpecimens)[locale]");
  });
});
