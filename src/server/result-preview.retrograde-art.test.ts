import { describe, expect, it, vi } from 'vitest';
import { handleRetrogradeForYouImageRequest, handleRetrogradeForYouStoryRequest } from './result-preview';

/**
 * The picture a retrograde share draws (0.7.3, the owner's request of 8 December 2026): Mercury's retrograde shows
 * the owner's picture of Mercury, as the assistant cards do, and Venus's and Mars's the retrograde loop. The share
 * pictures are held back here, so each request stops at 503 once it has asked for its picture; a picture that fails
 * to load is not cached, so every request asks again.
 */
const asked = vi.hoisted(() => [] as string[]);
vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  const readFile = ((path: Parameters<typeof actual.readFile>[0], ...rest: unknown[]) => {
    const piece = /\/card-art\/share\/(photo-[a-z-]+)-1200\.jpg$/u.exec(path instanceof URL ? path.pathname : String(path));
    if (!piece) return (actual.readFile as (...args: unknown[]) => Promise<unknown>)(path, ...rest);
    asked.push(piece[1]);
    return Promise.reject(new Error('Held back by the test.'));
  }) as typeof actual.readFile;
  return { ...actual, readFile };
});

describe('the picture a retrograde share draws', () => {
  it.each([
    ['link preview', handleRetrogradeForYouImageRequest, '/api/og/retrograde-for-you-image'],
    ['story', handleRetrogradeForYouStoryRequest, '/api/og/retrograde-for-you-story'],
  ] as const)('the %s asks for the picture of Mercury for Mercury, and the retrograde loop for Venus and Mars', async (_label, handle, path) => {
    for (const [query, piece] of [
      ['p=mercury&s=2026-10-24&sun=taurus', 'photo-mercury-retrograde'],
      ['p=mercury&s=2026-10-24', 'photo-mercury-retrograde'],
      ['p=venus&s=2026-10-03&sun=taurus', 'photo-retrograde'],
      ['p=mars&s=2027-01-10', 'photo-retrograde'],
    ]) {
      asked.length = 0;
      expect((await handle(new Request(`https://zodiacs.org${path}?${query}`))).status, query).toBe(503);
      expect(asked, query).toEqual([piece]);
    }
  }, 60_000);
});
