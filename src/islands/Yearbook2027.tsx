/**
 * The 2027 almanac: the year read against one chart as a cover and month
 * spreads, with a calendar file and a print edition. Both switches default
 * off: January stands alone, and a device already unlocked keeps its year.
 * Either switch enables code entry, gift links and payment returns. Only
 * checkout enables purchases, including a gift without opening a chart.
 *
 * The personal offer follows the reader's January. Neither a code on its
 * way in nor a gift recipient sees a purchase prompt.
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
 * carries a birth detail. Typed details are kept only if the reader ticks
 * "Save this chart on this device" in the offer before paying, which saves
 * the chart as any "Save this chart" on the site does
 * (src/lib/yearbook/keep-chart.ts); unticked, as it starts, nothing typed is
 * stored. Checkout sends only the kind. In sales and codes-only builds,
 * verification sends just the payment session's id or a code. Back
 * from Stripe, the session's id stays in the address until the payment is
 * confirmed or refused, so a reload or Try again can ask again
 * (confirmReturnedSession, in the checkout client); once it is confirmed, a
 * saved chart the reader paid from opens by itself with all twelve months as
 * soon as this tab may read its saved charts (with account sync on, the
 * account's access check can decide after the payment is confirmed), unless
 * the reader has opened, picked or begun typing a chart of their own by then
 * (openReturnChart, in src/lib/yearbook/keep-chart.ts).
 *
 * The cover card (AlmanacShare) is a story image of the cover, drawn on this
 * device only when asked for (src/lib/yearbook/cover-card.ts, loaded then),
 * and a link to its share page (/share/2027-almanac/). Both carry the signs
 * the chart settles, the year score, the twelve paces and the reading's
 * confidence (src/lib/yearbook/share.ts), never a name, the cover line or a
 * birth detail; the print edition leaves the card out.
 *
 * The gift card (src/lib/yearbook/gift-card.ts) is drawn here and printed on
 * its own. Its QR code (src/lib/yearbook/qr.ts, loaded when the card opens)
 * holds the page's address with the gift code in the fragment, or #redeem on
 * the sample card; the names and the note a giver adds are printed and kept
 * nowhere else. A code arriving in the address (#gift=) leaves it as the page
 * opens; where codes can be used it opens the full year by itself, with no
 * price shown, and the chooser comes forward. A code opened here, from a link
 * or the code box, keeps its unlock marked redeemed, so after a reload a
 * gift's recipient is still never offered the buyer's way to send it on.
 *
 * Layout stability: the chooser keeps one reserved height from the server
 * render through hydration and the profile read; the panel under it reserves
 * room for code entry and, during sales, the direct gift action. A
 * code typed there opens the year in a short panel about the code form's
 * height. A return from paying, or a code arriving in a link, has no element
 * to scroll to, so the page opens at its top and the panel under the chooser
 * fills in below the first screen before it is scrolled into view. The almanac
 * appears only after the reader asks (or once a payment is confirmed for a
 * chart saved here), into a slot that holds a screen of height; later months
 * are added after the open ones; and the calendar and print notes share one
 * grid cell, so the year finishing moves nothing. Neither the calendar file
 * nor the print edition can be made until every open month has its days.
 *
 * Language: the island takes the page's `locale` (English without one). Every
 * word comes from that language's almanac words (src/lib/yearbook/copy.ts and
 * ./copy-{es,pt,fr,it}.ts). Each view is handed its words, or reads them from
 * its edition's language; none uses a Preact context, so the Preact files
 * every page of the site shares stay as they are (locales.test.ts). A
 * translated page loads its words through a wrapper island
 * (Yearbook2027Es.tsx and its siblings), so each page carries one language.
 * The checkout and the code panel speak English only, so a translated page
 * offers neither, whichever switch is on: that page is the January edition,
 * and no price, offer, gift action or code box can reach it. An unlock this
 * device already holds still opens the full year there.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { ComponentChildren, Ref } from 'preact';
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
  ALMANAC_OFFER_LOCALES,
  ALMANAC_PREVIEW_CALENDAR_FILENAME,
  ALMANAC_YEAR,
  almanacPath,
  almanacSiteLocale,
  almanacUrl,
  FREE_MONTH,
  MONTH_INDEXES,
  MONTH_SEASON_SIGNS,
  monthKey,
  type AlmanacPageLocale,
} from '../lib/yearbook/edition';
import { ALMANAC_WORDS, almanacWords, type AlmanacWords } from '../lib/yearbook/copy';
import type { CodeWords } from '../lib/yearbook/copy-codes';
import type { CheckoutWords } from '../lib/yearbook/copy-checkout';
import type { ReturnChartWait, TypedReading } from '../lib/yearbook/keep-chart';
import type { UnlockArrival } from './Yearbook2027Checkout';
import { eclipseMarks, PLANET_SIGN, retrogradeLoops } from '../lib/yearbook/sky-marks';
import { almanacMinor } from '../lib/yearbook/guards';
import { deviceStorage, purchasedGiftCodes, readUnlock, unlockForDevice, writeUnlock, type AlmanacUnlock } from '../lib/yearbook/unlock';
import { yearbookCover, yearbookCoverQuery, yearbookCoverShare, yearbookCoverShareText, yearbookCoverShareUrl } from '../lib/yearbook/share';
import {
  GIFT_LINE_LIMITS,
  GIFT_PRINT_ATTRIBUTE,
  GIFT_PRINT_MODE,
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
import PaceMeter from '../components/yearbook/PaceMeter';
import CoverPlate from '../components/yearbook/CoverPlate';
import CoverShare from '../components/yearbook/CoverShare';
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

/** Redemption can outlive sales. Keep the price and purchase copy out of both non-selling builds. */
const CHECKOUT_BUILT = import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1';
// Keep the build expressions at the imports so a disabled build omits the chunks entirely.
const codeModules = import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1' || import.meta.env.PUBLIC_YEARBOOK_CODES_ENABLED === '1'
  ? {
    client: () => import('../lib/yearbook/checkout-client'),
    words: import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1'
      ? () => import('../lib/yearbook/copy-checkout')
      : () => import('../lib/yearbook/copy-codes'),
    views: () => import('./Yearbook2027Checkout'),
    keeper: () => import('../lib/yearbook/keep-chart'),
  }
  : null;
const CODES_BUILT = codeModules !== null;
const checkoutClient = createModuleLoader(async () => codeModules?.client() ?? null);
const loadCheckoutWords = createModuleLoader(async () => codeModules?.words() ?? null);
const loadOfferViews = createModuleLoader(async () => codeModules?.views() ?? null);
const loadKeepChart = createModuleLoader(async () => codeModules?.keeper() ?? null);
type PanelWords = CodeWords | CheckoutWords;
type OfferViews = typeof import('./Yearbook2027Checkout');
let arrivedCheckoutWords: PanelWords | null = null;
let arrivedViews: OfferViews | null = null;

/** Fetches the panel's words once when codes are enabled. A render after they arrive reads them at once. */
export async function offerWordsReady(): Promise<PanelWords | null> {
  const module = await loadCheckoutWords();
  arrivedCheckoutWords = module?.default ?? null;
  return arrivedCheckoutWords;
}

/** Fetches the panel's views once when codes are enabled. */
export async function offerViewsReady(): Promise<OfferViews | null> {
  arrivedViews = await loadOfferViews();
  return arrivedViews;
}

const PLANETS = new Set(['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune', 'Pluto']);
/** Each season's deeper ink (the brand ring's), which its marks wear on white paper. */
const SEASON_INKS: Readonly<Record<string, string>> = TILTED_RING_INKS;

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

/** A lens line: "Jan 10 Mars retrograde goes back over your Mars". */
function lensLine(W: AlmanacWords, date: string, title: string): string {
  return `${W.shortDay(date)} ${title}`;
}

/** Every month's pace, January to December, as the cover, the ribbon and the cover card take them. */
export function editionPaces(edition: Pick<AlmanacEdition, 'pace'>): (number | null)[] {
  return MONTH_INDEXES.map((index) => edition.pace.find((month) => month.index === index)?.score ?? null);
}

/**
 * The ribbon's months: every month with its pace and character; an open
 * month's first turning point on the chart, and for every other month the
 * first date everyone shares and nothing more of its spread.
 */
export function ribbonMonths(edition: Pick<AlmanacEdition, 'months' | 'pace'>, W: AlmanacWords = ALMANAC_WORDS): RibbonMonth[] {
  return edition.months.map((month) => {
    const pace = edition.pace.find((entry) => entry.index === month.index) ?? null;
    const spread = month.open ? month.spread : null;
    const turn = spread?.turns.find((entry) => entry.date !== null);
    const shared = month.shared.find((line) => line.date !== null);
    return {
      index: month.index,
      name: month.name,
      score: pace ? pace.score : null,
      character: pace ? pace.character : null,
      open: month.open,
      first: turn ? lensLine(W, turn.date!, turn.title) : shared ? lensLine(W, shared.date!, shared.title) : null,
    };
  });
}

/** A month's page in the almanac when it is open, else its chapter below the almanac. */
function goToMonth(index: number) {
  const key = monthKey(index);
  const target = document.getElementById(`yb-month-${key}`)?.closest<HTMLElement>('.yb-month') ?? document.getElementById(`yb-chapter-${key}`);
  target?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'auto' : 'smooth' });
}

/** The cover's italic, asked for as the reader begins, so the cover arrives in its own face and nothing shifts as it loads. */
function warmCoverFace() {
  void document.fonts?.load('italic 400 20px "EB Garamond"').catch(() => {});
}

/** The chooser's first field, or its open button: where the hero's button and an opened gift bring the reader. */
function focusChooser(scroll: boolean) {
  const form = document.querySelector<HTMLFormElement>('[data-yearbook-chooser]');
  if (!form) return;
  if (scroll) form.scrollIntoView({ block: 'start', behavior: 'auto' });
  form.querySelector<HTMLElement>('input:not([type="hidden"]):not([disabled]), [data-yearbook-open], [data-yearbook-enter]')?.focus({ preventScroll: true });
}

interface Props {
  /** The page's language; English without it. Its words must be loaded first (the wrapper islands do). */
  locale?: AlmanacPageLocale;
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

/** Where the reading came from: a saved chart's id, or the typed details, kept in memory for the offer's save choice. */
type Opened = { saved: string } | { typed: TypedReading };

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

/** A saved chart the almanac can read: it has a place and planets. */
const readable = (chart: SavedChart) => Boolean(chart.birth.place && chart.summary?.bodies?.length);

const yieldToBrowser = () => new Promise<void>((resolve) => { setTimeout(resolve, 0); });

function DayList({ days, empty, kind }: { days: { date: string; when: string; verdict: string | null; reason: string }[]; empty: string; kind: 'focus' | 'reset' }) {
  if (!days.length) return <p class="yb-days__empty">{empty}</p>;
  return <ol class="yb-days__list">{days.map((day) => <li class="yb-day" key={day.date}>
    <span class={`yb-day__chip yb-day__chip--${kind}`} aria-hidden="true">{Number(day.date.slice(8, 10))}</span>
    <p class="yb-day__when"><time dateTime={day.date}>{day.when}</time>{day.verdict && <span class="yb-day__verdict">{day.verdict}</span>}</p>
    <p class="yb-day__reason">{day.reason}</p>
  </li>)}</ol>;
}

/**
 * The chooser's open button's words: "Open January", "Open my 2027" once the
 * year is open, or "Working out the year…" while it is read. All three share
 * one grid cell, so the button keeps one width and its arrow never moves.
 */
function OpenLabel({ busy, unlocked, words: W }: { busy: boolean; unlocked: boolean; words: AlmanacWords }) {
  const shown = busy ? W.working : unlocked ? W.openFull : W.open;
  return <span class="yb-chooser__label">
    {[W.open, W.openFull, W.working].map((label) => <span key={label} data-on={label === shown ? '' : undefined} aria-hidden={label === shown ? undefined : 'true'}>{label}</span>)}
  </span>;
}

const pct = (value: number) => Math.round(value * 100) / 100;

/**
 * Where a turning point sits in its month: the month as a line from the 1st
 * to its last day, the window the moment spans across it (a retrograde's
 * stations, a slow planet's passes; to the edge when it runs past the month)
 * and the day it lands on. The line stretches with the card; its ends' day
 * numbers and its peak keep a fixed size, so they read on a phone. Its days
 * are said in the words beside it.
 */
export function TurnTrack({ month, turn }: { month: number; turn: Pick<AlmanacTurn, 'date' | 'span'> }) {
  const days = new Date(Date.UTC(ALMANAC_YEAR, month + 1, 0)).getUTCDate();
  const first = `${ALMANAC_YEAR}-${String(month + 1).padStart(2, '0')}-01`;
  const last = `${first.slice(0, 8)}${String(days).padStart(2, '0')}`;
  const x = (date: string) => {
    if (date < first) return 0;
    if (date > last) return 100;
    return pct(((Number(date.slice(8, 10)) - 0.5) / days) * 100);
  };
  const span = turn.span && turn.span.to >= first && turn.span.from <= last ? [x(turn.span.from), x(turn.span.to)] : null;
  const peak = turn.date && turn.date >= first && turn.date <= last ? x(turn.date) : null;
  return <div class="yb-track" aria-hidden="true">
    <span class="yb-track__end">1</span>
    <span class="yb-track__bar">
      {span && span[1] > span[0] && <span class="yb-track__span" style={`left:${span[0]}%;width:${pct(span[1] - span[0])}%`} />}
      {peak !== null && <span class="yb-track__peak" style={`left:${peak}%`} />}
    </span>
    <span class="yb-track__end">{days}</span>
  </div>;
}

/**
 * One open month, as a page of the almanac. It opens on one panel that says
 * the month at a glance: its crest, character and pace, its rhythm strip with
 * a key to the marks, and the takeaway. Then a card for each turning point,
 * the focus and reset days wearing the strip's own marks, a question, and the
 * sky behind it. Its reading confidence sits beside the reading's basis, the
 * sky behind the month, never beside its pace. While it is new (data-settle) its crest,
 * strip and tracks draw in once (src/styles/yearbook-plate.css).
 */
export function MonthSpreadView({ month, words: W = ALMANAC_WORDS }: { month: AlmanacMonth; words?: AlmanacWords }) {
  const spread = month.spread!;
  const days = typeof spread.days === 'object' ? spread.days : null;
  const sign = MONTH_SEASON_SIGNS[month.index];
  // The strip sets a planet's glyph over each turning point's day: the key borrows the first one.
  const marked = spread.turns.find((turn) => turn.date?.startsWith(month.key));
  return <section class="yb-month" aria-labelledby={`yb-month-${month.key}`} data-character={spread.character} data-settle style={`--crest:var(--sign-${sign});--crest-ink:${SEASON_INKS[sign]}`}>
    <div class="yb-month__opening">
    <header class="yb-month__head">
      <p class="yb-month__running" aria-hidden="true"><span>{W.runningHead}</span><span>{W.monthTitle(month.name)}</span></p>
      <ChapterCrest index={month.index} title={W.monthTitle(month.name)} titleId={`yb-month-${month.key}`} season={W.season(sign)} />
      <div class="yb-month__line">
        <p class="yb-month__character">{W.character[spread.character]}</p>
        <p class="yb-month__pace">{W.pace(W.decimal(spread.score.toFixed(1)))}</p>
        <PaceMeter score={spread.score} />
      </div>
    </header>
    <RhythmStrip month={month.index} focus={days?.focus ?? []} reset={days?.reset ?? []} turns={spread.turns} />
    <ul class="yb-strip-key" aria-hidden="true">
      {Boolean(days?.focus.length) && <li><span class="yb-mark yb-mark--focus" />{W.stripKey.focus}</li>}
      {Boolean(days?.reset.length) && <li><span class="yb-mark yb-mark--reset" />{W.stripKey.reset}</li>}
      {marked && <li style={`--turn:var(--sign-${PLANET_SIGN[marked.body] ?? sign})`}><span class="yb-mark yb-mark--turn"><PlanetGlyph body={marked.body} size={14} /></span>{W.stripKey.turn}</li>}
    </ul>
    <p class="yb-month__takeaway">{spread.takeaway}</p>
    </div>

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
          {turn.confidence !== null && <p class="yb-confidence">{W.confidence(turn.confidence)}</p>}
        </div>
      </li>)}</ul>}
    </div>

    <div class="yb-month__pair">
      <div class="yb-month__block yb-month__days" data-kind="focus">
        <h3>{W.focusTitle}</h3>
        <p class="yb-month__lede">{W.focusLede}</p>
        {spread.days === 'failed' ? <p class="yb-days__empty">{W.daysFailed}</p> : days && <DayList days={days.focus} empty={W.focusEmpty} kind="focus" />}
      </div>
      <div class="yb-month__block yb-month__days" data-kind="reset">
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
      <summary>{W.mechanicsTitle(month.name)} <span class="yb-confidence">{W.confidence(spread.confidence)}</span></summary>
      <ul>{spread.mechanics.map((line, index) => <li key={index}>{line}</li>)}</ul>
    </details>
  </section>;
}

/**
 * The months a January edition leaves closed, as the dates everyone shares;
 * printed after January, never shown on screen. With checkout on, and its
 * words arrived, the lede says what the full almanac adds.
 */
export function RestOfYear({ months, offerWords = null, words: W = ALMANAC_WORDS }: { months: readonly AlmanacMonth[]; offerWords?: CheckoutWords | null; words?: AlmanacWords }) {
  return <section class="yb-appendix" aria-labelledby="yb-appendix-title">
    <h2 id="yb-appendix-title" class="display yb-appendix__title">{W.appendixTitle}</h2>
    <p class="yb-month__lede">{CHECKOUT_BUILT && offerWords ? offerWords.appendixLede : W.appendixLede}</p>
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
  const W = almanacWords(edition.locale);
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
  /** The edition's language is the card's; English without one. */
  edition: Pick<AlmanacEdition, 'signs' | 'score' | 'confidence'> & { locale?: AlmanacEdition['locale'] };
  /** Each month's pace, January to December, as the cover takes them. */
  paces: readonly (number | null)[];
  marks: EmblemMarks;
  origin: string;
}) {
  const locale = edition.locale ?? 'en';
  const W = almanacWords(locale);
  const cover = yearbookCover({ signs: edition.signs, score: edition.score, confidence: edition.confidence, paces });
  if (!cover) return null;
  const share = yearbookCoverShare(cover);
  const panel = {
    cardKey: share ? yearbookCoverQuery(share) : `${cover.score.toFixed(1)}|${cover.paces.join(',')}|${cover.confidence}`,
    prepare: async () => (await loadCoverCard()).prepareYearbookCoverCard(cover, marks, locale),
    // The share page speaks English too, so a translated cover's link is its own almanac page.
    pageUrl: locale === 'en' ? yearbookCoverShareUrl(origin, cover) ?? almanacUrl('en') : almanacUrl(locale),
    shareText: yearbookCoverShareText(cover, locale),
    heading: W.shareTitle,
    lede: W.shareLede,
    placeholder: <AlmanacEmblemPrint class="yb-share__emblem" paces={paces} year={cover.score} marks={marks} size={140} />,
  };
  // The site's own share panel speaks English; a translated page draws the almanac's, in its language.
  return <div id="yb-share" class="yb-share" data-yearbook-share>
    {locale === 'en' ? <StoryCardShare {...panel} /> : <CoverShare {...panel} words={W.shareCard!} />}
  </div>;
}

/**
 * The almanac itself, reading first: the cover with its shortcuts, the year
 * in brief, pace by month, the open month spreads, the offer when there is
 * one, then the calendar and print tools (the cover line behind a closed
 * disclosure) and the cover card to share. The January edition's rest of the
 * year follows for print alone.
 */
export function AlmanacBook({ edition, sky, dedication, onDedication, status, onCalendar, onPrint, origin, offer, offerWords = null, bookRef }: {
  edition: AlmanacEdition;
  sky: EmblemMarks;
  dedication: string;
  onDedication: (line: string) => void;
  status: string;
  onCalendar: () => void;
  onPrint: () => void;
  origin: string;
  /** The offer after January, with checkout on; null otherwise. */
  offer?: ComponentChildren;
  /** The checkout's words, with checkout on, for the printed rest of the year. */
  offerWords?: CheckoutWords | null;
  bookRef?: Ref<HTMLElement>;
}) {
  const W = almanacWords(edition.locale);
  const paces = editionPaces(edition);
  const shownMonths = edition.months.filter((month) => month.open && month.spread && month.spread.days !== 'pending');
  const pendingMonth = edition.months.find((month) => month.open && month.spread?.days === 'pending') ?? null;
  return <article class="yb-book" style={{ '--cover-hue': `var(--sign-${edition.signs.sun ?? 'cancer'})` }} tabIndex={-1} ref={bookRef} aria-labelledby="yb-cover-title" data-yearbook-book data-unlocked={edition.unlocked ? '' : undefined}>
    <CoverPlate edition={edition} paces={paces} dedication={dedication} marks={sky} />
    <nav class="yb-jump" aria-label={W.jumpLabel} data-yearbook-jump>
      <ul>
        {edition.unlocked && <li><a href="#yb-tools">{W.jumpCalendar}</a></li>}
        {edition.unlocked && <li><a href="#yb-tools">{W.jumpPrint}</a></li>}
        <li><a href="#yb-share">{W.jumpShare}</a></li>
      </ul>
    </nav>

    <div class="yb-overview">
      {edition.highlights.length > 0 && <div class="yb-overview__block yb-overview__brief">
        <h3>{W.briefTitle}</h3>
        <ol class="yb-brief">{edition.highlights.map((item) => <li key={item.key}>
          <PlanetGlyph body={item.body} size={18} class="yb-glyph" />
          <span class="yb-brief__title">{item.title}</span>
          <span class="yb-brief__when">{item.when}</span>
        </li>)}</ol>
      </div>}
      {edition.allYear.length > 0 && <div class="yb-overview__block yb-overview__all">
        <h3>{W.allYearTitle}</h3>
        <ul class="yb-allyear">{edition.allYear.map((item) => <li key={item.key}><PlanetGlyph body={item.body} size={18} class="yb-glyph" /> <span>{item.line}</span></li>)}</ul>
      </div>}
      <div class="yb-overview__block yb-overview__pace">
        <h3>{W.paceTitle}</h3>
        <p class="yb-month__lede">{edition.unlocked ? W.paceLede : W.paceLedeJanuary}</p>
        <CadenceRibbon months={ribbonMonths(edition, W)} eclipses={sky.eclipses} loops={sky.loops} onPick={goToMonth} words={W} />
      </div>
    </div>

    {shownMonths.map((month) => <MonthSpreadView key={month.key} month={month} words={W} />)}

    <p class="yb-filling" role="status">{edition.unlocked && pendingMonth ? W.fillingMonth(pendingMonth.name, shownMonths.length) : ''}</p>

    {offer}

    <div id="yb-tools" class="yb-tools" data-yearbook-tools>
      <h3 class="yb-tools__title">{W.toolsTitle}</h3>
      <AlmanacExports edition={edition} onCalendar={onCalendar} onPrint={onPrint} />
      <p class="sharing-note">{W.printNote(edition.unlocked)} {W.fileNote}</p>
      <details class="yb-tools__dedication" data-yearbook-dedication>
        <summary>{W.dedicationToggle}</summary>
        <div class="field">
          <label class="field__label" for="yb-dedication">{W.dedicationLabel} <span class="field__optional">{t(almanacSiteLocale(W.locale), 'optional')}</span></label>
          <input id="yb-dedication" class="field__input" value={dedication} maxLength={60} autoComplete="off" placeholder={W.dedicationPlaceholder} onInput={(event) => onDedication(event.currentTarget.value)} />
          <p class="field__help">{W.dedicationHelp}</p>
        </div>
      </details>
      <p role="status" class="yb-status">{status}</p>
    </div>

    <AlmanacShare edition={edition} paces={paces} marks={sky} origin={origin} />

    {!edition.unlocked && <RestOfYear months={edition.months} offerWords={offerWords} words={W} />}
    <p class="yb-colophon" aria-hidden="true"><span>{W.runningHead}</span><span>{edition.unlocked ? W.fullLabel : W.januaryLabel}</span><span>zodiacs.org{almanacPath(edition.locale)}</span></p>
  </article>;
}

export default function Yearbook2027({ locale = 'en', eclipses, ingresses, retrogrades, general }: Props) {
  const W = almanacWords(locale);
  /** The language the site's own tools speak here: the form, Your 2027 sky and the errors. */
  const site = almanacSiteLocale(locale);
  const pageUrl = almanacUrl(locale);
  /** The checkout on this page: built in with the switch on, and only where it speaks the page's language (English). */
  const CHECKOUT_ENABLED = CHECKOUT_BUILT && ALMANAC_OFFER_LOCALES.includes(locale);
  /** The code panel on this page, by the same rule: its words (copy-codes.ts) are English too. */
  const CODES_ENABLED = CODES_BUILT && ALMANAC_OFFER_LOCALES.includes(locale);
  const engine = useEngine();
  const { profile } = useProfile();
  const [mounted, setMounted] = useState(false);
  const charts = useMemo(() => profile.charts
    .filter(readable)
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
  /** How this page opened the full year (a payment or a code), for what the panel under the chooser leads with. */
  const [arrival, setArrival] = useState<UnlockArrival>(null);
  /** A code that arrived in the address, being opened by itself: no offer or price shows meanwhile. */
  const [arriving, setArriving] = useState<'checking' | 'unavailable' | null>(null);
  const [offerBusy, setOfferBusy] = useState<'self' | 'gift' | 'code' | 'verify' | null>(null);
  const [offerStatus, setOfferStatus] = useState('');
  const [codeStatus, setCodeStatus] = useState('');
  /** A payment session that could not be confirmed yet, kept for Try again. */
  const [retrySession, setRetrySession] = useState<string | null>(null);
  /** A code from the address that could not be checked yet, kept for Try again. */
  const [retryCode, setRetryCode] = useState<string | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [keptOpen, setKeptOpen] = useState(false);
  const [code, setCode] = useState('');
  /** The offer's choice to save typed details on this device: unticked until the reader ticks it. */
  const [saveChoice, setSaveChoice] = useState(false);
  const [dedication, setDedication] = useState('');
  const [giftOpen, setGiftOpen] = useState(false);
  const [selectedGift, setSelectedGift] = useState<string | null>(null);
  const [storageFailed, setStorageFailed] = useState(false);
  const [giftTo, setGiftTo] = useState('');
  const [giftFrom, setGiftFrom] = useState('');
  const [giftNote, setGiftNote] = useState('');
  const [giftQr, setGiftQr] = useState<{ url: string; extent: number; path: string } | 'failed' | null>(null);
  const giftRef = useRef<HTMLElement>(null);
  const stripRef = useRef<HTMLElement>(null);
  const clearGiftPrint = useRef<(() => void) | null>(null);
  const worker = useRef<Worker | null>(null);
  const generation = useRef(0);
  const pendingReject = useRef<((reason: Error) => void) | null>(null);
  const composer = useRef<typeof import('../lib/yearbook/compose') | null>(null);
  const birth = useRef<BirthDetails | null>(null);
  /** Where the open reading came from, in memory only, for the offer's save choice and the way back from paying. */
  const opened = useRef<Opened | null>(null);
  /** The reader has opened, picked or begun typing a chart of their own: the way back from paying then opens nothing over it. */
  const readerChose = useRef(false);
  /** The way back from paying, while it waits for this tab's saved charts to be readable. */
  const returnWait = useRef<ReturnChartWait | null>(null);
  const filling = useRef(false);
  const bookRef = useRef<HTMLElement>(null);
  /** The hero's button, wired once: it reads this render's state through here. */
  const start = useRef<() => void>(() => {});
  /** Only builds that accept codes load the panel. */
  const [C, setCheckoutWords] = useState<PanelWords | null>(() => arrivedCheckoutWords);
  const sales = CHECKOUT_ENABLED && C && 'offerPrice' in C ? C : null;
  const [V, setViews] = useState<OfferViews | null>(() => arrivedViews);
  // The shared sky's marks on the cover and the ribbon, from the page's own tables.
  const sky = useMemo(() => ({
    eclipses: eclipseMarks(eclipses).map(({ position, type, sign }) => ({ position, type, sign })),
    loops: retrogradeLoops(retrogrades).map(({ start, end }) => ({ start, end })),
  }), [eclipses, retrogrades]);

  const chosen = charts.find((chart) => chart.id === selected) ?? explicitSelfChart(charts) ?? charts[0] ?? null;
  const unlocked = unlock !== null;
  // The card carries a real code only for a gift bought here; otherwise it is the sample. A gift opened here with its code is the recipient's, never to send on.
  const gifts = useMemo(() => purchasedGiftCodes(unlock), [unlock]);
  const giftCode = selectedGift && gifts.includes(selectedGift) ? selectedGift : gifts[0] ?? null;
  const giftUrl = giftCardUrl(giftCode);

  useEffect(() => {
    setMounted(true);
    const kept = readUnlock(deviceStorage());
    setUnlock(kept);
    const redeemAsked = location.hash.toLowerCase() === '#redeem';
    // A code in the address (a scanned card, a sent gift, a reopen link) leaves it at once, whatever the build, with no notice; it opens the year only where codes can be used.
    const scanned = takeGiftHash(location, history);
    if (!CODES_ENABLED) return;
    let live = true;
    const sessionId = new URLSearchParams(location.search).get('session_id');
    // From the first render on, an arriving code holds back the offer and its price.
    if (scanned && !kept && !sessionId) setArriving('checking');
    void Promise.all([offerWordsReady(), offerViewsReady()]).then(([C, V]) => {
      if (!live || !C || !V) return;
      setCheckoutWords(C);
      setViews(V);
      // The id stays in the address until the payment is confirmed or refused (confirmReturnedSession), so a reload can ask again.
      if (sessionId) { void confirmSession(sessionId); return; }
      if (scanned && !kept) { void openArrivingCode(scanned); return; }
      if (redeemAsked && !kept) {
        setCodeOpen(true);
        requestAnimationFrame(() => document.getElementById('redeem')?.scrollIntoView({ block: 'start', behavior: 'auto' }));
      }
    }, () => {});
    return () => { live = false; };
  }, []);

  useEffect(() => () => {
    generation.current += 1;
    worker.current?.terminate();
    pendingReject.current?.(new Error('cancelled'));
    clearGiftPrint.current?.();
    returnWait.current?.cancel();
  }, []);

  useEffect(() => { if (entering) warmCoverFace(); }, [entering]);

  // The hero's button jumps to the chooser by itself; once the island runs, the same click opens the birth details too.
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if ((event.target as Element | null)?.closest?.('[data-yearbook-start]')) start.current();
    };
    document.addEventListener('click', click);
    return () => document.removeEventListener('click', click);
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
      document.title = giftCard ? W.printGiftTitle : W.printTitle;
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
    ? composer.current.composeAlmanac({ ...reading, days, unlocked, locale })
    : null), [reading, days, unlocked]);

  // Only a page holding an almanac prints as the book (src/styles/yearbook.css); without one it prints as any page.
  const hasBook = edition !== null;
  useEffect(() => {
    document.documentElement.toggleAttribute('data-yearbook-print', hasBook);
    return () => document.documentElement.removeAttribute('data-yearbook-print');
  }, [hasBook]);

  // A link opened in this same tab may change only the fragment, without remounting the island.
  useEffect(() => {
    function onHashChange() {
      const scanned = takeGiftHash(location, history);
      if (CODES_ENABLED && scanned && !unlock && !offerBusy && !retrySession) void openArrivingCode(scanned);
    }
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [unlock, offerBusy, retrySession, edition]);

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

  // With no chart open, the hero's button opens the birth details (or brings the saved chart's button forward).
  start.current = () => {
    if (edition || busy) return;
    if (!charts.length) setEntering(true);
    requestAnimationFrame(() => focusChooser(false));
  };

  function clear() {
    generation.current += 1;
    worker.current?.terminate();
    worker.current = null;
    pendingReject.current?.(new Error('cancelled'));
    pendingReject.current = null;
    filling.current = false;
    birth.current = null;
    opened.current = null;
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

  /** The reader chose a chart themselves: the way back from paying stops waiting and opens nothing over it. */
  function choose() {
    readerChose.current = true;
    returnWait.current?.cancel();
    returnWait.current = null;
  }

  function submit(event: Event) {
    warmCoverFace();
    event.preventDefault();
    if (busy) return;
    choose();
    void openChart(!entering && chosen ? chosen : null);
  }

  /**
   * Reads the year for a saved chart, or for the typed details when there is
   * none. Once it is read the book comes into view, or, after a payment, the
   * panel with the code above it.
   */
  async function openChart(fromSaved: SavedChart | null, then: 'book' | 'panel' = 'book') {
    clear();
    const run = generation.current;
    // A typed date or a saved chart is refused before the engine loads or the worker starts; the saved chart is left as it is.
    const refusal = birthDateRefusal(fromSaved ? fromSaved.birth.date : entry.date);
    if (refusal) { setError(birthDateRefusalText(refusal)); return; }
    setBusy(true);
    let shown = false;
    try {
      let natal: YearSkyNatal;
      let details: BirthDetails;
      let source: Opened;
      if (fromSaved) {
        natal = savedNatal(fromSaved);
        details = { date: fromSaved.birth.date, ...(natal.timeKnown ? { time: fromSaved.birth.time! } : {}), zone: fromSaved.birth.place!.tz };
        source = { saved: fromSaved.id };
      } else {
        const mod = await engine();
        const typed = { ...entry };
        const { chart, date } = await calculateEntry(typed, mod, site);
        if (chart.flags.includes('outside-reference-span')) throw new RangeError(t(site, 'birthDateRange'));
        natal = {
          bodies: chart.bodies.filter((b) => PLANETS.has(b.body)).map(({ body, lon }) => ({ body, lon })),
          asc: chart.input.timeKnown ? chart.angles?.asc ?? null : null,
          mc: chart.input.timeKnown ? chart.angles?.mc ?? null : null,
          utc: chart.input.utc.toISOString(),
          timeKnown: chart.input.timeKnown,
        };
        details = { date, ...(typed.timeKnown && typed.time ? { time: typed.time } : {}), zone: typed.city!.tz };
        source = { typed: { entry: typed, chart, date } };
      }
      if (run !== generation.current) return;
      const zone = readerTimeZone();
      const [found, moments, compose, compute] = await Promise.all([scan(natal), loadMoments(), loadComposer(), loadCompute()]);
      if (run !== generation.current) return;
      if (fromSaved && JSON.stringify(loadProfile().charts.find((chart) => chart.id === fromSaved.id)?.summary) !== JSON.stringify(fromSaved.summary)) {
        setError(W.savedRemoved);
        return;
      }
      const personal = moments.personalYear(found, natal, { eclipses, ingresses }, site);
      const score = compute.almanacYearScore(natal.utc, natal.timeKnown);
      birth.current = details;
      const january = await monthDays(FREE_MONTH, zone);
      if (run !== generation.current) return;
      composer.current = compose;
      opened.current = source;
      setSaveChoice(false);
      setDays(new Map([[FREE_MONTH, january]]));
      setReading({ personal, score, general, zone, minor: almanacMinor(details.date) });
      shown = true;
      requestAnimationFrame(() => {
        if (run !== generation.current) return;
        if (then === 'panel') stripRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
        else {
          bookRef.current?.focus({ preventScroll: true });
          bookRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
        }
        // The chooser's button says it is working until the frame after the scroll, so its words changing back move nothing on screen.
        requestAnimationFrame(() => { if (run === generation.current) setBusy(false); });
      });
    } catch (cause) {
      if (run === generation.current) setError(entryRefusalMessage(cause) ?? calculationError(cause, site, W.error));
    } finally {
      if (run === generation.current && !shown) setBusy(false);
    }
  }

  async function downloadCalendar() {
    if (!edition?.complete) return;
    try {
      const [calendar, download] = await Promise.all([loadCalendar(), loadDownload()]);
      const file = calendar.almanacCalendar(edition, { generatedAt: new Date(), pageUrl });
      if (!file) return;
      download.downloadCalendarFile(file, calendar.almanacCalendarFilename(edition));
      setStatus(W.calendarDone);
    } catch (cause) {
      setStatus(calculationError(cause, site, W.error));
    }
  }

  /** Keeps an unlock on this device and says how it came, which decides what the panel under the chooser leads with. */
  function keep(next: AlmanacUnlock, how: Exclude<UnlockArrival, null>) {
    const storage = deviceStorage();
    const local = unlockForDevice(storage, next);
    setStorageFailed(!writeUnlock(storage, local));
    setUnlock(local);
    setArrival(how);
    setArriving(null);
    setRetryCode(null);
    setCodeOpen(false);
    setCode('');
    setCodeStatus('');
    setOfferStatus('');
  }

  /** The panel under the chooser, once its new state has drawn. */
  function showPanel() {
    requestAnimationFrame(() => stripRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' }));
  }

  /** A code opened the year: the chooser comes forward, with the birth details open when there is no saved chart. */
  function greetCode() {
    if (edition) { showPanel(); return; }
    if (!loadProfile().charts.some(readable)) setEntering(true);
    requestAnimationFrame(() => focusChooser(true));
  }

  async function confirmSession(sessionId: string) {
    // Called before this render has the words, so it asks for them itself.
    const C = await offerWordsReady().catch(() => null);
    if (!C) return;
    setOfferBusy('verify');
    setCodeStatus(C.verifyWorking);
    try {
      const client = await checkoutClient().catch(() => null);
      const outcome = client ? await client.confirmReturnedSession(sessionId, { location, history }) : { unavailable: true as const };
      // Only a final answer lets the session go; while the server cannot be reached it is kept for Try again.
      setRetrySession('unavailable' in outcome ? sessionId : null);
      if ('unavailable' in outcome) { setCodeStatus(C.verifyError); showPanel(); return; }
      const keeper = await loadKeepChart().catch(() => null);
      // A refusal or a gift opens no saved chart: the note of one goes unread.
      if ('refused' in outcome || outcome.unlock.kind !== 'self') keeper?.takeReturnChart(keeper.tabStorage());
      if ('refused' in outcome) { setCodeStatus(C.verifyRefused); showPanel(); return; }
      keep(outcome.unlock, 'paid');
      showPanel();
      // Paid for yourself from a chart saved here: it opens once this tab may read its saved charts, which with account
      // sync on can be after the payment is confirmed, and never over a chart the reader chose meanwhile.
      if (keeper && outcome.unlock.kind === 'self') {
        returnWait.current = keeper.openReturnChart({ storage: keeper.tabStorage(), chose: () => readerChose.current, open: openReturnedChart });
      }
    } finally {
      setOfferBusy(null);
    }
  }

  /** The saved chart the reader paid from opens with all twelve months, and the panel with the code comes into view above it. */
  function openReturnedChart(id: string) {
    const chart = loadProfile().charts.find((saved) => saved.id === id && readable(saved));
    if (!chart) return;
    setEntering(false);
    setSelected(chart.id);
    void openChart(chart, 'panel');
  }

  /** A code from the address opens the year by itself; no offer or price shows while it is checked. */
  async function openArrivingCode(arrived: string) {
    const C = await offerWordsReady().catch(() => null);
    if (!C) return;
    setArriving('checking');
    setRetryCode(null);
    setOfferBusy('code');
    setCodeStatus(C.giftOpening);
    try {
      const client = await checkoutClient().catch(() => null);
      const outcome = client ? await client.redeemCode(arrived) : { unavailable: true as const };
      if ('unlock' in outcome) {
        keep(outcome.unlock, 'code');
        greetCode();
      } else if ('refused' in outcome) {
        // A code that opens nothing: the code box opens with it, so it can be checked.
        setArriving(null);
        setCode(arrived);
        setCodeOpen(true);
        setCodeStatus(C.codeInvalid);
      } else {
        setArriving('unavailable');
        setRetryCode(arrived);
        setCodeStatus(C.codeUnavailable);
      }
    } finally {
      setOfferBusy(null);
    }
  }

  async function buy(kind: 'self' | 'gift') {
    if (!sales || offerBusy) return;
    setOfferBusy(kind);
    setCodeStatus('');
    setOfferStatus('');
    try {
      if (kind === 'self') await keepForReturn();
      const client = await checkoutClient();
      if (!client) { setOfferBusy(null); return; }
      await client.startPayment(kind);
    } catch {
      setOfferStatus(sales.buyError);
      setOfferBusy(null);
    }
  }

  /**
   * Before paying for yourself: notes which saved chart to open on the way
   * back. Typed details are saved first, and only when the reader ticked the
   * offer's choice; unticked, nothing typed is kept. With no chart to note
   * (unticked, or a save the browser or the account's access check refused,
   * a full list of saved charts among them), a note left by an earlier visit
   * to the payment page is cleared, so the way back opens no other chart.
   * Paying goes ahead whatever happens here.
   */
  async function keepForReturn() {
    const source = opened.current;
    if (!source) return;
    try {
      const keeper = await loadKeepChart();
      if (!keeper) return;
      const id = 'saved' in source ? source.saved : saveChoice ? await keeper.keepTypedChart(source.typed) : null;
      keeper.rememberReturnChart(keeper.tabStorage(), id);
    } catch { /* paying goes ahead; the reader opens the year again from the chooser */ }
  }

  async function redeem(event: Event) {
    event.preventDefault();
    if (offerBusy || !code.trim() || !C) return;
    setOfferBusy('code');
    setCodeStatus(C.codeWorking);
    try {
      const client = await checkoutClient();
      if (!client) return;
      const outcome = await client.redeemCode(code.trim());
      if ('unlock' in outcome) { keep(outcome.unlock, 'code'); greetCode(); }
      else setCodeStatus('refused' in outcome ? C.codeInvalid : C.codeUnavailable);
    } catch {
      setCodeStatus(C.codeUnavailable);
    } finally {
      setOfferBusy(null);
    }
  }

  async function copyCode(value: string) {
    if (!unlock || !C) return;
    try {
      await navigator.clipboard.writeText(value);
      setCodeStatus(C.copied);
    } catch {
      setCodeStatus(C.copyFailed);
    }
  }

  /** Sends a bought gift: the phone's share sheet where there is one, else the link copied, with words that name no one and no price. */
  async function sendGift(value: string) {
    if (!gifts.includes(value) || !C) return;
    const url = giftCardUrl(value);
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: C.giftSendTitle, text: C.giftSendText, url });
        return;
      } catch (cause) {
        if ((cause as { name?: string } | null)?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${C.giftSendText} ${url}`);
      setCodeStatus(C.giftLinkCopied);
    } catch {
      setCodeStatus(C.giftLinkManual(url));
    }
  }

  function toggleGift(value: string | null) {
    const changed = value !== selectedGift;
    if (changed) {
      // Never put the previous recipient's message on a different card.
      setGiftTo('');
      setGiftFrom('');
      setGiftNote('');
      setGiftQr(null);
      setSelectedGift(value);
    }
    const next = changed || !giftOpen;
    setGiftOpen(next);
    if (!next) return;
    requestAnimationFrame(() => {
      giftRef.current?.focus({ preventScroll: true });
      giftRef.current?.scrollIntoView({ block: 'start', behavior: 'auto' });
    });
  }

  function closeGift() {
    const opener = document.querySelector<HTMLButtonElement>('[data-yearbook-gift-toggle][aria-expanded="true"]');
    setGiftOpen(false);
    requestAnimationFrame(() => opener?.focus());
  }

  function printCard() {
    clearGiftPrint.current?.();
    clearGiftPrint.current = printGiftCard(document.documentElement, window);
  }

  const card = {
    to: giftLine(giftTo, GIFT_LINE_LIMITS.to),
    from: giftLine(giftFrom, GIFT_LINE_LIMITS.from),
    note: giftLine(giftNote, GIFT_LINE_LIMITS.note),
    qr: giftQr && giftQr !== 'failed' && giftQr.url === giftUrl ? giftQr : null,
  };

  // The gift card: the sample from the offer, or the real one once a gift is open here; drawn in one place at a time.
  const giftSection = CODES_ENABLED && C && V ? <V.GiftCard
    C={C}
    open={giftOpen}
    code={giftCode}
    to={giftTo}
    from={giftFrom}
    note={giftNote}
    lines={card}
    qr={card.qr}
    failed={giftQr === 'failed'}
    sky={sky}
    onTo={setGiftTo}
    onFrom={setGiftFrom}
    onNote={setGiftNote}
    onPrint={printCard}
    onClose={closeGift}
    cardRef={giftRef}
  /> : null;

  // The offer follows January only while the year is closed and no arriving code is being opened.
  const canOffer = sales && arriving === null && !retrySession && offerBusy !== 'verify';
  const offer = canOffer && V && edition && !edition.unlocked
    ? <V.AlmanacOffer
      C={sales}
      edition={edition}
      typed={opened.current !== null && 'typed' in opened.current}
      save={saveChoice}
      onSave={setSaveChoice}
      busy={offerBusy !== null}
      status={offerStatus}
      giftOpen={giftOpen}
      onBuy={(kind) => { void buy(kind); }}
      onGiftToggle={() => toggleGift(null)}
    >{giftSection}</V.AlmanacOffer>
    : null;
  const recipient = unlock?.kind === 'gift' && unlock.redeemed;
  const directGift = canOffer && !recipient && V && (unlocked || (!edition && !codeOpen))
    ? <V.DirectGift C={sales} unlocked={unlocked} busy={offerBusy !== null} onBuy={buy} />
    : null;
  // A code arriving in a link greets the reader in the chooser, by its kind, until a chart is open.
  const welcome = CODES_ENABLED && C && V && arrival === 'code' && unlock && !edition ? (unlock.kind === 'gift' ? C.giftOpenTitle : C.codeOpenTitle) : null;

  return <div class="yb">
    <form class="yb-chooser" onSubmit={submit} aria-busy={busy} data-yearbook-chooser>
      <h2 class="yb-chooser__title">{W.chooserTitle}</h2>
      {welcome && <p class="yb-chooser__welcome" data-yearbook-welcome>{welcome}</p>}
      {!mounted ? null : !entering && charts.length > 0 ? <>
        <p class="yb-chooser__lede">{W.savedLede(charts.length > 1 ? null : chosen?.name ?? null)} <button type="button" class="yb-chooser__switch" onClick={() => { choose(); clear(); setEntering(true); }}>{W.enterOther}</button></p>
        <div class="yb-chooser__actions">
          {charts.length > 1 && <select id="yb-chart" class="field__input yb-chooser__select" aria-label={W.chooserSaved} value={chosen?.id ?? ''} onChange={(event) => { choose(); clear(); setSelected(event.currentTarget.value); }}>
            {charts.map((chart) => <option key={chart.id} value={chart.id}>{chart.name}</option>)}
          </select>}
          <button class="btn btn--primary" disabled={busy} data-yearbook-open><OpenLabel busy={busy} unlocked={unlocked} words={W} /><span class="orb" aria-hidden="true">↗</span></button>
          {busy && <button class="btn btn--ghost" type="button" onClick={clear}>{W.cancel}</button>}
        </div>
      </> : !entering ? <>
        <p class="yb-chooser__lede">{W.enterLede}</p>
        <div class="yb-chooser__actions">
          <button class="btn btn--primary" type="button" onClick={() => { choose(); setEntering(true); }} data-yearbook-enter><span>{W.enterButton}</span><span class="orb" aria-hidden="true">↗</span></button>
        </div>
      </> : <>
        <SharingBirthForm locale={site} entry={entry} warm={engine} onChange={(patch) => { choose(); clear(); setEntry((current) => ({ ...current, ...patch })); }} />
        <div class="yb-chooser__actions">
          <button class="btn btn--primary" disabled={busy} data-yearbook-open><OpenLabel busy={busy} unlocked={unlocked} words={W} /><span class="orb" aria-hidden="true">↗</span></button>
          {busy && <button class="btn btn--ghost" type="button" onClick={clear}>{W.cancel}</button>}
          {charts.length > 0 && !busy && <button class="btn btn--ghost" type="button" onClick={() => { choose(); clear(); setEntering(false); }}>{W.useSaved}</button>}
        </div>
        {charts.length === 0 && <p class="sharing-note">{W.saveHint} <a href={localizePath(site, '/birth-chart/')}>{W.saveChart} →</a></p>}
      </>}
      <p class="sharing-note yb-chooser__privacy">{W.privacy}</p>
      {error && <p class="field__error" role="alert" lang={birthDateRefusalLang(error)}>{error}</p>}
      <CalculationReload error={error} locale={site} />
    </form>

    {CODES_ENABLED && <section class="yb-unlock" ref={stripRef}
      data-giving={CHECKOUT_ENABLED && !recipient && !edition && !codeOpen && arrival === null ? '' : undefined}
      aria-label={C ? (unlocked ? C.unlockedTitle : C.codeLabel) : undefined}
      data-yearbook-unlock data-ready={C ? '' : undefined}>
      {C && V && <div class="yb-unlock__cell">
        {unlock
          ? <V.UnlockPanel
            C={C}
            unlock={unlock}
            arrival={arrival}
            greeted={welcome !== null}
            expanded={keptOpen}
            onExpand={() => setKeptOpen(true)}
            onCopy={copyCode}
            onSend={sendGift}
            onCard={toggleGift}
            openCard={giftOpen ? giftCode : null}
            giftOffer={directGift}
          />
          : <V.CodeBox C={C} open={codeOpen} code={code} busy={offerBusy !== null} onOpen={() => setCodeOpen(true)} onCode={setCode} onSubmit={redeem} />}
      </div>}
      {!unlock && directGift}
      {C && storageFailed && <p class="yb-unlock__status" role="alert">{C.storageFailed}</p>}
      <p class="yb-unlock__status" role="status">{codeStatus || (!offer && offerStatus)}</p>
      {C && retrySession && <button type="button" class="btn btn--ghost yb-unlock__retry" disabled={offerBusy !== null} onClick={() => { void confirmSession(retrySession); }} data-yearbook-verify-retry><span>{C.verifyRetry}</span></button>}
      {C && retryCode && <button type="button" class="btn btn--ghost yb-unlock__retry" disabled={offerBusy !== null} onClick={() => { void openArrivingCode(retryCode); }} data-yearbook-code-retry><span>{C.verifyRetry}</span></button>}
      {unlocked && giftCode && giftSection}
    </section>}

    {busy && !edition && <div class="yb-pending" aria-hidden="true" />}
    {edition && <AlmanacBook
      edition={edition}
      sky={sky}
      dedication={dedication}
      onDedication={setDedication}
      status={status}
      onCalendar={() => { void downloadCalendar(); }}
      onPrint={() => { printAlmanac(edition, window); }}
      origin={location.origin}
      offer={offer}
      offerWords={sales}
      bookRef={bookRef}
    />}
  </div>;
}
