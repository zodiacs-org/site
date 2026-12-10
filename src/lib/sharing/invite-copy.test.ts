/**
 * What the compatibility invitation promises. Nothing syncs between devices:
 * the person invited adds their chart and sees the comparison on their own
 * device, and can send a private link to the same reading back. The web
 * comparison reads the pair as partners, friends, family or colleagues, as
 * the reader chooses, so the invitation names all four.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SHARING_EN } from './copy-en';
import { UNDER_18_INVITE, UNDER_18_INVITER } from '../invite/recipient';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const SYNCED = /(?:opens|open) for both of you|you both see|both see/iu;

describe('the compatibility invitation', () => {
  it('says the comparison opens on the invited person’s device and only adult partner readings can be sent back', () => {
    const line = 'Enter your birth details, then send the link. They add theirs and see the comparison on their own device; two adults reading as partners can send it back to you.';
    const page = read('../../pages/compatibility/index.astro');
    expect(page).toContain(`<span>${line}</span>`);
    expect(page).not.toMatch(SYNCED);
    expect(SHARING_EN.inviteLede).toBe('Add your chart first and send the link. They add theirs on their own device to compare as partners, friends, family or colleagues; two adults reading as partners can send it back to you.');
    const preview = read('../../server/result-preview.ts');
    expect(preview).toContain("const INVITE_ABOUT = 'Add your chart first, then send the link: the other person adds theirs and sees how the two charts meet on their own device; two adults reading as partners can send it back.';");
    expect(read('../../../api/_assistant/context.ts')).toContain(`- /compatibility/invite/ — ${SHARING_EN.inviteLede}`);
  });

  it('names the four ways the page reads a pair, and promises no romance to anyone', () => {
    expect(SHARING_EN.inviteTitle).toBe('Invite someone to compare charts');
    expect(SHARING_EN.inviteLede).toMatch(/partners, friends, family or colleagues/u);
    for (const key of ['inviteTitle', 'inviteLede', 'inviteReady', 'inviteArrival', 'invalidInvite', 'inviteSampleIntro', 'homeInvitePromise'] as const) {
      const text = SHARING_EN[key];
      expect(text, key).not.toMatch(/couple|romance|attraction|chemistry/iu);
      expect(text, key).not.toMatch(SYNCED);
      expect(text, key).not.toMatch(/[–—]/u);
    }
  });

  it('shows the compatibility hub’s art card on the invite page, not the v2 card that says both see the reading', () => {
    const page = read('../../components/sharing/SharingToolPage.astro');
    expect(page).toContain("invite: artPageCard('compatibility')");
    expect(page).not.toContain("invite: '/assets/og/v2/tool/compatibility-private-invite.png'");
  });

  it('makes no invitation from a chart under 18, since whoever opens it reads it as partners unless they choose otherwise', () => {
    expect(UNDER_18_INVITER).toBe('Invite links are for people 18 and over. When either person is under 18, enter both charts together on the compatibility page, which reads how you communicate and interact, never romance.');
    // The server invitation still reads no one under 18, and no longer says Zodiacs reads no one under 18 anywhere.
    expect(UNDER_18_INVITE).toBe('Invitations are for people 18 and over, so nothing is worked out for a birth date under 18. Nothing you typed has been sent anywhere.');
    for (const text of [UNDER_18_INVITER, UNDER_18_INVITE]) expect(text).not.toMatch(/[–—]/u);
    const privateLink = read('../../islands/PrivateCompatibilityInvite.tsx');
    expect(privateLink).toContain('const minor = !refusal && !calendarInPlay(entry.date, entry.calendar) && birthDateUnder18(entry.date);');
    expect(privateLink).toContain('if (birthDateUnder18(computed.date)) { if (run === generation.current) setError(UNDER_18_INVITER); return; }');
    // The under-13 refusal comes first, unchanged.
    expect(privateLink).toContain('setError(refusal ? birthDateRefusalText(refusal) : UNDER_18_INVITER);');
    const panel = read('../../islands/synastry/InviteExperience.tsx');
    expect(panel).toContain('const selectedMinor = selectedChart !== null && !selectedRefusal && birthDateUnder18(selectedChart.birth.date);');
    expect(panel).toContain('if (!chosen || birthDateRefusal(chosen.birth.date) || birthDateUnder18(chosen.birth.date)) return;');
  });
});

