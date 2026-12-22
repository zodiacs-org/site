import { afterEach, describe, expect, it, vi } from 'vitest';
import { profileChartHandoffFragment } from '../lib/chart-handoff';
import interactionDirective from './interaction';

describe('client:interaction on a page that a link asks for a chart', () => {
  afterEach(() => vi.unstubAllGlobals());

  const wakesAtOnce = (hash: string, value: unknown) => {
    const load = vi.fn(() => new Promise<never>(() => {}));
    const listens = { addEventListener: () => {}, removeEventListener: () => {} };
    vi.stubGlobal('window', { ...listens, location: { hash }, setTimeout: () => 0, clearTimeout: () => {} });
    vi.stubGlobal('document', { readyState: 'loading' });
    void interactionDirective(load, { name: 'interaction', value: value as string }, { ...listens, querySelectorAll: () => [] } as unknown as HTMLElement);
    return load.mock.calls.length === 1;
  };

  // The form is held back for the first two, so there is nothing to touch that would wake the page.
  it.each([
    ['a saved chart', `#${profileChartHandoffFragment('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')}`, true],
    ['a chart from another tool', `#h=${'0'.repeat(32)}`, true],
    ['an old shared link', '#c=1.abc', true],
    ['shared positions', '#p=2.abc', true],
    ['the plain page', '', false],
    ['the reader’s own details, to edit', '#edit-details', false],
  ])('wakes at once for %s: %#', (_label, hash, atOnce) => {
    expect(wakesAtOnce(hash, { eagerHash: true })).toBe(atOnce);
    expect(wakesAtOnce(hash, { eagerHash: false })).toBe(false);
  });
});
