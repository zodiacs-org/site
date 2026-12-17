import { describe, expect, it } from 'vitest';
import { SIGNS } from '../lib/signs';
import { portrait } from './portrait';

describe('mobile portrait', () => {
  it('gives every sign three distinct readings in social order', () => {
    const lines = new Set<string>();
    for (const { name, slug } of SIGNS) {
      const rows = portrait((['Sun', 'Moon', 'Rising'] as const).map((label) => ({ name, slug, label })));
      expect(rows.map((r) => r.label)).toEqual([name + ' Rising', name + ' Sun', name + ' Moon']);
      rows.forEach((r) => lines.add(r.line));
    }
    expect(lines.size).toBe(36);
  });
  it('omits unsettled placements', () => {
    expect(portrait([{ label: 'Sun', slug: 'aries', name: 'Aries' }]).map((r) => r.label)).toEqual([
      'Aries Sun',
    ]);
    expect(portrait([])).toEqual([]);
  });
});
