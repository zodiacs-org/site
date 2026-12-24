import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';
import { localMomentLabel } from './events/countdown';
import { SIGNS } from './signs';
import { prepareLocalTime, resolveLocalToUtc } from './time/localToUtc';
import { yearMomentAt } from './year-moment-2027.mjs';
import { YEAR_MOMENT_DATE_NOTES, localDayShift, yearMomentLabel, yearMomentLocalLine } from './year-moment-local';

const DASHES = /[‒-―−]/u;
const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8');
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/**
 * Zones on both sides of each 2027 moment's date line: behind UTC by whole
 * hours, by half an hour (St. John's) and by eleven (Pago Pago); ahead by a
 * half hour (Kolkata), three quarters (Kathmandu, Chatham) and fourteen hours
 * (Kiritimati); north and south of the equator, in and out of daylight saving.
 */
const ZONES = [
  'UTC', 'Europe/London', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/St_Johns',
  'Pacific/Pago_Pago', 'Asia/Kolkata', 'Asia/Kathmandu', 'Asia/Shanghai', 'Asia/Tokyo', 'Australia/Sydney',
  'Pacific/Chatham', 'Pacific/Kiritimati',
];

const LINE = new RegExp(
  `^Your time: (${WEEKDAYS.join('|')}), (${MONTHS.join('|')}) (\\d{1,2}), (\\d{4})(?:,| at) (\\d{1,2}):(\\d{2})\\s(AM|PM)`
  + ` \\(([^)]+)\\)\\.(?: That is a day (earlier|later) than the UTC date\\.)?$`,
  'u',
);

/** The words of a line read back: the wall date and time it prints, the zone it names and the note it gives. */
function readLine(line: string) {
  const match = LINE.exec(line);
  if (!match) throw new Error(`Not a local line: ${line}`);
  const [, weekday, month, day, year, hour, minute, half, zone, note] = match;
  const hours = (Number(hour) % 12) + (half === 'PM' ? 12 : 0);
  const date = `${year}-${String(MONTHS.indexOf(month) + 1).padStart(2, '0')}-${day.padStart(2, '0')}`;
  return { weekday, date, time: `${String(hours).padStart(2, '0')}:${minute}`, zone: zone.replace(/ /gu, '_'), note: note ?? null };
}

describe('the biggest moment of 2027 on the reader\'s own clock', () => {
  it('names the same instant as the UTC line above it, read back through the site\'s own time zone resolver', async () => {
    let changed = 0;
    for (const sign of SIGNS) {
      const at = yearMomentAt(sign.slug);
      for (const zone of ZONES) {
        const line = yearMomentLocalLine(at, zone);
        const words = readLine(line);
        expect(words.zone, `${sign.slug} ${zone}`).toBe(zone);
        await prepareLocalTime(words.date, zone);
        const back = resolveLocalToUtc(words.date, words.time, zone);
        expect(`${back.utc.toISOString().slice(0, 16)}Z`, `${sign.slug} ${zone}: ${line}`).toBe(at);
        expect(back.flags.filter((flag) => flag === 'dst-gap' || flag === 'dst-fold'), line).toEqual([]);
        // The weekday is the printed date's own.
        expect(WEEKDAYS[new Date(`${words.date}T00:00:00Z`).getUTCDay()], line).toBe(words.weekday);
        // The note says so exactly when the reader's date is not the UTC date, and which way.
        const shift = Math.round((Date.parse(`${words.date}T00:00:00Z`) - Date.parse(`${at.slice(0, 10)}T00:00:00Z`)) / 86_400_000);
        expect(words.note, line).toBe(shift < 0 ? 'earlier' : shift > 0 ? 'later' : null);
        expect(localDayShift(at, zone), line).toBe(shift);
        if (shift !== 0) changed += 1;
        expect(line, line).not.toMatch(DASHES);
      }
    }
    // The grid crosses the date line both ways for every kind of moment.
    expect(changed).toBeGreaterThanOrEqual(30);
  });

  it('says when the reader\'s date is not the UTC one, either way', () => {
    // Saturn turns forward at 02:46 UTC on December 24: still December 23 across the Americas.
    expect(yearMomentLocalLine(yearMomentAt('aries'), 'America/New_York'))
      .toMatch(/^Your time: Thu, December 23, 2027(,| at) 9:46\sPM \(America\/New York\)\. That is a day earlier than the UTC date\.$/u);
    // Jupiter enters Virgo at 04:49 UTC on July 26: July 25 on the west coast of the United States.
    expect(yearMomentLocalLine(yearMomentAt('gemini'), 'America/Los_Angeles'))
      .toMatch(/^Your time: Sun, July 25, 2027(,| at) 9:49\sPM \(America\/Los Angeles\)\. That is a day earlier than the UTC date\.$/u);
    // The ring of fire at 15:59 UTC on February 6 is already February 7 in Tokyo.
    expect(yearMomentLocalLine(yearMomentAt('aquarius'), 'Asia/Tokyo'))
      .toMatch(/^Your time: Sun, February 7, 2027(,| at) 12:59\sAM \(Asia\/Tokyo\)\. That is a day later than the UTC date\.$/u);
    // In London the eclipse keeps its date, and the line adds no note.
    expect(yearMomentLocalLine(yearMomentAt('leo'), 'Europe/London'))
      .toMatch(/^Your time: Mon, August 2, 2027(,| at) 11:06\sAM \(Europe\/London\)\.$/u);
    expect(YEAR_MOMENT_DATE_NOTES).toEqual({
      earlier: 'That is a day earlier than the UTC date.',
      later: 'That is a day later than the UTC date.',
    });
  });

  it('can leave out a long zone name and keep the date, the time and the note', () => {
    const at = yearMomentAt('aries');
    const full = yearMomentLocalLine(at, 'America/Argentina/Buenos_Aires');
    expect(full).toContain('(America/Argentina/Buenos Aires).');
    expect(yearMomentLocalLine(at, 'America/Argentina/Buenos_Aires', { zone: false }))
      .toBe(full.replace(' (America/Argentina/Buenos Aires)', ''));
    expect(() => yearMomentLocalLine('not an instant', 'UTC')).toThrow(RangeError);
  });

  it('says the date and time in the event pages\' own words, and imports nothing to do it', () => {
    const zones = [...ZONES, 'America/North_Dakota/New_Salem', 'America/Argentina/Rio_Gallegos', 'Antarctica/DumontDUrville', undefined];
    for (const sign of SIGNS) {
      const at = yearMomentAt(sign.slug);
      for (const zone of zones) {
        const words = localMomentLabel(at, zone);
        expect(yearMomentLabel(at, zone), `${sign.slug} ${zone}`).toBe(words);
        expect(yearMomentLabel(at, zone, { zone: false }), `${sign.slug} ${zone}`).toBe(words.replace(/ \([^)]*\)$/u, ''));
      }
    }
    // Nothing for the bundler to share with the event pages' countdown, so
    // the block's script goes into the page and theirs stays in theirs.
    expect(read('src/lib/year-moment-local.ts')).not.toMatch(/^\s*(import|export \* from|export \{[^}]*\} from)\b/mu);
  });
});

/** The block's own script, with its one import handed in, run against a stand-in for the page. */
function blockScript(): (document: unknown, intl: unknown, line: typeof yearMomentLocalLine) => void {
  const source = read('src/components/HoroscopeYearMoment.astro');
  const scripts = [...source.matchAll(/<script>([\s\S]*?)<\/script>/gu)].map(([, body]) => body);
  expect(scripts).toHaveLength(1);
  const [body] = scripts;
  expect(body).toMatch(/^\s*import \{ yearMomentLocalLine \} from '\.\.\/lib\/year-moment-local';$/mu);
  const js = ts.transpileModule(body.replace(/^\s*import .*$/mu, ''), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
  }).outputText;
  return new Function('document', 'Intl', 'yearMomentLocalLine', js) as never;
}

interface StandIn {
  parentElement: unknown;
  textContent: string;
  hidden: boolean;
  getBoundingClientRect(): { height: number };
}

/**
 * A block whose UTC line names `at`, and whose box holds the two lines held
 * for it (41 px) while it is empty or what `fits` lets through, and grows to
 * three (61 px) for a line that does not fit.
 */
function standIn(at: string | null, fits: (text: string) => boolean = () => true): StandIn {
  const time = at ? { dateTime: at } : null;
  return {
    parentElement: { querySelector: (selector: string) => (selector === '.ymoment__date time' ? time : null) },
    textContent: '',
    hidden: false,
    getBoundingClientRect() { return { height: this.textContent === '' || fits(this.textContent) ? 41 : 61 }; },
  };
}

function runOn(boxes: StandIn[], zone: string | undefined, line: typeof yearMomentLocalLine = yearMomentLocalLine) {
  const page = { querySelectorAll: (selector: string) => (selector === '[data-year-moment-local]' ? boxes : []), fonts: { ready: Promise.resolve() } };
  const intl = { DateTimeFormat: () => ({ resolvedOptions: () => ({ timeZone: zone }) }) };
  blockScript()(page, intl, line);
}

describe('the 2027 block on the page', () => {
  it('writes the reader\'s line from the instant of the UTC line in the same block', async () => {
    const boxes = SIGNS.map((sign) => standIn(yearMomentAt(sign.slug)));
    runOn(boxes, 'America/New_York');
    SIGNS.forEach((sign, index) => {
      expect(boxes[index].textContent, sign.slug).toBe(yearMomentLocalLine(yearMomentAt(sign.slug), 'America/New_York'));
      expect(boxes[index].hidden, sign.slug).toBe(false);
    });
  });

  it('keeps the box\'s height: a line too long for it loses only the zone\'s name', async () => {
    const at = yearMomentAt('aries');
    const box = standIn(at, (text) => !text.includes('('));
    runOn([box], 'America/Argentina/Buenos_Aires');
    expect(box.textContent).toBe(yearMomentLocalLine(at, 'America/Argentina/Buenos_Aires', { zone: false }));
    expect(box.textContent).toMatch(/^Your time: Thu, December 23, 2027(,| at) 11:46\sPM\. That is a day earlier than the UTC date\.$/u);
    await Promise.resolve();
    expect(box.textContent).not.toContain('(');
    // A line that needs more lines even without the name keeps all its words.
    const larger = standIn(at, () => false);
    runOn([larger], 'America/New_York');
    expect(larger.textContent).toBe(yearMomentLocalLine(at, 'America/New_York', { zone: false }));
    expect(larger.hidden).toBe(false);
  });

  it('writes the line on the browser\'s own clock, unnamed, when the browser names a zone it will not format in', async () => {
    const at = yearMomentAt('aries');
    expect(() => yearMomentLocalLine(at, 'Mars/Olympus_Mons')).toThrow(RangeError);
    const box = standIn(at);
    runOn([box], 'Mars/Olympus_Mons');
    expect(box.textContent).toBe(yearMomentLocalLine(at, undefined, { zone: false }));
    expect(box.textContent).toMatch(/^Your time: \w{3}, December 2[34], 2027(,| at) \d{1,2}:\d{2}\s[AP]M\.( That is a day (earlier|later) than the UTC date\.)?$/u);
    expect(box.hidden).toBe(false);
    await Promise.resolve();
    expect(box.textContent).not.toContain('(');
  });

  it('takes the box away, leaving no gap, when the line cannot be written', async () => {
    const at = yearMomentAt('aries');
    // A formatter that throws whatever it is given.
    const failing = standIn(at);
    runOn([failing], 'America/New_York', () => { throw new RangeError('no formatter'); });
    expect(failing.textContent).toBe('');
    expect(failing.hidden).toBe(true);
    // A formatter that throws only when it is given a zone: the line without one.
    const zoned = standIn(at);
    runOn([zoned], 'America/New_York', (atIso, timeZone, options) => {
      if (timeZone) throw new RangeError('no formatter for this zone');
      return yearMomentLocalLine(atIso, timeZone, options);
    });
    expect(zoned.textContent).toBe(yearMomentLocalLine(at, undefined, { zone: false }));
    expect(zoned.hidden).toBe(false);
    // No instant above the box to read.
    const nothing = standIn(null);
    runOn([nothing], 'America/New_York');
    expect(nothing.textContent).toBe('');
    expect(nothing.hidden).toBe(true);
    // Nothing comes back once the fonts are in.
    await Promise.resolve();
    expect(failing.hidden).toBe(true);
    expect(nothing.hidden).toBe(true);
  });

  it('holds the box from the first paint, draws nothing without JavaScript and keeps it clear of the painting', () => {
    const block = read('src/components/HoroscopeYearMoment.astro');
    const markup = block.slice(block.indexOf('<div class="ymoment">'), block.indexOf('</div>'));
    // Under the UTC date and time, empty until the script writes it, so the page's own words are unchanged.
    expect(markup).toMatch(/<\/p>\n {2}<p class="ymoment__local" data-year-moment-local><\/p>\n {2}<noscript><style>\.ymoment__local\{display:none!important\}<\/style><\/noscript>\n {2}<p class="ymoment__line">/u);
    const rule = block.match(/\.ymoment \.ymoment__local \{[^}]+\}/u)?.[0] ?? '';
    for (const declaration of ['--local-lines: 2;', 'width: 34em;', 'max-width: 100%;', 'min-height: calc(var(--local-lines) * 1.45em);', 'line-height: 1.45;']) {
      expect(rule, declaration).toContain(declaration);
    }
    // It grows with larger text rather than cut a word.
    expect(rule).not.toMatch(/(^|[\s;{])height:/u);
    expect(rule).not.toContain('overflow');
    expect(block).toContain('.ymoment .ymoment__local[hidden] { display: none; }');
    expect(block).toContain('.ymoment .ymoment__local { --local-lines: 3; margin-top: 4px; }');
    // Beside the painting 34em of the line at 16px, narrower where it comes closest to the words, and narrower still with larger text.
    expect(block).toContain('.ymoment .ymoment__local { width: calc(476px - 6 * (1rem - 16px)); }');
    expect(block).toMatch(/@media \(919\.5px < width < 1024px\) \{\s*\.ymoment \.ymoment__local \{ width: calc\(364px - 6 \* \(1rem - 16px\)\); \}\s*\}/u);
    expect(block).toMatch(/@media \(1024px <= width < 1120px\) \{\s*\.ymoment \.ymoment__local \{ width: calc\(392px - 6 \* \(1rem - 16px\)\); \}\s*\}/u);
    expect(read('src/styles/tokens.css')).toContain('--text-sm: 0.875rem;');
    // The frame is 548 px at the usual text size and grows with larger text.
    expect(block).toContain(':global(.program__hero.hz-hero[data-year-moment]) { height: max(548px, 34.25rem); }');
  });
});
