import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import programData from '../data/horoscope-program.json';
import type { HoroscopeProgram } from './horoscope-program';
import { pageReadingFromProgram, type HoroscopePageSurface } from './horoscope-page-data';
import { MODALITY_GLOSS, horoscopeShareText, publishedSentence } from './horoscope-page-copy';
import { SIGNS } from './signs';

const program = programData as HoroscopeProgram;
const page = readFileSync(new URL('../components/HoroscopeProgramPage.astro', import.meta.url), 'utf8');
const shareRow = readFileSync(new URL('../components/ShareRow.astro', import.meta.url), 'utf8');
const DASH = /[\u2013\u2014]/u;
/** The daily page's date line, as HoroscopeProgramPage writes its kicker. */
const longDate = (iso: string) => new Intl.DateTimeFormat('en-US', {
  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC',
}).format(new Date(`${iso}T12:00:00.000Z`));

describe('what a shared horoscope says', () => {
  it('reads as one line a person would send: the sign, the day, one sentence of the reading and the link', () => {
    // The Aries reading of 2 January 2027, as published.
    const text = horoscopeShareText({
      sign: 'Aries',
      surface: 'today',
      when: 'Saturday, January 2, 2027',
      title: 'daily horoscope',
      passages: [
        'Aries, set the budget now, tomorrow wants dessert twice. Behind it, Venus and Jupiter.',
        'Settle one small thing you owe, or ask for one you are owed. The waning crescent Moon is in Scorpio.',
        'Then the rest.',
      ],
    });
    expect(text).toBe('Aries · Saturday, January 2, 2027: Settle one small thing you owe, or ask for one you are owed. Read the latest Aries horoscope:');
    expect(text).not.toMatch(DASH);
  });

  it('quotes each sign’s own sentence of the committed daily edition, word for word, and twelve different ones', () => {
    const when = longDate(program.anchorDate);
    const quoted = SIGNS.map((sign) => {
      const reading = pageReadingFromProgram(program, sign.slug, 'today');
      const text = horoscopeShareText({ sign: sign.name, surface: 'today', when, title: reading.title, passages: reading.sections.map((section) => section.body) });
      const sentence = text.match(new RegExp(`^${sign.name} · ${when}: (.+) Read the latest ${sign.name} horoscope:$`, 'u'))?.[1];
      expect(sentence, text).toBeDefined();
      // The first sentence of one of the page's own passages, and not the sky line the day opens with for all twelve signs.
      expect(reading.sections.some((section) => publishedSentence(section.body) === sentence), text).toBe(true);
      expect(sentence!.startsWith(`${sign.name}, `), text).toBe(false);
      return sentence;
    });
    expect(new Set(quoted).size, quoted.join(' | ')).toBe(12);
  });

  it('quotes the first sentence of every other period’s committed reading', () => {
    for (const sign of SIGNS) {
      for (const surface of ['tomorrow', 'weekly', 'love', 'career', 'year', 'year2026'] as const) {
        const reading = pageReadingFromProgram(program, sign.slug, surface);
        const text = horoscopeShareText({ sign: sign.name, surface, when: reading.label, title: reading.title, passages: reading.sections.map((section) => section.body) });
        expect(text, `${sign.name} ${surface}`).toContain(`${sign.name} · ${reading.label}: ${publishedSentence(reading.sections[0]!.body)} Read the `);
      }
    }
  });

  it('names the reading the link opens: the latest one, or the year it covers', () => {
    const share = (surface: HoroscopePageSurface, when: string, title: string) => horoscopeShareText({
      sign: 'Leo', surface, when, title, passages: ['Keep one promise. Then another.'],
    });
    expect(share('tomorrow', 'Sunday, January 3, 2027', 'tomorrow horoscope')).toBe('Leo · Sunday, January 3, 2027: Keep one promise. Read the latest Leo tomorrow horoscope:');
    expect(share('weekly', 'Dec 28, 2026 to Jan 3, 2027', 'weekly horoscope')).toBe('Leo · Dec 28, 2026 to Jan 3, 2027: Keep one promise. Read the latest Leo weekly horoscope:');
    expect(share('monthly', 'January 2027', 'monthly horoscope')).toBe('Leo · January 2027: Keep one promise. Read the latest Leo monthly horoscope:');
    expect(share('love', 'Saturday, January 2, 2027', 'love horoscope')).toBe('Leo · Saturday, January 2, 2027: Keep one promise. Read the latest Leo love horoscope:');
    expect(share('career', 'Saturday, January 2, 2027', 'career horoscope')).toBe('Leo · Saturday, January 2, 2027: Keep one promise. Read the latest Leo career horoscope:');
    expect(share('year', '2027', '2027 horoscope')).toBe('Leo · 2027: Keep one promise. Read the Leo 2027 horoscope:');
    expect(share('year2026', '2026', '2026 horoscope')).toBe('Leo · 2026: Keep one promise. Read the Leo 2026 horoscope:');
  });

  it('leaves the sentence out rather than send source markup or make one up', () => {
    const monthly = (lead: string) => horoscopeShareText({ sign: 'Leo', surface: 'monthly', when: 'January 2027', title: 'monthly horoscope', passages: [lead] });
    expect(monthly('## The month ahead')).toBe('Leo · January 2027: Read the latest Leo monthly horoscope:');
    expect(monthly('')).toBe('Leo · January 2027: Read the latest Leo monthly horoscope:');
  });

  it('is what the sign’s pages send, with the reading’s own title as an email’s subject', () => {
    expect(page).toContain('when: heroKicker,');
    expect(page).toContain("passages: surface === 'monthly' ? [monthlyLead] : reading.sections.map((section) => section.body),");
    expect(page).toContain('text={shareText}');
    expect(page).toContain('subject={`${sign.name} ${reading.title}, ${reading.label}`}');
    // Every other page that shares keeps its subject line.
    expect(shareRow).toContain('const encodedSubject = subject === undefined ? encodedText : encode(subject);');
    expect(shareRow.match(/mailto:\?subject=\$\{encodedSubject\}&body=\$\{encodedMessage\}/gu)).toHaveLength(2);
  });
});

describe('the modality in a sign’s facts', () => {
  it('has its plain word beside it', () => {
    expect(MODALITY_GLOSS).toEqual({ cardinal: 'starter', fixed: 'steady', mutable: 'adaptable' });
    for (const word of Object.values(MODALITY_GLOSS)) expect(word).toMatch(/^[a-z]+$/u);
  });

  it('is in the page’s own HTML and in the copy a phone measures, and the facts keep one line', () => {
    expect(page).toContain('{ label: capitalize(sign.modality), gloss: `\\u00a0(${MODALITY_GLOSS[sign.modality]})` },');
    expect(page).toContain('{fact.label}{fact.gloss && <span class="hz-hero__gloss">{fact.gloss}</span>}');
    expect(page).toContain('{fact.gloss && <span class="hz-hero__gloss" data-label={fact.gloss}></span>}');
    expect(page).toContain('.hz-hero__measure .hz-hero__gloss { order: 1; }');
    // Measured in Chrome with the site's faces and their fallbacks: from 380px the word fits beside the other facts,
    // and where it would leave no room for the ruler, the ruler goes.
    expect(page).toMatch(/@media \(max-width: 519\.5px\), \(761px <= width < 800px\) \{\s*\.hz-hero__facts > \.hz-hero__ruler \{ display: none; \}\s*\}/u);
    expect(page).toMatch(/@media \(max-width: 379\.5px\) \{\s*\.hz-hero__gloss \{ display: none; \}\s*\}/u);
  });
});
