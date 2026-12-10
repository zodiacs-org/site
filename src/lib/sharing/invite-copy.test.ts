/**
 * What the compatibility invitation promises. Nothing syncs between devices:
 * the person invited adds their chart and sees the comparison on their own
 * device, and can send a private link to the same reading back. The web
 * comparison reads the pair as a couple (attraction, communication and
 * long-term stability), so the invitation says so rather than promising a
 * friend's guide.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHARING_EN } from './copy-en';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const SYNCED = /(?:opens|open) for both of you|you both see|both see/iu;

describe('the compatibility invitation', () => {
  it('says the comparison opens on the invited person’s device and can be sent back', () => {
    const line = 'Enter your birth details, then send the link. They add theirs and see the comparison on their own device, then can send it back to you.';
    const page = read('../../pages/compatibility/index.astro');
    expect(page).toContain(`<span>${line}</span>`);
    expect(page).not.toMatch(SYNCED);
    expect(SHARING_EN.inviteLede).toBe('Add your chart first and send the link. They add theirs and see a couple’s reading of your two charts on their own device, then can send it back to you.');
    const preview = read('../../server/result-preview.ts');
    expect(preview).toContain("const INVITE_ABOUT = 'Add your chart first, then send the link: the other person adds theirs, sees how the two charts meet on their own device, and can send that reading back to you.';");
    expect(read('../../../api/_assistant/context.ts')).toContain(`- /compatibility/invite/ — ${SHARING_EN.inviteLede}`);
  });

  it('frames the invitation as the couple’s reading the page gives, not a friend’s guide', () => {
    expect(SHARING_EN.inviteTitle).toBe('Invite someone to compare charts');
    for (const key of ['inviteTitle', 'inviteLede', 'inviteReady', 'inviteArrival', 'invalidInvite', 'inviteSampleIntro', 'homeInvitePromise'] as const) {
      const text = SHARING_EN[key];
      expect(text, key).not.toMatch(/\bfriend/iu);
      expect(text, key).not.toMatch(SYNCED);
      expect(text, key).not.toMatch(/[–—]/u);
    }
  });
});
