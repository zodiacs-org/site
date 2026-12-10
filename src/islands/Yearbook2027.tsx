/**
 * The 2027 almanac: the year read against one chart as a cover and month
 * spreads, with a calendar file and a print edition. Built with checkout off,
 * as every build is unless PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1, it is the
 * January edition, complete on its own: no offer, price, code box or gift
 * card is rendered, and nothing is framed as locked (docs/positioning/site.md).
 * Built with it on, the other eleven months open with a one-time unlock. A
 * device that holds an unlock keeps it in either build. The checkout's words
 * (src/lib/yearbook/copy-checkout.ts) are fetched only in that build, behind
 * the same switch as its client, so a build with checkout off carries none
 * of them; the offer renders once they have arrived, in its reserved frame.
 *
 * The almanac is drawn as the "Observatory Folio" (docs/YEARBOOK_2027.md):
 * a cover plate (src/components/yearbook/CoverPlate.tsx) that arrives in one
 * 700 ms reveal, the cadence ribbon for pace by month (CadenceRibbon.tsx),
 * and each month's page with its crest, its rhythm strip and a track for
 * each turning point. The sky everyone shares on them comes from the page's
 * own tables (src/lib/yearbook/sky-marks.ts).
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
 * The cover card (AlmanacShare) is a story image of the cover, drawn on this
 * device only when asked for (src/lib/yearbook/cover-card.ts, loaded then),
 * and a link to its share page (/share/2027-almanac/). Both carry the signs
 * the chart settles, the year score, the paces the edition holds and the
 * reading's confidence (src/lib/yearbook/share.ts), never a name, the cover
 * line or a birth detail; the print edition leaves the card out.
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
import { TILTED_RING_INKS } from '../lib/brand-lockup.mjs';
import type { EclipseRecord } from '../lib/upcoming';
import type { IngressWindowRecord, SkyRetrograde } from '../lib/year-sky/general';
import type { PersonalYear } from '../lib/year-sky/moments';
import type { YearSkyNatal, YearSkyScan } from '../lib/year-sky/scan';
import type { YearMoment } from '../lib/year-sky/types';
import type { YearScore } from '../lib/year-score/core';
import type { BirthDetails } from '../lib/good-days/personal';
import type { AlmanacEdition, AlmanacMonth, AlmanacTurn, MonthDays } from '../lib/yearbook/compose';
import {
  ALMANAC_CALENDAR_FILENAME,
  ALMANAC_PATH,
  ALMANAC_PREVIEW_CALENDAR_FILENAME,
  ALMANAC_YEAR,
  FREE_MONTH,
  MONTH_INDEXES,
  MONTH_SEASON_SIGNS,
  monthKey,
} from '../lib/yearbook/edition';
import { ALMANAC_WORDS as W, dayName } from '../lib/yearbook/copy';
import type { CheckoutWords } from '../lib/yearbook/copy-checkout';
import { eclipseMarks, PLANET_SIGN, retrogradeLoops } from '../lib/yearbook/sky-marks';
import { almanacMinor } from '../lib/yearbook/guards';
import { deviceStorage, readUnlock, writeUnlock, type AlmanacUnlock } from '../lib/yearbook/unlock';
import { yearbookCover, yearbookCoverQuery, yearbookCoverShare, yearbookCoverShareText, yearbookCoverShareUrl } from '../lib/yearbook/share';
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
import StoryCardShare from '../components/StoryCardShare';
import AlmanacEmblemPrint, { type EmblemMarks } from '../components/yearbook/AlmanacEmblemPrint';
import CadenceRibbon, { type RibbonMonth } from '../components/yearbook/CadenceRibbon';
import ChapterCrest from '../components/yearbook/ChapterCrest';
import CoverPlate from '../components/yearbook/CoverPlate';
import RhythmStrip from '../components/yearbook/RhythmStrip';
import SharingBirthForm from './SharingBirthForm';
import CalculationReload, { calculationError } from './CalculationReload';

const loadMoments = createModuleLoader(() => import('../lib/year-sky/moments'));
const loadComposer = createModuleLoader(() => import('../lib/yearbook/compose'));
const loadCompute = createModuleLoader(() => import('../lib/yearbook/compute'));
const loadCalendar = createModuleLoader(() => import('../lib/yearbook/calendar'));
const loadDownload = createModuleLoader(() => import('../lib/ical-download'));
const loadQr = createModuleLoader(() => import('../lib/yearbook/qr'));
/** The cover card's drawing, loaded only when a reader asks for the card. */
const loadCoverCard = createModuleLoader(() => import('../lib/yearbook/cover-card'));

/** Built in only when the build sets the switch; otherwise the checkout code is never bundled. */
const CHECKOUT_ENABLED = import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1';
async function checkoutClient() {
  if (import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED !== '1') return null;
  return import('../lib/yearbook/checkout-client');
}
/** The checkout's words, behind the same switch: with it off they are neither fetched nor bundled. */
async function importCheckoutWords() {
  if (import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED !== '1') return null;
  return import('../lib/yearbook/copy-checkout');
}
const loadCheckoutWords = createModuleLoader(importCheckoutWords);
let arrivedCheckoutWords: CheckoutWords | null = null;

/** Fetches the checkout's words, once; null in a build with the switch off. A render after they arrive reads them at once. */
export async function checkoutWordsReady(): Promise<CheckoutWords | null> {
  const module = await loadCheckoutWords();
  arrivedCheckoutWords = module?.CHECKOUT_WORDS ?? null;
  return arrivedCheckoutWords;
}

const PLANETS = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
const PAGE_URL = `https://zodiacs.org${ALMANAC_PATH}`;
/** Each season's deeper ink (the brand ring's), which its marks wear on white paper. */
const SEASON_INKS: Readonly<Record<string, string>> = TILTED_RING_INKS;
/** The brand lockup's ring, the one drawing the nav and the footer already load. */
const TILTED_RING_SRC = '/assets/brand/tilted-ring.svg';

/** A lens line: "Jan 10 Mars retrograde goes back over your Mars". */
function lensLine(date: string, title: string): string {
  return `${dayName(date).slice(0, 3)} ${Number(date.slice(8, 10))} ${title}`;
}

/**
 * The ribbon's months: each month the edition holds, with its pace and its
 * first turning point; every other month with the dates everyone shares and
 * nothing more.
 */
export function ribbonMonths(edition: Pick<AlmanacEdition, 'months'>): RibbonMonth[] {
  return edition.months.map((month) => {
    const spread = month.open ? month.spread : null;
    const turn = spread?.turns.find((entry) => entry.date !== null);
    const shared = month.shared.find((line) => line.date !== null);
    return {
      index: month.index,
      name: month.name,
      score: spread ? spread.score : null,
      character: spread ? spread.character : null,
      first: turn ? lensLine(turn.date!, turn.title) : shared ? lensLine(shared.date!, shared.title) : null,
    };
  });
}

/** A month's page in the almanac when it is open, else its chapter below the almanac. */
function goToMonth(index: number) {
  const key = monthKey(index);
  const target = document.getElementById(`yb-month-${key}`)?.closest<HTMLElement>('.yb-month') ?? document.getElementById(`yb-chapter-${key}`);
  target?.scrollIntoView({ block: 'start', behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}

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

function DayList({ days, empty, kind }: { days: { date: string; when: string; verdict: string | null; reason: string }[]; empty: string; kind: 'focus' | 'reset' }) {
  if (!days.length) return <p class="yb-days__empty">{empty}</p>;
  return <ol class="yb-days__list">{days.map((day) => <li class="yb-day" key={day.date}>
    <span class={`yb-day__chip yb-day__chip--${kind}`} aria-hidden="true" />
    <p class="yb-day__when"><time dateTime={day.date}>{day.when}</time>{day.verdict && <span class="yb-day__verdict">{day.verdict}</span>}</p>
    <p class="yb-day__reason">{day.reason}</p>
  </li>)}</ol>;
}

const TRACK_FROM = 16;
const TRACK_TO = 404;

/**
 * Where a turning point sits in its month: the month as a line from the 1st
 * to its last day, the window the moment spans across it (a retrograde's
 * stations, a slow planet's passes; to the edge when it runs past the month)
 * and the day it lands on. Its days are said in the words beside it.
 */
export function TurnTrack({ month, turn }: { month: number; turn: Pick<AlmanacTurn, 'date' | 'span'> }) {
  const days = new Date(Date.UTC(ALMANAC_YEAR, month + 1, 0)).getUTCDate();
  const first = `${ALMANAC_YEAR}-${String(month + 1).padStart(2, '0')}-01`;
  const last = `${first.slice(0, 8)}${String(days).padStart(2, '0')}`;
  const x = (date: string) => {
    if (date < first) return TRACK_FROM;
    if (date > last) return TRACK_TO;
    return Math.round((TRACK_FROM + ((Number(date.slice(8, 10)) - 0.5) / days) * (TRACK_TO - TRACK_FROM)) * 100) / 100;
  };
  const span = turn.span && turn.span.to >= first && turn.span.from <= last ? [x(turn.span.from), x(turn.span.to)] : null;
  const peak = turn.date && turn.date >= first && turn.date <= last ? x(turn.date) : null;
  return <svg class="yb-track" viewBox="0 0 420 14" aria-hidden="true" focusable="false">
    <line class="yb-track__base" x1={TRACK_FROM} y1={7} x2={TRACK_TO} y2={7} />
    {span && span[1] > span[0] && <line class="yb-track__span" x1={span[0]} y1={7} x2={span[1]} y2={7} pathLength={1} />}
    {peak !== null && <circle class="yb-track__peak" cx={peak} cy={7} r={2.8} />}
    <text x={0} y={10}>1</text>
    <text x={410} y={10}>{days}</text>
  </svg>;
}

/**
 * One open month, as a page of the almanac: its crest, character and pace,
 * its rhythm strip, the takeaway, a card for each turning point, the focus
 * and reset days with the strip's own marks, a question, and the sky behind
 * it. Its reading confidence sits beside the reading's basis, the sky behind
 * the month, never beside its pace. While it is new (data-settle) its crest,
 * strip and tracks draw in once (src/styles/yearbook-plate.css).
 */
export function MonthSpreadView({ month }: { month: AlmanacMonth }) {
  const spread = month.spread!;
  const days = typeof spread.days === 'object' ? spread.days : null;
  const sign = MONTH_SEASON_SIGNS[month.index];
  return <section class="yb-month" aria-labelledby={`yb-month-${month.key}`} data-character={spread.character} data-settle style={`--crest:var(--sign-${sign});--crest-ink:${SEASON_INKS[sign]}`}>
    <header class="yb-month__head">
      <p class="yb-month__running" aria-hidden="true"><span>{W.runningHead}</span><span>{W.monthTitle(month.name)}</span></p>
      <ChapterCrest index={month.index} title={W.monthTitle(month.name)} titleId={`yb-month-${month.key}`} />
      <div class="yb-month__line">
        <p class="yb-month__character">{W.character[spread.character]}</p>
        <p class="yb-month__pace">{W.pace(spread.score.toFixed(1))}</p>
      </div>
    </header>
    <RhythmStrip month={month.index} focus={days?.focus ?? []} reset={days?.reset ?? []} turns={spread.turns} />
    <p class="yb-month__takeaway">{spread.takeaway}</p>

    <div class="yb-month__block">
      <h3>{W.turnsTitle}</h3>
      {spread.turns.length === 0 ? <p class="yb-days__empty">{W.turnsEmpty}</p> : <ul class="yb-turns">{spread.turns.map((turn) => <li class="yb-turn" key={turn.key} data-personal={turn.personal ? '' : undefined} style={`--turn:var(--sign-${PLANET_SIGN[turn.body] ?? sign})`}>
        <span class="yb-turn__disc"><PlanetGlyph body={turn.body} size={20} /></span>
        <div class="yb-turn__body">
          <p class="yb-turn__when">{turn.date ? <time dateTime={turn.date}>{turn.when}</time> : turn.when}{!turn.personal && <span class="yb-turn__tag">{W.sharedTag}</span>}</p>
          <h4 class="yb-turn__title">{turn.title}</h4>
          <p class="yb-turn__line">{turn.line}</p>
          <p class="yb-turn__detail">{turn.detail}</p>
          <TurnTrack month={month.index} turn={turn} />
          {turn.confidence !== null && <p class="yb-confidence">{`Reading confidence ${turn.confidence}%`}</p>}
        </div>
      </li>)}</ul>}
    </div>

    <div class="yb-month__pair">
      <div class="yb-month__block">
        <h3>{W.focusTitle}</h3>
        <p class="yb-month__lede">{W.focusLede}</p>
        {spread.days === 'failed' ? <p class="yb-days__empty">{W.daysFailed}</p> : days && <DayList days={days.focus} empty={W.focusEmpty} kind="focus" />}
      </div>
      <div class="yb-month__block">
        <h3>{W.resetTitle}</h3>
        <p class="yb-month__lede">{W.resetLede}</p>
        {spread.days === 'failed' ? <p class="yb-days__empty">{W.daysFailed}</p> : days && <DayList days={days.reset} empty={W.resetEmpty} kind="reset" />}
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

/**
 * The months a January edition leaves closed, as the dates everyone shares;
 * printed after January, never shown on screen. With checkout on, and its
 * words arrived, the lede says what the full almanac adds.
 */
export function RestOfYear({ months, checkout = null }: { months: readonly AlmanacMonth[]; checkout?: CheckoutWords | null }) {
  return <section class="yb-appendix" aria-labelledby="yb-appendix-title">
    <h2 id="yb-appendix-title" class="display yb-appendix__title">{W.appendixTitle}</h2>
    <p class="yb-month__lede">{CHECKOUT_ENABLED && checkout ? checkout.appendixLede : W.appendixLede}</p>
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
      <p id="yb-tools-waiting" class="sharing-note" data-active={edition.complete ? undefined : ''} aria-hidden={edition.complete ? 'true' : undefined}>{W.toolsWaiting(edition.unlocked)}</p>
    </div>
  </>;
}

/**
 * The cover card to share, under the tools: the story image is drawn on this
 * device only when the reader asks for it, from the same signs, score, paces
 * and reading confidence its link carries. A chart that does not settle its
 * Sun sign still gets the card; its link is then the almanac's own page. The
 * preview box holds the reader's own plate until the card is made;
 * StoryCardShare keeps every box its size in every state, so making the card
 * moves nothing.
 */
export function AlmanacShare({ edition, paces, marks, origin }: {
  edition: Pick<AlmanacEdition, 'signs' | 'score' | 'confidence'>;
  /** Each month's pace when the edition holds it, else null, as the cover takes them. */
  paces: readonly (number | null)[];
  marks: EmblemMarks;
  origin: string;
}) {
  const cover = yearbookCover({ signs: edition.signs, score: edition.score, confidence: edition.confidence, paces });
  if (!cover) return null;
  const share = yearbookCoverShare(cover);
  return <div class="yb-share" data-yearbook-share>
    <StoryCardShare
      cardKey={share ? yearbookCoverQuery(share) : `${cover.score.toFixed(1)}|${cover.paces.join(',')}|${cover.confidence}`}
      prepare={async () => (await loadCoverCard()).prepareYearbookCoverCard(cover, marks)}
      pageUrl={yearbookCoverShareUrl(origin, cover) ?? PAGE_URL}
      shareText={yearbookCoverShareText(cover)}
      heading={W.shareTitle}
      lede={W.shareLede}
      placeholder={<AlmanacEmblemPrint class="yb-share__emblem" paces={paces} year={cover.score} marks={marks} size={140} />}
    />
  </div>;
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
  /** The checkout's words: only ever set in a build with checkout on, once they have arrived. */
  const [C, setCheckoutWords] = useState<CheckoutWords | null>(() => arrivedCheckoutWords);
  // The shared sky's marks on the cover and the ribbon, from the page's own tables.
  const sky = useMemo(() => ({
    eclipses: eclipseMarks(eclipses).map(({ position, type, sign }) => ({ position, type, sign })),
    loops: retrogradeLoops(retrogrades).map(({ start, end }) => ({ start, end })),
  }), [eclipses, retrogrades]);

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
    let live = true;
    // The offer, the code box and the gift card render once the checkout's words have arrived.
    void checkoutWordsReady().then((C) => {
      if (!live || !C) return;
      setCheckoutWords(C);
      if (scanned && !kept) {
        setCode(scanned);
        setOfferStatus(C.giftCodeReady);
        requestAnimationFrame(() => document.getElementById('unlock')?.scrollIntoView({ block: 'start', behavior: 'auto' }));
      }
      const sessionId = new URLSearchParams(location.search).get('session_id');
      if (!sessionId) return;
      // The id stays in the address until the payment is confirmed or refused (confirmReturnedSession), so a reload can ask again.
      void confirmSession(sessionId);
    }, () => {});
    return () => { live = false; };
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
    // Called before this render has the words, so it asks for them itself.
    const C = await checkoutWordsReady().catch(() => null);
    if (!C) return;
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
    if (offerBusy || !C) return;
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
    if (offerBusy || !code.trim() || !C) return;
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
    : [];
  const ribbon = edition ? ribbonMonths(edition) : [];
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
      <CoverPlate edition={edition} paces={paces} dedication={dedication} marks={sky} />

      <div class="yb-overview">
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
        <div class="yb-overview__block">
          <h3>{W.paceTitle}</h3>
          <p class="yb-month__lede">{edition.unlocked ? W.paceLede : W.paceLedeJanuary}</p>
          <CadenceRibbon months={ribbon} eclipses={sky.eclipses} loops={sky.loops} onPick={goToMonth} />
        </div>
      </div>

      <div class="yb-tools" data-yearbook-tools>
        <AlmanacExports edition={edition} onCalendar={() => { void downloadCalendar(); }} onPrint={() => { printAlmanac(edition, window); }} />
        <p class="sharing-note">{W.printNote(edition.unlocked)} {W.fileNote}</p>
        <div class="field yb-tools__dedication">
          <label class="field__label" for="yb-dedication">{W.dedicationLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
          <input id="yb-dedication" class="field__input" value={dedication} maxLength={60} autoComplete="off" placeholder={W.dedicationPlaceholder} onInput={(event) => setDedication(event.currentTarget.value)} />
          <p class="field__help">{W.dedicationHelp}</p>
        </div>
        <p role="status" class="yb-status">{status}</p>
      </div>

      <AlmanacShare edition={edition} paces={paces} marks={sky} origin={location.origin} />

      {shownMonths.map((month) => <MonthSpreadView key={month.key} month={month} />)}

      <p class="yb-filling" role="status">{edition.unlocked && pendingMonth ? W.fillingMonth(pendingMonth.name, shownMonths.length) : ''}</p>

      {!edition.unlocked && <RestOfYear months={edition.months} checkout={C} />}
    </article>}

    {CHECKOUT_ENABLED && <aside id="unlock" class="yb-offer" aria-label={C ? (unlocked ? C.unlockedTitle : C.offerTitle) : undefined} data-yearbook-offer data-ready={C ? '' : undefined}>
      {C && <>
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
        <p class="yb-offer__save" data-yearbook-save-code><strong>{C.saveCodeTitle}</strong> {unlock?.kind === 'gift' ? C.saveCodeGift : C.saveCodeSelf}</p>
        <p class="yb-offer__code-line">{unlock ? (unlock.kind === 'gift' ? C.codeGift(unlock.code) : C.codeSelf(unlock.code)) : C.codeSelf('Z27S-0000-0000-0000-0000')}</p>
        <div class="yb-offer__choices">
          <button type="button" class="btn btn--primary" disabled={!unlocked} onClick={() => { void copyCode(); }} data-yearbook-copy-code><span>{copied ? C.copied : C.copyCode}</span></button>
          <a class="btn btn--ghost" href="#almanac" tabIndex={unlocked ? undefined : -1}><span>{C.openUnlocked}</span><span class="orb" aria-hidden="true">↑</span></a>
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
          <span class="yb-sheen" aria-hidden="true" />
          <AlmanacEmblemPrint class="yb-gift__emblem" even marks={sky} size={112} />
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
          <p class="yb-gift__foot yb-lockup" aria-hidden="true"><img class="yb-lockup__ring" src={TILTED_RING_SRC} width={34} height={19} alt="" decoding="async" /><span class="yb-lockup__words">Zodiacs<span class="yb-lockup__dot">·</span><span class="yb-lockup__tld">org</span></span></p>
        </div>

        <div class="yb-gift__actions">
          <button type="button" class="btn btn--primary" disabled={!card.qr && giftQr !== 'failed'} onClick={printCard} data-yearbook-gift-print><span>{C.giftPrint}</span></button>
          <button type="button" class="btn btn--ghost" aria-controls="yb-gift" onClick={closeGift}><span>{C.giftClose}</span></button>
        </div>
        <p class="sharing-note">{C.giftPrintNote}</p>
      </section>
      </>}
    </aside>}
  </div>;
}
