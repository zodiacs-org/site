import { CONTACT_CONFIDENCE_NOTE, READING_CONFIDENCE_FAQ, READING_CONFIDENCE_NOTE } from '../lib/reading-confidence-note';
import { readFileSync } from 'node:fs';
import { decode as decodeJpeg } from 'jpeg-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseCompatibilityShare, parseOccasionShare, SHARE_SIGNS } from '../lib/share-results';
import {
  handleBirthdayImageRequest,
  handleBirthdayLinkRequest,
  handleBirthdayStoryRequest,
  handleCompatibilityStoryRequest,
  handleHoroscopeStoryRequest,
  handleOccasionStoryRequest,
  handleSkyCalendarStoryRequest,
  handleCompatibilityImageRequest,
  handleCompatibilityLinkRequest,
  handleHoroscopeImageRequest,
  handleHoroscopeLinkRequest,
  handleOccasionImageRequest,
  handleOccasionLinkRequest,
  handleResultShareNodeRequest,
  handleSkyCalendarImageRequest,
  handleSkyCalendarLinkRequest,
  handleChartTwinsImageRequest,
  horoscopeCard,
  horoscopeStory,
  handleChartTwinsLinkRequest,
  CHART_TWINS_PAGE_CARD,
  CHART_TWINS_PAGE_CARD_ALT,
  SHARE_FALLBACK_ART_CARDS,
  handleChartTwinsStoryRequest,
  handleFamousChartImageRequest,
  handleFamousChartLinkRequest,
  handleFamousChartStoryRequest,
  handleMilestoneImageRequest,
  handleMilestoneLinkRequest,
  handleMilestoneStoryRequest,
  handleBigThreeImageRequest,
  handleBigThreeLinkRequest,
  handleBigThreeStoryRequest,
  handleChineseZodiacImageRequest,
  handleChineseZodiacLinkRequest,
  handleChineseZodiacStoryRequest,
  handleInviteImageRequest,
  handleInviteLinkRequest,
  handleInviteStoryRequest,
  handleVedicSignsImageRequest,
  handleVedicSignsLinkRequest,
  handleVedicSignsStoryRequest,
  handleRetrogradeForYouImageRequest,
  handleRetrogradeForYouLinkRequest,
  handleRetrogradeForYouStoryRequest,
  retrogradeForYouArt,
  retrogradeForYouStory,
  retrogradeForYouStoryAddress,
  RESULT_SHARE_ROUTE_KEY,
  RESULT_SHARE_ROUTES,
  handleYourDayImageRequest,
  handleYourDayLinkRequest,
  handleYourDayStoryRequest,
  YEARBOOK_COVER_SHARE_NOTE,
  YEARBOOK_PAGE_CARD,
  almanacSignsLine,
  almanacTierLead,
  handleYearbookCoverImageRequest,
  handleYearbookCoverLinkRequest,
  handleYearbookCoverStoryRequest,
  yearbookCoverCard,
  yearbookCoverStoryCard,
  ALMANAC_STORY_LINES,
  ALMANAC_STORY_PLATE,
  ALMANAC_STORY_SIGNS_CHARS,
  ALMANAC_STORY_STRIP,
  YEARBOOK_COVER_STORY_FILENAME,
  almanacStoryLayout,
  almanacStorySignsLines,
  almanacStoryStrip,
} from './result-preview';
import { PNG } from 'pngjs';
import { render as renderMarkup } from 'preact-render-to-string';
import { TILTED_RING_DOTS, tiltedRingDots } from '../lib/brand-lockup.mjs';
import { plateSkyMarks } from '../lib/yearbook/emblem';
import { YEARBOOK_COVER_SHARE_STORY_PATH, parseYearbookCoverShare, yearbookCoverBasis, yearbookCoverSignsLine } from '../lib/yearbook/share';
import { COVER_LINES, COVER_PLATE, COVER_STRIP, YEARBOOK_COVER_FILENAME, yearbookCoverCardModel } from '../lib/yearbook/cover-card';
import { STORY_LOCKUP, STORY_SAFE } from '../lib/story-card';
import { ALMANAC_WORDS } from '../lib/yearbook/copy';
import { OG_EN } from '../strings/seo.en.mjs';
import {
  bigThreeCardModel,
  vedicSignsCardModel,
  chineseZodiacCardModel,
  inviteCardModel,
  type PublishedMonths,
  type PublishedYears,
  birthdayCardModel,
  chartTwinsCardModel,
  compatibilityCardModel,
  famousBirthdays,
  famousChartCardModel,
  type IndexedPerson,
  milestoneCardModel,
  horoscopeCardModel,
  longDate,
  NEUTRAL_HUE,
  occasionCardModel,
  retrogradeForYouCardModel,
  skyCalendarCardModel,
  skyEvents,
} from './result-preview-model';
import { parseRetrogradeForYouShare, retrogradeForYouCleanQuery } from '../lib/retrograde-for-you/share';
import { requestOrigin } from './chart-preview';
import { parseBigThreeShare, parseBirthdayShare, parseChartTwinsShare, parseChineseZodiacShare, parseFamousChartShare, parseHoroscopeShare, parseInviteShare, parseMilestoneShare, parseSkyCalendarShare } from '../ai-tools/share-links';
import { parseVedicSignsShare, vedicSignsCleanQuery } from '../lib/vedic-signs/share';
import { yourDayCleanQuery } from '../lib/personal-day/share';
import type { HoroscopeWindow } from '../ai-tools/horoscope/window';
import { NATAL_NOTE } from '../ai-tools/features/natal-chart';
import { CHINESE_ZODIAC_NOTE } from '../ai-tools/features/chinese-zodiac';
import { HOROSCOPE_DISCLOSURE } from '../ai-tools/horoscope/reading';
import { CHART_TWINS_ART_CARD, CHART_TWINS_ART_CARD_ALT, artPageCard, artPageCardAlt } from '../lib/og-art-cards.mjs';

const COMPAT = 'as=leo&bs=libra&score=78&attraction=82&communication=71&stability=80&v=strong';
/** The same result as a link made before the assistant tools stopped writing names (0.6.1): it opens, without them. */
const COMPAT_NAMED = 'a=Ana&as=leo&b=Luis&bs=libra&score=78&attraction=82&communication=71&stability=80&v=strong';
const json = <T>(path: string): T => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8')) as T;
const DAYS = json<{ days: Record<string, { sign?: string; cusp?: { a: string; b: string } }> }>('../data/birthdays.json').days;
const SKY_EVENTS = skyEvents({ ...json<any>('../data/sky.json'), eclipses: json<any>('../data/eclipses.json').eclipses });
const WINDOW = json<HoroscopeWindow>('../data/horoscope-window.json');
const TODAY = WINDOW.generatedFor;
const WEEK = WINDOW.editions.find((edition) => edition.anchorDate === TODAY)!.signs.leo.weekly.period;
const OCCASION = 'o=wedding&d=2027-06-12&sun=gemini&moon=libra&score=84&v=excellent';
/** The same date as an older link with the couple's names and the place: it opens, without them. */
const OCCASION_NAMED = 'o=wedding&d=2027-06-12&n=Ana+%26+Luis&p=Florence&sun=gemini&moon=libra&score=84&v=excellent';
const FAMOUS = famousBirthdays(json<{ people: Parameters<typeof famousBirthdays>[0] }>('../ai-tools/features/people-index.json').people);
const PEOPLE = json<{ people: IndexedPerson[] }>('../ai-tools/features/people-index.json').people;
const SATURN = 'k=saturn-return&i=1&a=29';
/** A milestone link made before the pass dates were left out: it still opens, drawn without them. */
const SATURN_OLDER = 'k=saturn-return&i=1&a=29&f=2026-04-23&l=2026-12-31';
const MONTHS = json<PublishedMonths>('../data/horoscope-months.json');
const PROGRAM = json<PublishedYears>('../data/horoscope-program.json');
/** The latest month the committed readings hold, served from its first day. */
const LATEST_MONTH = Object.keys(MONTHS.months).sort().at(-1)!;
const SERVED = new Date(`${LATEST_MONTH}-15T12:00:00Z`);
const nativeFetch = globalThis.fetch;

afterEach(() => {
  vi.stubGlobal('fetch', nativeFetch);
});

function nodeResponse() {
  const headers = new Map<string, string>();
  return {
    statusCode: 0,
    headers,
    body: Buffer.alloc(0) as Buffer,
    setHeader(name: string, value: string) { headers.set(name.toLowerCase(), value); },
    end(body: Buffer) { this.body = body; },
  };
}

describe('share card models', () => {
  it('name the two people by their Sun signs, in their hues, the score, the verdict and the three areas, never a name', () => {
    const model = compatibilityCardModel(parseCompatibilityShare(new URLSearchParams(COMPAT))!);
    expect(model).toMatchObject({
      first: 'Leo', second: 'Libra', score: 78, verdict: 'A strong match',
      people: [{ slug: 'leo', label: 'Leo Sun', hue: '#E0A9B4' }, { slug: 'libra', label: 'Libra Sun', hue: '#D3A9DE' }],
      ring: ['#E0A9B4', '#D3A9DE'],
      areas: [{ label: 'Attraction', value: 82 }, { label: 'Communication', value: 71 }, { label: 'Stability', value: 80 }],
      title: 'Leo and Libra: 78/100',
    });
    // Handed an older link's names, the card is the same.
    expect(compatibilityCardModel(parseCompatibilityShare(new URLSearchParams(COMPAT_NAMED))!)).toEqual(model);
  });

  it('call the two people Person A and Person B when a sign is not known, and draw an unknown sign in the neutral tone', () => {
    const model = compatibilityCardModel(parseCompatibilityShare(new URLSearchParams('bs=pisces&score=41&attraction=55&communication=38&stability=30&v=challenging'))!);
    expect([model.first, model.second]).toEqual(['Person A', 'Person B']);
    expect(model.people[0]).toEqual({ slug: null, label: 'Sun sign on the cusp', hue: NEUTRAL_HUE });
    expect(model.verdict).toBe('A challenging match');
  });

  it('give a date its headline, the day in words and the Sun and Moon, never names or a place', () => {
    const model = occasionCardModel(parseOccasionShare(new URLSearchParams(OCCASION))!);
    expect(model).toMatchObject({
      headline: 'Our wedding', when: 'Saturday, 12 June 2027', score: 84, verdict: 'An excellent day for it',
      signs: [{ label: 'Gemini Sun' }, { label: 'Libra Moon' }],
      title: 'Wedding, 84/100',
    });
    expect(model).not.toHaveProperty('names');
    // Handed an older link's names and place, the card is the same.
    expect(occasionCardModel(parseOccasionShare(new URLSearchParams(OCCASION_NAMED))!)).toEqual(model);
    expect(longDate('1999-08-11')).toBe('Wednesday, 11 August 1999');
  });
});

describe('birthday, sky calendar and horoscope share models', () => {
  const birthday = (query: string) => birthdayCardModel(parseBirthdayShare(new URLSearchParams(query))!, DAYS);

  it('give a birthday its sign, or a cusp date both signs, and refuse a sign the date never has', () => {
    expect(birthday('d=05-03')).toMatchObject({ title: '3 May birthdays', line: 'Taurus Sun', slug: 'may-3', signs: [{ slug: 'taurus' }] });
    expect(birthday('d=05-03')!.about).toBe('People born on 3 May have the Sun in Taurus. Earth, fixed, ruled by Venus. Apr 20 to May 20.');
    expect(birthday('d=04-20')).toMatchObject({ line: 'On the cusp of Aries and Taurus', signs: [{ slug: 'aries' }, { slug: 'taurus' }] });
    expect(birthday('d=04-20&s=taurus')).toMatchObject({ line: 'Taurus Sun', signs: [{ slug: 'taurus' }] });
    expect(birthday('d=02-29')).toMatchObject({ title: '29 February birthdays', line: 'Pisces Sun' });
    expect(birthday('d=05-03&s=leo')).toBeNull();
    expect(birthday('d=04-20&s=leo')).toBeNull();
  });

  it('name the first famous person the site publishes for the date, as its birthday page lists them', () => {
    const famous = (query: string) => {
      const share = parseBirthdayShare(new URLSearchParams(query))!;
      return birthdayCardModel(share, DAYS, FAMOUS.get(`${String(share.month).padStart(2, '0')}-${String(share.day).padStart(2, '0')}`) ?? null)!;
    };
    expect(FAMOUS.get('05-04')).toEqual({ name: 'Audrey Hepburn', slug: 'audrey-hepburn', sun: 'taurus' });
    // Oldest first: Edgar Allan Poe (1809) before Janis Joplin (1943).
    expect(FAMOUS.get('01-19')?.name).toBe('Edgar Allan Poe');
    expect(FAMOUS.has('05-03')).toBe(false);
    expect(famous('d=05-04')).toMatchObject({ line: 'Taurus Sun, like Audrey Hepburn', famous: { slug: 'audrey-hepburn' } });
    expect(famous('d=05-04').about).toBe('People born on 4 May have the Sun in Taurus. Earth, fixed, ruled by Venus. Apr 20 to May 20. Audrey Hepburn was born on this date.');
    // On a cusp, "like" only when the line names the sign they had.
    expect(famous('d=01-19&s=capricorn').line).toBe('Capricorn Sun, like Edgar Allan Poe');
    expect(famous('d=01-19&s=aquarius').line).toBe('Aquarius Sun. Edgar Allan Poe was born on this date');
    expect(famous('d=01-19').line).toBe('On the cusp of Capricorn and Aquarius. Edgar Allan Poe was born on this date');
    expect(famous('d=05-03')).toMatchObject({ line: 'Taurus Sun', famous: null });
  });

  it('find a sky calendar event in the feed’s own data, and nothing that is not in it', () => {
    const sky = (query: string) => skyCalendarCardModel(parseSkyCalendarShare(new URLSearchParams(query))!, SKY_EVENTS);
    expect(sky('k=retrograde&b=mercury&d=2026-10-24')).toEqual({
      title: 'Mercury retrograde', span: 'Sat 24 Oct to Fri 13 Nov', spanLong: 'Saturday 24 October to Friday 13 November', line: 'Mercury retrograde, Sat 24 Oct to Fri 13 Nov.',
    });
    expect(sky('k=full-moon&d=2026-10-26')).toMatchObject({ title: 'Full moon', line: 'Full moon, Mon 26 Oct.' });
    expect(sky('k=retrograde&b=mercury&d=2026-10-25')).toBeNull();
    expect(sky('k=new-moon&d=2026-10-26')).toBeNull();
  });

  it('quote a published horoscope’s own line for the sign, and the sign’s dates once it is gone', () => {
    const horoscope = (query: string) => horoscopeCardModel(parseHoroscopeShare(new URLSearchParams(query))!, WINDOW)!;
    const day = horoscope(`s=leo&d=${TODAY}`);
    const published = WINDOW.editions.find((edition) => edition.anchorDate === TODAY)!.signs.leo.today.passages.map((passage) => passage.text).join(' ');
    expect(day.line).toMatch(/^For Leo, .+[.!?]$/u);
    expect(published).toContain(day.line);
    expect(day.kicker).toMatch(/^Horoscope for [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+$/u);
    expect(day.heading).toBe(`Leo ${day.kicker.charAt(0).toLowerCase()}${day.kicker.slice(1)}`);
    expect(horoscope(`s=leo&d=${TODAY}&f=love`).kicker).toMatch(/^Love horoscope for /u);
    expect(horoscope(`s=leo&w=${WEEK.from}`).kicker).toMatch(/^Horoscope for \d{1,2}(?: [A-Z][a-z]+)? to \d{1,2} [A-Z][a-z]+$/u);
    expect(horoscope('s=leo&d=2026-09-01')).toMatchObject({ kicker: 'Horoscope for Tuesday 1 September', line: 'Jul 23 to Aug 22', passage: null });
    // Nothing is published after the window's latest day or week yet.
    const latest = WINDOW.editions.map((edition) => edition.anchorDate).sort().at(-1)!;
    const after = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
    expect(horoscopeCardModel(parseHoroscopeShare(new URLSearchParams(`s=leo&d=${after(latest, 1)}`))!, WINDOW)).toBeNull();
    // The window can already carry next week's edition (it rolls on Sundays), so step past the latest week, not today's.
    const latestWeek = WINDOW.editions.map((edition) => edition.signs.leo.weekly.period.from).sort().at(-1)!;
    expect(horoscopeCardModel(parseHoroscopeShare(new URLSearchParams(`s=leo&w=${after(latestWeek, 7)}`))!, WINDOW)).toBeNull();
  });
});

describe('confidence labels on the cards that show a forecast or a score', () => {
  it('print the link\'s own value on a compatibility or date card, and nothing on a link made before the label', () => {
    expect(compatibilityCardModel(parseCompatibilityShare(new URLSearchParams(`${COMPAT}&c=70`))!).confidence).toBe('Reading confidence 70%');
    expect(compatibilityCardModel(parseCompatibilityShare(new URLSearchParams(COMPAT))!).confidence).toBeNull();
    expect(occasionCardModel(parseOccasionShare(new URLSearchParams(`${OCCASION}&c=55`))!).confidence).toBe('Reading confidence 55%');
    expect(occasionCardModel(parseOccasionShare(new URLSearchParams(OCCASION))!).confidence).toBeNull();
  });

  it('print a Sun-sign horoscope\'s 40% whenever the card quotes a published reading, and nothing once it is gone', () => {
    expect(horoscopeCardModel(parseHoroscopeShare(new URLSearchParams(`s=leo&d=${TODAY}`))!, WINDOW)!.confidence).toBe('Reading confidence 40%');
    expect(horoscopeCardModel(parseHoroscopeShare(new URLSearchParams('s=leo&d=2026-09-01'))!, WINDOW)!.confidence).toBeNull();
  });

  it('say on a horoscope image and story that the 40% is a Sun-sign reading\'s', () => {
    const model = horoscopeCardModel(parseHoroscopeShare(new URLSearchParams(`s=leo&d=${TODAY}`))!, WINDOW)!;
    for (const card of [horoscopeCard(model, new Map(), []), horoscopeStory(model, new Map(), [])]) {
      expect(JSON.stringify(card)).toContain('Sun-sign reading. Reading confidence 40%');
    }
  });
});

describe('month and year horoscope share models', () => {
  const model = (query: string, now = SERVED) => horoscopeCardModel(parseHoroscopeShare(new URLSearchParams(query))!, WINDOW, { months: MONTHS, years: PROGRAM, now });

  it('quote a published month\'s opening, with the month in the kicker and the reading\'s confidence', () => {
    const month = model(`s=leo&m=${LATEST_MONTH}`)!;
    const paragraphs = MONTHS.months[LATEST_MONTH].leo.paragraphs.join(' ');
    expect(month.kicker).toMatch(/^Horoscope for [A-Z][a-z]+ \d{4}$/u);
    expect(month.heading).toBe(`Leo ${month.kicker.charAt(0).toLowerCase()}${month.kicker.slice(1)}`);
    expect(paragraphs).toContain(month.line);
    expect(month.line.length).toBeLessThanOrEqual(150);
    expect(month.passage).toBe(MONTHS.months[LATEST_MONTH].leo.paragraphs[0]);
    expect(month.confidence).toBe('Reading confidence 40%');
  });

  it('quote a published year, and refuse a month or year the site does not publish, or a month before its first day', () => {
    const year = model('s=aquarius&y=2026')!;
    expect(year).toMatchObject({ kicker: 'Horoscope for 2026', heading: 'Aquarius horoscope for 2026', confidence: 'Reading confidence 40%' });
    expect(model('s=leo&y=2031')).toBeNull();
    expect(model('s=leo&m=2020-01')).toBeNull();
    // A month written ahead is not shown before its first day reaches the earliest clock on Earth.
    expect(model(`s=leo&m=${LATEST_MONTH}`, new Date(Date.parse(`${LATEST_MONTH}-01T00:00:00+14:00`) - 60_000))).toBeNull();
    expect(model(`s=leo&m=${LATEST_MONTH}`, new Date(Date.parse(`${LATEST_MONTH}-01T00:00:00+14:00`)))).not.toBeNull();
    // Every sign's every published month and year has a line of its own to quote.
    for (const sign of Object.keys(MONTHS.months[LATEST_MONTH])) {
      for (const month of Object.keys(MONTHS.months)) expect(model(`s=${sign}&m=${month}`)?.confidence, `${sign} ${month}`).toBe('Reading confidence 40%');
      for (const y of ['2026', '2027']) expect(model(`s=${sign}&y=${y}`)?.confidence, `${sign} ${y}`).toBe('Reading confidence 40%');
    }
  });
});

describe('the Vedic signs share', () => {
  it('shows the sidereal Sun sign with its Western name and the ayanamsa, and nothing else', () => {
    const sun = vedicSignsCardModel(parseVedicSignsShare(new URLSearchParams('s=sagittarius&a=lahiri'))!);
    expect(sun).toMatchObject({
      rows: [{ slug: 'sagittarius', text: 'Dhanu Sun', western: 'Sagittarius' }],
      signs: [{ slug: 'sagittarius', label: 'Dhanu Sun' }],
      title: 'Dhanu Sun', ayanamsa: 'Lahiri (Chitrapaksha) ayanamsa',
      about: 'The Sun sign in the sidereal zodiac, read with the Lahiri (Chitrapaksha) ayanamsa.',
    });
    expect(JSON.stringify(sun)).not.toMatch(/Moon|rising|nakshatra/iu);
    expect(parseVedicSignsShare(new URLSearchParams('s=sagittarius&m=libra&r=leo&n=15&a=lahiri'))).toBeNull();
  });

  it('gets its own page, preview, story and a way back to the page', async () => {
    const page = await (await handleVedicSignsLinkRequest(new Request('https://zodiacs.org/share/vedic-signs/?s=sagittarius&a=lahiri&ref=chatgpt'))).text();
    expect(page).toContain('<h1>Dhanu Sun</h1>');
    expect(page).toContain('<meta property="og:image" content="https://zodiacs.org/api/og/vedic-signs-image?s=sagittarius&amp;a=lahiri">');
    expect(page).toContain('<a class="cta" href="/vedic-signs/">Find your Vedic signs</a>');
    expect(page).toContain('href="/api/og/vedic-signs-story?s=sagittarius&amp;a=lahiri" download="zodiacs-vedic-signs-sagittarius-story.jpg"');
    expect(page.replace(/<style[^]*?<\/style>/u, '')).not.toMatch(/[—–]/u);
    // A key the share does not use is cleared from the address: the browser is sent to the Sun sign's own address.
    for (const query of ['s=leo&a=lahiri&d=1990-08-01', 'a=lahiri&s=leo&m=libra&r=leo&n=15']) {
      const extra = await handleVedicSignsLinkRequest(new Request(`https://zodiacs.org/share/vedic-signs/?${query}`));
      expect(extra.status).toBe(303);
      expect(extra.headers.get('location')).toBe('https://zodiacs.org/share/vedic-signs/?s=leo&a=lahiri');
      expect(await extra.text()).toBe('');
    }
    const plain = await (await handleVedicSignsLinkRequest(new Request('https://zodiacs.org/share/vedic-signs/'))).text();
    expect(plain).toContain('<h1>Your Vedic signs</h1>');
    expect(plain).toContain('<a class="cta" href="/vedic-signs/">Find your Vedic signs</a>');
  });

  describe('clears every key the share does not use from the address, on the deployed entry', () => {
    const SECRETS = ['1990-05-03', '08:30', 'Lisbon', 'Ada', '38.72', 'libra', 'Swati', 'scorpio'];
    const holdsNone = (text: string) => { for (const value of SECRETS) expect(text).not.toContain(value); };
    const deployed = async (route: 'vedic-signs-link' | 'vedic-signs-image' | 'vedic-signs-story', query: Record<string, string | string[]>) => {
      vi.stubEnv('PUBLIC_VEDIC_SIGNS_ENABLED', '1');
      const res = nodeResponse();
      await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: route, ...query } }, res, route);
      return res;
    };
    afterEach(() => { vi.unstubAllEnvs(); });

    it.each([
      [{ s: 'sagittarius', a: 'lahiri', birthDate: '1990-05-03' }, '/share/vedic-signs/?s=sagittarius&a=lahiri'],
      [{ s: 'sagittarius', a: 'lahiri', m: 'libra', r: 'scorpio', n: 'Swati' }, '/share/vedic-signs/?s=sagittarius&a=lahiri'],
      [{ s: 'sagittarius', a: 'lahiri', t: '08:30', city: 'Lisbon', name: 'Ada', lat: '38.72' }, '/share/vedic-signs/?s=sagittarius&a=lahiri'],
      [{ birthDate: '1990-05-03', a: 'lahiri', s: 'sagittarius', ref: 'chatgpt' }, '/share/vedic-signs/?s=sagittarius&a=lahiri&ref=chatgpt'],
      [{ s: 'sagittarius', a: 'lahiri', fbclid: 'IwAR0' }, '/share/vedic-signs/?s=sagittarius&a=lahiri'],
      // A repeated key, or a query that is no share, leaves nothing of the query: the plain page.
      [{ s: ['sagittarius', 'libra'], a: 'lahiri' }, '/share/vedic-signs/'],
      [{ s: 'ophiuchus', a: 'lahiri', d: '1990-05-03' }, '/share/vedic-signs/'],
      [{ birthDate: '1990-05-03' }, '/share/vedic-signs/'],
    ] as const)('sends %j to %s', async (query, location) => {
      const res = await deployed('vedic-signs-link', query as Record<string, string | string[]>);
      expect(res.statusCode).toBe(303);
      expect(res.headers.get('location')).toBe(`https://zodiacs.org${location}`);
      holdsNone(res.headers.get('location')!);
      holdsNone(res.body.toString('utf8'));
    });

    it('opens the card at the clean address, and the plain page with no query', async () => {
      const card = await deployed('vedic-signs-link', { s: 'sagittarius', a: 'lahiri' });
      expect(card.statusCode).toBe(200);
      expect(card.body.toString('utf8')).toContain('<h1>Dhanu Sun</h1>');
      expect((await deployed('vedic-signs-link', { s: 'sagittarius', a: 'lahiri', ref: 'assistant' })).statusCode).toBe(200);
      const plain = await deployed('vedic-signs-link', {});
      expect(plain.statusCode).toBe(200);
      expect(plain.body.toString('utf8')).toContain('<h1>Your Vedic signs</h1>');
    });

    it('leaves the pictures as they were: only their own keys, else refused', async () => {
      expect((await deployed('vedic-signs-image', { s: 'sagittarius', a: 'lahiri', birthDate: '1990-05-03' })).statusCode).toBe(400);
      expect((await deployed('vedic-signs-story', { s: 'sagittarius', a: 'lahiri', fbclid: 'IwAR0' })).statusCode).toBe(400);
    });

    it('builds the clean query from the share keys alone', () => {
      expect(vedicSignsCleanQuery(new URLSearchParams('a=raman&x=1&s=leo'))).toBe('s=leo&a=raman');
      expect(vedicSignsCleanQuery(new URLSearchParams('s=leo&a=lahiri&ref=other'))).toBe('');
      expect(vedicSignsCleanQuery(new URLSearchParams(''))).toBe('');
    });
  });
});

describe('big three, Chinese zodiac and invitation share models', () => {
  it('list the big three, saying when the Moon is undetermined and leaving out a rising sign that is not known', () => {
    expect(bigThreeCardModel(parseBigThreeShare(new URLSearchParams('s=leo&m=aries&r=libra'))!)).toMatchObject({
      rows: [{ slug: 'leo', text: 'Leo Sun' }, { slug: 'aries', text: 'Aries Moon' }, { slug: 'libra', text: 'Libra rising' }],
      title: 'Leo Sun, Aries Moon, Libra rising', about: 'The big three: the Sun sign, the Moon sign and the rising sign.',
    });
    const untimed = bigThreeCardModel(parseBigThreeShare(new URLSearchParams('s=sagittarius'))!);
    expect(untimed.rows).toEqual([{ slug: 'sagittarius', text: 'Sagittarius Sun' }, { slug: null, text: 'Moon sign undetermined' }]);
    expect(untimed.about).toBe('The big three: the Sun sign, the Moon sign and the rising sign. The Moon changed sign on the birth day, so its sign needs the birth time. The rising sign needs the birth time and place.');
    expect(bigThreeCardModel(parseBigThreeShare(new URLSearchParams('s=leo&m=leo'))!).rows.map((row) => row.text)).toEqual(['Leo Sun', 'Leo Moon']);
  });

  it('give the animal its own element and the yin or yang of its years, and never a year', () => {
    const horse = chineseZodiacCardModel(parseChineseZodiacShare(new URLSearchParams('a=horse'))!)!;
    expect(horse).toEqual({ slug: 'horse', name: 'Horse', title: 'The Horse', detail: 'Its element is fire, and Horse years are yang', element: 'fire', yinYang: 'yang', branch: '午',
      association: expect.any(String), context: expect.any(String) });
    expect(chineseZodiacCardModel(parseChineseZodiacShare(new URLSearchParams('a=ox'))!)).toMatchObject({ title: 'The Ox', detail: 'Its element is earth, and Ox years are yin' });
    // The animals' own elements, from their Earthly Branches, in the cycle's order.
    expect(['rat', 'ox', 'tiger', 'rabbit', 'dragon', 'snake', 'horse', 'goat', 'monkey', 'rooster', 'dog', 'pig'].map((animal) => chineseZodiacCardModel({ animal, ref: null })!.element))
      .toEqual(['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water']);
    // An older link's year opens the same card: the year is gone, and nothing on the card is a year's own.
    expect(chineseZodiacCardModel(parseChineseZodiacShare(new URLSearchParams('a=horse&y=1990'))!)).toEqual(horse);
    expect(`${horse.title} ${horse.detail}`).not.toMatch(/\d/u);
  });

  it('name the two Sun signs of an invitation, or the one that is known', () => {
    expect(inviteCardModel(parseInviteShare(new URLSearchParams('s=taurus&p=scorpio'))!)).toMatchObject({ line: 'Taurus and Scorpio. Two birth charts, read together.', front: 'taurus' });
    expect(inviteCardModel(parseInviteShare(new URLSearchParams('p=scorpio'))!)).toMatchObject({ line: 'Scorpio Sun. Two birth charts, read together.', front: null });
  });
});

describe('chart twins, famous chart and milestone share models', () => {
  it('name the first chart twin as the tool does, and count everyone who shares the signs', () => {
    const both = chartTwinsCardModel(parseChartTwinsShare(new URLSearchParams('s=taurus&m=leo'))!, PEOPLE)!;
    expect(both.quote).toBe('Taurus Sun, like Audrey Hepburn');
    expect(both.count).toMatch(/^\d+ famous people share this Sun or Moon$/u);
    expect(both.signs.map((sign) => sign.slug)).toEqual(['taurus', 'leo']);
    const sunOnly = chartTwinsCardModel(parseChartTwinsShare(new URLSearchParams('s=taurus'))!, PEOPLE)!;
    expect(sunOnly.count).toMatch(/^\d+ famous people share this Sun$/u);
    // Someone who shares both signs comes first and is named for both.
    const twin = PEOPLE.find((person) => person.moon.sign)!;
    const pair = chartTwinsCardModel({ sun: twin.sun.sign as never, moon: twin.moon.sign as never, ref: null }, PEOPLE)!;
    expect(pair.quote).toMatch(/^[A-Z][a-z]+ Sun and [A-Z][a-z]+ Moon, like /u);
  });

  it('draw a famous chart from the directory, and nothing for a slug it does not publish', () => {
    const frida = famousChartCardModel(parseFamousChartShare(new URLSearchParams('p=frida-kahlo'))!, PEOPLE)!;
    expect(frida).toMatchObject({ name: 'Frida Kahlo', sunLine: 'Cancer Sun at 13.5°', born: 'Painter, born 6 July 1907' });
    expect(frida.lede).not.toMatch(/[—–·]/u);
    expect(famousChartCardModel({ slug: 'someone-else', ref: null }, PEOPLE)).toBeNull();
  });

  it('name a milestone and its age, with no dates, for a new link and an older one alike', () => {
    const share = parseMilestoneShare(new URLSearchParams(SATURN))!;
    const model = milestoneCardModel(share);
    expect(model).toMatchObject({ title: 'First Saturn return', heading: 'First Saturn return, at 29', line: 'Saturn comes back to its place at birth' });
    expect(milestoneCardModel(parseMilestoneShare(new URLSearchParams(SATURN_OLDER))!)).toEqual(model);
    expect(JSON.stringify(model)).not.toMatch(/2026|April|December/u);
    expect(milestoneCardModel(parseMilestoneShare(new URLSearchParams('k=uranus-opposition&i=1&a=42&f=2027-03-02&l=2027-03-02'))!)).toMatchObject({ title: 'Uranus opposition', line: 'Uranus stands opposite its place at birth' });
  });
});

describe('share link pages', () => {
  it('show the card, a line about it and the way to check your own, with the preview image', async () => {
    const response = await handleCompatibilityLinkRequest(new Request(`https://zodiacs.org/share/compatibility/?${COMPAT}&ref=chatgpt`));
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store, max-age=0');
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
    expect(response.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(html).not.toContain('<script');
    const image = `https://zodiacs.org/api/og/compatibility-image?${COMPAT.replaceAll('&', '&amp;')}`;
    expect(html).toContain(`<meta property="og:image" content="${image}">`);
    expect(html).toContain(`<meta name="twitter:image" content="${image}">`);
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image">');
    expect(html).toContain('<meta property="og:image:type" content="image/jpeg">');
    expect(html).toContain(`<img class="card" src="${image}"`);
    expect(html).toContain('<a class="cta" href="/compatibility/">Check your own compatibility</a>');
    expect(html).toContain('<title>Leo and Libra: 78/100 on Zodiacs</title>');
    expect(html).not.toMatch(/ref=chatgpt[^"]*"[^>]*og:image|image\?[^"]*ref=/u);
    // The same result as a 1080×1920 picture, to save and post as a story.
    expect(html).toContain(`<p class="story"><a href="/api/og/compatibility-story?${COMPAT.replaceAll('&', '&amp;')}" download="zodiacs-compatibility-story.jpg">Save the picture for your story</a></p>`);
  });

  it('offer a date its own way to rate yours', async () => {
    const response = await handleOccasionLinkRequest(new Request(`https://zodiacs.org/share/occasion/?${OCCASION}`));
    const html = await response.text();
    expect(html).toContain(`content="https://zodiacs.org/api/og/occasion-image?${OCCASION.replaceAll('&', '&amp;')}"`);
    expect(html).toContain('<a class="cta" href="/occasions/">Rate your own date</a>');
    expect(html).toContain('<h1>Our wedding</h1>');
    expect(html).toContain('download="zodiacs-wedding-story.jpg"');
  });

  it('answer an older link with names and a place with a 303 to the same address without them', async () => {
    const names = /Ana|Luis|Florence|[?&](?:a|b|n|p)=/u;
    const cases = [
      [handleCompatibilityLinkRequest, '/share/compatibility/', COMPAT_NAMED, COMPAT],
      [handleOccasionLinkRequest, '/share/occasion/', OCCASION_NAMED, OCCASION],
      [handleCompatibilityImageRequest, '/api/og/compatibility-image', COMPAT_NAMED, COMPAT],
      [handleCompatibilityStoryRequest, '/api/og/compatibility-story', COMPAT_NAMED, COMPAT],
      [handleOccasionImageRequest, '/api/og/occasion-image', OCCASION_NAMED, OCCASION],
      [handleOccasionStoryRequest, '/api/og/occasion-story', OCCASION_NAMED, OCCASION],
    ] as const;
    for (const [handle, path, named, plain] of cases) {
      const response = await handle(new Request(`https://zodiacs.org${path}?${named}&ref=chatgpt`));
      expect(response.status, path).toBe(303);
      expect(response.headers.get('cache-control'), path).toBe('no-store, max-age=0');
      const location = response.headers.get('location')!;
      expect(location, path).toBe(`https://zodiacs.org${path}?${plain}&ref=chatgpt`);
      expect(location, path).not.toMatch(names);
      expect(await response.text(), path).toBe('');
    }
  });

  it('send a birthday, a baby or a coming of age date link away, keeping a birthday’s month and day only', async () => {
    const birthday = await handleOccasionLinkRequest(new Request('https://zodiacs.org/share/occasion/?o=birthday&d=1987-03-14&n=Qwertina&p=Zzyzx&sun=pisces&moon=leo&score=70&v=good'));
    expect(birthday.status).toBe(303);
    expect(birthday.headers.get('location')).toBe('https://zodiacs.org/share/birthday/?d=03-14');
    for (const occasion of ['baby', 'coming-of-age']) {
      const response = await handleOccasionLinkRequest(new Request(`https://zodiacs.org/share/occasion/?o=${occasion}&d=2008-03-14&sun=pisces&moon=leo&score=70&v=good`));
      expect(response.status, occasion).toBe(303);
      expect(response.headers.get('location'), occasion).toBe('https://zodiacs.org/share/occasion/');
    }
    for (const handle of [handleOccasionImageRequest, handleOccasionStoryRequest]) {
      for (const occasion of ['birthday', 'baby', 'coming-of-age']) {
        const response = await handle(new Request(`https://zodiacs.org/api/og/occasion-image?o=${occasion}&d=1987-03-14&sun=pisces&moon=leo&score=70&v=good`));
        expect(response.status, occasion).toBe(303);
        expect(response.headers.get('location'), occasion).toBe('https://zodiacs.org/assets/og/v2/share.png');
      }
    }
  });

  it('send a birth occasion away when its keys are repeated or joined by others', async () => {
    const page = await handleOccasionLinkRequest(new Request('https://zodiacs.org/share/occasion/?o=birthday&d=1987-03-14&ref=chatgpt&ref=assistant&sun=pisces&moon=leo&score=70&v=good'));
    expect(page.status).toBe(303);
    expect(page.headers.get('location')).toBe('https://zodiacs.org/share/birthday/?d=03-14');
    const hidden = await handleOccasionLinkRequest(new Request('https://zodiacs.org/share/occasion/?o=wedding&o=birthday&d=1987-03-14&sun=pisces&moon=leo&score=70&v=good'));
    expect(hidden.status).toBe(303);
    expect(hidden.headers.get('location')).toBe('https://zodiacs.org/share/birthday/?d=03-14');
    for (const handle of [handleOccasionImageRequest, handleOccasionStoryRequest]) {
      const response = await handle(new Request('https://zodiacs.org/api/og/occasion-image?o=baby&o=baby&d=2008-03-14&fbclid=IwAR0&sun=pisces&moon=leo&score=70&v=good'));
      expect(response.status).toBe(303);
      expect(response.headers.get('location')).toBe('https://zodiacs.org/assets/og/v2/share.png');
    }
    const names = await handleOccasionLinkRequest(new Request(`https://zodiacs.org/share/occasion/?${OCCASION}&n=Qwertina&n=Zolvar`));
    expect(names.status).toBe(303);
    expect(names.headers.get('location')).toBe(`https://zodiacs.org/share/occasion/?${OCCASION}`);
    const year = await handleChineseZodiacLinkRequest(new Request('https://zodiacs.org/share/chinese-zodiac/?a=horse&y=1990&y=2002'));
    expect(year.status).toBe(303);
    expect(year.headers.get('location')).toBe('https://zodiacs.org/share/chinese-zodiac/?a=horse');
  });

  it('send a milestone’s pass days and a Chinese zodiac year away with a 303', async () => {
    const cases = [
      [handleMilestoneLinkRequest, '/share/milestone/', SATURN_OLDER, SATURN],
      [handleMilestoneImageRequest, '/api/og/milestone-image', SATURN_OLDER, SATURN],
      [handleMilestoneStoryRequest, '/api/og/milestone-story', SATURN_OLDER, SATURN],
      [handleChineseZodiacLinkRequest, '/share/chinese-zodiac/', 'a=horse&y=1990', 'a=horse'],
      [handleChineseZodiacImageRequest, '/api/og/chinese-zodiac-image', 'a=horse&y=1990', 'a=horse'],
      [handleChineseZodiacStoryRequest, '/api/og/chinese-zodiac-story', 'a=horse&y=1990', 'a=horse'],
    ] as const;
    for (const [handle, path, older, plain] of cases) {
      const response = await handle(new Request(`https://zodiacs.org${path}?${older}`));
      expect(response.status, path).toBe(303);
      expect(response.headers.get('location'), path).toBe(`https://zodiacs.org${path}?${plain}`);
    }
  });

  it('open the plain page, with the site’s own card, for a query that is not a share', async () => {
    const response = await handleCompatibilityLinkRequest(new Request('https://zodiacs.org/share/compatibility/?as=%3Cscript%3E&score=78'));
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('content="https://zodiacs.org/assets/og/v8/tool/compatibility.jpg"');
    expect(html).toContain('<meta property="og:image:type" content="image/jpeg">');
    expect(html).not.toContain('script%3E');
    expect(html).not.toContain('<script');
    const occasion = await (await handleOccasionLinkRequest(new Request('https://zodiacs.org/share/occasion/?o=wedding&d=2027-06-12&lat=1'))).text();
    expect(occasion).toContain('content="https://zodiacs.org/assets/og/v2/share.png"');
    expect(html).not.toContain('class="story"');
  });

  it('give a birthday, the sky calendar and a horoscope their own page, preview and way to try it', async () => {
    const birthday = await (await handleBirthdayLinkRequest(new Request('https://zodiacs.org/share/birthday/?d=05-03&ref=chatgpt'))).text();
    expect(birthday).toContain('<title>3 May birthdays: Taurus Sun on Zodiacs</title>');
    expect(birthday).toContain('<meta property="og:image" content="https://zodiacs.org/api/og/birthday-image?d=05-03">');
    expect(birthday).toContain('<meta property="og:image:type" content="image/jpeg">');
    expect(birthday).toContain('<a class="cta" href="/birthday/">Find your own birthday</a>');
    // The brand lockup, as in the nav: the tilted mark and ZODIACS · ORG, named Zodiacs.org.
    expect(birthday).toMatch(/<a class="brand" href="\/" aria-label="Zodiacs\.org"><svg viewBox="-2 4 28 16"[^>]*>(?:<circle [^>]+\/>){12}<\/svg><span class="brand-name" aria-hidden="true">Zodiacs<span class="brand-sep">·<\/span><span class="brand-tld">org<\/span><\/span><\/a>/u);
    expect(birthday).not.toContain('class="more"');
    expect(birthday).toContain('<a href="/api/og/birthday-story?d=05-03" download="zodiacs-may-3-birthday-story.jpg">Save the picture for your story</a>');
    // A date with a famous birthday names them, and links their chart.
    const famous = await (await handleBirthdayLinkRequest(new Request('https://zodiacs.org/share/birthday/?d=05-04'))).text();
    expect(famous).toContain('<title>4 May birthdays: Taurus Sun, like Audrey Hepburn on Zodiacs</title>');
    expect(famous).toContain('Audrey Hepburn was born on this date.');
    expect(famous).toContain('<a class="more" href="/people/audrey-hepburn/">Audrey Hepburn’s chart</a>');
    const sky = await (await handleSkyCalendarLinkRequest(new Request('https://zodiacs.org/share/sky-calendar/?k=retrograde&b=mercury&d=2026-10-24'))).text();
    expect(sky).toContain('content="https://zodiacs.org/api/og/sky-calendar-image?k=retrograde&amp;b=mercury&amp;d=2026-10-24"');
    expect(sky).toContain('Mercury retrograde: Saturday 24 October to Friday 13 November.');
    expect(sky).toContain('<a class="cta" href="/sky-calendar/">Add it to your calendar</a>');
    expect(sky).toContain('href="/api/og/sky-calendar-story?k=retrograde&amp;b=mercury&amp;d=2026-10-24" download="zodiacs-sky-calendar-story.jpg"');
    const horoscope = await (await handleHoroscopeLinkRequest(new Request(`https://zodiacs.org/share/horoscope/?s=leo&d=${TODAY}`))).text();
    expect(horoscope).toContain(`content="https://zodiacs.org/api/og/horoscope-image?s=leo&amp;d=${TODAY}"`);
    expect(horoscope).toMatch(/<h1>Leo horoscope for [A-Z][a-z]+day \d{1,2} [A-Z][a-z]+<\/h1>/u);
    // A shared day lands the friend on the card they were sent, then on their own sign (Send today's card).
    expect(horoscope).not.toContain('<a class="cta"');
    expect(horoscope).toContain('<span class="sent-name">Leo</span><span class="sent-to">Sent to you</span>');
    expect(horoscope).toContain('<h2 id="yours">And yours?</h2><p>Tap your sign for today’s three cards. No birth date needed.</p>');
    expect([...horoscope.matchAll(/<a href="\/today\/\?sun=([a-z]+)">/gu)].map((match) => match[1])).toEqual([...SHARE_SIGNS]);
    expect(horoscope).toContain(`href="/api/og/horoscope-story?s=leo&amp;d=${TODAY}" download="zodiacs-leo-horoscope-story.jpg"`);
    expect(horoscope).not.toMatch(/[—–]/u);
    // A link that does not match the site's data opens the plain page.
    expect(await (await handleBirthdayLinkRequest(new Request('https://zodiacs.org/share/birthday/?d=05-03&s=leo'))).text()).toContain('content="https://zodiacs.org/assets/og/v8/tool/birthday-20261128.jpg"');
    expect(await (await handleSkyCalendarLinkRequest(new Request('https://zodiacs.org/share/sky-calendar/?k=full-moon&d=2026-10-27'))).text()).toContain('content="https://zodiacs.org/assets/og/v8/tool/sky-calendar-20261128.jpg"');
    expect(await (await handleHoroscopeLinkRequest(new Request('https://zodiacs.org/share/horoscope/?s=leo&text=Win'))).text()).toContain('content="https://zodiacs.org/assets/og/v8/tool/horoscopes.jpg"');
    expect(await (await handleHoroscopeLinkRequest(new Request('https://zodiacs.org/share/horoscope/?s=leo&d=2199-01-01'))).text()).toContain('content="https://zodiacs.org/assets/og/v8/tool/horoscopes.jpg"');
    // A reading that has left the window keeps its sign and day.
    const gone = await (await handleHoroscopeLinkRequest(new Request('https://zodiacs.org/share/horoscope/?s=leo&d=2026-09-01'))).text();
    expect(gone).toContain('<h1>Leo horoscope for Tuesday 1 September</h1>');
    expect(gone).toContain('content="Leo, Jul 23 to Aug 22. Zodiacs writes a horoscope for each Sun sign every day."');
  });

  it('give chart twins, a famous chart and a milestone their own page, preview, story and way to try it', async () => {
    const twins = await (await handleChartTwinsLinkRequest(new Request('https://zodiacs.org/share/chart-twins/?s=taurus&m=leo&ref=chatgpt'))).text();
    expect(twins).toContain('<h1>Taurus Sun, like Audrey Hepburn</h1>');
    expect(twins).toContain('<meta property="og:image" content="https://zodiacs.org/api/og/chart-twins-image?s=taurus&amp;m=leo">');
    expect(twins).toContain('<a class="cta" href="/chart-twins/">Find your chart twins</a>');
    expect(twins).toContain('<a class="more" href="/people/audrey-hepburn/">Audrey Hepburn’s chart</a>');
    expect(twins).toContain('href="/api/og/chart-twins-story?s=taurus&amp;m=leo" download="zodiacs-chart-twins-taurus-story.jpg"');
    const famous = await (await handleFamousChartLinkRequest(new Request('https://zodiacs.org/share/famous-chart/?p=frida-kahlo'))).text();
    expect(famous).toContain('<title>Frida Kahlo’s birth chart on Zodiacs</title>');
    expect(famous).toContain('content="https://zodiacs.org/api/og/famous-chart-image?p=frida-kahlo"');
    expect(famous).toContain('<a class="cta" href="/people/frida-kahlo/">Open Frida Kahlo’s chart</a>');
    expect(famous).toContain('a reference instant, not a birth time.');
    const milestone = await (await handleMilestoneLinkRequest(new Request(`https://zodiacs.org/share/milestone/?${SATURN}`))).text();
    expect(milestone).toContain('<h1>First Saturn return, at 29</h1>');
    expect(milestone).toContain('Saturn comes back to its place at birth.');
    expect(milestone).toContain('<a class="cta" href="/occasions/milestones/">Find your own milestones</a>');
    expect(milestone).toContain(`content="https://zodiacs.org/api/og/milestone-image?${SATURN.replaceAll('&', '&amp;')}"`);
    // An older link is sent to the same address without its dates, which then opens this page.
    const olderResponse = await handleMilestoneLinkRequest(new Request(`https://zodiacs.org/share/milestone/?${SATURN_OLDER}`));
    expect(olderResponse.status).toBe(303);
    expect(olderResponse.headers.get('location')).toBe(`https://zodiacs.org/share/milestone/?${SATURN}`);
    const older = await (await handleMilestoneLinkRequest(new Request(olderResponse.headers.get('location')!))).text();
    expect(older).toBe(milestone);
    for (const page of [milestone, older]) expect(page).not.toMatch(/2026-04-23|2026-12-31|23 April|31 December|[?;]f=|[?;]l=/u);
    for (const page of [twins, famous, milestone]) expect(page.replace(/<style[^]*?<\/style>/u, '')).not.toMatch(/[—–]/u);
    // A bare address opens the directory; a named person absent from the directory is not a share.
    expect(await (await handleFamousChartLinkRequest(new Request('https://zodiacs.org/share/famous-chart/'))).text()).toContain('<h1>Famous birth charts</h1>');
    expect((await handleFamousChartLinkRequest(new Request('https://zodiacs.org/share/famous-chart/?p=someone-else'))).status).toBe(404);
    // A link that is not a share opens on its page's art card (2026-11-27), written in the module and held equal here.
    for (const [key, card] of Object.entries(SHARE_FALLBACK_ART_CARDS)) {
      expect(card.path, key).toBe(artPageCard(key));
      expect(card.alt, key).toBe(artPageCardAlt(key));
    }
    expect(Object.keys(SHARE_FALLBACK_ART_CARDS)).toEqual(['birthday', 'sky-calendar', 'saturn-return', 'big-three', 'compatibility-invite', 'transits', 'compatibility', 'horoscopes', 'retrogrades']);
    const yourDay = await (await handleYourDayLinkRequest(new Request('https://zodiacs.org/share/your-day/'))).text();
    expect(yourDay).toContain('content="https://zodiacs.org/assets/og/v8/tool/transits-20261128.jpg"');
    expect(yourDay).toContain('<meta property="og:image:type" content="image/jpeg">');
    // A link that is not a share opens on the chart twins page's art card (2026-11-26).
    expect(CHART_TWINS_PAGE_CARD).toBe(CHART_TWINS_ART_CARD);
    expect(CHART_TWINS_PAGE_CARD_ALT).toBe(CHART_TWINS_ART_CARD_ALT);
    const twinsDefault = await (await handleChartTwinsLinkRequest(new Request('https://zodiacs.org/share/chart-twins/?s=taurus&d=1990-05-03'))).text();
    expect(twinsDefault).toContain(`<meta property="og:image" content="https://zodiacs.org${CHART_TWINS_ART_CARD}">`);
    expect(twinsDefault).toContain('<meta property="og:image:type" content="image/jpeg">');
    expect(twinsDefault).toContain(`<meta property="og:image:alt" content="${CHART_TWINS_ART_CARD_ALT}">`);
    expect(twinsDefault).not.toContain('/assets/og/v2/tool/chart-twins.png');
    expect(await (await handleMilestoneLinkRequest(new Request('https://zodiacs.org/share/milestone/?k=saturn-return&i=1&a=12'))).text()).toContain('content="https://zodiacs.org/assets/og/v8/tool/saturn-return-20261128.jpg"');
    expect((await handleMilestoneLinkRequest(new Request('https://zodiacs.org/share/milestone/?k=saturn-return&i=1&a=12&f=2026-04-23&l=2026-12-31'))).headers.get('location'))
      .toBe('https://zodiacs.org/share/milestone/?k=saturn-return&i=1&a=12');
  });

  it('give the big three, the Chinese zodiac and an invitation their own page, preview, story and way to try it', async () => {
    const big = await (await handleBigThreeLinkRequest(new Request('https://zodiacs.org/share/big-three/?s=leo&m=aries&r=libra&ref=chatgpt'))).text();
    expect(big).toContain('<h1>Leo Sun, Aries Moon, Libra rising</h1>');
    expect(big).toContain('<meta property="og:image" content="https://zodiacs.org/api/og/big-three-image?s=leo&amp;m=aries&amp;r=libra">');
    expect(big).toContain('<a class="cta" href="/big-three/">Find your big three</a>');
    expect(big).toContain('<a class="more" href="/birth-chart/">Open the birth chart page</a>');
    expect(big).toContain('href="/api/og/big-three-story?s=leo&amp;m=aries&amp;r=libra" download="zodiacs-big-three-leo-story.jpg"');
    expect(big).toContain(NATAL_NOTE);
    const untimed = await (await handleBigThreeLinkRequest(new Request('https://zodiacs.org/share/big-three/?s=sagittarius'))).text();
    expect(untimed).toContain('<h1>Sagittarius Sun, Moon sign undetermined</h1>');
    const chinese = await (await handleChineseZodiacLinkRequest(new Request('https://zodiacs.org/share/chinese-zodiac/?a=horse'))).text();
    expect(chinese).toContain('<title>The Horse: the Chinese zodiac on Zodiacs</title>');
    expect(chinese).toContain('content="https://zodiacs.org/api/og/chinese-zodiac-image?a=horse"');
    expect(chinese).toContain('Its element is fire, and Horse years are yang. Fire is the Horse’s own element, from its Earthly Branch 午, whatever the year.');
    expect(chinese).toContain('<a class="cta" href="/learn/chinese-zodiac/horse/">Read about the Horse</a>');
    expect(chinese).toContain('<a class="more" href="/learn/chinese-zodiac/">All twelve animals</a>');
    expect(chinese).toContain(CHINESE_ZODIAC_NOTE);
    // An older link with its year is sent to the address without it, which opens drawn and linked without it.
    const animalResponse = await handleChineseZodiacLinkRequest(new Request('https://zodiacs.org/share/chinese-zodiac/?a=snake&y=1989'));
    expect(animalResponse.status).toBe(303);
    expect(animalResponse.headers.get('location')).toBe('https://zodiacs.org/share/chinese-zodiac/?a=snake');
    const animal = await (await handleChineseZodiacLinkRequest(new Request(animalResponse.headers.get('location')!))).text();
    expect(animal).toContain('<h1>The Snake</h1>');
    expect(animal).toContain('Its element is fire, and Snake years are yin.');
    expect(animal).toContain('content="https://zodiacs.org/api/og/chinese-zodiac-image?a=snake"');
    expect(animal).toContain('href="/api/og/chinese-zodiac-story?a=snake"');
    expect(animal.replace(/<style[^]*?<\/style>/u, '')).not.toMatch(/\b(?:18|19|20|21)\d\d\b/u);
    const invite = await (await handleInviteLinkRequest(new Request('https://zodiacs.org/share/invite/?s=taurus&p=scorpio&ref=chatgpt'))).text();
    expect(invite).toContain('<h1>Compare our charts</h1>');
    expect(invite).toContain('content="https://zodiacs.org/api/og/invite-image?s=taurus&amp;p=scorpio"');
    expect(invite).toContain('<a class="cta" href="/compatibility/invite/">Make an invite link</a>');
    expect(invite).toContain('<a class="more" href="/compatibility/">Compare two charts now</a>');
    expect(invite).toContain('Taurus and Scorpio. Two birth charts, read together.');
    const day = await (await handleYourDayLinkRequest(new Request('https://zodiacs.org/share/your-day/?day=2026-11-09&s=taurus&ref=chatgpt'))).text();
    expect(day).toContain('<h1>My day, 9 November 2026: Taurus Sun</h1>');
    expect(day).toContain('content="https://zodiacs.org/api/og/your-day-image?day=2026-11-09&amp;s=taurus"');
    expect(day).toContain('href="/api/og/your-day-story?day=2026-11-09&amp;s=taurus" download="zodiacs-your-day-2026-11-09-story.jpg"');
    expect(day).toContain('<a class="cta" href="/your-day/">Read your day</a>');
    expect(day).toContain('The day’s transits for this Taurus Sun chart, ranked by strength.');
    expect(day).toContain('If you give a birth time, the reading shows the local time for contacts that become exact that day.');
    expect(day).not.toMatch(/way of loving|romance|attraction/u);
    // A link that carries a key the share does not use is sent to the day's own address; one that is no share
    // opens the plain page.
    const extraDay = await handleYourDayLinkRequest(new Request('https://zodiacs.org/share/your-day/?day=2026-11-09&s=taurus&t=08:30'));
    expect(extraDay.status).toBe(303);
    expect(extraDay.headers.get('location')).toBe('https://zodiacs.org/share/your-day/?day=2026-11-09&s=taurus');
    expect(await extraDay.text()).toBe('');
    const plainDay = await (await handleYourDayLinkRequest(new Request('https://zodiacs.org/share/your-day/'))).text();
    expect(plainDay).toContain('<h1>Read your day</h1>');
    expect(plainDay).not.toContain('08:30');
    for (const page of [big, untimed, chinese, animal, invite, day, plainDay]) expect(page.replace(/<style[^]*?<\/style>/u, '')).not.toMatch(/[\u2014\u2013]/u);
    // A bare address or a query that is not a share opens the plain page, with the site's own card.
    expect(await (await handleBigThreeLinkRequest(new Request('https://zodiacs.org/share/big-three/?s=leo&d=1990-08-01'))).text()).toContain('content="https://zodiacs.org/assets/og/v8/tool/big-three-20261128.jpg"');
    expect(await (await handleChineseZodiacLinkRequest(new Request('https://zodiacs.org/share/chinese-zodiac/?a=dragonfly'))).text()).toContain('<h1>The Chinese zodiac</h1>');
    const bare = await (await handleInviteLinkRequest(new Request('https://zodiacs.org/share/invite/'))).text();
    expect(bare).toContain('content="https://zodiacs.org/assets/og/v8/tool/compatibility-invite-20261128.jpg"');
    expect(bare).toContain('<a class="cta" href="/compatibility/invite/">Make an invite link</a>');
  });

  it('give a month\'s and a year\'s horoscope the horoscope page, with the reading, its confidence and the period\'s own page', async () => {
    vi.useFakeTimers({ now: SERVED, toFake: ['Date'] });
    try {
      const month = await (await handleHoroscopeLinkRequest(new Request(`https://zodiacs.org/share/horoscope/?s=leo&m=${LATEST_MONTH}&ref=chatgpt`))).text();
      expect(month).toMatch(/<h1>Leo horoscope for [A-Z][a-z]+ \d{4}<\/h1>/u);
      expect(month).toContain(`content="https://zodiacs.org/api/og/horoscope-image?s=leo&amp;m=${LATEST_MONTH}"`);
      expect(month).toContain('Reading confidence 40%.');
      expect(month).toContain('<a class="more" href="/horoscopes/leo/monthly/">Leo’s monthly horoscope</a>');
      expect(month).toContain(HOROSCOPE_DISCLOSURE);
      const year = await (await handleHoroscopeLinkRequest(new Request('https://zodiacs.org/share/horoscope/?s=leo&y=2027'))).text();
      expect(year).toContain('<h1>Leo horoscope for 2027</h1>');
      expect(year).toContain('<a class="more" href="/horoscopes/leo/2027/">Leo’s 2027 horoscope</a>');
      expect(await (await handleHoroscopeLinkRequest(new Request('https://zodiacs.org/share/horoscope/?s=leo&y=2031'))).text()).toContain('content="https://zodiacs.org/assets/og/v8/tool/horoscopes.jpg"');
    } finally { vi.useRealTimers(); }
  });

  it('carry the reading confidence on the compatibility, date and horoscope pages', async () => {
    const compat = await (await handleCompatibilityLinkRequest(new Request(`https://zodiacs.org/share/compatibility/?${COMPAT}&c=75`))).text();
    expect(compat).toContain('Sun signs’ elements. Reading confidence 75%.</p>');
    expect(compat).toContain(`content="https://zodiacs.org/api/og/compatibility-image?${COMPAT.replaceAll('&', '&amp;')}&amp;c=75"`);
    const date = await (await handleOccasionLinkRequest(new Request(`https://zodiacs.org/share/occasion/?${OCCASION}&c=70`))).text();
    expect(date).toContain('any planets in retrograde. Reading confidence 70%.');
    expect(date).not.toContain(READING_CONFIDENCE_NOTE);
    expect(date).not.toContain(`<summary>${READING_CONFIDENCE_FAQ.q}</summary>`);
    const day = await (await handleHoroscopeLinkRequest(new Request(`https://zodiacs.org/share/horoscope/?s=leo&d=${TODAY}`))).text();
    expect(day).toContain('Reading confidence 40%.');
    expect(compat.split(`</p><small>${CONTACT_CONFIDENCE_NOTE}</small>`)).toHaveLength(2);
    // A shared day's card says its confidence beside its basis, and the page's question explains it.
    expect(day).toContain('<p class="sent-basis">Sun-sign reading. Reading confidence 40%.</p>');
    expect(day).not.toContain(`<small>${READING_CONFIDENCE_NOTE}</small>`);
    for (const [html, note] of [[compat, CONTACT_CONFIDENCE_NOTE], [day, READING_CONFIDENCE_NOTE]]) {
      expect(html).toContain(`<summary>${READING_CONFIDENCE_FAQ.q}</summary><p>${note}</p>`);
    }
    expect(await (await handleCompatibilityLinkRequest(new Request(`https://zodiacs.org/share/compatibility/?${COMPAT}`))).text()).not.toContain('Reading confidence');
  });

  it('refuse other methods', async () => {
    expect((await handleCompatibilityLinkRequest(new Request(`https://zodiacs.org/share/compatibility/?${COMPAT}`, { method: 'POST' }))).status).toBe(405);
    expect((await handleOccasionImageRequest(new Request(`https://zodiacs.org/api/og/occasion-image?${OCCASION}`, { method: 'POST' }))).status).toBe(405);
  });
});

describe('the deployed entry', () => {
  it('is reached through the existing compatibility function', async () => {
    const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    for (const [source, route] of [
      ['/share/compatibility/', 'compatibility-link'], ['/api/og/compatibility-image', 'compatibility-image'],
      ['/share/occasion/', 'occasion-link'], ['/api/og/occasion-image', 'occasion-image'],
      ['/share/birthday/', 'birthday-link'], ['/api/og/birthday-image', 'birthday-image'],
      ['/share/sky-calendar/', 'sky-calendar-link'], ['/api/og/sky-calendar-image', 'sky-calendar-image'],
      ['/share/horoscope/', 'horoscope-link'], ['/api/og/horoscope-image', 'horoscope-image'],
      ['/api/og/compatibility-story', 'compatibility-story'], ['/api/og/occasion-story', 'occasion-story'],
      ['/api/og/birthday-story', 'birthday-story'], ['/api/og/sky-calendar-story', 'sky-calendar-story'],
      ['/api/og/horoscope-story', 'horoscope-story'],
      ['/share/chart-twins/', 'chart-twins-link'], ['/api/og/chart-twins-image', 'chart-twins-image'], ['/api/og/chart-twins-story', 'chart-twins-story'],
      ['/share/famous-chart/', 'famous-chart-link'], ['/api/og/famous-chart-image', 'famous-chart-image'], ['/api/og/famous-chart-story', 'famous-chart-story'],
      ['/share/milestone/', 'milestone-link'], ['/api/og/milestone-image', 'milestone-image'], ['/api/og/milestone-story', 'milestone-story'],
      ['/share/big-three/', 'big-three-link'], ['/api/og/big-three-image', 'big-three-image'], ['/api/og/big-three-story', 'big-three-story'],
      ['/share/chinese-zodiac/', 'chinese-zodiac-link'], ['/api/og/chinese-zodiac-image', 'chinese-zodiac-image'], ['/api/og/chinese-zodiac-story', 'chinese-zodiac-story'],
      ['/share/invite/', 'invite-link'], ['/api/og/invite-image', 'invite-image'], ['/api/og/invite-story', 'invite-story'],
      ['/share/astrocartography/', 'astrocartography-link'], ['/api/og/astrocartography-image', 'astrocartography-image'], ['/api/og/astrocartography-story', 'astrocartography-story'],
      ['/share/vedic-signs/', 'vedic-signs-link'], ['/api/og/vedic-signs-image', 'vedic-signs-image'], ['/api/og/vedic-signs-story', 'vedic-signs-story'],
      ['/share/retrograde-for-you/', 'retrograde-for-you-link'], ['/api/og/retrograde-for-you-image', 'retrograde-for-you-image'], ['/api/og/retrograde-for-you-story', 'retrograde-for-you-story'],
      ['/share/your-day/', 'your-day-link'], ['/api/og/your-day-image', 'your-day-image'], ['/api/og/your-day-story', 'your-day-story'],
    ]) expect(vercel.rewrites).toContainEqual({ source, destination: `/api/compatibility?__zodiacs_share=${route}` });
    // Every route the function answers is reached by one rewrite, and every share rewrite names a route it answers.
    const shareRewrites = (vercel.rewrites as { source: string; destination: string }[]).filter((rewrite) => rewrite.destination.includes('__zodiacs_share='));
    expect(shareRewrites.map((rewrite) => rewrite.destination.split('__zodiacs_share=')[1]).sort()).toEqual([...RESULT_SHARE_ROUTES].sort());
    const source = readFileSync(new URL('../../api/compatibility.ts', import.meta.url), 'utf8');
    expect(source).toContain("import('../src/server/result-preview.js')");
    // The function reads the share key without loading this module, so its copy of the key must match.
    expect(source).toContain(`export const COMPATIBILITY_SHARE_ROUTE_KEY = '${RESULT_SHARE_ROUTE_KEY}';`);
  });


  it('is reached through the compatibility function, which loads it only for a share link', async () => {
    const { default: dispatcher } = await import('../../api/compatibility');
    const query = { __zodiacs_share: 'compatibility-link', ...Object.fromEntries(new URLSearchParams(COMPAT)) };
    const direct = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query }, direct, 'compatibility-link');
    const routed = nodeResponse();
    await dispatcher({ method: 'GET', headers: { host: 'zodiacs.org' }, query }, routed);
    expect(routed.statusCode).toBe(200);
    expect(routed.body.toString()).toBe(direct.body.toString());
    // A value that names no share route still falls through to the function's own not-found answer.
    const unknown = nodeResponse();
    await dispatcher({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: 'no-such-route' } }, unknown);
    expect(unknown.statusCode).toBe(404);
  });

  it('passes on only the route’s own keys, and the image refuses anything else', async () => {
    const res = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: 'compatibility-image', ...Object.fromEntries(new URLSearchParams(COMPAT)), lat: '1' } }, res, 'compatibility-image');
    expect(res.statusCode).toBe(400);
    expect(res.headers.get('cache-control')).toBe('no-store, max-age=0');
    // The story picture is held to the same rule.
    const story = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: 'birthday-story', d: '05-03', fbclid: 'IwAR0' } }, story, 'birthday-story');
    expect(story.statusCode).toBe(400);

    // A repeated key the page uses opens the plain page, without a result.
    const repeated = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: 'compatibility-link', ...Object.fromEntries(new URLSearchParams(COMPAT)), score: ['78', '79'] } }, repeated, 'compatibility-link');
    expect(repeated.statusCode).toBe(200);
    expect(repeated.body.toString()).toContain('Compare two birth charts');

    // Repeated names are retired keys: the 303 clears them, however many there are.
    const named = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: 'compatibility-link', ...Object.fromEntries(new URLSearchParams(COMPAT)), a: ['Ana', 'Eve'] } }, named, 'compatibility-link');
    expect(named.statusCode).toBe(303);
    expect(named.headers.get('location')).toBe(`https://zodiacs.org/share/compatibility/?${COMPAT}`);

    // Apps add their own keys as a link is opened; the page keeps the result.
    const opened = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: 'compatibility-link', ...Object.fromEntries(new URLSearchParams(COMPAT)), fbclid: 'IwAR0', utm_source: 'share' } }, opened, 'compatibility-link');
    expect(opened.statusCode).toBe(200);
    expect(opened.body.toString()).not.toContain('Compare two birth charts');
    expect(opened.body.toString()).toContain('content="https://zodiacs.org/api/og/compatibility-image?');
    expect(opened.body.toString()).not.toContain('fbclid');

    const page = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'evil.example' }, query: { __zodiacs_share: 'occasion-link', ...Object.fromEntries(new URLSearchParams(OCCASION)) } }, page, 'occasion-link');
    expect(page.statusCode).toBe(200);
    expect(page.body.toString()).toContain('content="https://zodiacs.org/api/og/occasion-image?');
  });
});

describe('retired links through the deployed entry', () => {
  type Query = Record<string, string | string[]>;
  const node = async (route: (typeof RESULT_SHARE_ROUTES)[number], query: Query, method = 'GET') => {
    const res = nodeResponse();
    await handleResultShareNodeRequest({ method, headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: route, ...query } }, res, route);
    return res;
  };
  const BIRTH = { d: '1987-03-14', sun: 'pisces', moon: 'leo', score: '70', v: 'good' };
  const PERSONAL = /1987|Qwertina|Zolvar|Zzyzx|Florence|Ana|Luis|Eve|1990/u;

  it('sends a birthday link with a repeated ref to the birthday page, with the month and day only', async () => {
    const res = await node('occasion-link', { o: 'birthday', ...BIRTH, ref: ['chatgpt', 'assistant'] });
    expect(res.statusCode).toBe(303);
    const location = res.headers.get('location')!;
    expect(location).toBe('https://zodiacs.org/share/birthday/?d=03-14');
    expect(location).not.toContain('1987');
    expect(location).not.toContain('1987-03-14');
    expect(res.headers.get('cache-control')).toBe('no-store, max-age=0');
    expect(res.body.length).toBe(0);
  });

  it('reads every occasion and every date, so a repeated key cannot hide a birthday', async () => {
    for (const query of [
      { o: ['wedding', 'birthday'], ...BIRTH },
      { o: 'birthday', ...BIRTH, d: ['03-14', '1987-03-14'] },
      { o: 'birthday', ...BIRTH, fbclid: 'IwAR0', utm_source: 'share' },
    ] as Query[]) {
      const res = await node('occasion-link', query);
      expect(res.statusCode, JSON.stringify(query)).toBe(303);
      expect(res.headers.get('location'), JSON.stringify(query)).toBe('https://zodiacs.org/share/birthday/?d=03-14');
    }
    for (const occasion of ['baby', 'coming-of-age']) {
      const res = await node('occasion-link', { o: occasion, ...BIRTH, ref: ['a', 'b'], n: ['Qwertina', 'Zolvar'] });
      expect(res.statusCode, occasion).toBe(303);
      expect(res.headers.get('location'), occasion).toBe('https://zodiacs.org/share/occasion/');
    }
  });

  it('clears repeated names and places from an occasion link, keeping the rest of the address', async () => {
    const res = await node('occasion-link', { ...Object.fromEntries(new URLSearchParams(OCCASION)), n: ['Qwertina', 'Zolvar'], p: 'Zzyzx Canary', ref: ['chatgpt', 'assistant'] });
    expect(res.statusCode).toBe(303);
    const location = res.headers.get('location')!;
    expect(location).toBe(`https://zodiacs.org/share/occasion/?${OCCASION}&ref=chatgpt&ref=assistant`);
    expect(location).not.toMatch(PERSONAL);
  });

  it('clears a repeated Chinese zodiac year, on the page and on both pictures', async () => {
    for (const [route, path] of [
      ['chinese-zodiac-link', '/share/chinese-zodiac/'],
      ['chinese-zodiac-image', '/api/og/chinese-zodiac-image'],
      ['chinese-zodiac-story', '/api/og/chinese-zodiac-story'],
    ] as const) {
      const res = await node(route, { a: 'horse', y: ['1990', '2002'] });
      expect(res.statusCode, route).toBe(303);
      expect(res.headers.get('location'), route).toBe(`https://zodiacs.org${path}?a=horse`);
    }
  });

  it('clears repeated names, pass days and extra keys from every family’s pictures before the query is checked', async () => {
    const cases = [
      ['compatibility-image', '/api/og/compatibility-image', { ...Object.fromEntries(new URLSearchParams(COMPAT)), a: ['Ana', 'Eve'], b: 'Luis', fbclid: 'IwAR0' }, `${COMPAT}&fbclid=IwAR0`],
      ['compatibility-story', '/api/og/compatibility-story', { ...Object.fromEntries(new URLSearchParams(COMPAT)), a: 'Ana' }, COMPAT],
      ['occasion-image', '/api/og/occasion-image', { ...Object.fromEntries(new URLSearchParams(OCCASION)), n: ['Ana', 'Luis'], utm_source: 'share' }, `${OCCASION}&utm_source=share`],
      ['occasion-story', '/api/og/occasion-story', { ...Object.fromEntries(new URLSearchParams(OCCASION)), p: ['Florence', 'Florence'] }, OCCASION],
      ['milestone-link', '/share/milestone/', { ...Object.fromEntries(new URLSearchParams(SATURN)), f: ['2026-04-23', '2026-04-24'], l: '2026-12-31', ref: ['a', 'b'] }, `${SATURN}&ref=a&ref=b`],
      ['milestone-image', '/api/og/milestone-image', { ...Object.fromEntries(new URLSearchParams(SATURN)), f: '2026-04-23', lat: '1' }, `${SATURN}&lat=1`],
    ] as const;
    for (const [route, path, query, kept] of cases) {
      const res = await node(route, query as Query);
      expect(res.statusCode, route).toBe(303);
      expect(res.headers.get('location'), route).toBe(`https://zodiacs.org${path}?${kept}`);
      expect(res.headers.get('location'), route).not.toMatch(PERSONAL);
    }
  });

  it('sends a birth occasion’s picture to the default share picture, with extra or repeated keys, never a 400', async () => {
    for (const route of ['occasion-image', 'occasion-story'] as const) {
      for (const query of [
        { o: 'birthday', ...BIRTH, fbclid: 'IwAR0' },
        { o: 'baby', ...BIRTH, ref: ['chatgpt', 'assistant'] },
        { o: 'coming-of-age', ...BIRTH, d: ['2008-03-14', '2008-03-15'], lat: '43.2567' },
        { o: ['birthday', 'birthday'], ...BIRTH },
      ] as Query[]) {
        const res = await node(route, query);
        expect(res.statusCode, `${route} ${JSON.stringify(query)}`).toBe(303);
        expect(res.headers.get('location'), route).toBe('https://zodiacs.org/assets/og/v2/share.png');
      }
    }
  });

  it('leaves a link with no retired key to the usual checks', async () => {
    const image = await node('occasion-image', { ...Object.fromEntries(new URLSearchParams(OCCASION)), lat: '1' });
    expect(image.statusCode).toBe(400);
    const page = await node('chinese-zodiac-link', { a: 'horse', fbclid: 'IwAR0' });
    expect(page.statusCode).toBe(200);
    // Only a GET is redirected; anything else keeps its refusal.
    const post = await node('occasion-link', { o: 'birthday', ...BIRTH }, 'POST');
    expect(post.statusCode).toBe(405);
  });
});

// Both formats center the same pair of wheels. Compare the right-hand wheel
// with its source, away from the text and the score. The fade changes luminance.
function expectSharedWheels({ width, data }: ReturnType<typeof decodeJpeg>) {
  const source = decodeJpeg(readFileSync(new URL('../../public/assets/card-art/share/photo-chart-twins-1200.jpg', import.meta.url)));
  const story = width === 1080;
  const scale = story ? 1680 / source.width : 1;
  const top = story ? 0 : -78;
  let orientation = 0;
  for (let y = 175; y < 470; y += 3) {
    for (let x = 660; x < 955; x += 3) {
      const u = Math.round(width / 2 + (x - source.width / 2) * scale);
      const v = Math.round(y * scale + top);
      const red = data[4 * (v * width + u)];
      const row = y * source.width;
      const upright = source.data[4 * (row + x)];
      const reflected = source.data[4 * (row + source.width - 1 - x)];
      orientation += red * (upright - reflected);
    }
  }
  expect(orientation).toBeGreaterThan(0);
}

describe('share preview images', () => {
  it.each([
    ['compatibility', () => handleCompatibilityImageRequest(new Request(`https://zodiacs.org/api/og/compatibility-image?${COMPAT}`))],
    ['date', () => handleOccasionImageRequest(new Request(`https://zodiacs.org/api/og/occasion-image?${OCCASION}`))],
    ['one unknown sign', () => handleCompatibilityImageRequest(new Request('https://zodiacs.org/api/og/compatibility-image?bs=pisces&score=41&attraction=55&communication=38&stability=30&v=challenging'))],
    ['birthday', () => handleBirthdayImageRequest(new Request('https://zodiacs.org/api/og/birthday-image?d=05-03'))],
    ['cusp birthday', () => handleBirthdayImageRequest(new Request('https://zodiacs.org/api/og/birthday-image?d=04-20'))],
    ['famous birthday', () => handleBirthdayImageRequest(new Request('https://zodiacs.org/api/og/birthday-image?d=01-19&s=aquarius'))],
    ['sky calendar', () => handleSkyCalendarImageRequest(new Request('https://zodiacs.org/api/og/sky-calendar-image?k=retrograde&b=mercury&d=2026-10-24'))],
    ['horoscope', () => handleHoroscopeImageRequest(new Request(`https://zodiacs.org/api/og/horoscope-image?s=leo&d=${TODAY}`))],
    ['week’s horoscope', () => handleHoroscopeImageRequest(new Request(`https://zodiacs.org/api/og/horoscope-image?s=sagittarius&w=${WEEK.from}`))],
    ['chart twins', () => handleChartTwinsImageRequest(new Request('https://zodiacs.org/api/og/chart-twins-image?s=taurus&m=leo'))],
    ['chart twins by the Sun', () => handleChartTwinsImageRequest(new Request('https://zodiacs.org/api/og/chart-twins-image?s=pisces'))],
    ['famous chart', () => handleFamousChartImageRequest(new Request('https://zodiacs.org/api/og/famous-chart-image?p=frida-kahlo'))],
    ['famous chart with a long name', () => handleFamousChartImageRequest(new Request('https://zodiacs.org/api/og/famous-chart-image?p=wolfgang-amadeus-mozart'))],
    ['life milestone', () => handleMilestoneImageRequest(new Request(`https://zodiacs.org/api/og/milestone-image?${SATURN}`))],
    ['Uranus opposition', () => handleMilestoneImageRequest(new Request('https://zodiacs.org/api/og/milestone-image?k=uranus-opposition&i=1&a=42'))],
    ['compatibility with its confidence', () => handleCompatibilityImageRequest(new Request(`https://zodiacs.org/api/og/compatibility-image?${COMPAT}&c=70`))],
    ['date with its confidence', () => handleOccasionImageRequest(new Request(`https://zodiacs.org/api/og/occasion-image?${OCCASION}&c=55`))],
    ['month’s horoscope', () => handleHoroscopeImageRequest(new Request(`https://zodiacs.org/api/og/horoscope-image?s=leo&m=${Object.keys(json<PublishedMonths>('../data/horoscope-months.json').months).sort()[0]}`))],
    ['year’s horoscope', () => handleHoroscopeImageRequest(new Request('https://zodiacs.org/api/og/horoscope-image?s=aquarius&y=2026'))],
    ['big three', () => handleBigThreeImageRequest(new Request('https://zodiacs.org/api/og/big-three-image?s=leo&m=aries&r=libra'))],
    ['big three with the Moon undetermined', () => handleBigThreeImageRequest(new Request('https://zodiacs.org/api/og/big-three-image?s=sagittarius'))],
    ['Chinese zodiac', () => handleChineseZodiacImageRequest(new Request('https://zodiacs.org/api/og/chinese-zodiac-image?a=rabbit'))],
    ['invitation', () => handleInviteImageRequest(new Request('https://zodiacs.org/api/og/invite-image?s=taurus&p=scorpio'))],
    ['invitation with one sign', () => handleInviteImageRequest(new Request('https://zodiacs.org/api/og/invite-image?p=gemini'))],
    ['Vedic signs', () => handleVedicSignsImageRequest(new Request('https://zodiacs.org/api/og/vedic-signs-image?s=sagittarius&a=lahiri'))],
    ['Vedic signs read with another ayanamsa', () => handleVedicSignsImageRequest(new Request('https://zodiacs.org/api/og/vedic-signs-image?s=aries&a=raman'))],
    ['retrograde for Sun sign', () => handleRetrogradeForYouImageRequest(new Request('https://zodiacs.org/api/og/retrograde-for-you-image?p=mercury&s=2026-10-24&sun=taurus'))],
    ['retrograde without Sun sign', () => handleRetrogradeForYouImageRequest(new Request('https://zodiacs.org/api/og/retrograde-for-you-image?p=mars&s=2027-01-10'))],
    ['personal day', () => handleYourDayImageRequest(new Request('https://zodiacs.org/api/og/your-day-image?day=2026-11-09&s=taurus'))],
    ['personal day for Leo Sun', () => handleYourDayImageRequest(new Request('https://zodiacs.org/api/og/your-day-image?day=2026-11-12&s=leo'))],
  ])('render the %s card as a local-asset-only 1200×630 JPEG a link preview takes', async (_label, render) => {
    const fetchSpy = vi.fn(() => {
      throw new Error('The share preview renderer must not fetch assets.');
    });
    vi.stubGlobal('fetch', fetchSpy);
    const response = await render();
    const jpeg = Buffer.from(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('cache-control')).toBe('no-store, max-age=0');
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
    expect(Array.from(jpeg.subarray(0, 3))).toEqual([0xFF, 0xD8, 0xFF]);
    const image = decodeJpeg(jpeg);
    if (_label === 'compatibility' || _label === 'invitation') expectSharedWheels(image);
    const { width, height } = image;
    expect([width, height]).toEqual([1200, 630]);
    // The art fills the picture; WhatsApp drops a preview image over 600 KB, and the site keeps a photograph's share card under 300 KB.
    expect(jpeg.byteLength).toBeGreaterThan(40_000);
    expect(jpeg.byteLength).toBeLessThan(300_000);
    expect(fetchSpy).not.toHaveBeenCalled();
  }, 30_000);

  it('refuses a query that is not a share', async () => {
    const response = await handleCompatibilityImageRequest(new Request('https://zodiacs.org/api/og/compatibility-image?score=78'));
    expect(response.status).toBe(400);
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
  });

  it('refuses a share the site’s data does not hold, before drawing anything', async () => {
    for (const [handle, url] of [
      [handleBirthdayImageRequest, 'https://zodiacs.org/api/og/birthday-image?d=05-03&s=leo'],
      [handleBirthdayImageRequest, 'https://zodiacs.org/api/og/birthday-image?d=1990-05-03'],
      [handleSkyCalendarImageRequest, 'https://zodiacs.org/api/og/sky-calendar-image?k=retrograde&b=mercury&d=2026-10-25'],
      [handleHoroscopeImageRequest, `https://zodiacs.org/api/og/horoscope-image?s=leo&d=${TODAY}&t=You+will+win`],
      [handleHoroscopeImageRequest, 'https://zodiacs.org/api/og/horoscope-image?s=leo&d=2199-01-01'],
      [handleFamousChartImageRequest, 'https://zodiacs.org/api/og/famous-chart-image?p=someone-else'],
      [handleChartTwinsImageRequest, 'https://zodiacs.org/api/og/chart-twins-image?s=taurus&n=Audrey'],
      [handleMilestoneImageRequest, 'https://zodiacs.org/api/og/milestone-image?k=saturn-return&i=1&a=12'],
      [handleHoroscopeImageRequest, 'https://zodiacs.org/api/og/horoscope-image?s=leo&y=2031'],
      [handleHoroscopeImageRequest, 'https://zodiacs.org/api/og/horoscope-image?s=leo&m=2020-01'],
      [handleBigThreeImageRequest, 'https://zodiacs.org/api/og/big-three-image?s=leo&r=libra'],
      [handleChineseZodiacImageRequest, 'https://zodiacs.org/api/og/chinese-zodiac-image?a=horse&d=1990-01-20'],
      [handleInviteImageRequest, 'https://zodiacs.org/api/og/invite-image'],
      [handleInviteImageRequest, 'https://zodiacs.org/api/og/invite-image?s=taurus&n=Ana'],
      [handleCompatibilityImageRequest, `https://zodiacs.org/api/og/compatibility-image?${COMPAT}&c=99`],
      [handleVedicSignsImageRequest, 'https://zodiacs.org/api/og/vedic-signs-image?s=leo&m=aries&n=10&a=lahiri'],
      [handleVedicSignsImageRequest, 'https://zodiacs.org/api/og/vedic-signs-image?s=leo&a=lahiri&lat=28.61'],
      [handleRetrogradeForYouImageRequest, 'https://zodiacs.org/api/og/retrograde-for-you-image?p=mercury&s=2026-10-25&sun=taurus'],
      [handleRetrogradeForYouImageRequest, 'https://zodiacs.org/api/og/retrograde-for-you-image?p=mercury&s=2026-10-24&sun=taurus&d=1990-05-03'],
      [handleRetrogradeForYouImageRequest, 'https://zodiacs.org/api/og/retrograde-for-you-image?p=mercury&s=2026-10-24&h=7&b=rising&c=70'],
      [handleYourDayImageRequest, 'https://zodiacs.org/api/og/your-day-image?day=2026-11-09&p=mars&a=square&n=sun&c=75'],
      [handleYourDayImageRequest, 'https://zodiacs.org/api/og/your-day-image?day=2026-11-09&s=taurus&b=1990-05-03'],
      [handleYourDayImageRequest, 'https://zodiacs.org/api/og/your-day-image?day=2026-11-09&s=ophiuchus'],
    ] as const) expect((await handle(new Request(url))).status, url).toBe(400);
  });
});

describe('story pictures', () => {
  it.each([
    ['compatibility', () => handleCompatibilityStoryRequest(new Request(`https://zodiacs.org/api/og/compatibility-story?${COMPAT}`))],
    ['compatibility with long sign names', () => handleCompatibilityStoryRequest(new Request('https://zodiacs.org/api/og/compatibility-story?as=capricorn&bs=sagittarius&score=41&attraction=55&communication=38&stability=30&v=challenging'))],
    ['anniversary', () => handleOccasionStoryRequest(new Request('https://zodiacs.org/api/og/occasion-story?o=anniversary&d=2027-09-04&sun=virgo&moon=pisces&score=72&v=good'))],
    ['wedding', () => handleOccasionStoryRequest(new Request(`https://zodiacs.org/api/og/occasion-story?${OCCASION}`))],
    ['birthday', () => handleBirthdayStoryRequest(new Request('https://zodiacs.org/api/og/birthday-story?d=05-03'))],
    ['cusp birthday', () => handleBirthdayStoryRequest(new Request('https://zodiacs.org/api/og/birthday-story?d=04-20'))],
    ['sky calendar', () => handleSkyCalendarStoryRequest(new Request('https://zodiacs.org/api/og/sky-calendar-story?k=retrograde&b=mercury&d=2026-10-24'))],
    ['horoscope', () => handleHoroscopeStoryRequest(new Request(`https://zodiacs.org/api/og/horoscope-story?s=leo&d=${TODAY}`))],
    ['chart twins', () => handleChartTwinsStoryRequest(new Request('https://zodiacs.org/api/og/chart-twins-story?s=taurus&m=leo'))],
    ['famous chart', () => handleFamousChartStoryRequest(new Request('https://zodiacs.org/api/og/famous-chart-story?p=frida-kahlo'))],
    ['famous chart with a long name', () => handleFamousChartStoryRequest(new Request('https://zodiacs.org/api/og/famous-chart-story?p=wolfgang-amadeus-mozart'))],
    ['life milestone', () => handleMilestoneStoryRequest(new Request(`https://zodiacs.org/api/og/milestone-story?${SATURN}`))],
    ['compatibility with its confidence', () => handleCompatibilityStoryRequest(new Request(`https://zodiacs.org/api/og/compatibility-story?${COMPAT}&c=75`))],
    ['year’s horoscope', () => handleHoroscopeStoryRequest(new Request('https://zodiacs.org/api/og/horoscope-story?s=leo&y=2026'))],
    ['big three', () => handleBigThreeStoryRequest(new Request('https://zodiacs.org/api/og/big-three-story?s=leo&m=aries&r=sagittarius'))],
    ['big three with the Moon undetermined', () => handleBigThreeStoryRequest(new Request('https://zodiacs.org/api/og/big-three-story?s=sagittarius'))],
    ['Chinese zodiac', () => handleChineseZodiacStoryRequest(new Request('https://zodiacs.org/api/og/chinese-zodiac-story?a=tiger'))],
    ['invitation', () => handleInviteStoryRequest(new Request('https://zodiacs.org/api/og/invite-story?s=taurus&p=scorpio'))],
    ['Vedic signs', () => handleVedicSignsStoryRequest(new Request('https://zodiacs.org/api/og/vedic-signs-story?s=sagittarius&a=lahiri'))],
    ['retrograde for Sun sign', () => handleRetrogradeForYouStoryRequest(new Request('https://zodiacs.org/api/og/retrograde-for-you-story?p=venus&s=2026-10-03&sun=taurus'))],
    ['Mercury retrograde', () => handleRetrogradeForYouStoryRequest(new Request('https://zodiacs.org/api/og/retrograde-for-you-story?p=mercury&s=2026-10-24&sun=taurus'))],
    ['personal day', () => handleYourDayStoryRequest(new Request('https://zodiacs.org/api/og/your-day-story?day=2026-11-09&s=taurus'))],
  ])('draw the %s story as a local-asset-only 1080×1920 JPEG', async (_label, render) => {
    const fetchSpy = vi.fn(() => {
      throw new Error('The story renderer must not fetch assets or fonts.');
    });
    vi.stubGlobal('fetch', fetchSpy);
    const response = await render();
    const jpeg = Buffer.from(await response.arrayBuffer());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('image/jpeg');
    expect(response.headers.get('cache-control')).toBe('no-store, max-age=0');
    expect(response.headers.get('x-robots-tag')).toContain('noindex');
    const image = decodeJpeg(jpeg, { maxMemoryUsageInMB: 64 });
    if (_label === 'compatibility' || _label === 'invitation') expectSharedWheels(image);
    const { width, height } = image;
    expect([width, height]).toEqual([1080, 1920]);
    expect(jpeg.byteLength).toBeGreaterThan(100_000);
    expect(jpeg.byteLength).toBeLessThan(600_000);
    expect(fetchSpy).not.toHaveBeenCalled();
  }, 60_000);

  it('refuses what the link preview refuses', async () => {
    expect((await handleCompatibilityStoryRequest(new Request('https://zodiacs.org/api/og/compatibility-story?score=78'))).status).toBe(400);
    expect((await handleBirthdayStoryRequest(new Request('https://zodiacs.org/api/og/birthday-story?d=05-03&s=leo'))).status).toBe(400);
    expect((await handleHoroscopeStoryRequest(new Request('https://zodiacs.org/api/og/horoscope-story?s=leo&d=2199-01-01'))).status).toBe(400);
    expect((await handleOccasionStoryRequest(new Request(`https://zodiacs.org/api/og/occasion-story?${OCCASION}`, { method: 'POST' }))).status).toBe(405);
    expect((await handleBigThreeStoryRequest(new Request('https://zodiacs.org/api/og/big-three-story?s=leo&d=1990-08-01'))).status).toBe(400);
    expect((await handleChineseZodiacStoryRequest(new Request('https://zodiacs.org/api/og/chinese-zodiac-story?a=cat'))).status).toBe(400);
    expect((await handleInviteStoryRequest(new Request('https://zodiacs.org/api/og/invite-story?s=taurus&p=scorpio&n=Luis'))).status).toBe(400);
    expect((await handleYourDayStoryRequest(new Request('https://zodiacs.org/api/og/your-day-story?day=2026-11-09&s=taurus&lat=40.42'))).status).toBe(400);
    expect((await handleVedicSignsStoryRequest(new Request('https://zodiacs.org/api/og/vedic-signs-story?s=leo&a=lahiri&d=1990-08-01'))).status).toBe(400);
    expect((await handleRetrogradeForYouStoryRequest(new Request('https://zodiacs.org/api/og/retrograde-for-you-story?p=venus&s=2026-10-03&h=5&b=sun&c=70'))).status).toBe(400);
  });
});

describe('a retrograde in one person’s chart', () => {
  const events = skyEvents({ moons: [], retrogrades: json<{ retrogrades: { planet: string; from: string; to: string }[] }>('../data/sky.json').retrogrades, eclipses: [] });

  it('draws the planet, the published window and optional Sun sign, and nothing personal beyond the Sun sign', () => {
    const model = retrogradeForYouCardModel(parseRetrogradeForYouShare(new URLSearchParams('p=mercury&s=2026-10-24&sun=taurus'))!, events)!;
    expect(model).toMatchObject({
      title: 'Mercury retrograde for Taurus Sun',
      span: 'Sat 24 Oct 2026 to Fri 13 Nov 2026',
      confidence: null,
    });
    expect(retrogradeForYouCardModel(parseRetrogradeForYouShare(new URLSearchParams('p=mars&s=2027-01-10'))!, events)!.title).toBe('Mars retrograde');
    expect(retrogradeForYouCardModel(parseRetrogradeForYouShare(new URLSearchParams('p=mars&s=2026-10-24'))!, events)).toBeNull();
  });

  it('draws Mercury’s retrograde on the owner’s picture of Mercury, and Venus’s and Mars’s on the retrograde loop', () => {
    const art = (query: string) => retrogradeForYouArt(parseRetrogradeForYouShare(new URLSearchParams(query))!);
    expect(art('p=mercury&s=2026-10-24&sun=taurus')).toEqual(['photo-mercury-retrograde']);
    expect(art('p=mercury&s=2026-10-24')).toEqual(['photo-mercury-retrograde']);
    expect(art('p=venus&s=2026-10-03&sun=taurus')).toEqual(['photo-retrograde']);
    expect(art('p=mars&s=2027-01-10')).toEqual(['photo-retrograde']);
  });

  it('prints on the story the site the share was opened from, as the share page links, never production from staging', () => {
    const staging = 'https://site-git-retro-zodiacsofficial.vercel.app/api/og/retrograde-for-you-story?p=mercury&s=2026-10-24';
    expect(retrogradeForYouStoryAddress(staging)).toBe('site-git-retro-zodiacsofficial.vercel.app/retrogrades/for-you');
    expect(retrogradeForYouStoryAddress('https://zodiacs.org/api/og/retrograde-for-you-story?p=mercury&s=2026-10-24')).toBe('zodiacs.org/retrogrades/for-you');
    expect(retrogradeForYouStoryAddress('https://www.zodiacs.org/api/og/retrograde-for-you-story?p=mercury&s=2026-10-24')).toBe('zodiacs.org/retrogrades/for-you');
    // The deployed entry builds the request from requestOrigin: an untrusted host falls back to production.
    expect(retrogradeForYouStoryAddress(`${requestOrigin({ headers: { host: 'evil.example' } })}/api/og/retrograde-for-you-story`)).toBe('zodiacs.org/retrogrades/for-you');
    expect(retrogradeForYouStoryAddress(`${requestOrigin({ headers: { host: 'site-git-retro-zodiacsofficial.vercel.app' } })}/api/og/retrograde-for-you-story`)).toBe('site-git-retro-zodiacsofficial.vercel.app/retrogrades/for-you');
    const model = retrogradeForYouCardModel(parseRetrogradeForYouShare(new URLSearchParams('p=mercury&s=2026-10-24'))!, events)!;
    const drawn = JSON.stringify(retrogradeForYouStory(model, [], retrogradeForYouStoryAddress(staging)));
    expect(drawn).toContain('site-git-retro-zodiacsofficial.vercel.app/retrogrades/for-you');
    expect(drawn).not.toContain('"zodiacs.org/retrogrades/for-you"');
  });

  it('opens a page whose action leads back to the retrogrades page', async () => {
    const page = await (await handleRetrogradeForYouLinkRequest(new Request('https://zodiacs.org/share/retrograde-for-you/?p=mercury&s=2026-10-24&sun=taurus&ref=chatgpt'))).text();
    expect(page).toContain('<meta property="og:image" content="https://zodiacs.org/api/og/retrograde-for-you-image?p=mercury&amp;s=2026-10-24&amp;sun=taurus">');
    expect(page).toContain('<a class="cta" href="/retrogrades/for-you/">See your retrogrades</a>');
    expect(page).toContain('Mercury retrograde for Taurus Sun');
    expect(page).not.toMatch(/[\u2013\u2014]/u);
    // A link with a key the share does not use is sent to the retrograde's own address, which keeps the card.
    const extra = await handleRetrogradeForYouLinkRequest(new Request('https://zodiacs.org/share/retrograde-for-you/?p=mercury&s=2026-10-24&d=1990-05-03'));
    expect(extra.status).toBe(303);
    expect(extra.headers.get('location')).toBe('https://zodiacs.org/share/retrograde-for-you/?p=mercury&s=2026-10-24');
    expect(await extra.text()).toBe('');
    // A date that starts no published window is checked before the redirect, so it is not carried to the new address.
    for (const query of ['p=mercury&s=1990-05-03&d=2026-10-24', 'p=venus&s=1990-05-03&sun=taurus', 'p=mars&s=2026-10-24']) {
      const unpublished = await handleRetrogradeForYouLinkRequest(new Request(`https://zodiacs.org/share/retrograde-for-you/?${query}`));
      expect(unpublished.status, query).toBe(303);
      expect(unpublished.headers.get('location'), query).toBe('https://zodiacs.org/share/retrograde-for-you/');
    }
    // A link that is not a share opens the plain page, which still leads to the retrogrades page.
    const plain = await (await handleRetrogradeForYouLinkRequest(new Request('https://zodiacs.org/share/retrograde-for-you/'))).text();
    expect(plain).toContain('content="https://zodiacs.org/assets/og/v8/tool/retrogrades.jpg"');
    expect(plain).toContain('<meta property="og:image:type" content="image/jpeg">');
    expect(plain).toContain('<a class="cta" href="/retrogrades/for-you/">See your retrogrades</a>');
  });

  describe('clears every key the share does not use from the address, on the deployed entry', () => {
    const SECRETS = ['1990-05-03', '08:30', 'Lisbon', 'Ada', '38.72', 'scorpio', 'leo'];
    const holdsNone = (text: string) => { for (const value of SECRETS) expect(text).not.toContain(value); };
    const deployed = async (route: 'retrograde-for-you-link' | 'retrograde-for-you-image' | 'retrograde-for-you-story', query: Record<string, string | string[]>) => {
      vi.stubEnv('PUBLIC_RETROGRADES_FOR_YOU_ENABLED', '1');
      const res = nodeResponse();
      await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: route, ...query } }, res, route);
      return res;
    };
    afterEach(() => { vi.unstubAllEnvs(); });

    it.each([
      [{ p: 'mercury', s: '2026-10-24', sun: 'taurus', birthDate: '1990-05-03' }, '/share/retrograde-for-you/?p=mercury&s=2026-10-24&sun=taurus'],
      [{ p: 'mercury', s: '2026-10-24', sun: 'taurus', moon: 'scorpio', rising: 'leo', h: '7' }, '/share/retrograde-for-you/?p=mercury&s=2026-10-24&sun=taurus'],
      [{ p: 'mercury', s: '2026-10-24', t: '08:30', city: 'Lisbon', n: 'Ada', lat: '38.72' }, '/share/retrograde-for-you/?p=mercury&s=2026-10-24'],
      [{ d: '1990-05-03', s: '2026-10-24', p: 'mercury', ref: 'chatgpt' }, '/share/retrograde-for-you/?p=mercury&s=2026-10-24&ref=chatgpt'],
      [{ p: 'mercury', s: '2026-10-24', b: 'rising', c: '70', fbclid: 'IwAR0' }, '/share/retrograde-for-you/?p=mercury&s=2026-10-24'],
      // A repeated key, or a query that is no share, leaves nothing of the query: the plain page.
      [{ p: 'mercury', s: ['2026-10-24', '1990-05-03'] }, '/share/retrograde-for-you/'],
      [{ p: 'jupiter', s: '2026-10-24', d: '1990-05-03' }, '/share/retrograde-for-you/'],
      [{ birthDate: '1990-05-03' }, '/share/retrograde-for-you/'],
      // A well-formed date that starts no published window of that planet is cleared with the rest, whether the link
      // carries another key or is otherwise clean: no full date the sky data does not list reaches an address.
      [{ p: 'mercury', s: '1990-05-03', d: '2026-10-24' }, '/share/retrograde-for-you/'],
      [{ p: 'mercury', s: '1990-05-03', sun: 'taurus', fbclid: 'IwAR0' }, '/share/retrograde-for-you/'],
      [{ p: 'mercury', s: '1990-05-03' }, '/share/retrograde-for-you/'],
      [{ p: 'mars', s: '2026-10-24', ref: 'chatgpt' }, '/share/retrograde-for-you/'],
    ] as const)('sends %j to %s', async (query, location) => {
      const res = await deployed('retrograde-for-you-link', query as Record<string, string | string[]>);
      expect(res.statusCode).toBe(303);
      expect(res.headers.get('location')).toBe(`https://zodiacs.org${location}`);
      holdsNone(res.headers.get('location')!);
      holdsNone(res.body.toString('utf8'));
    });

    it('opens the card at the clean address, and the plain page with no query', async () => {
      const card = await deployed('retrograde-for-you-link', { p: 'mercury', s: '2026-10-24', sun: 'taurus' });
      expect(card.statusCode).toBe(200);
      expect(card.body.toString('utf8')).toContain('Mercury retrograde for Taurus Sun');
      expect((await deployed('retrograde-for-you-link', { p: 'mercury', s: '2026-10-24', ref: 'assistant' })).statusCode).toBe(200);
      const plain = await deployed('retrograde-for-you-link', {});
      expect(plain.statusCode).toBe(200);
      expect(plain.body.toString('utf8')).toContain('Retrogrades in your chart');
    });

    it('leaves the pictures as they were: only their own keys, else refused', async () => {
      expect((await deployed('retrograde-for-you-image', { p: 'mercury', s: '2026-10-24', birthDate: '1990-05-03' })).statusCode).toBe(400);
      expect((await deployed('retrograde-for-you-story', { p: 'mercury', s: '2026-10-24', fbclid: 'IwAR0' })).statusCode).toBe(400);
    });

    it('builds the clean query from the share keys alone', () => {
      expect(retrogradeForYouCleanQuery(new URLSearchParams('sun=leo&x=1&s=2026-10-24&p=venus'))).toBe('p=venus&s=2026-10-24&sun=leo');
      expect(retrogradeForYouCleanQuery(new URLSearchParams('p=venus&s=2026-10-24&ref=other'))).toBe('');
      expect(retrogradeForYouCleanQuery(new URLSearchParams(''))).toBe('');
    });
  });
});

describe('the Your day share page clears every key it does not use from the address, on the deployed entry', () => {
  const SECRETS = ['1990-05-03', '08:30', 'Lisbon', 'Ada', '38.72', 'scorpio', 'leo'];
  const holdsNone = (text: string) => { for (const value of SECRETS) expect(text).not.toContain(value); };
  const deployed = async (route: 'your-day-link' | 'your-day-image' | 'your-day-story', query: Record<string, string | string[]>) => {
    vi.stubEnv('PUBLIC_YOUR_DAY_ENABLED', '1');
    const res = nodeResponse();
    await handleResultShareNodeRequest({ method: 'GET', headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: route, ...query } }, res, route);
    return res;
  };
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([
    [{ day: '2026-11-09', s: 'taurus', birthDate: '1990-05-03' }, '/share/your-day/?day=2026-11-09&s=taurus'],
    [{ day: '2026-11-09', s: 'taurus', moon: 'scorpio', rising: 'leo' }, '/share/your-day/?day=2026-11-09&s=taurus'],
    [{ day: '2026-11-09', s: 'taurus', t: '08:30', city: 'Lisbon', n: 'Ada', lat: '38.72' }, '/share/your-day/?day=2026-11-09&s=taurus'],
    [{ birthDate: '1990-05-03', s: 'taurus', day: '2026-11-09', ref: 'chatgpt' }, '/share/your-day/?day=2026-11-09&s=taurus&ref=chatgpt'],
    [{ day: '2026-11-09', s: 'taurus', fbclid: 'IwAR0' }, '/share/your-day/?day=2026-11-09&s=taurus'],
    // A repeated key, or a query that is no share, leaves nothing of the query: the plain page.
    [{ day: ['2026-11-09', '1990-05-03'], s: 'taurus' }, '/share/your-day/'],
    [{ day: '2026-11-09', s: 'ophiuchus', d: '1990-05-03' }, '/share/your-day/'],
    [{ birthDate: '1990-05-03' }, '/share/your-day/'],
  ] as const)('sends %j to %s', async (query, location) => {
    const res = await deployed('your-day-link', query as Record<string, string | string[]>);
    expect(res.statusCode).toBe(303);
    expect(res.headers.get('location')).toBe(`https://zodiacs.org${location}`);
    holdsNone(res.headers.get('location')!);
    holdsNone(res.body.toString('utf8'));
  });

  it('opens the card at the clean address, and the plain page with no query', async () => {
    const card = await deployed('your-day-link', { day: '2026-11-09', s: 'taurus' });
    expect(card.statusCode).toBe(200);
    expect(card.body.toString('utf8')).toContain('My day, 9 November 2026: Taurus Sun');
    expect((await deployed('your-day-link', { day: '2026-11-09', s: 'taurus', ref: 'assistant' })).statusCode).toBe(200);
    const plain = await deployed('your-day-link', {});
    expect(plain.statusCode).toBe(200);
    expect(plain.body.toString('utf8')).toContain('<h1>Read your day</h1>');
  });

  it('leaves the pictures as they were: only their own keys, else refused', async () => {
    expect((await deployed('your-day-image', { day: '2026-11-09', s: 'taurus', birthDate: '1990-05-03' })).statusCode).toBe(400);
    expect((await deployed('your-day-story', { day: '2026-11-09', s: 'taurus', fbclid: 'IwAR0' })).statusCode).toBe(400);
  });

  it('builds the clean query from the share keys alone', () => {
    expect(yourDayCleanQuery(new URLSearchParams('s=leo&x=1&day=2026-11-09'))).toBe('day=2026-11-09&s=leo');
    expect(yourDayCleanQuery(new URLSearchParams('day=2026-11-09&s=leo&ref=other'))).toBe('');
    expect(yourDayCleanQuery(new URLSearchParams(''))).toBe('');
  });
});

describe('the 2027 almanac’s cover card', () => {
  const YEAR = 's=leo&m=scorpio&r=libra&v=6.6&p=7,8,6,5,6,7,8,9,7,3,6,7&c=70';
  const JANUARY = 's=capricorn&v=4.2&p=7&c=55';
  const IMAGE = 'content="https://zodiacs.org/api/og/almanac-cover?';
  /** Nothing sold, held back or locked: the almanac's checkout words never reach a cover. */
  const SELLING = /\$\s?\d|\bcheckout\b|\bstripe\b|\bunlock\w*|\bpreview\b|\bfull (?:almanac|year)\b|\bgift codes?\b|\bbuy\b|\bpurchase\w*|\bteaser\b|In the full almanac/iu;
  /** What a reader typed or saved. */
  const BIRTH = /1998-03-20|1998|06:00|London|Test Person|For Sam|51\.5|-0\.12|Z27G/u;
  const MARKS = plateSkyMarks(json<{ eclipses: never[] }>('../data/eclipses.json').eclipses, json<{ retrogrades: never[] }>('../data/sky.json').retrogrades);
  const node = async (route: 'yearbook-cover-link' | 'yearbook-cover-image' | 'yearbook-cover-story', query: Record<string, string | string[]>, method = 'GET') => {
    const res = nodeResponse();
    await handleResultShareNodeRequest({ method, headers: { host: 'zodiacs.org' }, query: { __zodiacs_share: route, ...query } }, res, route);
    return res;
  };
  const link = (query: string) => handleYearbookCoverLinkRequest(new Request(`https://zodiacs.org/share/2027-almanac/?${query}`));
  /** A share page's words and links, less its stylesheet and the style nonce every share page carries ("share-preview"). */
  const words = (html: string) => html.replace(/<style[\s\S]*?<\/style>/u, '').replaceAll('nonce="share-preview"', '');
  const image = (query: string, method = 'GET') => handleYearbookCoverImageRequest(new Request(`https://zodiacs.org/api/og/almanac-cover?${query}`, { method }));
  const story = (query: string, method = 'GET') => handleYearbookCoverStoryRequest(new Request(`https://zodiacs.org/api/og/almanac-cover-story?${query}`, { method }));

  it('is reached through the share function by three rewrites, behind no launch switch', () => {
    const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
    expect(vercel.rewrites).toContainEqual({ source: '/share/2027-almanac/', destination: '/api/compatibility?__zodiacs_share=yearbook-cover-link' });
    expect(vercel.rewrites).toContainEqual({ source: '/api/og/almanac-cover', destination: '/api/compatibility?__zodiacs_share=yearbook-cover-image' });
    expect(vercel.rewrites).toContainEqual({ source: YEARBOOK_COVER_SHARE_STORY_PATH, destination: '/api/compatibility?__zodiacs_share=yearbook-cover-story' });
    expect(RESULT_SHARE_ROUTES).toContain('yearbook-cover-link');
    expect(RESULT_SHARE_ROUTES).toContain('yearbook-cover-image');
    expect(RESULT_SHARE_ROUTES).toContain('yearbook-cover-story');
    // One rewrite for each of the three, and none for anything else of the almanac's.
    const almanac = (vercel.rewrites as { source: string; destination: string }[]).filter((rewrite) => rewrite.destination.includes('__zodiacs_share=yearbook-cover-'));
    expect(almanac.map((rewrite) => rewrite.source).sort()).toEqual(['/api/og/almanac-cover', '/api/og/almanac-cover-story', '/share/2027-almanac/']);
    // No new function: the share routes stay inside api/compatibility.ts.
    expect(vercel.functions?.['api/share.ts']).toBeUndefined();
  });

  it('opens the reader’s cover: the score as the heading, its tier, the picture, and the way to open your own', async () => {
    const res = await link(YEAR);
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store, max-age=0');
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
    const html = await res.text();
    expect(html).toContain('<title>My 2027 almanac: 6.6 out of 10</title>');
    expect(html).toContain('<h1>My 2027 almanac: 6.6 out of 10</h1>');
    expect(html).toContain('<meta property="og:description" content="A supportive year. Sun in Leo, Moon in Scorpio, Libra rising.">');
    expect(html).toContain(`${IMAGE}s=leo&amp;m=scorpio&amp;r=libra&amp;v=6.6&amp;p=7,8,6,5,6,7,8,9,7,3,6,7&amp;c=70">`);
    expect(html).toContain('<meta property="og:image:type" content="image/png">');
    // The picture's description ends on its basis line, so the confidence follows the basis it belongs to, as on the picture.
    expect(html).toContain('<meta property="og:image:alt" content="The cover of my 2027 almanac: a year score of 6.6 out of 10, a supportive year. Sun in Leo, Moon in Scorpio, Libra rising. Slow planets across 2027. Reading confidence 70%.">');
    expect(html).toContain('<p class="lede">A supportive year. More of the slow-planet weather helps than presses.</p>');
    expect(html).toContain('<a class="cta" href="/2027-yearbook/">Open your own 2027 almanac</a>');
    expect(html).toContain('<meta name="robots" content="noindex,nofollow,noarchive">');
    // The reading's confidence sits with its basis, the closing note, and the page says what the number means.
    expect(html).toContain(`<p class="note">${YEARBOOK_COVER_SHARE_NOTE} Reading confidence 70%.</p>`);
    expect(html).toContain(`<small>${READING_CONFIDENCE_NOTE}</small>`);
    expect(html).toContain(`<details class="note"><summary>${READING_CONFIDENCE_FAQ.q}</summary><p>${READING_CONFIDENCE_NOTE}</p></details>`);
    // Never beside the verdict: not in the heading, the title, the description or the tier's lede.
    expect(words(html).match(/Reading confidence 70%/gu)).toHaveLength(4);
    for (const verdict of [/<title>[^<]*<\/title>/u, /<h1>[^<]*<\/h1>/u, /<p class="lede">[^<]*<\/p>/u, /<meta property="og:description" content="[^"]*">/u, /<meta name="twitter:description" content="[^"]*">/u]) {
      expect(html.match(verdict)![0], String(verdict)).not.toContain('Reading confidence');
    }
    expect(html).not.toMatch(/[–—]/u);
    expect(words(html)).not.toMatch(SELLING);
    expect(html).not.toMatch(BIRTH);
    // No script, and nothing but the cover's own query reaches its picture.
    expect(html).not.toContain('<script');
  });

  it('opens a January edition’s cover with January’s pace alone, and a chart without a Moon without one', async () => {
    const html = await (await link(JANUARY)).text();
    expect(html).toContain('<h1>My 2027 almanac: 4.2 out of 10</h1>');
    expect(html).toContain(`${IMAGE}s=capricorn&amp;v=4.2&amp;p=7&amp;c=55">`);
    expect(html).toContain('content="A balanced year. Sun in Capricorn."');
    expect(html).toContain('<meta property="og:image:alt" content="The cover of my 2027 almanac: a year score of 4.2 out of 10, a balanced year. Sun in Capricorn. Slow planets across 2027. Reading confidence 55%.">');
    expect(html).toContain(`<p class="note">${YEARBOOK_COVER_SHARE_NOTE} Reading confidence 55%.</p>`);
    expect(html).toContain(`<small>${READING_CONFIDENCE_NOTE}</small>`);
    expect(html).not.toContain('Reading confidence 70%');
    expect(html).not.toMatch(/Moon in|rising/u);
    expect(words(html)).not.toMatch(SELLING);
  });

  it('opens the almanac’s plain page, with the almanac page’s own card, for a query that is not a cover', async () => {
    expect(YEARBOOK_PAGE_CARD).toEqual({ path: OG_EN.yearbook.image, alt: OG_EN.yearbook.alt });
    for (const query of [
      '', 's=leo', 's=leo&v=11.0&p=7&c=70', 's=leo&r=libra&v=6.6&p=7&c=70', 's=leo&v=6.6&p=7,8&c=70', 's=ophiuchus&v=6.6&p=7&c=70',
      // A reading without its confidence, or with one no reading of a dated chart has, or a rising sign read without the place.
      's=leo&v=6.6&p=7', 's=leo&v=6.6&p=7&c=40', 's=leo&v=6.6&p=7&c=75', 's=leo&v=6.6&p=7&c=99', 's=leo&m=scorpio&r=libra&v=6.6&p=7&c=55',
    ]) {
      const res = await link(query);
      // A query with nothing of a cover's in it opens the plain page; anything else goes to it first.
      const html = res.status === 303 ? await (await link(new URL(res.headers.get('location')!).search.slice(1))).text() : await res.text();
      expect(res.status === 200 || res.headers.get('location') === 'https://zodiacs.org/share/2027-almanac/', query).toBe(true);
      expect(html, query).toContain(`<h1>${ALMANAC_WORDS.heroTitle}</h1>`);
      expect(html, query).toContain(`content="https://zodiacs.org${YEARBOOK_PAGE_CARD.path}"`);
      expect(html, query).toContain(`<p class="lede">${ALMANAC_WORDS.pageDescription}</p>`);
      expect(html, query).toContain('<a class="cta" href="/2027-yearbook/">Open your own 2027 almanac</a>');
      expect(html, query).not.toContain(IMAGE);
      expect(words(html), query).not.toMatch(SELLING);
    }
  });

  it('sends a link carrying a birth detail, a name or an app’s key to its own clean address, and a repeated key to the plain page', async () => {
    const cases: [Record<string, string | string[]>, string][] = [
      [{ s: 'leo', v: '6.6', p: '7', c: '55', d: '1998-03-20' }, 'https://zodiacs.org/share/2027-almanac/?s=leo&v=6.6&p=7&c=55'],
      [{ s: 'leo', name: 'Test Person', dedication: 'For Sam', v: '6.6', p: '7', c: '55', lat: '51.5', lon: '-0.12', place: 'London', t: '06:00' }, 'https://zodiacs.org/share/2027-almanac/?s=leo&v=6.6&p=7&c=55'],
      [{ fbclid: 'IwAR0', s: 'leo', m: 'scorpio', r: 'libra', v: '6.6', p: '7,8,6,5,6,7,8,9,7,3,6,7', c: '70', ref: 'card', utm_source: 'share' }, `https://zodiacs.org/share/2027-almanac/?${YEAR}&ref=card`],
      [{ c: '70', v: '6.6', p: '7', s: 'leo' }, 'https://zodiacs.org/share/2027-almanac/?s=leo&v=6.6&p=7&c=70'],
      [{ s: ['leo', 'virgo'], v: '6.6', p: '7', c: '70' }, 'https://zodiacs.org/share/2027-almanac/'],
      [{ s: 'leo', v: '6.6', p: '7', c: ['70', '55'] }, 'https://zodiacs.org/share/2027-almanac/'],
      [{ s: 'leo', v: '6.6', p: '7', c: '70', ref: 'tiktok' }, 'https://zodiacs.org/share/2027-almanac/'],
      // A reading without its confidence, or a rising sign read at 55, is not a cover.
      [{ s: 'leo', v: '6.6', p: '7', d: '1998-03-20' }, 'https://zodiacs.org/share/2027-almanac/'],
      [{ s: 'leo', m: 'scorpio', r: 'libra', v: '6.6', p: '7', c: '55' }, 'https://zodiacs.org/share/2027-almanac/'],
      [{ d: '1998-03-20' }, 'https://zodiacs.org/share/2027-almanac/'],
    ];
    for (const [query, location] of cases) {
      const res = await node('yearbook-cover-link', query);
      expect(res.statusCode, JSON.stringify(query)).toBe(303);
      expect(res.headers.get('location'), JSON.stringify(query)).toBe(location);
      expect(res.headers.get('location')).not.toMatch(BIRTH);
      expect(res.body.toString()).toBe('');
      // The clean address opens as it is: no second redirect.
      const clean = Object.fromEntries(new URL(location).searchParams);
      const next = await node('yearbook-cover-link', clean);
      expect(next.statusCode, location).toBe(200);
      expect(next.body.toString()).not.toMatch(BIRTH);
    }
  });

  it('reads the paces’ commas the same written plainly or encoded, so a clean link never goes round in a loop', async () => {
    for (const query of [YEAR, YEAR.replaceAll(',', '%2C'), `${YEAR}&ref=card`]) {
      const res = await link(query);
      expect(res.status, query).toBe(200);
      expect(await res.text()).toContain(`${IMAGE}s=leo&amp;m=scorpio&amp;r=libra&amp;v=6.6&amp;p=7,8,6,5,6,7,8,9,7,3,6,7&amp;c=70">`);
    }
    const res = await node('yearbook-cover-link', Object.fromEntries(new URLSearchParams(YEAR)));
    expect(res.statusCode).toBe(200);
    expect(res.body.toString()).toContain('My 2027 almanac: 6.6 out of 10');
  });

  it('draws the cover as a sharp 1200 × 630 PNG from the link and the committed tables alone', async () => {
    const fetchSpy = vi.fn(() => { throw new Error('The cover card must not fetch anything.'); });
    vi.stubGlobal('fetch', fetchSpy);
    for (const query of [YEAR, JANUARY, 's=sagittarius&m=sagittarius&r=sagittarius&v=10.0&p=10,10,10,10,10,10,10,10,10,10,10,10&c=70', 's=aries&m=cancer&v=0.0&p=0&c=55', `${JANUARY}&ref=card`]) {
      const response = await image(query);
      const png = Buffer.from(await response.arrayBuffer());
      expect(response.status, query).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/png');
      expect(response.headers.get('cache-control')).toBe('no-store, max-age=0');
      expect(response.headers.get('x-robots-tag')).toContain('noindex');
      expect(Array.from(png.subarray(0, 8))).toEqual([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
      const { width, height } = PNG.sync.read(png);
      expect([width, height]).toEqual([1200, 630]);
      // Well under WhatsApp's 600 KB for a link preview, and the site's 300 KB for a share card.
      expect(png.byteLength).toBeGreaterThan(20_000);
      expect(png.byteLength).toBeLessThan(300_000);
    }
    expect(fetchSpy).not.toHaveBeenCalled();
    // Through the deployed entry too.
    const routed = await node('yearbook-cover-image', Object.fromEntries(new URLSearchParams(YEAR)));
    expect(routed.statusCode).toBe(200);
    expect(routed.headers.get('content-type')).toBe('image/png');
  }, 60_000);

  /** Queries that are not a cover: each picture answers them with a 400. */
  const NOT_A_COVER = [
    '', 's=leo&v=6.6&c=70', 's=leo&p=7&c=70', `${YEAR}&d=1998-03-20`, `${JANUARY}&name=Test+Person`, `${JANUARY}&dedication=For+Sam`, `${JANUARY}&lat=51.5`,
    's=leo&r=libra&v=6.6&p=7&c=70', 's=leo&v=6.66&p=7&c=70', 's=leo&v=6.6&p=11&c=70', 's=leo&v=6.6&p=7,8&c=70', `${JANUARY}&ref=tiktok`, `${JANUARY}&s=leo`,
    // Without the reading's confidence, with one off the rule, given twice, or a rising sign read at 55.
    's=leo&v=6.6&p=7', 's=leo&v=6.6&p=7&c=', 's=leo&v=6.6&p=7&c=40', 's=leo&v=6.6&p=7&c=75', 's=leo&v=6.6&p=7&c=99', 's=leo&v=6.6&p=7&c=070', `${JANUARY}&c=70`,
    's=leo&m=scorpio&r=libra&v=6.6&p=7&c=55',
  ];

  it('refuses a picture for anything that is not a cover: a birth detail, a name, an unknown or repeated key, or another method', async () => {
    for (const query of NOT_A_COVER) {
      const response = await image(query);
      expect(response.status, query).toBe(400);
      expect(response.headers.get('x-robots-tag')).toContain('noindex');
    }
    expect((await image(JANUARY, 'POST')).status).toBe(405);
    expect((await handleYearbookCoverLinkRequest(new Request(`https://zodiacs.org/share/2027-almanac/?${JANUARY}`, { method: 'POST' }))).status).toBe(405);
    // The deployed entry passes the picture its own keys alone, each once.
    expect((await node('yearbook-cover-image', { ...Object.fromEntries(new URLSearchParams(JANUARY)), fbclid: 'IwAR0' })).statusCode).toBe(400);
    expect((await node('yearbook-cover-image', { s: 'capricorn', v: ['4.2', '4.3'], p: '7', c: '55' })).statusCode).toBe(400);
    expect((await node('yearbook-cover-image', { s: 'capricorn', v: '4.2', p: '7', c: ['55', '55'] })).statusCode).toBe(400);
  });

  it('draws the cover’s words: the running head, the title, the signs, the score and its tier, with the ring turned to the Sun sign', () => {
    const share = parseYearbookCoverShare(new URLSearchParams(YEAR))!;
    const markup = renderMarkup(yearbookCoverCard(share, MARKS));
    for (const words of [ALMANAC_WORDS.shareImageKicker, ALMANAC_WORDS.shareImageTitle, almanacSignsLine(share), ALMANAC_WORDS.yearScoreLabel, '6.6', ALMANAC_WORDS.outOfTen, 'A supportive year', yearbookCoverBasis(70), 'ZODIACS']) {
      expect(markup, words).toContain(words);
    }
    // The reading's confidence once, in the basis at the foot: after the tier, before the lockup, never beside the score or the tier.
    expect(markup.match(/Reading confidence/gu)).toHaveLength(1);
    expect(markup.indexOf(yearbookCoverBasis(70))).toBeGreaterThan(markup.indexOf('>A supportive year<'));
    expect(markup.indexOf(yearbookCoverBasis(70))).toBeLessThan(markup.indexOf('ZODIACS'));
    expect(markup).toMatch(new RegExp(`>${yearbookCoverBasis(70)}</div>`, 'u'));
    expect(renderMarkup(yearbookCoverCard(parseYearbookCoverShare(new URLSearchParams(JANUARY))!, MARKS))).toContain(yearbookCoverBasis(55));
    expect(almanacSignsLine(share)).toBe('Sun in Leo · Moon in Scorpio · Libra rising');
    expect(markup).toContain('text-transform:uppercase');
    expect(markup).not.toMatch(/[–—]/u);
    expect(markup).not.toMatch(SELLING);
    // The plate: twelve rays, the year's five eclipses and Mercury's three loops; January's alone in full for the January edition.
    expect(markup.match(/<line /gu)).toHaveLength(12);
    expect(markup.match(/stroke-dasharray="2 4"/gu)).toHaveLength(1);
    expect(markup.match(/<path /gu)).toHaveLength(3);
    const january = renderMarkup(yearbookCoverCard(parseYearbookCoverShare(new URLSearchParams(JANUARY))!, MARKS));
    expect(january.match(/<line [^>]*opacity="1"/gu)).toHaveLength(1);
    expect(january.match(/<line [^>]*opacity="0.35"/gu)).toHaveLength(11);
    // The lockup's ring brings the reader's Sun sign to the front.
    const ring = (html: string) => [...html.matchAll(/<circle [^>]*fill="(#[0-9A-Fa-f]{6})" opacity="[\d.]+"/gu)].map((match) => match[1]);
    expect(ring(markup)).toEqual(tiltedRingDots('leo').map((dot) => dot.fill));
    expect(ring(january)).toEqual(tiltedRingDots('capricorn').map((dot) => dot.fill));
    expect(ring(markup)).not.toEqual(TILTED_RING_DOTS.map((dot) => dot.fill));
  });

  it('words a tier by the first sentence of its summary: what the number means, with no advice and no months below', () => {
    expect([9, 7, 5, 3, 1].map(almanacTierLead)).toEqual([
      'The slow planets mostly help.',
      'More of the slow-planet weather helps than presses.',
      'Support and pressure arrive in about equal measure.',
      'The slow planets ask more than they give.',
      'The slow planets press hard on the chart.',
    ]);
    for (const score of [0, 2, 3.5, 6.5, 8, 10]) expect(almanacTierLead(score)).not.toMatch(/months below|career|agreements|money|health/iu);
    expect(YEARBOOK_COVER_SHARE_NOTE).not.toMatch(/[–—]/u);
  });

  describe('as a story picture to save', () => {
    /** January's edition at 55, and the longest signs line, which takes two lines, at the top score. */
    const JANUARY_STORY = 's=capricorn&v=4.2&p=6&c=55';
    const LONG = 's=sagittarius&m=sagittarius&r=sagittarius&v=10.0&p=9,9,9,9,9,9,9,9,9,9,9,9&c=70';
    const cover = (query: string) => parseYearbookCoverShare(new URLSearchParams(query))!;
    /** The renderer keeps each signs line whole with no-break spaces. */
    const nbsp = (text: string) => text.replaceAll(' ', ' ');

    it('is offered on the cover’s page under the device card’s own file name, from the cover’s query without the ref word', async () => {
      expect(YEARBOOK_COVER_SHARE_STORY_PATH).toBe('/api/og/almanac-cover-story');
      expect(YEARBOOK_COVER_STORY_FILENAME).toBe(YEARBOOK_COVER_FILENAME);
      for (const [query, kept] of [[YEAR, YEAR], [`${YEAR}&ref=card`, YEAR], [JANUARY_STORY, JANUARY_STORY], [`${JANUARY_STORY}&ref=assistant`, JANUARY_STORY], [LONG, LONG]]) {
        const res = await link(query);
        expect(res.status, query).toBe(200);
        const html = await res.text();
        expect(html, query).toContain(`<p class="story"><a href="/api/og/almanac-cover-story?${kept.replaceAll('&', '&amp;')}" download="zodiacs-2027-almanac-cover.png">Save the picture for your story</a></p>`);
        expect(html.match(/class="story"/gu), query).toHaveLength(1);
        expect(html, query).not.toMatch(/[?&;]ref=/u);
        expect(html, query).not.toMatch(/[–—]/u);
        expect(words(html), query).not.toMatch(SELLING);
        expect(html, query).not.toMatch(BIRTH);
      }
      // A query that is not a cover opens the plain page, which has nothing to save.
      expect(await (await link('')).text()).not.toContain('class="story"');
    });

    it('draws the cover as a sharp 1080 × 1920 PNG from the link and the committed tables alone, every mark inside the story’s safe area', async () => {
      const fetchSpy = vi.fn(() => { throw new Error('The cover’s story must not fetch anything.'); });
      vi.stubGlobal('fetch', fetchSpy);
      for (const query of [JANUARY_STORY, YEAR, LONG, `${JANUARY_STORY}&ref=card`]) {
        const response = await story(query);
        const png = Buffer.from(await response.arrayBuffer());
        expect(response.status, query).toBe(200);
        expect(response.headers.get('content-type')).toBe('image/png');
        expect(response.headers.get('cache-control')).toBe('no-store, max-age=0');
        expect(response.headers.get('x-robots-tag')).toContain('noindex');
        expect(Array.from(png.subarray(0, 8))).toEqual([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
        const { width, height, data } = PNG.sync.read(png);
        expect([width, height]).toEqual([1080, 1920]);
        expect(png.byteLength).toBeGreaterThan(40_000);
        expect(png.byteLength).toBeLessThan(400_000);
        // Inside the inner rule, the rows with any mark on them: between the apps' top bar and their reply bar (STORY_SAFE), the void above and below.
        const inked: number[] = [];
        for (let y = 40; y < height - 40; y += 1) {
          for (let x = 60; x < width - 60; x += 1) {
            const at = (y * width + x) * 4;
            if (Math.abs(data[at] - 6) + Math.abs(data[at + 1] - 7) + Math.abs(data[at + 2] - 9) > 6) {
              inked.push(y);
              break;
            }
          }
        }
        expect(inked[0], query).toBeGreaterThanOrEqual(STORY_SAFE.top);
        expect(inked.at(-1)!, query).toBeLessThanOrEqual(STORY_SAFE.bottom - 30);
      }
      expect(fetchSpy).not.toHaveBeenCalled();
      // Through the deployed entry too.
      const routed = await node('yearbook-cover-story', Object.fromEntries(new URLSearchParams(YEAR)));
      expect(routed.statusCode).toBe(200);
      expect(routed.headers.get('content-type')).toBe('image/png');
    }, 60_000);

    it('refuses a story for anything that is not a cover, as the preview image does', async () => {
      for (const query of NOT_A_COVER) {
        const response = await story(query);
        expect(response.status, query).toBe(400);
        expect(response.headers.get('x-robots-tag')).toContain('noindex');
      }
      expect((await story(JANUARY, 'POST')).status).toBe(405);
      // The deployed entry passes the picture its own keys alone, each once.
      expect((await node('yearbook-cover-story', { ...Object.fromEntries(new URLSearchParams(JANUARY)), fbclid: 'IwAR0' })).statusCode).toBe(400);
      expect((await node('yearbook-cover-story', { ...Object.fromEntries(new URLSearchParams(JANUARY)), d: '1998-03-20' })).statusCode).toBe(400);
      expect((await node('yearbook-cover-story', { s: 'capricorn', v: ['4.2', '4.3'], p: '7', c: '55' })).statusCode).toBe(400);
      expect((await node('yearbook-cover-story', { s: 'capricorn', v: '4.2', p: '7', c: '55' }, 'POST')).statusCode).toBe(405);
    });

    it('draws the cover’s words once each, top to bottom, with the confidence beside its basis under the cadence and the ring turned to the Sun sign', () => {
      const markup = renderMarkup(yearbookCoverStoryCard(cover(YEAR), MARKS));
      const order = [
        `>${ALMANAC_WORDS.kicker}<`, `>${ALMANAC_WORDS.shareImageTitle}<`, `>${nbsp('Sun in Leo · Moon in Scorpio · Libra rising')}<`,
        `>${ALMANAC_WORDS.yearScoreLabel}<`, '>6.6<', `>${ALMANAC_WORDS.outOfTen}<`, '>A supportive year<',
        '>J<', '>D<', `>${yearbookCoverBasis(70)}<`, '>zodiacs.org/2027-yearbook/<', 'ZODIACS',
      ];
      const at = order.map((text) => markup.indexOf(text));
      order.forEach((text, index) => expect(at[index], text).toBeGreaterThan(-1));
      expect(at).toEqual([...at].sort((a, b) => a - b));
      // The reading's confidence once, in the basis under the month initials: never beside the score or the tier.
      expect(markup.match(/Reading confidence/gu)).toHaveLength(1);
      expect([...markup.matchAll(/>([JFMASOND])</gu)].map((match) => match[1]).join('')).toBe('JFMAMJJASOND');
      expect(markup).not.toMatch(/[–—]/u);
      expect(markup).not.toMatch(SELLING);
      expect(markup).not.toMatch(BIRTH);
      // The plate: twelve rays, the year's five eclipses and Mercury's three loops, as the preview image draws it.
      expect(markup.match(/<line [^>]*stroke-linecap="round"/gu)).toHaveLength(12);
      expect(markup.match(/stroke-dasharray="2 4"/gu)).toHaveLength(1);
      // The cadence: twelve season discs, the device card's line through the twelve months, five eclipses above and Mercury's three retrogrades below, two bars each.
      expect(markup).toContain(`d="${yearbookCoverCardModel(cover(YEAR), MARKS).strip.path}"`);
      expect(markup.match(/<circle [^>]*r="6" fill="#[0-9A-F]{6}" opacity="0.95"/gu)).toHaveLength(12);
      expect(markup.match(/<circle [^>]*r="7" fill="#EEF1F7"/gu)).toHaveLength(12);
      expect(markup.match(/<circle [^>]*r="7.5" fill="#[0-9A-F]{6}"/gu)).toHaveLength(2);
      expect(markup.match(/<circle [^>]*r="6" fill="none"/gu)).toHaveLength(3);
      expect(markup.match(/<line [^>]*stroke-opacity="0.85"/gu)).toHaveLength(6);
      // The January edition: January's ray, level and point alone, the other months faint on the middle line, and its basis at 55.
      const january = renderMarkup(yearbookCoverStoryCard(cover(JANUARY_STORY), MARKS));
      expect(january.match(/<line [^>]*stroke-linecap="round"[^>]*opacity="1"/gu)).toHaveLength(1);
      expect(january.match(/<line [^>]*stroke-linecap="round"[^>]*opacity="0.35"/gu)).toHaveLength(11);
      expect(january).toContain(`d="${yearbookCoverCardModel(cover(JANUARY_STORY), MARKS).strip.path}"`);
      expect(january.match(/<circle [^>]*r="6" fill="#[0-9A-F]{6}" opacity="0.55"/gu)).toHaveLength(11);
      expect(january.match(/<circle [^>]*r="7" fill="#EEF1F7"/gu)).toHaveLength(1);
      expect(january).toContain(`>${yearbookCoverBasis(55)}<`);
      expect(january.match(/Reading confidence/gu)).toHaveLength(1);
      expect(january).not.toMatch(/Moon in|rising/u);
      // The lockup's ring, drawn last, brings the reader's Sun sign to the front.
      const ring = (html: string) => [...html.matchAll(/<circle [^>]*fill="(#[0-9A-Fa-f]{6})" opacity="[\d.]+"/gu)].map((match) => match[1]).slice(-TILTED_RING_DOTS.length);
      expect(ring(markup)).toEqual(tiltedRingDots('leo').map((dot) => dot.fill));
      expect(ring(january)).toEqual(tiltedRingDots('capricorn').map((dot) => dot.fill));
      expect(ring(markup)).not.toEqual(TILTED_RING_DOTS.map((dot) => dot.fill));
      // The longest signs line on two lines, broken between its parts: no line starts or ends on a middle dot.
      const long = renderMarkup(yearbookCoverStoryCard(cover(LONG), MARKS));
      expect(long).toContain(`>${nbsp('Sun in Sagittarius · Moon in Sagittarius')}<`);
      expect(long).toContain(`>${nbsp('Sagittarius rising')}<`);
      expect(long).not.toMatch(/ ·<|>· /u);
      expect(ring(long)).toEqual(tiltedRingDots('sagittarius').map((dot) => dot.fill));
    });

    it('is the device card’s cover line for line: its plate, its cadence strip, its signs and its baselines', () => {
      expect(ALMANAC_STORY_PLATE).toEqual(COVER_PLATE);
      expect(ALMANAC_STORY_STRIP).toEqual(COVER_STRIP);
      const { address, lockup, ...lines } = ALMANAC_STORY_LINES;
      const { address: deviceAddress, ...deviceLines } = COVER_LINES;
      expect(lines).toEqual(deviceLines);
      // The address sits a little higher than the device card's, over the device card's lockup line, so the ring clears it by more.
      expect(deviceAddress - address).toBe(4);
      expect(lockup).toBe(STORY_LOCKUP.centerY);
      for (const query of [YEAR, JANUARY, JANUARY_STORY, LONG, 's=aries&m=cancer&v=0.0&p=0&c=55', 's=pisces&m=virgo&r=gemini&v=3.1&p=0,10,5,5,5,5,5,5,5,5,5,10&c=70']) {
        const share = cover(query);
        const device = yearbookCoverCardModel(share, MARKS);
        expect(almanacStoryStrip(share, MARKS), query).toEqual(device.strip);
        expect(almanacStorySignsLines(share).join(' · '), query).toBe(device.signs.join(' · '));
      }
      expect(almanacStoryStrip(cover(YEAR), null)).toEqual(yearbookCoverCardModel(cover(YEAR), null).strip);
    });

    it('breaks the signs where the device card does, between parts, and makes a second line’s room above it so nothing under the signs moves', () => {
      expect(almanacStorySignsLines(cover(LONG))).toEqual(['Sun in Sagittarius · Moon in Sagittarius', 'Sagittarius rising']);
      expect(almanacStorySignsLines(cover(YEAR))).toEqual(['Sun in Leo · Moon in Scorpio · Libra rising']);
      expect(almanacStorySignsLines(cover(JANUARY_STORY))).toEqual(['Sun in Capricorn']);
      for (const sun of SHARE_SIGNS) {
        for (const moon of [null, ...SHARE_SIGNS]) {
          for (const rising of moon ? [null, ...SHARE_SIGNS] : [null]) {
            const signs = { sun, moon, rising };
            const lines = almanacStorySignsLines(signs);
            expect(lines.join(' · ')).toBe(yearbookCoverSignsLine(signs));
            expect(lines.length).toBeLessThanOrEqual(2);
            for (const line of lines) {
              expect(line.length).toBeLessThanOrEqual(ALMANAC_STORY_SIGNS_CHARS);
              expect(line).not.toMatch(/^[\s·]|[\s·]$/u);
            }
          }
        }
      }
      const one = almanacStoryLayout(cover(YEAR));
      const two = almanacStoryLayout(cover(LONG));
      for (const key of ['score', 'tier', 'initials', 'basis', 'address', 'lockup'] as const) expect(two[key], key).toBe(one[key]);
      expect(two.signLines).toEqual([one.signLines[0] - 40, one.signLines[0]]);
      expect([one.title - two.title, one.plateTop - two.plateTop, one.kicker - two.kicker]).toEqual([40, 30, 20]);
      for (const layout of [one, two]) {
        // The kicker's capitals inside the top of the safe area, and the lockup's ring (42 px at 28) well above its foot.
        expect(layout.kicker - 44 * 0.75).toBeGreaterThanOrEqual(STORY_SAFE.top);
        expect(layout.lockup + 21).toBeLessThanOrEqual(STORY_SAFE.bottom - 30);
        // From the top: the signs, the score, the tier, the strip and its initials, the basis, the address and the lockup, each clear of the next.
        expect(layout.score - layout.signLines.at(-1)!).toBeGreaterThanOrEqual(150);
        expect(layout.tier - layout.score).toBeGreaterThanOrEqual(60);
        expect(layout.initials - layout.tier).toBeGreaterThanOrEqual(200);
        expect(layout.basis - layout.initials).toBeGreaterThanOrEqual(40);
        expect(layout.address - layout.basis).toBeGreaterThanOrEqual(60);
        expect(layout.lockup - layout.address).toBeGreaterThanOrEqual(45);
      }
    });
  });
});
