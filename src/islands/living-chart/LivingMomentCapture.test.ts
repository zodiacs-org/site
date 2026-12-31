import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { appendDayPromptToNote } from './LivingMomentComposer';

describe('Living Chart analytics isolation (W1-A5)', () => {
  it('keeps static lib/analytics imports out of LivingMomentCapture, LivingMomentComposer, and LivingChartTimeline', async () => {
    for (const file of ['LivingMomentCapture.tsx', 'LivingMomentComposer.tsx', 'LivingChartTimeline.tsx']) {
      const source = await readFile(new URL(`./${file}`, import.meta.url), 'utf8');
      expect(source).not.toMatch(/from\s+['"]\.\.\/\.\.\/lib\/analytics['"]/u);
      expect(source).toContain('zodiacsAnalytics?.track?.');
    }
  });
});

describe('LivingMomentComposer day prompt insertion (W1-A1 / D3a)', () => {
  it('inserts a day prompt into an empty note', () => {
    const result = appendDayPromptToNote('', 'Before the vote: What would you pick?');
    expect(result).toEqual({
      ok: true,
      next: 'Before the vote: What would you pick?',
      alreadyIncluded: false,
    });
  });

  it('appends without overwriting an existing draft and avoids duplicate inserts', () => {
    const first = appendDayPromptToNote('Ask one clear question before lunch.', 'A soft landing: What helps?');
    expect(first).toEqual({
      ok: true,
      next: 'Ask one clear question before lunch.\n\nA soft landing: What helps?',
      alreadyIncluded: false,
    });
    if (first.ok) {
      const second = appendDayPromptToNote(first.next, 'A soft landing: What helps?');
      expect(second).toEqual({ ok: true, next: first.next, alreadyIncluded: true });
    }
  });

  it('refuses to silently truncate past 500 characters', () => {
    const longDraft = 'a'.repeat(490);
    expect(appendDayPromptToNote(longDraft, 'A longer daily prompt sentence')).toEqual({
      ok: false,
      reason: 'limit',
    });
  });
});

describe('Living Chart timeline fragment & empty-state contracts (W1-A3 / F5 / F7)', () => {
  it('uses date-neutral return phrasing in LivingMomentCapture', async () => {
    const source = await readFile(new URL('./LivingMomentCapture.tsx', import.meta.url), 'utf8');
    expect(source).not.toContain('Return to Today for the next edition.');
    expect(source).toContain('Come back here for the next edition.');
  });

  it('honors #living-chart after mount while checking active overlays and prospective empty wording', async () => {
    const source = await readFile(new URL('./LivingChartTimeline.tsx', import.meta.url), 'utf8');
    expect(source).toContain("window.location.hash !== '#living-chart'");
    expect(source).toContain('__zodiacsOverlays');
    expect(source).toContain('prefers-reduced-motion: reduce');
    expect(source).toContain('Moments you save stay on this device.');
    expect(source).toContain('data-visit-open');
  });
});
