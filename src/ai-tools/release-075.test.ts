import { expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { executeAiTool } from './tools';
import { h, options } from 'preact';
import { render } from 'preact-render-to-string';
import { CopyCard } from './card-kit/parts';
import { Compatibility } from './occasions-panel/views';
import type { CompatibilityData } from './features/compatibility';

import { PUBLISHED_TOOLS_074, PUBLISHED_TOOLS_075, as075 } from './published-tools';
import { OUTPUT_SCHEMAS, TOOL_DESCRIPTIONS } from './contracts';

it('changes only the four recorded paths in the thirteen published definitions', () => {
  const prefix = 'get_compatibility.outputSchema.anyOf[0].properties.data.anyOf[0].properties.score';
  expect(PUBLISHED_TOOLS_074.flatMap(tool => as075(tool).changed).sort()).toEqual([
    'check_sky_fact.description', 'get_compatibility.description', prefix + '.properties.areas.required', prefix + '.required',
  ]);
  for (const [i, before] of PUBLISHED_TOOLS_074.entries()) {
    const expected = structuredClone(before);
    if (before.name === 'get_compatibility' || before.name === 'check_sky_fact') {
      expected.description = TOOL_DESCRIPTIONS[before.name];
    }
    if (before.name === 'get_compatibility') {
      type SchemaNode = { anyOf: SchemaNode[]; properties: Record<string, SchemaNode>; required: string[] };
      const schema = expected.outputSchema as SchemaNode;
      const score = schema.anyOf[0].properties.data.anyOf[0].properties.score;
      expect(score.required).toEqual(['overall', 'areas', 'verdict', 'headline']);
      expect(score.properties.areas.required).toEqual(['attraction', 'communication', 'stability']);
      score.required = ['areas', 'headline'];
      score.properties.areas.required = ['communication'];
    }
    expect(JSON.stringify(PUBLISHED_TOOLS_075[i]), String(before.name)).toBe(JSON.stringify(expected));
  }
});

it.each(['friends', 'family', 'colleagues'])('returns only communication and its headline for non-partners (%s)', async relationship => {
  const person = { birthDate: '1990-05-03' };
  const famous = { famous: 'Frida Kahlo' };
  for (const [a, b] of [[person, { birthDate: '1992-08-10' }], [person, famous], [famous, person], [famous, { famous: 'Albert Einstein' }]]) {
    const answer = await executeAiTool('get_compatibility', { a, b, relationship }, { occasions: true, now: () => new Date('2026-12-09T12:00:00Z') });
    if (!answer.ok || answer.tool !== 'get_compatibility' || 'found' in answer.data) throw new Error('Expected a comparison');
    expect(OUTPUT_SCHEMAS.get_compatibility.safeParse(answer).success).toBe(true);
    expect(Object.keys(answer.data.score).sort()).toEqual(['areas', 'headline']);
    expect(Object.keys(answer.data.score.areas)).toEqual(['communication']);
    expect(JSON.stringify(answer)).not.toMatch(/"(overall|verdict|attraction|stability)":/);
  }
});

const now = () => new Date('2026-12-09T12:00:00.000Z');
const mercury = { kind: 'retrograde', body: 'Mercury' };
it.each([undefined, 'Asia/Bangkok'])('checks right now with the server clock (%s)', async hostZone => {
  const call = (args: object) => executeAiTool('check_sky_fact', args, { now }, { hostZone });
  const bare = await call(mercury);
  expect(bare).toEqual(await call({ ...mercury, instant: now().toISOString() }));
  if (!bare.ok || bare.tool !== 'check_sky_fact') throw new Error('Expected a sky fact');
  expect(bare.data.nextChange).toContain('retrograde');
  expect(bare.data.skyAlert).toContain('Saturn turns direct');
  if (hostZone) expect(bare.data.nextChange).toContain('Bangkok time');
  const sign = { kind: 'sign', body: 'Mercury', sign: 'leo' };
  expect(await call(sign)).toEqual(await call({ ...sign, instant: now().toISOString() }));
});

it('states a check of right now on the zone the person gives, ahead of the assistant\'s', async () => {
  const call = (args: object, hostZone?: string) => executeAiTool('check_sky_fact', args, { now }, hostZone ? { hostZone } : {});
  const zoned = await call({ ...mercury, zone: 'Asia/Bangkok' });
  if (!zoned.ok || zoned.tool !== 'check_sky_fact') throw new Error('Expected a sky fact');
  expect(zoned.data.nextChange).toBe('Its next retrograde begins at 00:36 Bangkok time on 10 February 2027 (17:36 UTC on 9 February), in Pisces.');
  expect(zoned.data.skyAlert).toBe('Coming up in the sky: Saturn turns direct in Aries on Friday 11 December at 06:31 Bangkok time (23:31 UTC on 10 December).');
  expect(zoned).toEqual(await call(mercury, 'Asia/Bangkok'));
  expect(JSON.stringify(zoned)).not.toContain('Asia/Bangkok');
  expect(await call({ ...mercury, zone: 'UTC' }, 'Asia/Bangkok')).toEqual(await call(mercury));
  // An explicit instant still drops the zone, and an unknown zone is refused as on a dated check.
  const instant = { ...mercury, instant: now().toISOString() };
  expect(await call({ ...instant, zone: 'Asia/Bangkok' })).toEqual(await call(instant));
  expect(await call({ ...mercury, zone: 'Not/AZone' })).toEqual(await call({ ...mercury, date: '2026-12-09', zone: 'Not/AZone' }));
  expect((await call({ ...mercury, zone: 'Not/AZone' })).ok).toBe(false);
});

it('keeps explicit past and future instants and refuses conflicting, empty or invalid fields', async () => {
  const call = (args: object) => executeAiTool('check_sky_fact', args, { now: () => new Date('2026-12-08T12:00:00Z') });
  for (const args of [
    { ...mercury, instant: now().toISOString(), date: '2026-12-09' }, { ...mercury, date: '' }, { ...mercury, instant: '' },
    { ...mercury, date: '2026-02-31' }, { ...mercury, instant: 'invalid' }, { kind: 'sign', body: 'Mercury' },
    { kind: 'phase', phase: 'full' }, { kind: 'ingress', body: 'Mercury', sign: 'leo' },
  ]) expect((await call(args)).ok, JSON.stringify(args)).toBe(false);
  for (const instant of ['2026-12-06T12:00:00Z', '2026-12-09T12:00:00Z']) {
    const answer = await call({ ...mercury, instant });
    if (!answer.ok || answer.tool !== 'check_sky_fact') throw new Error('Expected a dated check');
    expect(answer.data.calculation.result.instant).toBe(new Date(instant).toISOString());
    if (instant.startsWith('2026-12-06')) expect(answer.data.skyAlert).toBeUndefined();
    else expect(answer.data.skyAlert).toContain('Saturn turns direct');
  }
});

it('preserves the 0.7.4 partner response, links, panel and Copy text byte for byte', async () => {
  const pair = { a: { birthDate: '1990-05-03' }, b: { birthDate: '1992-08-10' } };
  const digest = (bytes: string) => createHash('sha256').update(bytes).digest('hex');
  vi.stubGlobal('CARD_ART', {});
  vi.stubGlobal('OCCASIONS_ICONS', {});
  const previous = options.vnode;
  let copy = '';
  options.vnode = (vnode) => {
    if (vnode.type === CopyCard) copy = (vnode.props as unknown as { text: string }).text;
    previous?.(vnode);
  };
  try {
    for (const input of [pair, { ...pair, relationship: 'partners' }]) {
      const result = await executeAiTool('get_compatibility', input, { occasions: true, now: () => new Date('2026-12-09T12:00:00Z') });
      if (!result.ok) throw new Error(result.error.message);
      const html = render(h(Compatibility, { data: result.data as CompatibilityData }));
      // Captured from origin/main at 85794ee62 using the same fixed inputs.
      const expected = 'relationship' in input
        ? 'd05a2df1f091f035d1691c2612ad3625bce2fb12a589aaa9f95e4dc0a4bf07ec'
        : '6aec1b9b0480e5420ecba22edce1968a78a3799afdd45211d21305f74860997f';
      expect(digest(JSON.stringify(result))).toBe(expected);
      expect(digest(html)).toBe('e65ad818362c14819e3ddbba64846960ade5bff41292808a50b09036c11b802f');
      expect(digest(copy)).toBe('1d7ce6680311526e63f31ced8f313314c36a952325f5f8da33161bb8a71df452');
    }
  } finally {
    options.vnode = previous;
    vi.unstubAllGlobals();
  }
});
