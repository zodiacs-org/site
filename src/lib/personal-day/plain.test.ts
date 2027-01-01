import { describe, expect, it } from 'vitest';
import { contactLine, contactTiming, dayHeadline, plainContact } from './plain';

const contact = {
  rank: 1, group: 'today' as const, planet: 'Moon' as const, aspect: 'trine' as const, point: 'Sun' as const,
  orb: 0.4, applying: true, exactAt: null, exactLocal: '05:45', score: 1,
  title: 'Moon trine your Sun',
  line: 'An easy day between your mood and who you are. Reading confidence 75%.',
  confidence: 75, confidenceLabel: 'Reading confidence 75%',
};

describe('Your Day in plain words', () => {
  it('says a contact the way a person would', () => {
    expect(plainContact(contact)).toBe('The day’s mood works easily with your core self');
    expect(plainContact({ planet: 'Mars', aspect: 'square', point: 'MC' })).toBe('The day’s energy pushes against your work and public path');
  });

  it('times a contact without aspect terms', () => {
    expect(contactTiming(contact)).toBe('Peaks around 05:45');
    expect(contactTiming({ exactLocal: null, applying: true })).toBe('Building up');
    expect(contactTiming({ exactLocal: null, applying: false })).toBe('Easing off');
  });

  it('keeps the reading confidence off the headline', () => {
    const reading = { theme: 'Today’s strongest contact is Moon trine your Sun, exact at 05:45 (Reading confidence 75%).', contacts: [contact] };
    const { headline, subline } = dayHeadline(reading, true);
    expect(headline).toBe('The day’s mood works easily with your core self today.');
    expect(subline).toBe('Moon trine your Sun · peaks around 05:45');
    expect(`${headline} ${subline}`).not.toMatch(/confidence/u);
    expect(dayHeadline({ theme: 'Quiet (Reading confidence 55%).', contacts: [] }, true).headline).toBe('Quiet.');
  });

  it('drops only the trailing confidence label from a line', () => {
    expect(contactLine(contact)).toBe('An easy day between your mood and who you are.');
  });
});
