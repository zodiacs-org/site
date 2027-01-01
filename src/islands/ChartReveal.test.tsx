import { readFileSync } from 'node:fs';
import { h } from 'preact';
import render from 'preact-render-to-string';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeChart } from '../lib/engine/full';
import { bigThree } from '../lib/interpretations';
import { signForLongitude, signName } from '../lib/signs';
import { firstSentence } from '../lib/chart-reveal';
import type { Chart } from '../lib/engine/types';
import ChartReveal, { CARDS_UNAVAILABLE, CardsRecovery, loadOutcome, type ChartRevealProps } from './ChartReveal';
import { ModuleLoadError, createModuleLoader } from '../lib/module-load';
import { t } from '../lib/i18n';
import { CHART_REVEAL_CSS as css } from './chart-reveal-sheet';

const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const island = source('./ChartReveal.tsx');
const calculator = source('./ChartCalculator.tsx');
const sheet = source('../lib/chart-words/sheet.ts');
const reader = source('../lib/chart-words/reader.ts');

const place = { latitude: 48.86, longitude: 2.35, houseSystem: 'whole' as const };
const timed = computeChart({ utc: new Date('1990-08-01T12:30:00Z'), ...place, timeKnown: true });
const noon = computeChart({ utc: new Date('1990-08-01T10:00:00Z'), ...place, timeKnown: false });
const untimed: Chart = { ...noon, moonSignCandidates: [signForLongitude(noon.bodies.find((b) => b.body === 'Moon')!.lon).slug] };
const lonOf = (chart: Chart, body: string) => chart.bodies.find((b) => b.body === body)!.lon;

const html = (chart: Chart, extra: Partial<ChartRevealProps> = {}) => render(h(ChartReveal, {
  chart, read: bigThree, subject: 'self',
  saved: false, onSave: () => {},
  shareLabel: 'Share your chart', shareDisabled: false, onShare: () => {},
  onAddTime: () => {},
  ...extra,
}));
const text = (markup: string) => markup.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

describe('ChartReveal', () => {
  it('opens with the way into the chart reader, then saving, then the three placements', () => {
    const markup = html(timed);
    const read = markup.match(/<button[^>]*data-chart-words-open[^>]*>([^<]*)<\/button>/u);
    expect(read?.[1]).toBe('Open your reading cards');
    expect(read?.[0]).toContain('aria-haspopup="dialog"');
    expect(markup.indexOf('data-chart-words-open')).toBeLessThan(markup.indexOf('data-chart-reveal-save'));
    expect(markup.indexOf('data-chart-reveal-save')).toBeLessThan(markup.indexOf('chart-glance__choices'));
    expect(markup).toContain('Save on this device');
    // Inline SVGs: the share control, and the invitation's picture of no chart in particular. The calculator owns the wheel.
    expect(markup.match(/<svg/g)).toHaveLength(2);
    expect(markup).toMatch(/aria-label="Share your chart"><svg width="20" height="20"/);
    expect(markup).toContain('Full reading');
  });

  it('invites a wide screen into the same reader, once, with a picture that says nothing about the chart', () => {
    const invitation = (markup: string) => markup.match(/<div class="chart-invite">[\s\S]*?<\/svg><\/div>/u)![0];
    const own = invitation(html(timed));
    // It opens with the chart in one sentence, the same line the phone shows under the three placements.
    expect(text(own)).toBe('A warm Leo with a free Sagittarius heart and an intense Scorpio front. Your chart in plain words One short card for each symbol. You say which ones sound like you. Start reading home + warm = ?');
    const unsaid = (markup: string) => markup.replace(/<p class="chart-portrait"[^>]*>[^<]*<\/p>/u, '');
    expect(own.match(/<button/gu)).toHaveLength(1);
    expect(own).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*data-chart-words-invite/u);
    expect(text(invitation(html(timed, { subject: 'other' })))).toContain('This chart in plain words One short card for each symbol. You say which ones sound like them');
    expect(own).toMatch(/<svg class="chart-invite__preview"[^>]*aria-hidden="true"/u);
    expect(unsaid(invitation(html(untimed)))).toBe(unsaid(own));
    expect(text(invitation(html(untimed)))).toContain('A warm Leo with a free Sagittarius heart. Add a birth time for your Rising sign.');
    // One of the two ways in is drawn at a time, and the short guide to the wheel is not offered beside either.
    expect(css).toMatch(/^\.chart-invite \{ display: none; \}$/mu);
    expect(css.slice(css.indexOf('@media screen and (width >= 920px)'), css.indexOf('@media (width < 920px)'))).toContain('.chart-glance, .chart-glance__tools, .chart-glance__head { display: none; }');
    expect(calculator).toContain('const readerOffered = Boolean(reveal && readBigThree);');
    expect(calculator).toContain('placement={phoneWidth && readerOffered ? mobilePlacement : undefined}');
  });

  describe('for a beginner', () => {
    afterEach(() => vi.unstubAllGlobals());
    const beginner = (chart: Chart, extra: Partial<ChartRevealProps> = {}) => {
      vi.stubGlobal('document', { documentElement: { getAttribute: (name: string) => (name === 'data-level' ? 'beginner' : null) } });
      return html(chart, extra);
    };
    const views = (markup: string) => [...markup.matchAll(/aria-pressed="(\w+)" data-chart-view="(\w+)"/gu)].map(([, on, view]) => `${view} ${on}`);

    it('opens on the whole chart in plain words, with the full wheel one tap away', () => {
      const markup = beginner(timed);
      expect(markup).toContain('data-chart-shows="plain"');
      expect(views(markup)).toEqual(['plain true', 'wheel false']);
      // Before the ways into the reader, and in a box of its own size, so nothing moves when the wheel comes.
      expect(markup.indexOf('data-chart-plain')).toBeLessThan(markup.indexOf('data-chart-words-open'));
      expect(css).toMatch(/\.chart-plain__wheel \{[^}]*aspect-ratio: 1;/u);
      expect(markup).toContain('data-chart-full-wheel');
      expect(markup).not.toContain('chart-invite__preview');
      expect(css).toContain('.calc__result:has([data-chart-shows=plain]) .xplr__stage { display: none; }');
      // A phone's first screen holds the chart and its button, with the chart's notes right after them.
      expect(css).toMatch(/\[data-chart-shows\] :is\(\.chart-views, \.chart-plain, \.chart-glance\),\n[^{]+\{ order: -1; \}/u);
    });

    it('opens on the full wheel for a reader who came for something on it', () => {
      for (const extra of [{ fullReading: true }, { wheelInUse: 'body:Sun natal' }]) expect(views(beginner(timed, extra))).toEqual(['plain false', 'wheel true']);
      expect(calculator).toContain("const wheelInUse = selection || tourOpen || lens !== 'natal' || depthOpen");
    });

    it('changes nothing at the other levels, or on a page without levels', () => {
      expect(html(timed)).not.toMatch(/data-chart-shows|data-chart-view|data-chart-plain/u);
    });
  });

  it('starts with the full reading open only for a reader who came for something in it', () => {
    const toggle = (markup: string) => markup.match(/<div class="chart-glance__tools">.*?<button[^>]*aria-expanded="(\w+)"[^>]*>([^<]*)</u)?.slice(1);
    expect(toggle(html(timed))).toEqual(['false', 'Full reading']);
    expect(toggle(html(timed, { fullReading: false }))).toEqual(['false', 'Full reading']);
    expect(toggle(html(timed, { fullReading: true }))).toEqual(['true', 'Less detail']);
  });

  it('re-triggers reading scroll and approach share focus even when the full reading is already open', () => {
    expect(island).toContain('const [revealRequest, setRevealRequest] = useState<{ target: string; seq: number } | null>(null);');
    expect(island).toContain('setRevealRequest((prev) => ({ target, seq: (prev?.seq ?? 0) + 1 }));');
    expect(island).toContain('}, [expanded, revealRequest]);');
  });

  it('shows Sun, Moon and Rising at once, with the first sentence of the one chosen', () => {
    const markup = html(timed);
    expect(markup.match(/aria-pressed=/g)).toHaveLength(3);
    expect(markup).toContain(firstSentence(bigThree('sun', signForLongitude(lonOf(timed, 'Sun')).slug)));
    const names = [lonOf(timed, 'Sun'), lonOf(timed, 'Moon'), timed.angles!.asc].map((lon) => signForLongitude(lon).name);
    expect(text(markup)).toContain(`Sun ${names[0]} Core self Moon ${names[1]} Inner world Rising ${names[2]} First impression`);
  });

  it('reflects an active wheel selection above the chart', () => {
    const venus = html(timed, { wheelSelection: { label: 'Venus in Libra', placement: -1 } });
    expect(venus).toContain('Venus in Libra');
    expect(venus).not.toContain('aria-pressed="true"');
    const lunar = html(timed, { wheelSelection: { label: 'Moon', placement: 1 } });
    expect(lunar).toContain(firstSentence(bigThree('moon', signForLongitude(lonOf(timed, 'Moon')).slug)));
  });

  it('never guesses a rising sign: it says the clock matters and offers to add a time', () => {
    const markup = html(untimed, { wheelSelection: { label: 'Rising', placement: 2 } });
    expect(text(markup)).toContain('Rising Needs a birth time');
    expect(text(markup)).toContain('Rising signs change every two hours. The clock matters here.');
    expect(text(markup)).toContain('Add a birth time');
    const named = [lonOf(untimed, 'Sun'), lonOf(untimed, 'Moon')].map((lon) => signForLongitude(lon).slug);
    const choices = text(markup.split('chart-glance__reading')[0]);
    for (const slug of ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces']) {
      if (!named.includes(slug)) expect(choices).not.toContain(signName(slug));
    }
  });

  it('shows the saved state as the way to Today, and says so to a screen reader', () => {
    const markup = html(timed, { saved: true });
    expect(markup).toMatch(/<a href="\/today\/"[^>]*data-saved-today/u);
    expect(markup).toContain('role="status">Saved on this device');
    expect(markup).not.toContain('data-chart-reveal-save');
    expect(html(timed, { saveError: 'No room left.' })).toMatch(/role="alert"[^>]*id="phone-save-error">No room left\./u);
  });

  it('reads as someone else’s chart when it is, and never offers to save it as the reader’s own', () => {
    const markup = html(timed, { subject: 'other' });
    expect(markup).toContain('Their birth chart');
    expect(markup).toContain('data-chart-words-open');
    expect(markup).not.toContain('Save on this device');
    expect(markup).not.toContain('chart-glance__save');
  });

  it('uses the same reversible time editor as the full chart, from the page and from the reader', () => {
    expect(calculator).toContain('onAddTime={addBirthTime}');
    expect(calculator).toContain('onClick={addBirthTime}');
    expect(island).toContain('onClick={onAddTime}');
    // The focus goes back to the button that opened the reader, or, opened from a symbol, to the way in that is on screen.
    expect(island).toMatch(/onAddTime: \(\) => calls\.current\.onAddTime\(\{ currentTarget: button\.current\s+\?\? \[\.\.\.document\.querySelectorAll<HTMLElement>\('\[data-chart-reveal\] \[aria-haspopup="dialog"\]'\)\]\.find\(\(way\) => way\.getClientRects\(\)\.length\) \?\? null \}\)/u);
  });

  it('puts no sign picture on the page, and the reader asks for all twelve whichever chart it is', () => {
    expect(html(timed)).not.toMatch(/<img|sign-card|sign-art|zodiac-icons/u);
    // The set is built from the zodiac, never from the chart's own signs (audit finding F-18;
    // the requests themselves are compared in tests/sign-icon-requests-drive.mjs).
    expect(reader).toContain("const template = document.createElement('template')");
    expect(reader).toContain("template.innerHTML = SIGNS.map((sign) => painting(sign.slug)).join('')");
    expect(reader).toContain('gallery.append(template.content)');
    expect(reader).not.toContain('gallery.innerHTML');
    expect(reader.match(/painting\(/g)).toHaveLength(2);
  });

  it('keeps the answers in memory: the reader stores and sends nothing', () => {
    for (const code of [island, sheet, reader]) {
      expect(code).not.toMatch(/localStorage|sessionStorage|indexedDB|document\.cookie|fetch\(|sendBeacon|track\(/u);
    }
  });

  it('never animates on the page: no entrance marks, keyframes, transitions or smooth scrolling', () => {
    expect(island).not.toContain('data-enter');
    expect(css).not.toMatch(/@keyframes|animation|transition/u);
    expect(css).not.toMatch(/(^|[\s;{])scroll-behavior\s*:/mu);
  });

  it('is fetched for the English full chart only, and waited for with the result', () => {
    expect(calculator).toContain("const loadChartReveal = createModuleLoader(() => import('./ChartReveal'));");
    expect(calculator).toMatch(/const revealReady = mode === 'full' && showsEnglishInterpretation\s*\? loadChartReveal\(\)\.catch\(\(\) => null\)/u);
    expect(css).toMatch(/^\.chart-reveal \{ display: none; \}$/mu);
    // Its sheet comes with the island, so no other calculator page fetches it,
    // and no import suffix stops the esbuild drives from reading their inputs.
    expect(island).toContain("import { CHART_REVEAL_CSS } from './chart-reveal-sheet';");
    for (const code of [island, sheet, reader]) expect(code).not.toMatch(/\.css['?]/u);
    expect(css).toContain('@media (width < 920px)');
    // Drawn in the same render as the result, before the full result's opening line.
    const reveal = calculator.indexOf('<reveal.default');
    expect(reveal).toBeGreaterThan(calculator.indexOf('class="calc__result"'));
    expect(reveal).toBeLessThan(calculator.indexOf('<mirror.default'));
  });

  it('fetches the reader itself only when it is asked for', () => {
    expect(island).toContain("const loadChartWords = createModuleLoader(() => import('../lib/chart-words/sheet'));");
    expect(island).toContain("import type { ChartWords, ReaderProgress } from '../lib/chart-words/sheet';");
    expect(island.match(/chart-words\/(?:reader|css|model|copy)/g)).toBeNull();
  });

  describe('when the reader\'s code does not arrive', () => {
    const recovery = (fails: number, alert = true) => render(h(CardsRecovery, { fails, onRetry: () => {}, alert }));

    it('tells a failed download from any other failure', () => {
      expect(loadOutcome(new ModuleLoadError(new TypeError('Failed to fetch dynamically imported module')))).toBe('offline');
      expect(loadOutcome(new Error('A broken chart'))).toBe('gone');
      expect(loadOutcome(undefined)).toBe('gone');
    });

    it('offers Try again after one failure, and a reload as well after a second, in the site\'s own words', () => {
      expect(recovery(0)).toBe('');
      const once = recovery(1);
      expect(text(once)).toBe(`${CARDS_UNAVAILABLE} Try again`);
      expect(once).toMatch(/<button type="button" class="btn btn--ghost"[^>]*data-chart-words-retry[^>]*>Try again<\/button>/u);
      expect(once).not.toContain(t('en', 'calculationReload'));
      const twice = recovery(2);
      expect(text(twice)).toBe(`${CARDS_UNAVAILABLE} Try again ${t('en', 'calculationReload')} ${t('en', 'calculationReloadWarning')}`);
      // Beside the alert the reader already shows, the sentence is not said twice.
      expect(text(recovery(2, false))).toBe(`Try again ${t('en', 'calculationReload')} ${t('en', 'calculationReloadWarning')}`);
      for (const markup of [once, twice]) expect(markup).not.toMatch(/[\u2013\u2014]/u);
    });

    it('keeps the plain words wheel for a beginner and puts the recovery inside its square', () => {
      // Only a failure that is not a download drops the plain words.
      expect(island).toMatch(/if \(outcome === 'offline'\) setPlainFails\(\(fails\) => fails \+ 1\);\s*else if \(outcome === 'gone'\) setLost\(true\);/u);
      expect(island).toMatch(/<div class="chart-plain__wheel"[^>]*>\s*\{plainFails > 0 && !plainTrying && <div class="chart-plain__retry" data-chart-plain-retry>\s*<CardsRecovery fails=\{plainFails\}/u);
      expect(island).toContain('<CardsRecovery fails={openFails} onRetry={retry} alert={false} />');
      // The square keeps its size, so nothing moves when the recovery appears or goes.
      expect(css).toContain('.chart-plain__wheel { position: relative; width: 100%; margin-inline: auto; aspect-ratio: 1; }');
      expect(css).toMatch(/\.chart-plain__retry \{ position: absolute; inset: 0;/u);
    });

    it('tries the download again on Try again, because a failed one is not kept', async () => {
      let calls = 0;
      const load = createModuleLoader(async () => {
        calls += 1;
        if (calls < 3) throw new TypeError('Failed to fetch');
        return { ready: true };
      });
      const attempt = () => load().then(() => 'ready', loadOutcome);
      expect(await attempt()).toBe('offline');
      expect(await attempt()).toBe('offline');
      expect(await attempt()).toBe('ready');
      expect(calls).toBe(3);
    });
  });
});
