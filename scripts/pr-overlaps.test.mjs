import { describe, expect, it } from 'vitest';
import { hotFiles, overlaps, refreshOnMainMove } from './pr-overlaps.mjs';

const prs = [
  { number: 1, files: ['a.ts', 'b.ts', 'docs/acceptance/phase1/screenshots/manifest.json'] },
  { number: 2, files: ['b.ts', 'c.ts', 'docs/acceptance/phase1/screenshots/manifest.json'] },
  { number: 3, files: ['b.ts', 'docs/acceptance/phase1/screenshots/manifest.json'] },
];

describe('pr-overlaps', () => {
  it('lists the pull requests that share files, most shared first', () => {
    const found = overlaps(['b.ts', 'c.ts'], prs);
    expect(found.map((pr) => [pr.number, pr.shared])).toEqual([[2, ['b.ts', 'c.ts']], [1, ['b.ts']], [3, ['b.ts']]]);
    expect(overlaps(['z.ts'], prs)).toEqual([]);
  });

  it('finds files that three or more pull requests change', () => {
    expect(hotFiles(prs)).toEqual([
      ['b.ts', [1, 2, 3]],
      ['docs/acceptance/phase1/screenshots/manifest.json', [1, 2, 3]],
    ]);
  });

  it('marks the files that every pull request refreshes after a merge', () => {
    expect(refreshOnMainMove('docs/acceptance/phase1/screenshots/tomorrow-360.png')).toBe(true);
    expect(refreshOnMainMove('.github/phase1-scope-allowance.json')).toBe(true);
    expect(refreshOnMainMove('CLAUDE.md')).toBe(false);
  });
});
