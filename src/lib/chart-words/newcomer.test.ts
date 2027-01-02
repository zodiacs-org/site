import { afterEach, describe, expect, it, vi } from 'vitest';
import { boundaryLine, boundaryNote } from './boundary';
import { NOT_REALLY, REPLY_MS, notReally, symbolPicker } from './reader';
import { BEGINNER_ASPECTS, aspectMeaning, personalThread, plainAspect } from '../../islands/explorer/tour/personal';
import { aspectLine } from '../../islands/explorer/young-readings';

describe('newcomer words', () => {
  it('names the planets a date without a time leaves out, once, in plain words', () => {
    expect(boundaryNote([])).toBeNull();
    expect(boundaryNote(['Mars'])).toBe('Mars was near a sign boundary on your birth date, so it is left out of the simple cards until you add a birth time.');
    expect(boundaryNote(['Venus', 'Mars'], 'other')).toBe('Venus and Mars were near a sign boundary on that birth date, so they are left out of the simple cards until you add a birth time.');
    expect(boundaryNote(['Mercury'], 'famous')).toContain('since no birth time is known');
    // A planet this close to a boundary may never cross it that day, so the note never says it changed sign.
    for (const subject of ['self', 'other', 'famous'] as const) {
      expect(boundaryNote(['Sun', 'Mercury', 'Mars'], subject)).not.toMatch(/chang/iu);
    }
  });

  it('says the same under the reader\'s whole chart in one line, where its wheel has no symbol for them', () => {
    expect(boundaryLine([])).toBeNull();
    expect(boundaryLine(['Mars'])).toBe('Mars was near a sign boundary, so it waits for a birth time.');
    expect(boundaryLine(['Mercury', 'Mars'], 'other')).toBe('Mercury and Mars were near a sign boundary, so they wait for a birth time.');
    expect(boundaryLine(['Venus'], 'famous')).toBe('Venus was near a sign boundary, so it is left out.');
    for (const subject of ['self', 'other', 'famous'] as const) {
      expect(boundaryLine(['Sun', 'Venus', 'Mars'], subject)).not.toMatch(/chang|[\u2013\u2014]/iu);
    }
  });

  it('adds that line to what the whole chart says while it is being read, and only when something was left out', async () => {
    const source = await (await import('node:fs/promises')).readFile(new URL('./reader.ts', import.meta.url), 'utf8');
    expect(source).toContain('const leftOut = boundaryLine(model.boundaryOmitted, subject);');
    expect(source).toContain("`${n ? `${n} of ${total} read. ` : ''}${tap} any symbol to read it.${leftOut ? ` ${leftOut}` : ''}`");
  });

  it('answers "Not really" calmly, in turn, about the chart and not the reader', () => {
    // Long enough to read the longest answer back, about twenty words, before the next card comes.
    expect(REPLY_MS).toBe(3400);
    const words = Math.max(...NOT_REALLY.map((line) => notReally(NOT_REALLY.indexOf(line), 'self').split(/\s+/u).length));
    expect(words).toBeLessThanOrEqual(20);
    expect(REPLY_MS / words).toBeGreaterThanOrEqual(170);
    expect(notReally(0, 'self')).toContain('your chart');
    expect(notReally(0, 'other')).toContain('their chart');
    expect(notReally(0, 'famous')).toContain('this chart');
    expect(notReally(NOT_REALLY.length, 'self')).toBe(notReally(0, 'self'));
    for (const line of NOT_REALLY) expect(line).not.toMatch(/[\u2013\u2014]/u);
  });

  describe('the picker of symbols', () => {
    afterEach(() => vi.unstubAllGlobals());
    const picker = (subject?: 'self' | 'other' | 'famous') => {
      const made = { attributes: new Map<string, string>(), options: [] as { text: string; value: string }[], className: '', onchange: null as unknown };
      vi.stubGlobal('document', { createElement: () => ({ ...made, setAttribute: (name: string, value: string) => made.attributes.set(name, value), add: (option: { text: string; value: string }) => made.options.push(option) }) });
      vi.stubGlobal('Option', class { constructor(public text: string, public value: string) {} });
      const symbols = [{ n: 0, id: 'Sun', label: 'Who you are' }, { n: 1, id: 'Moon', label: 'What you feel' }] as unknown as Parameters<typeof symbolPicker>[0];
      symbolPicker(symbols, () => {}, subject);
      return { label: made.attributes.get('aria-label'), first: made.options[0]?.text, count: made.options.length };
    };

    it('asks about your chart, their chart or this chart, as the chart is', () => {
      expect(picker()).toEqual({ label: 'Choose a part of your chart', first: 'Choose a part of your chart', count: 3 });
      expect(picker('other')).toEqual({ label: 'Choose a part of their chart', first: 'Choose a part of their chart', count: 3 });
      expect(picker('famous')).toEqual({ label: 'Choose a part of this chart', first: 'Choose a part of this chart', count: 3 });
    });

    it('is told whose chart it is, in the reader and on the page', async () => {
      const read = async (file: string) => (await import('node:fs/promises')).readFile(new URL(file, import.meta.url), 'utf8');
      expect(await read('./reader.ts')).toContain("symbolPicker(symbols, (n) => openAt(n), subject)");
      expect(await read('./sheet.ts')).toMatch(/symbolPicker\(model\.symbols, \(n, from\) => \{[\s\S]*?\}, model\.subject\)\);/u);
    });
  });

  it('keeps the Astrofolio chip in the phone bar on consumer pages too', async () => {
    const source = await (await import('node:fs/promises')).readFile(new URL('../../components/SiteNav.astro', import.meta.url), 'utf8');
    expect(source).toContain('const showCollection = true;');
    expect(source).not.toMatch(/nav--consumer|showsHeaderCollectionChip/u);
  });

  it('threads one true thing about the chart through the tour', () => {
    const bodies = [{ body: 'Sun', lon: 130, house: 10 }, { body: 'Moon', lon: 250, house: null }];
    expect(personalThread('zodiac', { bodies, asc: null, uncertainMoon: false })).toBe('Your Sun sits in Leo. That is the sign people mean when they ask for yours.');
    expect(personalThread('horizon', { bodies, asc: 215, uncertainMoon: false })).toContain('Your Rising sign is Scorpio');
    expect(personalThread('horizon', { bodies, asc: null, uncertainMoon: false })).toBeNull();
    expect(personalThread('planets', { bodies, asc: null, uncertainMoon: false })).toBe('Your Moon is in Sagittarius, a free sign: that is how your feelings tend to move.');
    // An unsettled Moon says nothing rather than guess.
    expect(personalThread('planets', { bodies, asc: null, uncertainMoon: true })).toBeNull();
    expect(personalThread('houses', { bodies, asc: null, uncertainMoon: false })).toContain('10th house, the area of career and reputation');
    expect(personalThread('aspects', { bodies, asc: null, uncertainMoon: false, loudest: { a: 'Sun', b: 'Pluto', type: 'square' } })).toBe('Your loudest pattern: Sun and Pluto pulling against each other.');
    // A Sun the birth date leaves near a sign boundary is given no sign, and no house either.
    expect(personalThread('zodiac', { bodies, asc: null, uncertainMoon: false, uncertainSun: true })).toBe('Your Sun was near a sign boundary on your birth date, so a birth time is needed to be sure of its sign.');
    expect(personalThread('zodiac', { bodies, asc: null, uncertainMoon: false, uncertainSun: true })).not.toContain('Leo');
    expect(personalThread('houses', { bodies, asc: null, uncertainMoon: false, uncertainSun: true })).toBeNull();
    expect(plainAspect('Venus', 'trine', 'Mars')).toBe('Venus and Mars in easy flow with each other');
  });

  it('speaks of somebody else’s chart as theirs, all through the tour', () => {
    const bodies = [{ body: 'Sun', lon: 130, house: 2 }, { body: 'Moon', lon: 250, house: null }];
    const other = { bodies, asc: 215, uncertainMoon: false, subject: 'other' as const };
    expect(personalThread('zodiac', other)).toBe('Their Sun sits in Leo. That is the sign people mean when they ask for theirs.');
    expect(personalThread('horizon', other)).toBe('Their Rising sign is Scorpio: the sign coming up in the east as they were born, and how people first meet them.');
    expect(personalThread('planets', other)).toBe('Their Moon is in Sagittarius, a free sign: that is how their feelings tend to move.');
    expect(personalThread('houses', other)).toBe('Their Sun is in the 2nd house, the area of money and what they value. That is where they most like to shine.');
    expect(personalThread('aspects', { ...other, loudest: { a: 'Sun', b: 'Pluto', type: 'square' } })).toBe('Their loudest pattern: Sun and Pluto pulling against each other.');
    expect(personalThread('zodiac', { ...other, uncertainSun: true })).toBe('Their Sun was near a sign boundary on their birth date, so a birth time is needed to be sure of its sign.');
    for (const chapter of ['zodiac', 'horizon', 'planets', 'houses']) expect(personalThread(chapter, other)).not.toMatch(/\byou(r|rs|rself)?\b/iu);
    const first = [{ body: 'Sun', lon: 130, house: 1 }];
    expect(personalThread('houses', { bodies: first, asc: 100, uncertainMoon: false, subject: 'other' })).toContain('the area of themselves and first impressions');
  });

  it('reads the tenth house as school and goals for someone under 18', () => {
    const bodies = [{ body: 'Sun', lon: 130, house: 10 }];
    expect(personalThread('houses', { bodies, asc: 40, uncertainMoon: false, young: true })).toBe('Your Sun is in the 10th house, the area of school and goals. That is where you most like to shine.');
    expect(personalThread('houses', { bodies, asc: 40, uncertainMoon: false, young: true })).not.toMatch(/career|job|reputation/u);
    expect(personalThread('houses', { bodies, asc: 40, uncertainMoon: false, young: false })).toContain('career and reputation');
    expect(Object.values(BEGINNER_ASPECTS).map((row) => row.chip)).toEqual(['Close pair', 'Easy step', 'In sync', 'Push and pull', 'Face to face']);
  });

  it('opens the chapters that had no line of their own on the chart too, and only on what it settles', () => {
    const bodies = [{ body: 'Sun', lon: 130, house: 10 }, { body: 'Moon', lon: 250, house: null }];
    // The first chapter opens on the portrait; only a Sun that waits for a birth time needs this line instead.
    expect(personalThread('sky', { bodies, asc: null, uncertainMoon: false })).toBeNull();
    expect(personalThread('sky', { bodies, asc: null, uncertainMoon: false, uncertainSun: true }))
      .toBe('Your chart is drawn from your birth date alone. A birth time would settle which sign your Sun is in, and add your Rising sign.');
    expect(personalThread('no-houses', { bodies, asc: null, uncertainMoon: true })).toBe('Without a birth time, your chart has no Rising sign and no houses yet.');
    expect(personalThread('no-houses', { bodies, asc: 40, uncertainMoon: false })).toBeNull();
    // With the Moon unsettled the next planet the date settles speaks, never one it leaves near a sign boundary.
    const untimed = { asc: null, uncertainMoon: true, timeKnown: false };
    expect(personalThread('planets', { ...untimed, bodies: [...bodies, { body: 'Mercury', lon: 61 }, { body: 'Venus', lon: 200 }] }))
      .toBe('Your Venus is in Libra, a fair sign: that is how your taste tends to run.');
    expect(personalThread('planets', { ...untimed, bodies: [...bodies, { body: 'Mercury', lon: 75 }] }))
      .toBe('Your Mercury is in Gemini, a curious sign: that is how your mind tends to work.');
    expect(personalThread('planets', { ...untimed, subject: 'other', bodies: [...bodies, { body: 'Mars', lon: 15 }] }))
      .toBe('Their Mars is in Aries, a bold sign: that is how they tend to go after what they want.');
    expect(personalThread('planets', { ...untimed, bodies: [...bodies, { body: 'Mercury', lon: 61 }, { body: 'Jupiter', lon: 100 }] }))
      .toBe('Your Jupiter is in Cancer, a tender sign: that is how you tend to grow.');
    expect(personalThread('planets', { ...untimed, bodies: [...bodies, { body: 'Mercury', lon: 61 }] })).toBeNull();
  });

  it('ends on the chart’s balance of elements, counting only the planets the chart settles', () => {
    const at = (lons: number[]) => ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']
      .map((body, i) => ({ body, lon: lons[i] }));
    const timed = { asc: 10, uncertainMoon: false, timeKnown: true };
    // Fire four, earth three, air two, water one.
    expect(personalThread('whole', { ...timed, bodies: at([15, 135, 255, 45, 165, 285, 75, 195, 105, 20]) }))
      .toBe('Four of your ten planets are in fire signs, more than in any other element.');
    expect(personalThread('whole', { ...timed, bodies: at([15, 135, 255, 45, 165, 285, 75, 195, 105, 225]) }))
      .toBe('Fire and earth signs tie for the most of your planets, with three each.');
    expect(personalThread('whole', { ...timed, subject: 'other', bodies: at([15, 135, 255, 45, 165, 285, 75, 195, 315, 105]) }))
      .toBe('Fire, earth and air signs tie for the most of their planets, with three each.');
    // Without a birth time an unsettled Moon is not counted, and the line says what it counts.
    const untimed = { asc: null, uncertainMoon: true, uncertainSun: false, timeKnown: false };
    expect(personalThread('whole', { ...untimed, bodies: at([15, 105, 255, 45, 165, 285, 75, 195, 135, 20]) }))
      .toBe('Of the nine planets whose signs your birth date settles, four are in fire signs, more than in any other element.');
    expect(personalThread('whole', { ...untimed, subject: 'other', bodies: at([15, 135, 255, 45, 165, 285, 75, 195, 105, 20]) }))
      .toBe('Of the nine planets whose signs their birth date settles, fire and earth signs tie for the most, with three each.');
    // Mercury a degree into Aries and Venus a degree into Taurus could have been in the signs before.
    expect(personalThread('whole', { ...untimed, bodies: at([15, 105, 1, 31, 165, 285, 75, 195, 135, 20]) }))
      .toMatch(/^Of the seven planets whose signs your birth date settles, /u);
    expect(personalThread('whole', { ...untimed, bodies: at([15, 105, 1, 31, 165, 285, 75, 195, 135, 20]).slice(0, 5) })).toBeNull();
  });

  it('reads somebody else’s loudest aspect as theirs, without the advice meant for the reader, for every pair', () => {
    const planets = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    const advice = /(?:^|\. )(?:Ask|Be|Before|Check|Choose|Decide|Define|Find|Give|Keep|Leave|Let|Look|Make|Name|Notice|Pick|Remember|See|Start|Take|Test|Try|Use|Watch|Write)\b/u;
    let read = 0;
    for (const young of [false, true]) {
      for (const [index, a] of planets.entries()) {
        for (const b of planets.slice(index + 1)) {
          for (const type of ['conjunction', 'sextile', 'square', 'trine', 'opposition']) {
            const line = aspectLine(a, type, b, young);
            // The reader's own chart reads the line as written, advice and all.
            expect(aspectMeaning(line)).toBe(line);
            expect(aspectMeaning(line, 'self')).toBe(line);
            const theirs = aspectMeaning(line, 'other');
            expect(theirs).toMatch(new RegExp(`^Their ${a} [^.]*?their ${b}\\b`, 'u'));
            expect(theirs, theirs).not.toMatch(/\byou(?:rs?|rself)?\b|\byou['’]/iu);
            expect(theirs, theirs).not.toMatch(/\b(?:between|from|gives?|helps?|pulls?|to|for|with|of)\s+they\b/u);
            expect(theirs, theirs).not.toMatch(advice);
            read += 1;
          }
        }
      }
    }
    expect(read).toBe(2 * 45 * 5);
    expect(aspectMeaning(aspectLine('Sun', 'square', 'Mars'), 'other')).toBe('Their Sun grinds against their Mars. The urge to act can outrun the purpose behind it.');
    expect(aspectMeaning(aspectLine('Sun', 'conjunction', 'Moon'), 'other')).toBe('Their Sun is fused to their Moon. They were born near a new moon, and what they want and what they need mostly agree; the risk is not noticing there are two of them.');
    expect(aspectMeaning(aspectLine('Venus', 'conjunction', 'Mars', true), 'other')).toBe('Their Venus is fused to their Mars. What they enjoy and what they go after move together, so their taste gives their drive a direction.');
  });
});
