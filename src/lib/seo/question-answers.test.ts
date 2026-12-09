// The question-style searches Search Console showed (nearly all about Gemini
// birth dates): each page answers them in the searchers' own words, and the
// FAQPage structured data repeats the visible question and answer exactly.
import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { SIGNS } from '../signs';
import { guideFacts } from '../guide-facts';
import { heritage } from '../legacy/sign-lore';
import { ZODIAC_DATES_FAQ, signUsualDates } from '../zodiac-dates';

const read = (path: string) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8');
const words = (text: string) => text.trim().split(/\s+/u).length;

/** The guide's frontmatter FAQ, read the way the content loader does for these plain double-quoted strings. */
function guideFaq(source: string): { q: string; a: string }[] {
  return [...source.matchAll(/^ {2}- q: (".*")\n {4}a: (".*")$/gmu)]
    .map(([, q, a]) => ({ q: JSON.parse(q) as string, a: JSON.parse(a) as string }));
}
const frontmatter = (source: string, field: string) =>
  JSON.parse(source.match(new RegExp(`^${field}: (".*")$`, 'mu'))?.[1] ?? 'null') as string | null;

/** Markdown prose as a reader meets it: links as their words, lines joined. */
const prose = (text: string) => text.replace(/\[([^\]]*)\]\([^)]*\)/gu, '$1').replace(/\s+/gu, ' ').trim();

const GEMINI_ANSWER = 'Gemini birthdays usually fall from May 21 to June 20 each year. The exact cutoff depends on the year and the time zone of birth, so if you were born close to either date, your birth chart shows your exact Sun sign.';

describe('Gemini guide answers the birth date question', () => {
  it('names the birth dates in the title and description', async () => {
    const source = await read('content/guides/gemini.mdx');
    expect(frontmatter(source, 'title')).toBe('Gemini Birth Dates: May 21 to June 20, Traits & Compatibility');
    const description = frontmatter(source, 'description')!;
    expect(description).toMatch(/birth dates/u);
    expect(description.length).toBeLessThanOrEqual(160);
  });

  it('asks the birth date question first, with the same answer as the section', async () => {
    const source = await read('content/guides/gemini.mdx');
    const faq = guideFaq(source);
    expect(faq.length).toBeGreaterThanOrEqual(5);
    expect(faq[0]).toEqual({ q: 'What are the Gemini birth dates?', a: GEMINI_ANSWER });
    expect(faq.map(({ q }) => q)).not.toContain('What are the Gemini dates?');

    const body = source.slice(source.indexOf('\n---', 3) + 4);
    const section = body.match(/\n## When is a Gemini birthday\?\n\n([\s\S]+?)\n\n## Personality\n/u);
    expect(section, 'the heading sits before Personality').not.toBeNull();
    expect(prose(section![1])).toBe(GEMINI_ANSWER);
    expect(section![1]).toMatch(/\[birth\s+chart\]\(\/birth-chart\/\)/u);
    expect(words(GEMINI_ANSWER)).toBeGreaterThanOrEqual(40);
    expect(words(GEMINI_ANSWER)).toBeLessThanOrEqual(60);
  });

  it('prints the visible FAQ and the FAQPage from the same frontmatter', async () => {
    const template = await read('pages/[sign]/index.astro');
    expect(template).toContain("mainEntity: guide.data.faq.map(({ q, a }) => ({\n      '@type': 'Question',\n      name: q,\n      acceptedAnswer: { '@type': 'Answer', text: a },");
    expect(template).toContain('{guide.data.faq.map(({ q, a }, index) => (');
    expect(template).toContain('<summary>{q}</summary>\n              <p>{a}</p>');
  });

  it('leaves the other eleven guides as they were', async () => {
    const dir = new URL('../../content/guides/', import.meta.url);
    const files = (await readdir(dir)).filter((name) => name.endsWith('.mdx') && name !== 'gemini.mdx');
    expect(files).toHaveLength(11);
    for (const name of files) {
      const source = await readFile(new URL(name, dir), 'utf8');
      const sign = SIGNS.find((s) => `${s.slug}.mdx` === name)!;
      expect(guideFaq(source)[0].q, name).toBe(`What are the ${sign.name} dates?`);
      expect(frontmatter(source, 'title'), name).toMatch(new RegExp(`^${sign.name}: dates, personality, compatibility & `, 'u'));
      expect(source, name).not.toMatch(/birthday\?\n/u);
    }
  });
});

describe('zodiac dates page answers its questions', () => {
  it('asks exactly the three questions people search', () => {
    expect(ZODIAC_DATES_FAQ.map(({ q }) => q)).toEqual([
      'What are the dates for each zodiac sign?',
      'Why do zodiac dates change each year?',
      'What sign am I if I was born on the cusp?',
    ]);
    expect(ZODIAC_DATES_FAQ[0].a).toBe('Each zodiac sign covers about 30 days, starting around the March equinox. The usual dates are: Aries, March 21 to April 19; Taurus, April 20 to May 20; Gemini, May 21 to June 20; Cancer, June 21 to July 22; Leo, July 23 to August 22; Virgo, August 23 to September 22; Libra, September 23 to October 22; Scorpio, October 23 to November 21; Sagittarius, November 22 to December 21; Capricorn, December 22 to January 19; Aquarius, January 20 to February 18; Pisces, February 19 to March 20. The exact change moment moves a little each year, so people born on a boundary day should check their birth chart.');
    for (const { a } of ZODIAC_DATES_FAQ.slice(1)) {
      expect(words(a)).toBeGreaterThanOrEqual(40);
      expect(words(a)).toBeLessThanOrEqual(60);
    }
  });

  it('lists all twelve ranges, each as the sign guides print it', () => {
    expect(guideFacts(SIGNS[2], heritage('gemini').principalStar).longRange).toBe('May 21 to June 20');
    const answer = ZODIAC_DATES_FAQ[0].a;
    let from = 0;
    for (const sign of SIGNS) {
      const range = `${sign.name}, ${guideFacts(sign, heritage(sign.slug).principalStar).longRange}`;
      expect(signUsualDates(sign)).toBe(range);
      const at = answer.indexOf(range, from);
      expect(at, `${sign.name} in zodiac order`).toBeGreaterThan(from);
      from = at;
    }
  });

  it('puts the heading above the table and prints the FAQ and FAQPage from one list', async () => {
    const page = await read('pages/learn/zodiac-dates/index.astro');
    const heading = page.indexOf('>What are the zodiac sign dates?</h2>');
    expect(heading).toBeGreaterThan(0);
    expect(heading).toBeLessThan(page.indexOf('<table'));
    expect(page.indexOf('ZODIAC_DATES_FAQ.map(({ q, a }, index)')).toBeGreaterThan(page.indexOf('</table>'));
    expect(page).toContain("'@type': 'FAQPage',\n    mainEntity: ZODIAC_DATES_FAQ.map(({ q, a }) => ({");
    expect(page).toContain('<summary>{q}</summary>\n              <p>{a}</p>');
  });
});

const ADDED = [
  {
    page: 'pages/void-of-course-moon/index.astro',
    q: 'Is the Moon void of course right now?',
    a: "'The “Right now” card near the top of this page says whether the Moon is void of course and, if not, when the next void begins. A void runs from the Moon’s last exact major aspect to the Sun or a planet until it enters the next sign. This is a timing fact, not a prediction.'",
  },
  {
    page: 'pages/mercury-retrograde/index.astro',
    q: 'Is Mercury in retrograde right now?',
    a: "'To see whether Mercury is retrograde, check the dates table: Mercury is retrograde between each listed start and end date. Mercury is the faster, inner planet: when it overtakes Earth on the inside, it looks from Earth like it moves backward, about three or four times a year for roughly three weeks.'",
  },
  {
    page: 'pages/rising-sign/index.astro',
    q: 'How do I find my rising sign without my birth time?',
    a: "'An exact rising sign needs a birth time, because the rising sign changes about every two hours. Look for the time on a birth certificate first, then hospital records or family memory. If you only know it roughly, enter your best guess in the birth chart and use “Check a time window” on the result.'",
  },
];

describe('the rising sign answer without a birth time', () => {
  it('names the record sources the page already lists and a check the birth chart really offers', async () => {
    const answer = ADDED[2].a.slice(1, -1);
    expect(words(answer)).toBeGreaterThanOrEqual(40);
    expect(words(answer)).toBeLessThanOrEqual(60);
    const page = await read('pages/rising-sign/index.astro');
    expect(page).toContain('A birth certificate is the best source; hospital records and family memory come next.');
    const birthChart = await read('pages/birth-chart/index.astro');
    expect(birthChart).toContain('On the result, <em>Check a time window</em> shows');
    const entry = await read('islands/BirthTimeWindowEntry.tsx');
    expect(entry).toContain("'Check a time window'");
  });
});

describe('tool pages answer the right-now questions', () => {
  it.each(ADDED)('$page: one faq list feeds both the visible answers and the FAQPage', async ({ page, q, a }) => {
    const source = await read(page);
    expect(source).toContain(`    q: '${q}',\n    a: ${a},\n`);
    expect(source).toContain("'@type': 'FAQPage',\n    mainEntity: faq.map(({ q, a }) => ({");
    expect(source).toMatch(/\{faq\.map\(\(\{ q, a(?:, link)? \}(?:, index)?\) => \(/u);
  });

  it('points the void-of-course answer at the "Right now" card the page prints above its FAQ', async () => {
    const source = await read('pages/void-of-course-moon/index.astro');
    const card = source.indexOf('<span class="mono--label">Right now</span>');
    expect(card).toBeGreaterThan(0);
    expect(card).toBeLessThan(source.indexOf('<summary>{q}</summary>'));
    // The card states both answers: void now, or not void and when the next one begins.
    expect(source).toContain('the Moon is void of course in ${signName(status.current.sign)}');
    expect(source).toContain('the Moon is not void of course. The next void begins');
  });

  it('points the Mercury answer at the dates table, never at a build-time "right now"', async () => {
    const source = await read('pages/mercury-retrograde/index.astro');
    const answer = ADDED[1].a.slice(1, -1);
    expect(answer).not.toContain('${status}');
    expect(answer).not.toMatch(/right now|today/u);
    expect(words(answer)).toBeGreaterThanOrEqual(40);
    expect(words(answer)).toBeLessThanOrEqual(60);
    // The table it points to lists each window's start and end dates, above the FAQ.
    expect(source).toContain('<td data-label="Window">{w.label}</td>');
    expect(source.indexOf('<table')).toBeLessThan(source.indexOf('<summary>{q}</summary>'));
    // Same direction as the neighbouring answer: Mercury overtakes Earth on the inside.
    expect(answer).toContain('overtakes Earth on the inside');
    expect(source).toContain('three or four times a year it overtakes us on the inside');
  });

  it('keeps the Mercury count the page already states', async () => {
    const source = await read('pages/mercury-retrograde/index.astro');
    expect(source.match(/three or four times a year/gu)).toHaveLength(3);
    // The answer's year is the table's last year: 2030 with the committed sky data.
    const sky = JSON.parse(await read('data/sky.json')) as { to: string };
    expect(new Date(Date.parse(sky.to) - 1).getUTCFullYear()).toBe(2030);
  });

  it('dates the changed English pages 2026-12-09 and leaves their translations alone', async () => {
    const sitemap = await read('pages/sitemap.xml.ts');
    expect(sitemap).toContain("const QUESTION_ANSWERS_LASTMOD = '2026-12-09';");
    expect(sitemap).toContain("const QUESTION_ANSWERS_ROUTES = new Set(['/learn/zodiac-dates/', '/mercury-retrograde/', '/rising-sign/', '/void-of-course-moon/']);");
    // The Gemini guide's translations take the date its `updated` field held before this change.
    expect(sitemap).toContain("const QUESTION_ANSWERS_PREVIOUS_LASTMOD = new Map<string, string>([['/gemini/', '2026-10-16']]);");
    // The English bump runs on `urls` only, after the localized copies are made.
    const copies = sitemap.indexOf('const localizedUrls = urls.flatMap(');
    const bump = sitemap.indexOf('if (QUESTION_ANSWERS_ROUTES.has(url.loc)) url.lastmod = laterDate(url.lastmod, QUESTION_ANSWERS_LASTMOD);');
    expect(copies).toBeGreaterThan(0);
    expect(bump).toBeGreaterThan(copies);
    expect(sitemap.slice(bump - 40, bump)).toContain('for (const url of urls) {');
    const guide = await read('content/guides/gemini.mdx');
    expect(guide).toMatch(/^updated: 2026-12-09$/mu);
  });

  it('moves the zodiac dates Article’s dateModified, not its datePublished or the dataset’s dates', async () => {
    const page = await read('pages/learn/zodiac-dates/index.astro');
    expect(page).toContain("const PAGE_DATE = '2026-10-16';");
    expect(page).toContain("const ARTICLE_MODIFIED = '2026-12-09';");
    expect(page).toContain('    datePublished: PAGE_DATE,\n    dateModified: ARTICLE_MODIFIED,\n    author: EDITOR_AUTHOR,');
    expect(page).toContain('  datePublished: PAGE_DATE,\n  dateModified: PAGE_DATE,\n  temporalCoverage:');
  });

  it('writes no dash in any new answer', () => {
    const texts = [GEMINI_ANSWER, ...ZODIAC_DATES_FAQ.flatMap(({ q, a }) => [q, a]), ...ADDED.flatMap(({ q, a }) => [q, a])];
    for (const text of texts) expect(text).not.toMatch(/[–—]/u);
  });
});
