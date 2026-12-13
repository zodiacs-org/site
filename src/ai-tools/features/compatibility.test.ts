import { afterAll, describe, expect, it } from 'vitest';
import { createLocalTimeModule } from '../../../api/_compute/local-time.mjs';
import { NOT_FOUND_NOTE } from './people';
import { executeAiTool } from '../tools';
import { OUTPUT_SCHEMAS } from '../contracts';
import { buildSavedRecord } from '../accounts/save';
import { saveInput } from '../accounts/contracts';
import {
  COMPATIBILITY_NOTE,
  MINOR_COMPATIBILITY_REFUSAL,
  compatibilityData,
  compatibilityInput,
  compatibilityMissing,
  computeCompatibility,
  famousNote,
  type CompatibilityData,
} from './compatibility';

const localTime = createLocalTimeModule();
afterAll(() => localTime.dispose());

/** Guarantees and fated outcomes the tool must never state; scores and forecasts are allowed. */
const FORBIDDEN = /soul ?mates?|\bdoomed\b|\bdestined\b|\bguarantee|\bwill (?:last|stay together|break up|divorce|marry)\b|\bforever\b/iu;

function stringsOf(data: CompatibilityData): string {
  // The fixed note names the limit itself ("not a guarantee"); everything else is checked.
  const { note, ...rest } = data;
  expect(note).toBe(COMPATIBILITY_NOTE);
  for (const value of [rest.score.overall, ...Object.values(rest.score.areas)]) {
    expect(typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 100).toBe(true);
  }
  expect(rest.score.verdict).toMatch(/match\b/u);
  return JSON.stringify(rest);
}

describe('computeCompatibility', () => {
  it('compares two untimed dates without the Moon and links the Sun-sign pair page', async () => {
    const args = compatibilityInput.parse({ a: { birthDate: '1992-08-05' }, b: { birthDate: '1990-04-10' } });
    const { data, links } = await computeCompatibility(args, localTime);
    expect(compatibilityData.parse(data)).toEqual(data);

    expect(data.a).toMatchObject({ name: null, label: 'Person A', timeKnown: false, placed: false, sun: 'leo', moon: null, rising: null });
    expect(data.b).toMatchObject({ sun: 'aries', moon: null, rising: null });
    expect(data.contacts.length).toBeGreaterThan(0);
    expect(data.contacts.every((row) => row.aBody !== 'Moon' && row.bBody !== 'Moon')).toBe(true);
    expect(data.elements.a.fire + data.elements.a.earth + data.elements.a.air + data.elements.a.water).toBe(9);
    expect(data.notes.filter((note) => note.includes('the Moon is left out'))).toHaveLength(2);
    expect(data.signPair?.slug).toBe('aries-leo');
    expect(data.pageUrl).toBe('https://zodiacs.org/compatibility/aries-leo/');
    expect(data.cardUrl).toBeNull();
    // The share link carries Person A/B's Sun signs, the scores and the reading's confidence only.
    const share = new URL(data.shareUrl!);
    expect(`${share.origin}${share.pathname}`).toBe('https://zodiacs.org/share/compatibility/');
    const confidenceMatch = /Reading confidence (\d+)%/u.exec(data.score.headline);
    expect(confidenceMatch).not.toBeNull();
    expect(Object.fromEntries(share.searchParams)).toEqual({
      as: 'leo', bs: 'aries', score: String(data.score.overall), attraction: String(data.score.areas.attraction),
      communication: String(data.score.areas.communication), stability: String(data.score.areas.stability), v: expect.stringMatching(/^[a-z]+$/u),
      c: confidenceMatch![1],
    });
    // Two dates alone: 55, or 60 with a contact under a degree.
    expect(['55', '60']).toContain(share.searchParams.get('c'));
    expect(links).toEqual([
      { title: 'Compatibility on Zodiacs', url: 'https://zodiacs.org/compatibility/' },
      { title: 'Birth chart calculator on Zodiacs', url: 'https://zodiacs.org/birth-chart/' },
      { title: 'How we calculate', url: 'https://zodiacs.org/methodology/' },
      // The other person can read the pair from their own chart: the invitation carries the two Sun signs only.
      { title: 'Invite your partner to compare charts on Zodiacs', url: 'https://zodiacs.org/share/invite/?s=leo&p=aries' },
    ]);
    expect(stringsOf(data)).not.toMatch(FORBIDDEN);
  });

  it('gives the rising sign, named contact lines and a prefilled card for two timed, placed people', async () => {
    const args = compatibilityInput.parse({
      a: { name: 'Ana', birthDate: '1991-02-14', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038, place: 'Madrid, Spain' },
      b: { name: 'Ben', birthDate: '1989-11-03', time: '22:15', zone: 'America/New_York', latitude: 40.7128, longitude: -74.006 },
    });
    const { data } = await computeCompatibility(args, localTime, 'https://example.test');
    expect(compatibilityData.parse(data)).toEqual(data);

    expect(data.a).toMatchObject({ name: 'Ana', timeKnown: true, placed: true, sun: 'aquarius' });
    expect(data.b).toMatchObject({ name: 'Ben', timeKnown: true, placed: true, sun: 'scorpio' });
    expect(data.a.rising).not.toBeNull();
    expect(data.b.rising).not.toBeNull();
    expect(data.a.moon).not.toBeNull();
    expect(data.notes).toEqual([]);
    expect(data.score.headline).toContain('Reading confidence');
    expect(data.pageUrl).toBe('https://example.test/compatibility/scorpio-aquarius/');
    // Sun signs and scores go in the share link. Names, birth dates, times, zones and places stay out.
    expect(data.shareUrl).toMatch(/^https:\/\/example\.test\/share\/compatibility\/\?as=aquarius&bs=scorpio&score=\d+&attraction=\d+&communication=\d+&stability=\d+&v=[a-z]+&c=7[05]$/u);
    // Both timed and placed: 70, or 75 with a contact under a degree, as the headline says.
    expect(data.score.headline).toContain(`Reading confidence ${new URL(data.shareUrl!).searchParams.get('c')}%`);
    expect(data.shareUrl).not.toMatch(/Ana|Ben|1991|1989|Madrid|Europe|America|40\.|74/u);
    expect(data.cardUrl).toBeNull();

    expect(data.contacts.length).toBe(8);
    for (const row of data.contacts) {
      expect(row.line.startsWith('Ana’s ')).toBe(true);
      expect(row.line).toContain('Ben’s');
      expect(Number.isInteger(row.orb * 10)).toBe(true);
    }
    expect(data.counts.total).toBeGreaterThanOrEqual(data.counts.easeful + data.counts.charged);
    expect(stringsOf(data)).not.toMatch(FORBIDDEN);
  });

  it('defaults the card link to zodiacs.org', async () => {
    const args = compatibilityInput.parse({
      a: { birthDate: '1991-02-14', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 },
      b: { birthDate: '1989-11-03', time: '22:15', zone: 'America/New_York', latitude: 40.7128, longitude: -74.006 },
    });
    const { data } = await computeCompatibility(args, localTime);
    expect(data.cardUrl).toBeNull();
    expect(data.contacts[0].line.startsWith('Person A’s ')).toBe(true);
  });

  it('leaves out the sign pair when an untimed Sun sits on a sign boundary', async () => {
    const args = compatibilityInput.parse({ a: { birthDate: '1990-03-20', zone: 'Europe/London' }, b: { birthDate: '1990-04-10' } });
    const { data } = await computeCompatibility(args, localTime);
    expect(data.a.sun).toBeNull();
    expect(data.signPair).toBeNull();
    expect(data.pageUrl).toBeNull();
    expect(data.notes.some((note) => note.includes('the Sun changed sign'))).toBe(true);
    expect(stringsOf(data)).not.toMatch(FORBIDDEN);
  });

  it('keeps the Moon for a timed person without a place, but no rising sign', async () => {
    const args = compatibilityInput.parse({ a: { birthDate: '1985-07-01', time: '06:00', zone: 'Asia/Tokyo' }, b: { birthDate: '1987-01-20', time: '18:45', zone: 'Australia/Sydney' } });
    const { data } = await computeCompatibility(args, localTime);
    expect(data.a.moon).not.toBeNull();
    expect(data.a.rising).toBeNull();
    expect(data.cardUrl).toBeNull();
    expect(data.notes.filter((note) => note.includes('rising sign and houses are left out'))).toHaveLength(2);
    expect(data.elements.a.fire + data.elements.a.earth + data.elements.a.air + data.elements.a.water).toBe(10);
  });

  it('refuses inputs the calculation cannot take', async () => {
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01', time: '10:00' }, b: { birthDate: '1990-01-01' } }).success).toBe(false);
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01', zone: 'UTC', latitude: 10 }, b: { birthDate: '1990-01-01' } }).success).toBe(false);
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01', name: '<b>Ana</b>' }, b: { birthDate: '1990-01-01' } }).success).toBe(false);
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01', name: 'x'.repeat(41) }, b: { birthDate: '1990-01-01' } }).success).toBe(false);
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01', extra: 1 }, b: { birthDate: '1990-01-01' } }).success).toBe(false);
    await expect(computeCompatibility({ a: { birthDate: '1990-02-30' }, b: { birthDate: '1990-01-01' } }, localTime)).rejects.toThrow(RangeError);
    await expect(computeCompatibility({ a: { birthDate: '1990-01-01', time: '10:00', zone: 'Nowhere/Atlantis' }, b: { birthDate: '1990-01-01' } }, localTime)).rejects.toThrow(RangeError);
  });
});

describe('computeCompatibility with a famous person', () => {
  it('compares someone with a published famous chart, scored, with the person marked and linked', async () => {
    const args = compatibilityInput.parse({ a: { name: 'Sam', birthDate: '1994-02-01' }, b: { famous: 'frida kahlo' } });
    expect(compatibilityMissing(args)).toBeNull();
    const { data, links } = await computeCompatibility(args, localTime);
    expect(compatibilityData.parse(data)).toEqual(data);
    expect(data.a).toMatchObject({ label: 'Sam', famous: false, url: null });
    expect(data.b).toMatchObject({ name: 'Frida Kahlo', label: 'Frida Kahlo', birthDate: '1907-07-06', famous: true, timeKnown: false, moon: null, rising: null, sun: 'cancer', url: 'https://zodiacs.org/people/frida-kahlo/' });
    expect(data.contacts.length).toBeGreaterThan(0);
    expect(data.contacts.every((row) => row.aBody !== 'Moon' && row.bBody !== 'Moon')).toBe(true);
    expect(data.contacts[0].line).toContain('Frida Kahlo’s');
    expect(data.notes).toContain(famousNote({ name: 'Frida Kahlo', birthplace: 'Coyoacán' }));
    expect(data.cardUrl).toBeNull();
    expect(links[0]).toEqual({ title: "Frida Kahlo's chart on Zodiacs", url: 'https://zodiacs.org/people/frida-kahlo/' });
    // A famous chart is not someone to invite.
    expect(links.some((link) => link.url.includes('/share/invite/'))).toBe(false);
    expect(stringsOf(data)).not.toMatch(FORBIDDEN);
  });

  it('uses the published noon placements for both sides when both are famous', async () => {
    const { data } = await computeCompatibility(compatibilityInput.parse({ a: { famous: 'Ada Lovelace' }, b: { famous: 'Alan Turing' } }), localTime);
    expect(data.a).toMatchObject({ sun: 'sagittarius', famous: true });
    expect(data.b.famous).toBe(true);
    expect(data.notes).toHaveLength(2);
    expect(data.score.headline).toMatch(/Reading confidence \d+%\.$/u);
    expect(stringsOf(data)).not.toMatch(FORBIDDEN);
  });

  it('says plainly when the directory has no such person and never builds a chart', async () => {
    const args = compatibilityInput.parse({ a: { birthDate: '1994-02-01' }, b: { famous: 'Nobody Anybody Zzyzx' } });
    expect(compatibilityMissing(args)).toEqual({ found: false, side: 'b', query: 'Nobody Anybody Zzyzx', directoryUrl: 'https://zodiacs.org/people/', note: NOT_FOUND_NOTE });
    await expect(computeCompatibility(args, localTime)).rejects.toThrow(RangeError);
  });

  it('takes a famous name alone, never with birth details', () => {
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01' }, b: { famous: 'Frida Kahlo', birthDate: '1907-07-06' } }).success).toBe(false);
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01' }, b: { famous: 'Frida Kahlo', name: 'Frida' } }).success).toBe(false);
    expect(compatibilityInput.safeParse({ a: { birthDate: '1990-01-01' }, b: {} }).success).toBe(false);
    expect(compatibilityInput.safeParse({ a: { famous: '<script>' }, b: { birthDate: '1990-01-01' } }).success).toBe(false);
  });
});

describe('computeCompatibility with generational contacts', () => {
  it('keeps the outer-planet contacts two people born days apart share behind every personal contact', async () => {
    // Born ten days apart: Uranus, Neptune and Pluto sit on top of each other
    // in both charts, at orbs tighter than any personal contact.
    const args = compatibilityInput.parse({ a: { birthDate: '1990-01-10' }, b: { birthDate: '1990-01-20' } });
    const { data } = await computeCompatibility(args, localTime);
    expect(compatibilityData.parse(data)).toEqual(data);
    const outer = new Set(['Uranus', 'Neptune', 'Pluto']);
    expect(data.counts.byAspect.conjunction).toBeGreaterThanOrEqual(3);
    expect(data.contacts).toHaveLength(8);
    for (const contact of data.contacts) {
      expect(contact.generational, contact.line).toBe(false);
      expect(outer.has(contact.aBody) && outer.has(contact.bBody), contact.line).toBe(false);
    }
  });
});

describe('get_compatibility when either birth date is under 18', () => {
  const today = new Date('2026-11-04T12:00:00Z');
  const on = { occasions: true, now: () => today };

  it('refuses with a plain message and no score, verdict or share link, in the published error shape', async () => {
    const pair = { a: { birthDate: '2012-03-14' }, b: { birthDate: '1990-04-10' } };
    const result = await executeAiTool('get_compatibility', pair, on);
    expect(result).toEqual({ schema: 'zodiacs.ai-tool-result.v1', ok: false, tool: 'get_compatibility', error: { code: 'invalid-request', message: MINOR_COMPATIBILITY_REFUSAL } });
    expect(MINOR_COMPATIBILITY_REFUSAL).toBe('Compatibility readings are for two adults. For anyone under 18, ask for a friendship reading of the two Sun signs instead.');
    // The frozen output schema takes the refusal as its error branch, so no client sees a broken result.
    expect(OUTPUT_SCHEMAS.get_compatibility.safeParse(result).success).toBe(true);
    expect(JSON.stringify(result)).not.toMatch(/score|verdict|share|2012|1990/u);
    await expect(computeCompatibility(compatibilityInput.parse(pair), localTime, 'https://zodiacs.org', today)).rejects.toThrow(MINOR_COMPATIBILITY_REFUSAL);
  });

  it('checks the supplied date before constructing either chart', async () => {
    await expect(computeCompatibility({ a: {}, b: { birthDate: '2010-06-15' } }, localTime, undefined, today))
      .rejects.toThrow(MINOR_COMPATIBILITY_REFUSAL);
  });

  it('applies to either side, a timed chart too, and turns at the eighteenth birthday', async () => {
    const pair = (a: Record<string, unknown>, b: Record<string, unknown>) => executeAiTool('get_compatibility', { a, b }, on);
    expect(await pair({ birthDate: '1990-04-10' }, { birthDate: '2009-11-05' })).toMatchObject({ ok: false, error: { code: 'invalid-request', message: MINOR_COMPATIBILITY_REFUSAL } });
    expect(await pair({ birthDate: '2010-06-01', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 }, { famous: 'Frida Kahlo' })).toMatchObject({ ok: false, error: { message: MINOR_COMPATIBILITY_REFUSAL } });
    const adults = await pair({ birthDate: '1990-04-10' }, { birthDate: '2008-11-04' });
    expect(adults.ok).toBe(true);
    // Two adults get the invitation, which carries their Sun signs and no birth detail; a refusal has no links at all.
    if (adults.ok) expect(adults.links.find((link) => link.url.startsWith('https://zodiacs.org/share/invite/'))?.url).toBe('https://zodiacs.org/share/invite/?s=aries&p=scorpio');
    if (adults.ok && adults.tool === 'get_compatibility' && !('found' in adults.data)) expect(adults.data.shareUrl).toMatch(/^https:\/\/zodiacs\.org\/share\//u);
  });

  it('saves nothing for a pair with someone under 18', async () => {
    const record = await buildSavedRecord(saveInput.parse({ kind: 'comparison', comparison: { a: { birthDate: '2012-03-14' }, b: { birthDate: '1990-04-10' } } }), { now: () => today });
    expect(record).toEqual({ failure: MINOR_COMPATIBILITY_REFUSAL });
  });
});

