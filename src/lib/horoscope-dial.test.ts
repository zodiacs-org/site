import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import programData from '../data/horoscope-program.json';
import { DIAL_STEP, DIAL_TOPICS, dialReading, dialStartCss, discAt, ownPassageIndex, paintingAt, rowAt } from './horoscope-dial';
import type { HoroscopePassage, HoroscopeProgram } from './horoscope-program';
import { pageReadingFromProgram } from './horoscope-page-data';
import { SIGNS, signBySlug } from './signs';

const program = programData as HoroscopeProgram;
const component = readFileSync(new URL('../components/HoroscopeDial.astro', import.meta.url), 'utf8');
const chartSign = readFileSync(new URL('./dial-sign.ts', import.meta.url), 'utf8');
const hub = readFileSync(new URL('../pages/horoscopes/index.astro', import.meta.url), 'utf8');
const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The committed edition with every sign's daily passages changed the same way. */
function withTodayPassages(change: (passages: HoroscopePassage[], name: string) => HoroscopePassage[]): HoroscopeProgram {
  return {
    ...program,
    signs: program.signs.map((entry) => ({
      ...entry,
      readings: {
        ...entry.readings,
        today: { ...entry.readings.today, passages: change(entry.readings.today.passages, signBySlug(entry.sign).name) },
      },
    })),
  };
}

describe('what the dial says about a sign', () => {
  it('quotes the published reading and adds nothing to it', () => {
    for (const sign of SIGNS) {
      const { line } = dialReading(program, sign.slug);
      const published = program.signs.find((entry) => entry.sign === sign.slug)!.readings.today.text;
      expect(line, sign.name).toMatch(/^[A-Z].{20,}[.?!]$/u);
      expect(line, sign.name).not.toMatch(/^Today/u);
      expect(published.toLowerCase(), sign.name).toContain(line.toLowerCase());
    }
  });

  it('gives each sign its own sentence of the committed edition: twelve different ones, each as the sign’s page prints it', () => {
    const lines = SIGNS.map((sign) => {
      const { line } = dialReading(program, sign.slug);
      const { sections } = pageReadingFromProgram(program, sign.slug, 'today');
      const own = ownPassageIndex(sections.map((section) => section.body), sign.name);
      // The first sentence of that passage, word for word: only a leading "Today," or "First," is left to the line above it.
      const printed = cap(sections[own]!.body.replace(/^(?:Today|First), /u, ''));
      expect(printed.startsWith(line) && [' ', undefined].includes(printed[line.length]), `${sign.name}: ${line}`).toBe(true);
      if (own === 1) {
        // A day that opens with its sky says that line to all twelve signs; the dial quotes what comes after it.
        expect(sections[0]!.body.startsWith(`${sign.name}, `), sign.name).toBe(true);
        expect(sections[1]!.heading, sign.name).toBe('Where to focus');
      }
      return line;
    });
    expect(new Set(lines).size, lines.join(' | ')).toBe(12);
  });

  it('finds the same passage whether or not the day opens with its sky', () => {
    const skyFirst = program.signs.every((entry) => entry.readings.today.passages[0]!.text.startsWith(`${signBySlug(entry.sign).name}, `));
    const other = skyFirst
      ? withTodayPassages((passages) => passages.slice(1))
      : withTodayPassages((passages, name) => [{ ...passages[0]!, text: `${name}, a line the sky says to every sign. It goes on.` }, ...passages]);
    for (const sign of SIGNS) expect(dialReading(other, sign.slug), sign.name).toEqual(dialReading(program, sign.slug));
    expect(ownPassageIndex(['Aries, the sky line.', 'Settle one thing.'], 'Aries')).toBe(1);
    expect(ownPassageIndex(['Today, settle one thing. For Aries, the rest.', 'Then this.'], 'Aries')).toBe(0);
    expect(ownPassageIndex(['Aries, the only passage.'], 'Aries')).toBe(0);
    expect(ownPassageIndex([], 'Aries')).toBe(0);
  });

  it('names the part of life the sign’s own passage starts from, and where that comes from', () => {
    const readings = SIGNS.map((sign) => dialReading(program, sign.slug));
    // One sky, twelve signs: every sign counts to it from its own place.
    expect(new Set(readings.map(({ topic }) => topic))).toEqual(new Set(Object.values(DIAL_TOPICS)));
    for (const { topic, why } of readings) {
      expect(why).toMatch(new RegExp(`^Why ${topic}\\? Today’s focus starts from (?:the Moon|the Sun|[A-Z][a-z]+) in [A-Z][a-z]+, (?:your own sign|the [a-z]+ sign counting from yours)\\.$`, 'u'));
      expect(why).not.toMatch(/house|transit|aspect/iu);
    }
  });

  it('keeps the sign’s own passage’s citation order even when program.evidence is ordered differently', () => {
    const reversed = { ...program, evidence: [...program.evidence].reverse() } as HoroscopeProgram;
    for (const sign of SIGNS) {
      expect(dialReading(reversed, sign.slug)).toEqual(dialReading(program, sign.slug));
    }
  });

  it('shows the reading without a topic when it records no starting place', () => {
    const bare = { ...program, evidence: program.evidence.filter((receipt) => receipt.kind !== 'solar-house') } as HoroscopeProgram;
    expect(dialReading(bare, 'leo')).toEqual({ topic: null, line: dialReading(program, 'leo').line, why: null });
    expect(() => dialReading({ ...program, signs: [] }, 'leo')).toThrow('no reading for leo');
  });
});

describe('the reading confidence on /horoscopes/', () => {
  it('is printed once, beside what the readings are based on, and not again in the dial', () => {
    const markup = hub.split(/^---$/mu)[2]!;
    expect(component).not.toMatch(/confidence/iu);
    expect(markup.split('{SUN_SIGN_READING_CONFIDENCE_LABEL}')).toHaveLength(2);
    expect(markup).toContain('<p class="horo-confidence" data-reading-confidence><strong>{SUN_SIGN_BASIS}</strong> {SUN_SIGN_READING_CONFIDENCE_LABEL}. {READING_CONFIDENCE_NOTE}</p>');
  });
});

describe('where the dial stands', () => {
  it('opens on the remembered sign, or else on the season, before any script', () => {
    const css = dialStartCss('cancer');
    expect(css).toContain('.horo-dial{--at:3}');
    SIGNS.forEach((sign, index) => {
      expect(css).toContain(`:root[data-your-sign="${sign.slug}"] .horo-dial{--at:${index}}`);
      expect(css).toContain(`:root[data-your-sign="${sign.slug}"] .horo-dial:not([data-live]) [data-sign="${sign.slug}"]`);
    });
    expect(css).toContain(':root:not([data-your-sign]) .horo-dial:not([data-live]) [data-sign="cancer"]');
    // At every width of a screen; on paper the page keeps its list of all twelve.
    expect(css.startsWith('@media screen{')).toBe(true);
  });

  it('puts each disc where the first paint has put it', () => {
    expect(discAt(0)).toEqual({ y: 0, scale: 1.2, opacity: 1 });
    for (const offset of [32, 64, 128, 400]) {
      expect(discAt(-offset)).toEqual(discAt(offset));
      expect(discAt(offset).y).toBeGreaterThan(discAt(offset / 2).y - 1e-9);
      expect(discAt(offset).scale).toBeLessThan(discAt(offset / 2).scale + 1e-9);
    }
    // The same curve, written in CSS for the time before the script runs.
    expect(component).toContain('opacity: calc(1 - min(0.62, var(--away) / 300));');
    expect(component).toContain('transform: translateY(calc(min(31, 0.0042 * var(--x) * var(--x)) * 1px)) scale(calc(1.2 - min(0.5, var(--away) / 330)));');
    expect(component).toContain(`--x: calc((var(--i) - var(--at)) * ${DIAL_STEP});`);
    expect(component).toContain(`scrollLeft = ${DIAL_STEP} * slugs.indexOf(own || season)`);
    expect(component).toMatch(new RegExp(`\\.horo-dial__disc \\{[^}]*width: ${DIAL_STEP}px;`, 'u'));
  });

  it('raises the disc in use out of a wide screen’s row, where the first paint has raised it', () => {
    expect(rowAt(0)).toEqual({ y: -15, scale: 1.52, opacity: 1 });
    for (const away of [2.2, 3, 11]) expect(rowAt(away)).toEqual({ y: -0, scale: 1, opacity: 0.84 });
    for (const away of [0.4, 1, 1.7]) {
      expect(rowAt(-away)).toEqual(rowAt(away));
      expect(rowAt(away).scale).toBeLessThan(rowAt(away - 0.3).scale);
    }
    // The same rise, written in CSS for the time before the script runs.
    expect(component).toContain('--near: max(0, 1 - var(--away) / 2.2);');
    expect(component).toContain('--part: calc(var(--near) * var(--near) * (3 - 2 * var(--near)));');
    expect(component).toContain('opacity: calc(0.84 + 0.16 * var(--part));');
    expect(component).toContain('transform: translateY(calc(var(--part) * -15px)) scale(calc(1 + 0.52 * var(--part)));');
  });

  it('brings the next painting up over a whole one, so the picture never goes dark between two signs', () => {
    for (const at of [0, 3, 11]) expect(SIGNS.map((_, index) => paintingAt(index, at))).toEqual(SIGNS.map((_, index) => Number(index === at)));
    let before = 0;
    for (const at of [4.1, 4.3, 4.5, 4.7, 4.9]) {
      expect(paintingAt(4, at)).toBe(1);
      expect(paintingAt(5, at)).toBeGreaterThan(before);
      expect(paintingAt(6, at)).toBe(0);
      before = paintingAt(5, at);
    }
    expect(before).toBeLessThan(1);
  });
});

describe('what the dial asks for and keeps', () => {
  it('never fetches the picture of one private sign alone', () => {
    // A known sign loads the whole set in zodiac order, in the first script and in the module.
    expect(component).toContain("if (own) for (const source of document.querySelectorAll('.horo-dial__wall source[data-srcset]'))");
    expect(component).toContain('slugs.forEach((_, i) => load(i));');
    // Only the season's painting, the same for everyone, is in the page's own HTML.
    expect(component).toContain("const set = sign.slug === season ? 'srcset' : 'data-srcset';");
  });

  it('turns without saving, sending or counting anything', () => {
    expect(component + chartSign).not.toMatch(/setItem|removeItem|\.clear\(|fetch\(|sendBeacon|track\(|plausible/u);
  });

  it('reads nothing else this device keeps than the names of its keys and the sign remembered on Today', () => {
    const reads = [
      "Object.keys(localStorage).includes('zodiacs.profile.v1')",
      "Object.keys(sessionStorage).some((key) => key.startsWith('zodiacs.visit-chart.v1.'))",
      "localStorage.getItem('zodiacs:today-sun-sign:v1')",
    ];
    for (const read of reads) expect(component).toContain(read);
    expect(reads.reduce((rest, read) => rest.replace(read, ''), component + chartSign)).not.toMatch(/localStorage|sessionStorage/u);
  });
});
