import { describe, expect, it } from 'vitest';
import { computeChart } from '../engine/full';
import { houseOf } from '../engine/houses';
import type { Aspect, BodyName, Chart } from '../engine/types';
import { SIGNS, formatLongitude } from '../signs';
import { chartWordsModel, readingOrder } from './model';

/** A published historical chart, the one the browser drives use. */
const birth = { utc: new Date('1907-07-06T15:06:36Z'), latitude: 19.35, longitude: -99.16 };
const timed = computeChart({ ...birth, houseSystem: 'whole', timeKnown: true });
const placidus = computeChart({ ...birth, houseSystem: 'placidus', timeKnown: true });
const noon = computeChart({ ...birth, houseSystem: 'whole', timeKnown: false });
const untimed = (moonSignCandidates: string[], change: Partial<Record<BodyName, number>> = {}): Chart => ({
  ...noon,
  moonSignCandidates,
  bodies: noon.bodies.map((body) => ({ ...body, lon: change[body.body] ?? body.lon })),
});
const ids = (chart: Chart) => chartWordsModel(chart).symbols.map((symbol) => symbol.id);
const lonOf = (chart: Chart, name: string) => chart.bodies.find((body) => body.body === name)!.lon;

describe('chart words model: a chart with a birth time', () => {
  const model = chartWordsModel(timed);

  it('reads all eleven symbols in their own sign, place and degree', () => {
    expect(model.symbols).toHaveLength(11);
    expect(model.missing).toEqual([]);
    for (const symbol of model.symbols) {
      const lon = symbol.id === 'Rising' ? timed.angles!.asc : lonOf(timed, symbol.id);
      expect(symbol.lon).toBeCloseTo(lon, 9);
      expect(symbol.sign).toBe(Math.floor(lon / 30));
      expect(symbol.signName).toBe(SIGNS[symbol.sign].name);
      expect(symbol.house).toBe(symbol.id === 'Rising' ? 1 : houseOf(lon, timed.houses!.cusps));
      expect(formatLongitude(lon).startsWith(`${symbol.degree} `)).toBe(true);
    }
  });

  it('starts with the Sun, Moon, Rising sign and Venus, then follows the wheel round', () => {
    expect(ids(timed).slice(0, 4)).toEqual(['Sun', 'Moon', 'Rising', 'Venus']);
    const steps = model.symbols.slice(3).map((symbol) => symbol.sign);
    const turned = steps.slice(1).reduce((sum, sign, i) => sum + ((sign - steps[i] + 12) % 12), 0);
    expect(turned).toBeLessThan(12);
    expect(model.symbols.map((symbol) => symbol.n)).toEqual(model.symbols.map((_, i) => i));
  });

  it('gives each place its word over the sign it holds, with the rising sign at the left', () => {
    expect(model.places).toBe('whole');
    expect(model.left).toBeCloseTo(timed.angles!.asc, 9);
    expect(model.placeWords).toHaveLength(12);
    const rising = Math.floor(timed.angles!.asc / 30);
    for (const place of model.placeWords) {
      expect(place.span).toBeCloseTo(30, 9);
      expect(Math.floor(place.mid / 30)).toBe((rising + place.house - 1) % 12);
    }
  });

  it('draws only close aspects between two different places, never a symbol beside another', () => {
    const at = (a: BodyName, b: BodyName, type: Aspect['type'], orb: number) => ({ a, b, type, orb, applying: false });
    const drawn = chartWordsModel({ ...timed, aspects: [
      at('Sun', 'Moon', 'trine', 2), at('Sun', 'Mars', 'square', 5.9), at('Venus', 'Mars', 'square', 6.1),
      at('Sun', 'Neptune', 'conjunction', 1), at('Sun', 'North Node', 'trine', 1),
    ] as Aspect[] }).aspects;
    expect(drawn.map((line) => line.easy)).toEqual([true, false]);
  });

  it('sums the chart up in one line', () => {
    expect(model.signature).toMatch(/^An? \w+ \w+ with an? \w+ \w+ heart and an? \w+ \w+ front\.$/u);
  });

  it('makes up a different sentence for the test, the same one every time', () => {
    const again = chartWordsModel(timed);
    model.symbols.forEach((symbol, i) => {
      expect(symbol.decoy).not.toBe(symbol.line);
      expect(again.symbols[i].decoy).toBe(symbol.decoy);
    });
  });

  it('holds no birth date, time or place', () => {
    const text = JSON.stringify(model);
    expect(text).not.toMatch(/1907|19\.35|99\.16|latitude|utc/u);
  });
});

describe('chart words model: Placidus places', () => {
  const model = chartWordsModel(placidus);

  it('puts every symbol in the place the result gives it', () => {
    expect(model.places).toBe('placidus');
    for (const symbol of model.symbols.filter((row) => row.id !== 'Rising')) {
      expect(symbol.house).toBe(houseOf(symbol.lon, placidus.houses!.cusps));
    }
  });

  it('gives each place the width it has, once round the wheel', () => {
    expect(model.placeWords.reduce((sum, place) => sum + place.span, 0)).toBeCloseTo(360, 6);
    expect(new Set(model.placeWords.map((place) => place.span.toFixed(3))).size).toBeGreaterThan(1);
    model.placeWords.forEach((place) => expect(houseOf(place.mid, placidus.houses!.cusps)).toBe(place.house));
  });
});

describe('chart words model: no birth time', () => {
  it('has no Rising sign and no places, and says a time would add them', () => {
    const model = chartWordsModel(untimed(['taurus']));
    expect(model.places).toBe('none');
    expect(model.left).toBe(0);
    expect(model.placeWords).toEqual([]);
    expect(model.missing).toContain('Rising');
    expect(model.signature).toBeNull();
    for (const symbol of model.symbols) {
      expect(symbol.house).toBeNull();
      expect(symbol.where).toBeNull();
      expect(symbol.line).not.toContain('*');
    }
  });

  it('shows a Moon with one verified sign in the middle of it, without a degree', () => {
    const moon = chartWordsModel(untimed(['taurus'])).symbols.find((symbol) => symbol.id === 'Moon')!;
    expect(moon).toMatchObject({ sign: 1, lon: 45, degree: null });
  });

  it('leaves out a Moon that changed sign that day, or was never verified', () => {
    for (const candidates of [['taurus', 'gemini'], []]) {
      const model = chartWordsModel(untimed(candidates));
      expect(model.symbols.map((symbol) => symbol.id)).not.toContain('Moon');
      expect(model.missing).toContain('Moon');
    }
  });

  it('leaves out anything else the day leaves open', () => {
    const model = chartWordsModel(untimed(['taurus'], { Sun: 119.8 }));
    expect(model.symbols.map((symbol) => symbol.id)).not.toContain('Sun');
    expect(model.missing).toContain('Sun');
    expect(model.symbols[0].id).toBe('Moon');
  });
});

describe('chart words model: whose chart it is', () => {
  it('speaks about someone else as they', () => {
    const model = chartWordsModel(timed, { subject: 'other' });
    expect(model.symbols[0].label).toBe('Who they are');
    for (const symbol of model.symbols) expect(`${symbol.label} ${symbol.where} ${symbol.line} ${symbol.decoy}`).not.toMatch(/\byou/iu);
    expect(model.placeWords[0].word).toBe('themselves');
  });

  it('reads a famous person’s chart as what the signs mean for everyone, never as a description of one person', () => {
    const model = chartWordsModel(untimed(['taurus']), { subject: 'famous' });
    expect(model.symbols[0]).toMatchObject({ id: 'Sun', label: 'Character', where: null });
    for (const symbol of model.symbols) {
      for (const text of [symbol.line, symbol.decoy]) expect(text).toContain(`this ${symbol.id}`);
      expect(symbol.decoy).not.toBe(symbol.line);
    }
    expect(() => chartWordsModel(timed, { subject: 'famous' })).toThrow(/birth date alone/u);
    expect(() => chartWordsModel(untimed(['taurus']), { subject: 'famous', young: true })).toThrow(/adult/u);
  });

  it('uses the words for under 18 everywhere at once', () => {
    const model = chartWordsModel(timed, { young: true });
    const all = JSON.stringify(model);
    expect(all).not.toMatch(/love|partner|romant/iu);
    expect(model.symbols.find((symbol) => symbol.id === 'Venus')!.label).toBe('What you enjoy');
    expect(model.placeWords[6].word).toBe('others');
    expect(model.placeWords[9].word).toBe('school');
  });
});

describe('reading order', () => {
  it('always turns one way after the first cards, from wherever they end', () => {
    const row = (id: string, sign: number) => ({ id: id as 'Sun', sign, lon: sign * 30 + 5 });
    const order = readingOrder([row('Saturn', 1), row('Mars', 11), row('Sun', 4), row('Venus', 10), row('Pluto', 10), row('Moon', 2)]);
    expect(order.map((item) => item.id)).toEqual(['Sun', 'Moon', 'Venus', 'Pluto', 'Mars', 'Saturn']);
  });
});
