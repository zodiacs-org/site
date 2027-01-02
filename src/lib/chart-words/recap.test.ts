import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CHART_WORDS_CSS } from './css';
import { readerRecap } from './reader';

const reader = readFileSync(new URL('./reader.ts', import.meta.url), 'utf8');
const DASHES = /[\u2013\u2014]/u;

describe('the recap once every card is read', () => {
  it('keeps the count and one card the reader said was them, without its marks', () => {
    const recap = readerRecap('self', 11, 9, 'You *warm up* to _people_ slowly.', 'Sun in Leo.');
    expect(recap).toEqual({
      heading: '9 of 11 sound like you',
      label: 'One thing you recognized in yourself',
      line: 'You warm up to people slowly.',
    });
    expect(readerRecap('other', 5, 2, 'They plan ahead.', '').label).toBe('One thing you recognized in them');
    // A famous chart's cards ask about the reader, so the recap does too.
    expect(readerRecap('famous', 10, 7, 'You plan ahead.', '').heading).toBe('7 of 10 sound like you');
    expect(readerRecap('famous', 10, 7, 'You plan ahead.', '').label).toBe('One thing you recognized in yourself');
  });

  it('says it calmly when none of the cards fitted, and names no score', () => {
    const recap = readerRecap('self', 11, 0, null, 'Sun in Leo.');
    expect(recap.heading).toBe('Your whole chart');
    expect(recap.label).toBe('');
    expect(recap.line).toBe('None of the cards sounded like you, and that is a fair answer too.');
    expect(readerRecap('other', 3, 0, null, '').line).toBe('None of the cards sounded like them, and that is a fair answer too.');
    // Only the cards answered count: the ones skipped said nothing either way.
    expect(readerRecap('self', 11, 0, null, 'x', 11).line).toBe('None of the cards sounded like you, and that is a fair answer too.');
    expect(readerRecap('self', 4, 0, null, 'x', 11).line).toBe('None of the cards you answered sounded like you, and that is a fair answer too.');
    expect(readerRecap('other', 1, 0, null, 'x', 11).line).toBe('The card you answered did not sound like them, and that is a fair answer too.');
    expect(reader).toContain("?.line ?? '', total);");
  });

  it('gives a reader who skipped the answers a line the chart settles', () => {
    expect(readerRecap('self', 0, 0, null, 'A *warm* Leo Sun.')).toEqual({
      heading: 'Your whole chart', label: 'One thing your chart says', line: 'A warm Leo Sun.',
    });
    expect(readerRecap('other', 0, 0, null, 'x').label).toBe('One thing their chart says');
    expect(readerRecap('famous', 0, 0, null, 'x')).toMatchObject({ heading: 'The whole chart', label: 'One thing this chart says' });
    // With nothing settled there is nothing to quote, and no empty label.
    expect(readerRecap('self', 0, 0, null, '')).toEqual({ heading: 'Your whole chart', label: '', line: '' });
  });

  it('uses no dashes in any of its words', () => {
    for (const subject of ['self', 'other', 'famous'] as const) {
      for (const [answered, yes, endorsed] of [[11, 9, 'A line.'], [11, 0, null], [0, 0, null]] as const) {
        const { heading, label, line } = readerRecap(subject, answered, yes, endorsed, 'A settled line.');
        expect(`${heading} ${label} ${line}`).not.toMatch(DASHES);
      }
    }
  });

  it('shows the way to it on the last card read, answered or skipped, and never during the test', () => {
    expect(reader).toContain('if (read.size === total) root.dataset.recap = \'on\';');
    expect(reader).toContain("${mine ? 'See your recap' : 'See the recap'}");
    expect(reader).toContain('press(card.recap, () => look(false));');
    expect(CHART_WORDS_CSS).toContain('.cw .cw-recap { display:none;');
    expect(CHART_WORDS_CSS).toContain('.cw[data-recap=on][data-test=off] .cw-recap { display:flex; }');
    // A finger-sized target.
    expect(CHART_WORDS_CSS).toMatch(/\.cw \.cw-recap \{[^}]*min-height:44px/u);
  });

  it('offers the reader\'s own chart a way to keep it, then its card, then the test', () => {
    expect(reader).toMatch(/primary = mineNext\.saved\(\) \? \[mineNext\.words\.today, mineNext\.today\] : \[mineNext\.words\.save, \(\) => mineNext\.save\(go1\)\]/u);
    expect(reader).toContain('secondary = [mineNext.words.preview, mineNext.preview];');
    expect(reader).toContain('third = take;');
    // Someone else's chart and a famous one keep the test first.
    expect(reader).toContain('const mineNext = recap && host.recap;');
  });
});
