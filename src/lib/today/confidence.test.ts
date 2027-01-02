import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { readingConfidence } from '../../ai-tools/reading-confidence';
import { TODAY_CONFIDENCE_NOTE, todayConfidence } from './confidence';

describe('the confidence line under a Today reading', () => {
  it('prints the rule for the chart it reads: 55 for a date, 70 for a date, time and place', () => {
    expect(todayConfidence(false).value).toBe(55);
    expect(todayConfidence(true).value).toBe(70);
    expect(todayConfidence(false).value).toBe(readingConfidence('date'));
    expect(todayConfidence(true).value).toBe(readingConfidence('timed-place'));
  });

  it('explains only the rule it shows, with no five added for a close contact', () => {
    expect(TODAY_CONFIDENCE_NOTE).not.toMatch(/adds five|within one degree/iu);
    expect(TODAY_CONFIDENCE_NOTE).toContain('55% for a date alone, 70% for a date, time and place');
    expect(TODAY_CONFIDENCE_NOTE).toContain('how close each alignment is shows in its degrees');
    expect(TODAY_CONFIDENCE_NOTE).not.toMatch(/[\u2013\u2014]/u);
  });

  it('keeps the rule\'s module out of the deck, so its shared chunk does not split', () => {
    const source = readFileSync(new URL('./confidence.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from ['"][^'"]*ai-tools\/reading-confidence['"]/u);
  });

  it('is the line the deck prints', () => {
    const deck = readFileSync(new URL('../../islands/today/FocusDeck.tsx', import.meta.url), 'utf8');
    expect(deck).not.toContain('CONTACT_CONFIDENCE_NOTE');
    expect(deck).toContain('Reading confidence {todayConfidence(places.rising !== null).value}%. {todayConfidence(places.rising !== null).note}');
  });
});
