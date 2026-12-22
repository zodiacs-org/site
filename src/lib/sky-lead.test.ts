import { describe, expect, it } from 'vitest';
import type { HoroscopeProgramEvent } from './horoscope-program-types';
import { LEAD_LINE_MAX, allLeadLines, skyLead } from './sky-lead';

const at = '2027-01-02T09:00:00.000Z';
const aspect = (a: string, type: string, b: string): HoroscopeProgramEvent => ({ kind: 'aspect', a, type, b, at, orb: 0 });
const ingress = (planet: string, retrograde = false): HoroscopeProgramEvent => ({ kind: 'ingress', planet, sign: 'aries', retrograde, at });
const station = (planet: string, type: string): HoroscopeProgramEvent => ({ kind: 'station', planet, type, sign: 'aries', at });
const lunation = (type: string): HoroscopeProgramEvent => ({ kind: 'lunation', type, sign: 'aries', at });

describe('the line a today reading opens with', () => {
  it('fits the phone dial, says one thing once, and has no dash or shouting', () => {
    const lines = allLeadLines();
    expect(new Set(lines).size).toBe(lines.length);
    for (const line of lines) {
      expect(`Sagittarius, ${line}.`.length, line).toBeLessThanOrEqual(LEAD_LINE_MAX);
      expect(line, line).toMatch(/^[a-z]/u);
      expect(line).not.toMatch(/[\u2013\u2014!.]/u);
    }
  });

  it('has a line for every kind of event the sky can bring', () => {
    const slow = ['Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto'];
    const pairs = [
      ...['Sun', 'Mercury', 'Venus', 'Mars'].flatMap((a) => slow.map((b) => [a, b])),
      ...slow.flatMap((a, index) => slow.slice(index + 1).map((b) => [a, b])),
    ];
    for (const [a, b] of pairs) for (const type of ['conjunction', 'sextile', 'square', 'trine', 'opposition']) {
      expect(skyLead([aspect(a, type, b)])?.when, `${a} ${type} ${b}`).toBe('exact');
      expect(skyLead([], [aspect(a, type, b)])?.when, `${a} ${type} ${b}`).toBe('before');
    }
    for (const planet of ['Mercury', 'Venus', 'Mars', ...slow]) {
      expect(skyLead([ingress(planet)]), planet).not.toBeNull();
      for (const type of ['retrograde', 'direct']) {
        expect(skyLead([station(planet, type)]), `${planet} ${type}`).not.toBeNull();
        expect(skyLead([], [station(planet, type)]), `${planet} ${type}`).not.toBeNull();
      }
    }
    for (const type of ['new', 'full']) expect(skyLead([lunation(type)])).not.toBeNull();
  });

  it('leads with the bigger event, and with today before tomorrow unless tomorrow is much bigger', () => {
    const square = aspect('Sun', 'square', 'Neptune');
    const trine = aspect('Mercury', 'trine', 'Jupiter');
    expect(skyLead([trine, square])?.event).toBe(square);
    expect(skyLead([trine], [square])).toMatchObject({ event: trine, when: 'exact' });
    expect(skyLead([trine], [lunation('full')])).toMatchObject({ when: 'before', event: { kind: 'lunation' } });
    expect(skyLead([square, lunation('full')])?.event.kind).toBe('lunation');
  });

  it('leaves a quiet day to the Moon, and says nothing about a planet that has not changed sign yet', () => {
    expect(skyLead([])).toBeNull();
    expect(skyLead([], [ingress('Mercury')])).toBeNull();
    expect(skyLead([ingress('Mercury', true)])?.line).toContain('comes back');
  });
});
