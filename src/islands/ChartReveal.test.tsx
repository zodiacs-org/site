import { readFileSync } from 'node:fs';
import { h } from 'preact';
import render from 'preact-render-to-string';
import { describe, expect, it } from 'vitest';
import { computeChart } from '../lib/engine/full';
import { bigThree } from '../lib/interpretations';
import { natalAspectLine } from '../lib/natal';
import { formatLongitude, signForLongitude } from '../lib/signs';
import { firstSentence, standoutAspect } from '../lib/chart-reveal';
import type { Chart } from '../lib/engine/types';
import ChartReveal, { type ChartRevealProps } from './ChartReveal';

const island = readFileSync(new URL('./ChartReveal.tsx', import.meta.url), 'utf8');
import { CHART_REVEAL_CSS as css } from './chart-reveal-sheet';
const calculator = readFileSync(new URL('./ChartCalculator.tsx', import.meta.url), 'utf8');

const place = { latitude: 48.86, longitude: 2.35, houseSystem: 'whole' as const };
const timed = computeChart({ utc: new Date('1990-08-01T12:30:00Z'), ...place, timeKnown: true });
const noon = computeChart({ utc: new Date('1990-08-01T10:00:00Z'), ...place, timeKnown: false });
const untimed: Chart = { ...noon, moonSignCandidates: [signForLongitude(noon.bodies.find((b) => b.body === 'Moon')!.lon).slug] };
const lonOf = (chart: Chart, body: string) => chart.bodies.find((b) => b.body === body)!.lon;

function props(chart: Chart, extra: Partial<ChartRevealProps> = {}): ChartRevealProps {
  return {
    chart, read: bigThree, subject: 'self',
    saveLabel: 'Save my chart for Today', saved: false, onSave: () => {},
    shareLabel: 'Share your chart', shareDisabled: false, onShare: () => {},
    onAddTime: () => {},
    ...extra,
  };
}
const html = (chart: Chart, extra: Partial<ChartRevealProps> = {}) => render(h(ChartReveal, props(chart, extra)));
const text = (markup: string) => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const cardsOf = (markup: string) => markup.split('<article').slice(1);

describe('ChartReveal', () => {
  it('reflects an active wheel selection above the chart', () => {
    const overview = html(timed, { wheelSelection: {label:'Venus in Libra',placement:-1} }).split('<details')[0];
    expect(overview).toContain('Venus in Libra');
    expect(overview).not.toContain('aria-pressed="true"');
    const lunar = html(timed,{wheelSelection:{label:'Moon',placement:1}}).split('<details')[0];
    expect(lunar).toContain(firstSentence(bigThree('moon', signForLongitude(lonOf(timed, 'Moon')).slug)));
  });

  it('opens on the chart overview, with the card tour closed and no guessed rising sign', () => {
    const [overview, tour] = html(timed).split('<details class="chart-tour">');
    // The only inline SVG is the share control. The calculator owns the wheel.
    expect(overview.match(/<svg/g)).toHaveLength(1);
    expect(overview).toMatch(/aria-label="Share your chart"><svg width="20" height="20"/);
    expect(overview).toContain('Save on this device');
    expect(html(timed, {saved:true}).split('<details')[0]).toContain('data-saved-today');
    expect(html(timed, {subject:'other'})).not.toContain('Save on this device');
    expect(overview.match(/aria-pressed=/g)).toHaveLength(3);
    expect(overview).toContain(firstSentence(bigThree('sun', signForLongitude(lonOf(timed, 'Sun')).slug)));
    expect(tour).toContain('Read the chart in 5 cards');
    const [withoutTime] = html(untimed).split('<details');
    expect(withoutTime).not.toContain('Open interactive birth chart');
    expect(text(withoutTime)).toContain('Rising Needs a birth time');
    expect(withoutTime).toContain('Full reading');
  });

  it('opens a timed chart with Sun, Moon, Rising, the standout and a link to the wheel, five cards in that order', () => {
    const markup = html(timed);
    const cards = cardsOf(markup);
    expect(cards).toHaveLength(5);
    const sun = signForLongitude(lonOf(timed, 'Sun'));
    const moon = signForLongitude(lonOf(timed, 'Moon'));
    const rising = signForLongitude(timed.angles!.asc);
    expect(text(cards[0])).toContain(`Sun 1 of 5 ${sun.name} ${formatLongitude(lonOf(timed, 'Sun'))} ${firstSentence(bigThree('sun', sun.slug))}`);
    expect(text(cards[1])).toContain(`Moon 2 of 5 ${moon.name} ${formatLongitude(lonOf(timed, 'Moon'))}`);
    expect(text(cards[2])).toContain(`Rising 3 of 5 ${rising.name} ${formatLongitude(timed.angles!.asc)}`);
    const standout = standoutAspect(timed)!;
    expect(text(cards[3])).toContain('One thing that stands out 4 of 5');
    expect(text(cards[3])).toContain(natalAspectLine(standout.a, standout.type, standout.b));
    expect(text(cards[4])).toContain('Your full chart 5 of 5');
    expect(cards[4]).not.toContain('<svg');
    expect(cards[4]).toContain('Explore the planets');
  });

  it('counts each card with its own bars, and moves on with Next, then Done, then the three actions', () => {
    const cards = cardsOf(html(timed));
    cards.forEach((card, index) => {
      const bars = card.match(/<i\b[^>]*>/g) ?? [];
      expect(bars).toHaveLength(5);
      expect(bars.filter((bar) => bar.includes('class="on"'))).toHaveLength(index + 1);
    });
    expect(cards.slice(0, 3).map((card) => (card.match(/data-chart-reveal-go[^>]*>([A-Za-z]+)/) ?? [])[1])).toEqual(['Next', 'Next', 'Next']);
    expect((cards[3].match(/data-chart-reveal-go[^>]*>([A-Za-z]+)/) ?? [])[1]).toBe('Done');
    expect(cards[4]).not.toContain('data-chart-reveal-go');
    expect(text(cards[4])).toContain('See the full result');
    expect(text(cards[4])).toContain('Save my chart for Today');
    expect(text(cards[4])).toContain('Share your chart');
  });

  it('says the rising sign needs a birth time when there is none, with the way to add one', () => {
    const cards = cardsOf(html(untimed));
    expect(text(cards[2])).toContain('Rising 3 of 5 Needs a birth time Rising signs change every two hours. The clock matters here.');
    expect(cards[2]).toContain('data-chart-reveal-add-time');
    // No rising sign is guessed: the card has no sign disc and names no sign.
    expect(cards[2]).not.toContain('zodiac-icons');
    expect(text(cards[2])).not.toMatch(/\b(Aries|Taurus|Gemini|Cancer|Leo|Virgo|Libra|Scorpio|Sagittarius|Capricorn|Aquarius|Pisces)\b/u);
    // The Moon is the sign alone: its reference degree stays in the full result.
    expect(text(cards[1])).not.toMatch(/\d+°\d+′/u);
  });

  it('shows the saved state without a live button, and the share action as the dock does', () => {
    const cards = cardsOf(html(timed, { saved: true, saveLabel: 'Saved · on this device', shareDisabled: true }));
    expect(cards[4]).toMatch(/aria-disabled="true"[^>]*data-chart-reveal-save/u);
    expect(cards[4]).toMatch(/disabled[^>]*data-chart-reveal-share|data-chart-reveal-share[^>]*disabled/u);
    expect(text(cards[4])).toContain('Saved · on this device');
  });

  it('uses the same reversible time editor as the full chart', () => {
    expect(calculator).toContain('onAddTime={addBirthTime}');
    expect(calculator).toContain('onClick={addBirthTime}');
    expect(island).toContain('onClick={onAddTime}');
  });

  it('reads as someone else’s chart when it is', () => {
    expect(text(cardsOf(html(timed, { subject: 'other' }))[4])).toContain('The full chart 5 of 5');
  });

  it('fetches only the twelve-sign disc set and no sign painting', () => {
    const markup = html(timed);
    for (const src of markup.match(/src="[^"]+"/g) ?? []) expect(src).toMatch(/\/assets\/zodiac-icons\/128\/[a-z]+\.webp"$/u);
    expect(markup).not.toContain('sign-card');
    expect(markup).not.toContain('sign-art');
  });

  it('never animates: no entrance marks, keyframes, transitions or smooth scrolling outside the reader’s own Next', () => {
    expect(island).not.toContain('data-enter');
    expect(css).not.toMatch(/@keyframes|animation|transition/u);
    expect(css).not.toMatch(/(^|[\s;{])scroll-behavior\s*:/mu);
    expect(island).toContain("behavior: reduced() ? 'auto' : 'smooth'");
  });

  it('is fetched at dock widths only, for the English full chart, and waited for with the result', () => {
    expect(calculator).toContain("const loadChartReveal = createModuleLoader(() => import('./ChartReveal'));");
    expect(calculator).toContain("mode === 'full' && showsEnglishInterpretation && globalThis.matchMedia?.('(width < 920px)').matches");
    expect(css).toMatch(/^\.chart-reveal \{ display: none; \}$/mu);
    // Its sheet comes with the island, so no other calculator page fetches it,
    // and no import suffix stops the esbuild drives from reading their inputs.
    expect(island).toContain("import { CHART_REVEAL_CSS } from './chart-reveal-sheet';");
    expect(island).not.toMatch(/\.css['?]/u);
    expect(css).toContain('@media (width < 920px)');
    // Drawn in the same render as the result, before the full result's opening line.
    const reveal = calculator.indexOf('<reveal.default');
    expect(reveal).toBeGreaterThan(calculator.indexOf('class="calc__result"'));
    expect(reveal).toBeLessThan(calculator.indexOf('<mirror.default'));
  });
});
