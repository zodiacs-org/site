/**
 * The 2027 almanac: the year read against one chart as a cover and month
 * spreads, with a calendar file and a print edition. Built with checkout off,
 * as every build is unless PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1, it is the
 * January edition, complete on its own: no offer, price, code box or gift
 * card is rendered, and nothing is framed as locked (docs/positioning/site.md).
 * Built with it on, the other eleven months open with a one-time unlock. A
 * device that holds an unlock keeps it in either build.
 *
 * Privacy: the chart comes from a chart saved in this browser or birth
 * details typed here, and stays here. The year's dates are found by Your 2027
 * sky's own worker (YearSky.worker.ts); the month scores and the focus and
 * reset days by the Year Ahead Score and the good day finder behind a lazy
 * import (src/lib/yearbook/compute.ts); the words by
 * src/lib/yearbook/compose.ts. No request, link, file name or calendar entry
 * carries a birth detail. The checkout (built in only with
 * PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1) sends the kind, the payment session's
 * id or a code, and nothing else. Back from Stripe, the session's id stays in
 * the address until the payment is confirmed or refused, so a reload or Try
 * again can ask again (confirmReturnedSession, in the checkout client).
 *
 * The gift card (src/lib/yearbook/gift-card.ts) is drawn here and printed on
 * its own. Its QR code (src/lib/yearbook/qr.ts, loaded when the card opens)
 * holds the page's address with the gift code in the fragment, or #redeem on
 * the sample card; the names and the note a giver adds are printed and kept
 * nowhere else. A scanned card's #gift= code leaves the address as the page
 * opens, and fills the code box where codes can be used.
 *
 * Layout stability: the chooser keeps one reserved height from the server
 * render through hydration and the profile read; with checkout on, the
 * offer's two states share one grid cell, so reading the unlock moves
 * nothing; the almanac appears only after the reader asks, into a slot that
 * holds a screen of height from the click; later months are added after the
 * open ones; and the calendar and print notes share one grid cell, so the
 * year finishing moves nothing. Neither the calendar file nor the print
 * edition can be made until every open month has its days.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { localizePath, t } from '../lib/i18n';
import { useEngine } from '../lib/hooks/useEngine';
import { useProfile } from '../lib/hooks/useProfile';
import { explicitSelfChart, loadProfile } from '../lib/profile/read-store';
import type { SavedChart } from '../lib/profile/schema';
import { calculateEntry, emptyEntry, entryRefusalMessage } from '../lib/sharing/chart-entry';
import { birthDateRefusal, birthDateRefusalLang, birthDateRefusalText, earliestToday } from '../lib/birth-date-policy';
import { createModuleLoader } from '../lib/module-load';
import { CONTACT_CONFIDENCE_NOTE } from '../lib/reading-confidence-note';
import type { EclipseRecord } from '../lib/upcoming';
import type { IngressWindowRecord, SkyRetrograde } from '../lib/year-sky/general';
import type { PersonalYear } from '../lib/year-sky/moments';
import type { YearSkyNatal, YearSkyScan } from '../lib/year-sky/scan';
import type { YearMoment } from '../lib/year-sky/types';
import type { YearScore } from '../lib/year-score/core';
import type { BirthDetails } from '../lib/good-days/personal';
import type { AlmanacEdition, AlmanacMonth, MonthDays } from '../lib/yearbook/compose';
import {
  ALMANAC_CALENDAR_FILENAME,
  ALMANAC_PATH,
  ALMANAC_PREVIEW_CALENDAR_FILENAME,
  ALMANAC_YEAR,
  FREE_MONTH,
  MONTH_INDEXES,
  MONTH_SEASON_SIGNS,
} from '../lib/yearbook/edition';
import { ALMANAC_WORDS as W, CHECKOUT_WORDS as C } from '../lib/yearbook/copy';
import { almanacMinor } from '../lib/yearbook/guards';
import { deviceStorage, readUnlock, writeUnlock, type AlmanacUnlock } from '../lib/yearbook/unlock';
import {
  GIFT_LINE_LIMITS,
  GIFT_PRINT_ATTRIBUTE,
  GIFT_PRINT_MODE,
  SAMPLE_GIFT_CODE,
  giftCardUrl,
  giftLine,
  printGiftCard,
  takeGiftHash,
} from '../lib/yearbook/gift-card';
import PlanetGlyph from '../components/PlanetGlyph';
import AlmanacEmblem from '../components/yearbook/AlmanacEmblem';
import SharingBirthForm from './SharingBirthForm';
import CalculationReload, { calculationError } from './CalculationReload';

const loadMoments = createModuleLoader(() => import('../lib/year-sky/moments'));
const loadComposer = createModuleLoader(() => import('../lib/yearbook/compose'));
const loadCompute = createModuleLoader(() => import('../lib/yearbook/compute'));
const loadCalendar = createModuleLoader(() => import('../lib/yearbook/calendar'));
const loadDownload = createModuleLoader(() => import('../lib/ical-download'));
const loadQr = createModuleLoader(() => import('../lib/yearbook/qr'));

/** Built in only when the build sets the switch; otherwise the checkout code is never bundled. */
const CHECKOUT_ENABLED = import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1';
async function checkoutClient() {
  if (import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED !== '1') return null;
  return import('../lib/yearbook/checkout-client');
}

const PLANETS = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
const PAGE_URL = `https://zodiacs.org${ALMANAC_PATH}`;

interface Props {
  eclipses: EclipseRecord[];
  ingresses: IngressWindowRecord[];
  retrogrades: SkyRetrograde[];
  /** The shared sky's moments of 2027, as the page renders them. */
  general: YearMoment[];
}

interface Reading {
  personal: PersonalYear;
  score: YearScore;
  general: readonly YearMoment[];
  zone: string;
  minor: boolean;
}

function readerTimeZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; }
}

function savedNatal(chart: SavedChart): YearSkyNatal {
  const timeKnown = chart.birth.timeKnown === true && Boolean(chart.birth.time);
  return {
    bodies: chart.summary.bodies.filter((b) => PLANETS.has(b.body)).map(({ body, lon }) => ({ body, lon })),
    asc: timeKnown ? chart.summary.angles?.asc ?? null : null,
    mc: timeKnown ? chart.summary.angles?.mc ?? null : null,
    utc: chart.summary.utcISO,
    timeKnown,
  };
}

const yieldToBrowser = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

function DayList({ days, empty }: { days: { date: string; when: string; verdict: string | null; reason: string }[]; empty: string }) {
  if (!days.length) return <p class="yb-days__empty">{empty}</p>;
  return <ol class="yb-days__list">{days.map((day) => <li class="yb-day" key={day.date}>
    <p class="yb-day__when"><time dateTime={day.date}>{day.when}</time>{day.verdict && <span class="yb-day__verdict">{day.verdict}</span>}</p>
    <p class="yb-day__reason">{day.reason}</p>
  </li>)}</ol>;
}

/** One open month. Its reading confidence sits beside the reading's basis, the sky behind the month, not beside its pace. */
export function MonthSpreadView({ month }: { month: AlmanacMonth }) {
  const spread = month.spread!;
  const days = typeof spread.days === 'object' ? spread.days : null;
  return <section class="yb-month" aria-labelledby={`yb-month-${month.key}`} data-character={spread.character} style={`--hue:var(--sign-${MONTH_SEASON_SIGNS[month.index]})`}>
    <header class="yb-month__head">
      <h2 id={`yb-month-${month.key}`} class="display yb-month__title">{W.monthTitle(month.name)}</h2>
      <p class="yb-month__character">{W.character[spread.character]}</p>
      <p class="yb-month__pace">{W.pace(spread.score.toFixed(1))}</p>
      <span class="yb-month__bar" style={`--s:${spread.score}`} aria-hidden="true" />
    </header>
    <p class="yb-month__takeaway">{spread.takeaway}</p>

    <div class="yb-month__block">
      <h3>{W.turnsTitle}</h3>
      {spread.turns.length === 0 ? <p class="yb-days__empty">{W.turnsEmpty}</p> : <ul class="yb-turns">{spread.turns.map((turn) => <li class="yb-turn" key={turn.key} data-personal={turn.personal ? '' : undefined}>
        <p class="yb-turn__when">{turn.date ? <time dateTime={turn.date}>{turn.when}</time> : turn.when}{!turn.personal && <span class="yb-turn__tag">{W.sharedTag}</span>}</p>
        <h4 class="yb-turn__title"><PlanetGlyph body={turn.body} size={16} class="yb-glyph" /> {turn.title}</h4>
        <p class="yb-turn__line">{turn.line}</p>
        <p class="yb-turn__detail">{turn.detail}</p>
        {turn.confidence !== null && <p class="yb-confidence">{`Reading confidence ${turn.confidence}%`}</p>}
      </li>)}</ul>}
    </div>

    <div class="yb-month__pair">
      <div class="yb-month__block">
        <h3>{W.focusTitle}</h3>
        <p class="yb-month__lede">{W.focusLede}</p>
        {spread.days === 'failed' ? <p class="yb-days__empty">{W.daysFailed}</p> : days && <DayList days={days.focus} empty={W.focusEmpty} />}
      </div>
      <div class="yb-month__block">
        <h3>{W.resetTitle}</h3>
        <p class="yb-month__lede">{W.resetLede}</p>
        {spread.days === 'failed' ? <p class="yb-days__empty">{W.daysFailed}</p> : days && <DayList days={days.reset} empty={W.resetEmpty} />}
      </div>
    </div>

    <div class="yb-month__block yb-month__reflection">
      <h3>{W.reflectionTitle}</h3>
      <p>{spread.reflection}</p>
    </div>

    <details class="yb-mechanics" data-yb-print-open>
      <summary>{W.mechanicsTitle(month.name)} <span class="yb-confidence">{`Reading confidence ${spread.confidence}%`}</span></summary>
      <ul>{spread.mechanics.map((line, index) => <li key={index}>{line}</li>)}</ul>
    </details>
  </section>;
}

/** The months a January edition leaves closed, as the dates everyone shares; printed after January, never shown on screen. */
export function RestOfYear({ months }: { months: readonly AlmanacMonth[] }) {
  return <section class="yb-appendix" aria-labelledby="yb-appendix-title">
    <h2 id="yb-appendix-title" class="display yb-appendix__title">{W.appendixTitle}</h2>
    <p class="yb-month__lede">{CHECKOUT_ENABLED ? C.appendixLede : W.appendixLede}</p>
    {months.filter((month) => !month.open).map((month) => <div class="yb-appendix__month" key={month.key}>
      <h3>{month.name}</h3>
      {month.shared.length === 0 ? <p class="yb-days__empty">{W.chapterQuiet}</p> : <ul>{month.shared.map((line) => <li key={line.key}><span class="yb-appendix__when">{line.when}</span> {line.title}</li>)}</ul>}
    </div>)}
  </section>;
}

/** Prints the almanac only once every open month has its days, so a print never holds part of the year. */
export function printAlmanac(edition: Pick<AlmanacEdition, 'complete'> | null, view: Pick<Window, 'print'>): boolean {
  if (!edition?.complete) return false;
  view.print();
  return true;
}

/**
 * The calendar file and print buttons. Until every open month has its days
 * both wait, disabled, and the note under them says why; the two notes share
 * one grid cell, so the year finishing moves nothing.
 */
export function AlmanacExports({ edition, onCalendar, onPrint }: { edition: AlmanacEdition; onCalendar: () => void; onPrint: () => void }) {
  const waiting = edition.complete ? undefined : 'yb-tools-waiting';
  return <>
    <div class="yb-tools__actions">
      <button type="button" class="btn btn--primary" disabled={!edition.complete} aria-describedby={waiting} onClick={onCalendar} data-yearbook-calendar><span>{W.calendarButton(edition.unlocked)}</span><span class="orb" aria-hidden="true">↓</span></button>
      <button type="button" class="btn btn--ghost" disabled={!edition.complete} aria-describedby={waiting} onClick={onPrint} data-yearbook-print><span>{W.printButton}</span></button>
    </div>
    <div class="yb-tools__notes">
      <p class="sharing-note" data-active={edition.complete ? '' : undefined} aria-hidden={edition.complete ? undefined : 'true'}>{W.calendarNote(edition.unlocked ? ALMANAC_CALENDAR_FILENAME : ALMANAC_PREVIEW_CALENDAR_FILENAME)}</p>
      <p id="yb-tools-waiting" class="sharing-note" data-active={edition.complete ? undefined : ''} aria-hidden={edition.complete ? 'true' : undefined}>{W.toolsWaiting}</p>
    </div>
  </>;
}

export default function Yearbook2027({ eclipses, ingresses, retrogrades, general }: Props) {
  const engine = useEngine();
  const { profile } = useProfile();
  const [mounted, setMounted] = useState(false);
  const charts = useMemo(() => profile.charts
    .filter((chart) => chart.birth.place && chart.summary?.bodies?.length)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), [profile.charts]);
  const [selected, setSelected] = useState('');
  const [entering, setEntering] = useState(false);
  const [entry, setEntry] = useState(emptyEntry(2027));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [reading, setReading] = useState<Reading | null>(null);
  const [days, setDays] = useState<ReadonlyMap<number, MonthDays>>(new Map());
  const [unlock, setUnlock] = useState<AlmanacUnlock | null>(null);
  const [offerBusy, setOfferBusy] = useState<'self' | 'gift' | 'code' | 'verify' | null>(null);
  const [offerStatus, setOfferStatus] = useState('');
  /** A payment session that could not be confirmed yet, kept for Try again. */
  const [retrySession, setRetrySession] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [dedication, setDedication] = useState('');
  const [giftOpen, setGiftOpen] = useState(false);
  const [giftTo, setGiftTo] = useState('');
  const [giftFrom, setGiftFrom] = useState('');
  const [giftNote, setGiftNote] = useState('');
  const [giftQr, setGiftQr] = useState<{ url: string; extent: number; path: string } | 'failed' | null>(null);
  const giftRef = useRef<HTMLElement>(null);
  const clearGiftPrint = useRef<(() => void) | null>(null);
  const worker = useRef<Worker | null>(null);
  const generation = useRef(0);
  const pendingReject = useRef<((reason: Error) => void) | null>(null);
  const composer = useRef<typeof import('../lib/yearbook/compose') | null>(null);
  const birth = useRef<BirthDetails | null>(null);
  const filling = useRef(false);
  const bookRef = useRef<HTMLElement>(null);

  const chosen = charts.find((chart) => chart.id === selected) ?? explicitSelfChart(charts) ?? charts[0] ?? null;
  const unlocked = unlock !== null;
  // The card carries a real code only for a gift unlocked here; otherwise it is the sample.
  const giftCode = unlock?.kind === 'gift' ? unlock.code : null;
  const giftUrl = giftCardUrl(giftCode);

  useEffect(() => {
    setMounted(true);
    const kept = readUnlock(deviceStorage());
    setUnlock(kept);
    // A scanned gift card's code leaves the address at once, whatever the build, with no notice; it fills the code box only where codes can be used.
    const scanned = takeGiftHash(location, history);
    if (!CHECKOUT_ENABLED) return;
    if (scanned && !kept) {
      setCode(scanned);
      setOfferStatus(C.giftCodeReady);
      requestAnimationFrame(() => document.getElementById('unlock')?.scrollIntoView({ block: 'start', behavior: 'auto' }));
    }
    const sessionId = new URLSearchParams(location.search).get('session_id');
    if (!sessionId) return;
    // The id stays in the address until the payment is confirmed or refused (confirmReturnedSession), so a reload can ask again.
    void confirmSession(sessionId);
  }, []);

  useEffect(() => () => {
    generation.current += 1;
    worker.current?.terminate();
    pendingReject.current?.(new Error('cancelled'));
    clearGiftPrint.current?.();
  }, []);

  // The print edition opens every "sky behind the month" note and names the file plainly; both are put back afterwards.
  // The gift card, printed alone, only names the file.
  useEffect(() => {
    const opened: HTMLDetailsElement[] = [];
    let title = '';
    const before = () => {
      const giftCard = document.documentElement.getAttribute(GIFT_PRINT_ATTRIBUTE) === GIFT_PRINT_MODE;
      if (!giftCard) {
        for (const details of document.querySelectorAll<HTMLDetailsElement>('details[data-yb-print-open]')) {
          if (!details.open) { details.open = true; opened.push(details); }
        }
      }
      title = document.title;
      document.title = giftCard ? 'Zodiacs.org 2027 Almanac gift card' : 'Zodiacs.org 2027 Almanac';
    };
    const after = () => {
      for (const details of opened.splice(0)) details.open = false;
      if (title) document.title = title;
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);
    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

  const edition: AlmanacEdition | null = useMemo(() => (reading && composer.current
    ? composer.current.composeAlmanac({ ...reading, days, unlocked })
    : null), [reading, days, unlocked]);

  // Only a page holding an almanac prints as the book (src/styles/yearbook.css); without one it prints as any page.
  const hasBook = edition !== null;
  useEffect(() => {
    document.documentElement.toggleAttribute('data-yearbook-print', hasBook);
    return () => document.documentElement.removeAttribute('data-yearbook-print');
  }, [hasBook]);

  // Once the year is unlocked, the months after January are worked out one by one and added in order.
  useEffect(() => {
    if (!reading || !unlocked || filling.current) return;
    const missing = MONTH_INDEXES.filter((month) => !days.has(month));
    if (missing.length) void fillMonths(missing, reading.zone);
  }, [reading, unlocked, days]);

  // The card's QR code is drawn once the card is open, and again when a gift code takes the sample's place.
  useEffect(() => {
    if (!giftOpen) return;
    let live = true;
    loadQr().then((qr) => {
      if (!live) return;
      const symbol = qr.encodeQr(giftUrl, { level: 'M' });
      setGiftQr({ url: giftUrl, extent: symbol.size + qr.QR_QUIET_ZONE * 2, path: qr.qrPath(symbol) });
    }).catch(() => {
      if (live) setGiftQr('failed');
    });
    return () => { live = false; };
  }, [giftOpen, giftUrl]);

  function clear() {
    generation.current += 1;
    worker.current?.terminate();
    worker.current = null;
    pendingReject.current?.(new Error('cancelled'));
    pendingReject.current = null;
    filling.current = false;
    birth.current = null;
    setBusy(false);
    setError('');
    setStatus('');
    setReading(null);
    setDays(new Map());
  }

  function scan(natal: YearSkyNatal): Promise<YearSkyScan> {
    worker.current = new Worker(new URL('./YearSky.worker.ts', import.meta.url), { type: 'module' });
    return new Promise((resolve, reject) => {
      pendingReject.current = reject;
      const current = worker.current!;
      const done = () => { current.terminate(); worker.current = null; pendingReject.current = null; };
      current.onerror = () => { done(); reject(new Error('worker failed')); };
      current.onmessage = (event: MessageEvent<{ error?: boolean; scan: YearSkyScan }>) => {
        done();
        if (event.data.error) reject(new Error('scan failed'));
        else resolve(event.data.scan);
      };
      current.postMessage({ natal, year: ALMANAC_YEAR, retrogrades });
    });
  }

  async function monthDays(month: number, zone: string): Promise<MonthDays> {
    const details = birth.current;
    if (!details) return 'failed';
    try {
      const compute = await loadCompute();
      return await compute.almanacMonthDays(month, { birth: details, zone, today: earliestToday() }, compute.SITE_CLOCK);
    } catch {
      return 'failed';
    }
  }

  async function fillMonths(missing: number[], zone: string) {
    const run = generation.current;
    filling.current = true;
    try {
      for (const month of missing) {
        await yieldToBrowser();
        if (run !== generation.current) return;
        const found = await monthDays(month, zone);
        if (run !== generation.current) return;
        setDays((current) => new Map(current).set(month, found));
      }
    } finally {
      if (run === generation.current) filling.current = false;
    }
  }

  async function open(event: Event) {
    event.preventDefault();
    if (busy) return;
    clear();
    const run = generation.current;
    const fromSaved = !entering && chosen ? chosen : null;
    // A typed date or a saved chart is refused before the engine loads or the worker starts; the saved chart is left as it is.
    const refusal = birthDateRefusal(fromSaved ? fromSaved.birth.date : entry.date);
    if (refusal) { setError(birthDateRefusalText(refusal)); return; }
    setBusy(true);
    try {
      let natal: YearSkyNatal;
      let details: BirthDetails;
      if (fromSaved) {
        natal = savedNatal(fromSaved);
        details = { date: fromSaved.birth.date, ...(natal.timeKnown ? { time: fromSaved.birth.time! } : {}), zone: fromSaved.birth.place!.tz };
      } else {
        const mod = await engine();
        const { chart, date } = await calculateEntry(entry, mod, 'en');
        if (chart.flags.includes('outside-reference-span')) throw new RangeError(t('en', 'birthDateRange'));
        natal = {
          bodies: chart.bodies.filter((b) => PLANETS.has(b.body)).map(({ body, lon }) => ({ body, lon })),
          asc: chart.input.timeKnown ? chart.angles?.asc ?? null : null,
          mc: chart.input.timeKnown ? chart.angles?.mc ?? null : null,
          utc: chart.input.utc.toISOString(),
          timeKnown: chart.input.timeKnown,
        };
        details = { date, ...(entry.timeKnown && entry.time ? { time: entry.time } : {}), zone: entry.city!.tz };
      }
      if (run !== generation.current) return;
      const zone = readerTimeZone();
      const [found, moments, compose, compute] = await Promise.all([scan(natal), loadMoments(), loadComposer(), loadCompute()]);
      if (run !== generation.current) return;
      if (fromSaved && JSON.stringify(loadProfile().charts.find((chart) => chart.id === fromSaved.id)?.summary) !== JSON.stringify(fromSaved.summary)) {
        setError(W.savedRemoved);
        return;
      }
      const personal = moments.personalYear(found, natal, { eclipses, ingresses }, 'en');
      const score = compute.almanacYearScore(natal.utc, natal.timeKnown);
      birth.current = details;
      const january = await monthDays(FREE_MONTH, zone);
      if (run !== generation.current) return;
      composer.current = compose;
      setDays(new Map([[FREE_MONTH, january]]));
      setReading({ personal, score, general, zone, minor: almanacMinor(details.date) });
      requestAnimationFrame(() => {
        if (run !== generation.current) return;
        bookRef.current?.focus({ preventScroll: true });
        bookRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
      });
    } catch (cause) {
      if (run === generation.current) setError(entryRefusalMessage(cause) ?? calculationError(cause, 'en', W.error));
    } finally {
      if (run === generation.current) setBusy(false);
    }
  }

  async function downloadCalendar() {
    if (!edition?.complete) return;
    try {
      const [calendar, download] = await Promise.all([loadCalendar(), loadDownload()]);
      const file = calendar.almanacCalendar(edition, { generatedAt: new Date(), pageUrl: PAGE_URL });
      if (!file) return;
      download.downloadCalendarFile(file, calendar.almanacCalendarFilename(edition));
      setStatus(W.calendarDone);
    } catch (cause) {
      setStatus(calculationError(cause, 'en', W.error));
    }
  }

  function keep(next: AlmanacUnlock) {
    writeUnlock(deviceStorage(), next);
    setUnlock(next);
    setOfferStatus('');
  }

  async function confirmSession(sessionId: string) {
    setOfferBusy('verify');
    setOfferStatus(C.verifyWorking);
    try {
      const client = await checkoutClient().catch(() => null);
      const outcome = client ? await client.confirmReturnedSession(sessionId, { location, history }) : { unavailable: true as const };
      // Only a final answer lets the session go; while the server cannot be reached it is kept for Try again.
      setRetrySession('unavailable' in outcome ? sessionId : null);
      if ('unlock' in outcome) keep(outcome.unlock);
      else setOfferStatus('refused' in outcome ? C.verifyRefused : C.verifyError);
    } finally {
      setOfferBusy(null);
    }
  }

  async function checkout(kind: 'self' | 'gift') {
    if (offerBusy) return;
    setOfferBusy(kind);
    setOfferStatus('');
    try {
      const client = await checkoutClient();
      if (!client) { setOfferBusy(null); return; }
      await client.startCheckout(kind);
    } catch {
      setOfferStatus(C.checkoutError);
      setOfferBusy(null);
    }
  }

  async function redeem(event: Event) {
    event.preventDefault();
    if (offerBusy || !code.trim()) return;
    setOfferBusy('code');
    setOfferStatus('');
    try {
      const client = await checkoutClient();
      if (!client) return;
      const outcome = await client.redeemCode(code.trim());
      if ('unlock' in outcome) { keep(outcome.unlock); setCode(''); }
      else setOfferStatus('refused' in outcome ? C.codeInvalid : C.codeUnavailable);
    } catch {
      setOfferStatus(C.codeUnavailable);
    } finally {
      setOfferBusy(null);
    }
  }

  async function copyCode() {
    if (!unlock) return;
    try {
      await navigator.clipboard.writeText(unlock.code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  function toggleGift() {
    const next = !giftOpen;
    setGiftOpen(next);
    if (!next) return;
    requestAnimationFrame(() => {
      giftRef.current?.focus({ preventScroll: true });
      giftRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    });
  }

  function closeGift() {
    setGiftOpen(false);
    // Focus goes back to the button that opened the card, in whichever panel is showing.
    requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('.yb-offer__panel[data-active] .yb-offer__card-toggle')?.focus());
  }

  function printCard() {
    clearGiftPrint.current?.();
    clearGiftPrint.current = printGiftCard(document.documentElement, window);
  }

  const shownMonths = edition ? edition.months.filter((month) => month.open && month.spread && month.spread.days !== 'pending') : [];
  const pendingMonth = edition?.months.find((month) => month.open && month.spread?.days === 'pending') ?? null;
  const paces = edition
    ? MONTH_INDEXES.map((index) => (edition.unlocked || index === FREE_MONTH ? edition.months[index].spread?.score ?? null : null))
    : undefined;
  const signsLine = edition ? W.coverSigns(edition.signs) : '';
  const confidenceNote = CONTACT_CONFIDENCE_NOTE;
  const card = {
    to: giftLine(giftTo, GIFT_LINE_LIMITS.to),
    from: giftLine(giftFrom, GIFT_LINE_LIMITS.from),
    note: giftLine(giftNote, GIFT_LINE_LIMITS.note),
    qr: giftQr && giftQr !== 'failed' && giftQr.url === giftUrl ? giftQr : null,
  };

  return <div class="yb">
    <form class="yb-chooser" onSubmit={open} aria-busy={busy} data-yearbook-chooser>
      <h2 class="yb-chooser__title">{W.chooserTitle}</h2>
      {!mounted ? null : !entering && charts.length > 0 ? <>
        <p class="yb-chooser__lede">{W.savedLede(charts.length > 1 ? null : chosen?.name ?? null)} <button type="button" class="yb-chooser__switch" onClick={() => { clear(); setEntering(true); }}>{W.enterOther}</button></p>
        <div class="yb-chooser__actions">
          {charts.length > 1 && <select id="yb-chart" class="field__input yb-chooser__select" aria-label={W.chooserSaved} value={chosen?.id ?? ''} onChange={(event) => { clear(); setSelected(event.currentTarget.value); }}>
            {charts.map((chart) => <option key={chart.id} value={chart.id}>{chart.name}</option>)}
          </select>}
          <button class="btn btn--primary" disabled={busy} data-yearbook-open><span>{busy ? W.working : unlocked ? W.openFull : W.open}</span><span class="orb" aria-hidden="true">↗</span></button>
          {busy && <button class="btn btn--ghost" type="button" onClick={clear}>{W.cancel}</button>}
        </div>
      </> : !entering ? <>
        <p class="yb-chooser__lede">{W.enterLede}</p>
        <div class="yb-chooser__actions">
          <button class="btn btn--primary" type="button" onClick={() => setEntering(true)} data-yearbook-enter><span>{W.enterButton}</span><span class="orb" aria-hidden="true">↗</span></button>
        </div>
      </> : <>
        <SharingBirthForm locale="en" entry={entry} warm={engine} onChange={(patch) => { clear(); setEntry((current) => ({ ...current, ...patch })); }} />
        <div class="yb-chooser__actions">
          <button class="btn btn--primary" disabled={busy} data-yearbook-open><span>{busy ? W.working : unlocked ? W.openFull : W.open}</span><span class="orb" aria-hidden="true">↗</span></button>
          {busy && <button class="btn btn--ghost" type="button" onClick={clear}>{W.cancel}</button>}
          {charts.length > 0 && !busy && <button class="btn btn--ghost" type="button" onClick={() => { clear(); setEntering(false); }}>{W.useSaved}</button>}
        </div>
        {charts.length === 0 && <p class="sharing-note">{W.saveHint} <a href={localizePath('en', '/birth-chart/')}>{W.saveChart} →</a></p>}
      </>}
      <p class="sharing-note yb-chooser__privacy">{W.privacy}</p>
      {error && <p class="field__error" role="alert" lang={birthDateRefusalLang(error)}>{error}</p>}
      <CalculationReload error={error} locale="en" />
    </form>

    {busy && !edition && <div class="yb-pending" aria-hidden="true" />}
    {edition && <article class="yb-book" tabIndex={-1} ref={bookRef} aria-labelledby="yb-cover-title" data-yearbook-book data-unlocked={edition.unlocked ? '' : undefined}>
      <header class="yb-cover">
        <AlmanacEmblem class="yb-cover__emblem" paces={paces} year={edition.score} size={168} settle />
        <p class="kicker yb-cover__kicker">{edition.unlocked ? W.fullLabel : W.januaryLabel}</p>
        <h2 id="yb-cover-title" class="display yb-cover__title">{W.coverTitle}</h2>
        {signsLine && <p class="yb-cover__signs">{signsLine}</p>}
        {dedication.trim() && <p class="yb-cover__dedication">{dedication.trim()}</p>}
        <p class="yb-cover__score"><span class="yb-cover__label">{W.yearScoreLabel}</span> <span class="yb-cover__number">{edition.score.toFixed(1)}</span> <span class="yb-cover__outof">{W.outOfTen}</span></p>
        <p class="yb-cover__tier">{edition.tier.label}</p>
        <p class="yb-cover__summary">{edition.tier.summary} {W.yearScoreNote}</p>
        <p class="yb-confidence">{`Reading confidence ${edition.confidence}%`}</p>
        <small class="sharing-note">{confidenceNote}</small>
        {!edition.timeKnown && <p class="notice">{W.unknownTime}</p>}
      </header>

      {(edition.highlights.length > 0 || edition.allYear.length > 0 || edition.pace) && <div class="yb-overview">
        {edition.highlights.length > 0 && <div class="yb-overview__block">
          <h3>{W.briefTitle}</h3>
          <ol class="yb-brief">{edition.highlights.map((item) => <li key={item.key}>
            <PlanetGlyph body={item.body} size={16} class="yb-glyph" />
            <span>{item.title}</span>
            <span class="yb-brief__when">{item.when}</span>
          </li>)}</ol>
        </div>}
        {edition.allYear.length > 0 && <div class="yb-overview__block">
          <h3>{W.allYearTitle}</h3>
          <ul class="yb-allyear">{edition.allYear.map((item) => <li key={item.key}><PlanetGlyph body={item.body} size={16} class="yb-glyph" /> {item.line}</li>)}</ul>
        </div>}
        {edition.pace && <div class="yb-overview__block">
          <h3>{W.paceTitle}</h3>
          <p class="yb-month__lede">{W.paceLede}</p>
          <ol class="yb-pace" aria-label={W.paceTitle}>{edition.pace.map((month) => <li key={month.index} class="yb-pace__month" data-character={month.character} style={`--hue:var(--sign-${MONTH_SEASON_SIGNS[month.index]})`}>
            <span class="yb-pace__value" aria-hidden="true">{month.score >= 9.95 ? '10' : month.score.toFixed(1)}</span>
            <span class="yb-pace__bar" style={`--s:${month.score}`} aria-hidden="true" />
            <span class="yb-pace__name" aria-hidden="true">{month.name.slice(0, 3)}</span>
            <span class="sr-only">{`${month.name}: ${month.score.toFixed(1)} of 10, ${W.character[month.character].toLowerCase()}`}</span>
          </li>)}</ol>
        </div>}
      </div>}

      <div class="yb-tools" data-yearbook-tools>
        <AlmanacExports edition={edition} onCalendar={() => { void downloadCalendar(); }} onPrint={() => { printAlmanac(edition, window); }} />
        <p class="sharing-note">{W.printNote} {W.fileNote}</p>
        <div class="field yb-tools__dedication">
          <label class="field__label" for="yb-dedication">{W.dedicationLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
          <input id="yb-dedication" class="field__input" value={dedication} maxLength={60} autoComplete="off" placeholder={W.dedicationPlaceholder} onInput={(event) => setDedication(event.currentTarget.value)} />
          <p class="field__help">{W.dedicationHelp}</p>
        </div>
        <p role="status" class="yb-status">{status}</p>
      </div>

      {shownMonths.map((month) => <MonthSpreadView key={month.key} month={month} />)}

      <p class="yb-filling" role="status">{edition.unlocked && pendingMonth ? W.fillingMonth(pendingMonth.name, shownMonths.length) : ''}</p>

      {!edition.unlocked && <RestOfYear months={edition.months} />}
    </article>}

    {CHECKOUT_ENABLED && <aside id="unlock" class="yb-offer" aria-label={unlocked ? C.unlockedTitle : C.offerTitle} data-yearbook-offer>
      <div class="yb-offer__panel" aria-hidden={unlocked ? 'true' : undefined} data-active={unlocked ? undefined : ''}>
        <h2 class="yb-offer__title">{C.offerTitle}</h2>
        <p class="yb-offer__price">{C.offerPrice}</p>
        <p class="yb-offer__body">{C.offerBody}</p>
        <div class="yb-offer__choices">
          <div class="yb-offer__choice">
            <button type="button" class="btn btn--primary" disabled={offerBusy !== null || unlocked} onClick={() => { void checkout('self'); }} data-yearbook-checkout="self"><span>{C.offerSelf}</span><span class="orb" aria-hidden="true">↗</span></button>
          </div>
          <div class="yb-offer__choice">
            <button type="button" class="btn btn--ghost" disabled={offerBusy !== null || unlocked} onClick={() => { void checkout('gift'); }} data-yearbook-checkout="gift"><span>{C.offerGift}</span></button>
            <p class="sharing-note">{C.offerGiftNote}</p>
            <button type="button" class="yb-offer__card-toggle" aria-expanded={giftOpen} aria-controls="yb-gift" disabled={unlocked} onClick={toggleGift} data-yearbook-gift-preview>{C.giftPreview}</button>
          </div>
        </div>
        <form id="redeem" class="yb-offer__code" onSubmit={redeem}>
          <label class="field__label" for="yb-code">{C.codeLabel}</label>
          <div class="yb-offer__code-row">
            <input id="yb-code" class="field__input" value={code} maxLength={40} autoComplete="off" autoCapitalize="characters" spellcheck={false} placeholder={C.codePlaceholder} disabled={unlocked} onInput={(event) => setCode(event.currentTarget.value)} />
            <button type="submit" class="btn btn--ghost" disabled={offerBusy !== null || unlocked || !code.trim()}><span>{C.codeButton}</span></button>
          </div>
          <p class="sharing-note">{C.offerPaymentNote}</p>
        </form>
      </div>
      <div class="yb-offer__panel" aria-hidden={unlocked ? undefined : 'true'} data-active={unlocked ? '' : undefined}>
        <h2 class="yb-offer__title">{C.unlockedTitle}</h2>
        <p class="yb-offer__body">{C.unlockedBody}</p>
        <p class="yb-offer__code-line">{unlock ? (unlock.kind === 'gift' ? C.codeGift(unlock.code) : C.codeSelf(unlock.code)) : C.codeSelf('Z27S-0000-0000-0000-0000')}</p>
        <div class="yb-offer__choices">
          <button type="button" class="btn btn--ghost" disabled={!unlocked} onClick={() => { void copyCode(); }}><span>{copied ? C.copied : C.copyCode}</span></button>
          <a class="btn btn--primary" href="#almanac" tabIndex={unlocked ? undefined : -1}><span>{C.openUnlocked}</span><span class="orb" aria-hidden="true">↑</span></a>
        </div>
        <button type="button" class="yb-offer__card-toggle" aria-expanded={giftOpen} aria-controls="yb-gift" disabled={!unlocked} onClick={toggleGift}>{giftCode ? C.giftMake : C.giftPreview}</button>
      </div>
      <p class="yb-offer__status" role="status">{offerStatus}</p>
      {retrySession && <button type="button" class="btn btn--ghost yb-offer__retry" disabled={offerBusy !== null} onClick={() => { void confirmSession(retrySession); }} data-yearbook-verify-retry><span>{C.verifyRetry}</span></button>}

      <section id="yb-gift" class="yb-gift" ref={giftRef} tabIndex={-1} hidden={!giftOpen} aria-labelledby="yb-gift-title" data-yearbook-gift>
        <div class="yb-gift__head">
          <h3 id="yb-gift-title" class="yb-gift__title">{giftCode ? C.giftTitleReal : C.giftTitleSample}</h3>
          <p class="yb-gift__intro">{giftCode ? C.giftRealNote : C.giftSampleNote}</p>
        </div>
        <div class="yb-gift__fields">
          <div class="field">
            <label class="field__label" for="yb-gift-to">{C.giftToLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
            <input id="yb-gift-to" class="field__input" value={giftTo} maxLength={GIFT_LINE_LIMITS.to} autoComplete="off" placeholder={C.giftToPlaceholder} onInput={(event) => setGiftTo(event.currentTarget.value)} />
          </div>
          <div class="field">
            <label class="field__label" for="yb-gift-from">{C.giftFromLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
            <input id="yb-gift-from" class="field__input" value={giftFrom} maxLength={GIFT_LINE_LIMITS.from} autoComplete="off" placeholder={C.giftFromPlaceholder} onInput={(event) => setGiftFrom(event.currentTarget.value)} />
          </div>
          <div class="field yb-gift__note-field">
            <label class="field__label" for="yb-gift-note">{C.giftNoteLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
            <textarea id="yb-gift-note" class="field__input yb-gift__note-input" rows={3} value={giftNote} maxLength={GIFT_LINE_LIMITS.note} autoComplete="off" placeholder={C.giftNotePlaceholder} onInput={(event) => setGiftNote(event.currentTarget.value)} />
          </div>
          <p class="field__help yb-gift__help">{C.giftFieldsHelp}</p>
        </div>

        <div class="yb-gift__card" data-sample={giftCode ? undefined : ''}>
          <AlmanacEmblem class="yb-gift__emblem" size={112} />
          <p class="yb-gift__kicker">{C.giftKicker}</p>
          {card.to && <p class="yb-gift__to">{C.giftTo(card.to)}</p>}
          <p class="yb-gift__name">{C.giftCardTitle}</p>
          <p class="yb-gift__lede">{C.giftCardLede}</p>
          {card.note && <p class="yb-gift__note">{card.note}</p>}
          {card.from && <p class="yb-gift__from">{C.giftFrom(card.from)}</p>}
          <div class="yb-gift__redeem">
            <div class="yb-gift__qr-box">
              {card.qr
                ? <svg class="yb-gift__qr" viewBox={`0 0 ${card.qr.extent} ${card.qr.extent}`} role="img" aria-label={C.giftQrLabel(!giftCode)}>
                  <rect class="yb-gift__qr-paper" width={card.qr.extent} height={card.qr.extent} />
                  <path class="yb-gift__qr-ink" d={card.qr.path} />
                </svg>
                : giftQr === 'failed' && <p class="yb-gift__qr-failed">{C.giftQrFailed}</p>}
            </div>
            <div class="yb-gift__how">
              <p class="yb-gift__step">{giftCode ? C.giftScan : C.giftSampleScan}</p>
              <p class="yb-gift__code">{giftCode ?? SAMPLE_GIFT_CODE}</p>
              <p class="yb-gift__url">zodiacs.org{ALMANAC_PATH}</p>
            </div>
          </div>
          <p class="yb-gift__fine">{giftCode ? C.giftFine : C.giftSampleFine}</p>
          {!giftCode && <p class="yb-gift__stamp">{C.giftSampleStamp}</p>}
        </div>

        <div class="yb-gift__actions">
          <button type="button" class="btn btn--primary" disabled={!card.qr && giftQr !== 'failed'} onClick={printCard} data-yearbook-gift-print><span>{C.giftPrint}</span></button>
          <button type="button" class="btn btn--ghost" aria-controls="yb-gift" onClick={closeGift}><span>{C.giftClose}</span></button>
        </div>
        <p class="sharing-note">{C.giftPrintNote}</p>
      </section>
    </aside>}
  </div>;
}
