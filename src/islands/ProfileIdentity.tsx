/**
 * The head of /profile/ (the Me tab): the home of your chart. It opens in
 * one of three states, each showing what is still missing as an empty ring
 * so the next step is plain:
 *
 *  - nobody yet: three empty rings, the twelve signs to tap (stored exactly
 *    as Today's picker stores it), the birth chart route, and a sample;
 *  - a remembered Sun sign: the sign's painting, its ring filled, the route
 *    to the Moon and rising, and today's line for that sign;
 *  - a chart marked as yours: the wheel the site draws from it, its Sun,
 *    Moon and rising (a ring stays empty where the chart does not settle a
 *    sign, never guessed), the personal line for today, the chart and card
 *    actions, and the Big Three as a story image.
 *
 * Under it, rows point at the panels further down (your people, the year
 * ahead, your saved readings). Storage, backup and sign-in close the page
 * (ProfileSafety). Nothing new is stored: the sign a tap stores is the one
 * Today already remembers, and everything else reads this browser's storage
 * through the guarded profile stores.
 *
 * The state is unknown until the browser's storage is read, so the server
 * draws all three and ProfilePrepaint marks the right one on the root before
 * the first paint (src/styles/profile-home-states.css). Once hydrated, only
 * the state in force is rendered, in the same boxes, so nothing moves.
 *
 * With account sync v2 the account gate decides first. A browser that keeps
 * something for this page shows nothing of it, right or wrong, until then
 * (data-pf-wait); if the page stays locked, the head says what it is for and
 * offers a new chart, and the account panel below explains the rest.
 *
 * Editing your name and photo opens in place of the state's body, with the
 * way to the chart's birth details when there is a chart. Only the
 * explicit self chart can become "you"; a friend's chart never does.
 */
import type { ComponentChildren, ComponentType } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import StoryShare, { ShareIcon } from './StoryShare';
import Initial from '../components/Initial';
import { chartPlacements, type Placement } from '../components/PlacementList';
import { forgetVisit, loadVisit, visitReading } from '../lib/profile/visit-chart';
import { useProfile } from '../lib/hooks/useProfile';
import { useCircle, useMe } from '../lib/hooks/useMe';
import { explicitSelfChart } from '../lib/profile/read-store';
import { loadProfileSunSign, markPrimarySelfChart, setProfileSunSign } from '../lib/profile/store';
import { ensureProfileWriteAccess, runAfterProfileAccess } from '../lib/account-v2/profile-access-request';
import { DEFAULT_ME, DISPLAY_NAME_MAX, cleanDisplayName, resolvedDisplayName, saveMe } from '../lib/profile/me';
import { OPEN_CARD_EVENT } from '../lib/profile/card-link';
import { profileChartHandoffFragment } from '../lib/chart-handoff';
import { buildPeople, chartHandle, personalChartName, savedChartSunHue } from '../lib/profile/your-people';
import { initialIcon, initialOf } from '../lib/profile/initial';
import { prepareProfilePhoto } from '../lib/profile/photo';
import { todayLead } from '../lib/profile/today-reading';
import { SUN_SIGN_READING_CONFIDENCE_LABEL } from '../lib/sun-sign-reading-confidence';
import { useSavedReadings, useYearAheadLead } from '../lib/profile/home-signals';
import { isCurrentUtcEdition } from '../lib/edition-freshness';
import { signIcon } from '../lib/sign-icon';
import { SIGNS, type Sign } from '../lib/signs';
import { t } from '../lib/i18n';
import type { SavedChart } from '../lib/profile/schema';
import { useInboxHoldsPrimary, useProfileSurface } from '../lib/profile/surface-gate';
import { profileSunSignFromSearch, profileSunSignFromStored } from './ProfileSunSignCapture';

type Panel = 'edit' | null;
type HomeState = 'none' | 'sun' | 'chart';

interface Props {
  accountBound?: boolean;
  /** Today's edition line for each Sun sign, by slug, in its current wording. */
  sunSignLines?: Record<string, string>;
  /** The same lines dated, for when the edition is not the current UTC day. */
  datedSunSignLines?: Record<string, string>;
  /** The UTC date of that edition. */
  editionDate?: string;
}

/** The sample result the birth chart page lays out the way a result page shows it. */
export const SAMPLE_CHART_HREF = '/birth-chart/#what-you-get';

/** The sign-level big three card for the chart marked as yours, opened by its opaque id only. */
function bigThreeCardHref(chart: SavedChart): string {
  const fragment = profileChartHandoffFragment(chart.id);
  return fragment ? `/big-three/#${fragment}` : '/big-three/';
}

/** The saved chart on the birth chart page, opened by its opaque id only. */
function openChartHref(chart: SavedChart): string {
  const fragment = profileChartHandoffFragment(chart.id);
  return fragment ? `/birth-chart/#${fragment}` : '/birth-chart/';
}

function PhotoMark() {
  return <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M8 5.5 9.5 3.5h5L16 5.5h3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2h3Z"/><circle cx="12" cy="12.5" r="4"/></svg>;
}

function Go() {
  return <svg class="pf-home__go" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 3.5 4.5 4.5L6 12.5" /></svg>;
}

const STORAGE_ERROR = 'This browser wouldn’t keep it. Private browsing or a full disk can do that.';
/** --ink-1: the disc's colour when the chart cannot settle a Sun sign. */
const NEUTRAL_HUE = '#C6CCDA';

const TITLE: Record<Exclude<HomeState, 'sun'>, string> = {
  none: 'This is where your chart lives.',
  chart: 'Your chart',
};
/** While another account's profile, or an unanswered account question, keeps this page locked. */
const LOCKED_TITLE = 'Your charts, today and ahead.';
/** After access is granted, the page's own gate has this long to show the profile. */
const GATE_WAIT_MS = 4_000;

/** The sign this page opens on: one a guide's link is about to store, else the one Today remembers. */
function readHomeSign(): Sign | null {
  try {
    return profileSunSignFromSearch(window.location.search) ?? profileSunSignFromStored(loadProfileSunSign());
  } catch {
    return null;
  }
}

/** Pick which saved chart is yours, by name only — never birth details beside it. */
function SelfChooser({ charts }: { charts: SavedChart[] }) {
  const [error, setError] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const recent = [...charts].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 6);
  return (
    <section class="pf-choose" aria-labelledby="pf-choose-title">
      <div class="pf-choose__core">
        <div class="pf-card-head">
          <h2 id="pf-choose-title">Which of these charts is yours?</h2>
          <p>Choose one to make this page yours. The others stay with your people.</p>
        </div>
        <ul class="pf-rows">
          {recent.map((chart) => (
            <li class="pf-row" key={chart.id}>
              <Initial name={personalChartName(chart.name)} hue={savedChartSunHue(chart)} size={36} />
              <span class="pf-row__text"><strong>{chartHandle(chart.name)}</strong></span>
              <span class="pf-row__actions">
                <button class="pf-chart__action" type="button" onClick={() => runAfterProfileAccess(
                  () => { setUnavailable(false); setError(!markPrimarySelfChart(chart.id)); },
                  () => { setError(false); setUnavailable(true); },
                )}>
                  Use as my chart
                </button>
              </span>
            </li>
          ))}
        </ul>
        {charts.length > recent.length && (
          <a class="next-action__quiet pf-choose__more" href="#saved-charts">See every saved chart</a>
        )}
        {error && <p class="field__error" role="alert">This browser wouldn’t save that choice. Try again.</p>}
        {unavailable && <p class="field__error" role="alert">{t('en', 'profileSaveUnavailable')}</p>}
      </div>
    </section>
  );
}

/** Your name in the tab title and your initial as the tab icon, while this page is open. */
function useDocumentIdentity(chart: SavedChart | null, name: string | null, hue: string | null) {
  const [icon, setIcon] = useState<string | null>(null);
  const letter = initialOf(name);

  useEffect(() => {
    setIcon(null);
    if (!chart || !letter) return;
    let alive = true;
    const family = getComputedStyle(document.documentElement).getPropertyValue('--font-serif').trim() || 'serif';
    const draw = () => {
      if (alive) setIcon(initialIcon(letter, hue ?? NEUTRAL_HUE, family));
    };
    // Draw once the serif face is ready, so the tab shows the page's letter.
    (document.fonts?.load(`500 36px ${family}`) ?? Promise.resolve()).then(draw, draw);
    return () => {
      alive = false;
    };
  }, [chart?.id, letter, hue]);

  useEffect(() => {
    if (!chart) return;
    const title = document.title;
    document.title = `${name ?? 'Your page'} | Zodiacs.org`;
    const links = icon ? Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]')) : [];
    const previous = links.map((link) => [link.getAttribute('href'), link.getAttribute('type')] as const);
    for (const link of links) {
      link.setAttribute('href', icon!);
      link.setAttribute('type', 'image/png');
    }
    return () => {
      document.title = title;
      links.forEach((link, index) => {
        const [href, previousType] = previous[index];
        if (href !== null) link.setAttribute('href', href);
        if (previousType !== null) link.setAttribute('type', previousType);
        else link.removeAttribute('type');
      });
    };
  }, [chart?.id, name, icon]);
}

/** The root marks ProfilePrepaint set before the first paint, kept in step with the island. */
function useRootMarks(state: HomeState | null, sun: Sign | null, kept: boolean, houseLead: boolean, visit: boolean) {
  useLayoutEffect(() => {
    if (!state) return;
    const root = document.documentElement;
    root.toggleAttribute('data-pf-visit', visit);
    root.toggleAttribute('data-pf-sign', Boolean(sun));
    root.setAttribute('data-pf-me', state);
    if (state === 'sun' && sun) root.setAttribute('data-pf-sun', sun.slug);
    else root.removeAttribute('data-pf-sun');
    root.toggleAttribute('data-pf-kept', kept);
    if (houseLead) root.setAttribute('data-pf-lead', 'house');
    else root.removeAttribute('data-pf-lead');
  }, [state, sun?.slug, kept, houseLead, visit]);
}

/**
 * True once the account gate has decided and this page stays locked: the
 * profile in this browser is another account's, or its account question is
 * not answered yet, or the decision could not be reached. Only a page that
 * was held back, or one that has already shown a profile, asks: a browser
 * that keeps nothing already shows the right state.
 */
function useStaysLocked(accountBound: boolean, state: HomeState | null): boolean {
  const [locked, setLocked] = useState(false);
  const shown = useRef(false);
  useEffect(() => {
    if (state) {
      shown.current = true;
      setLocked(false);
      return;
    }
    if (!accountBound) return;
    if (!shown.current && !document.documentElement.hasAttribute('data-pf-wait')) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    void ensureProfileWriteAccess().then((access) => {
      if (alive) timer = setTimeout(() => setLocked(true), access === 'allowed' ? GATE_WAIT_MS : 0);
    });
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [accountBound, state]);
  return locked && state === null;
}

/**
 * Lets the held-back page show, in the same frame as the state it was held
 * for. The address's own target was hidden when the browser looked for it.
 */
function useReveal(settled: boolean) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    if (!settled || !root.hasAttribute('data-pf-wait')) return;
    root.removeAttribute('data-pf-wait');
    const target = window.location.hash.slice(1);
    if (/^[a-z][a-z-]*$/u.test(target) && window.scrollY === 0) document.getElementById(target)?.scrollIntoView();
  }, [settled]);
}

/**
 * Whether this page's chart handoff has been read. ProfilePrepaint marks the
 * root when one is on its way (data-pf-visit); the state waits for it, so the
 * page never opens on another state and then changes. Otherwise nothing
 * waits and no handoff module is asked for.
 */
function useVisitRead(): boolean {
  const [read, setRead] = useState(false);
  useEffect(() => {
    if (!document.documentElement.hasAttribute('data-pf-visit')) {
      setRead(true);
      return;
    }
    let alive = true;
    void loadVisit().then(() => { if (alive) setRead(true); });
    return () => { alive = false; };
  }, []);
  return read;
}

/** Whether today's line for this chart is the Moon's house line (todayReading's rule). */
function leadsWithHouse(chart: SavedChart | null): boolean {
  return Boolean(chart && chart.birth.timeKnown === true && chart.summary.angles && chart.summary.houseSystem === 'whole');
}

interface TileCell {
  key: 'sun' | 'moon' | 'rising';
  label: Placement['label'];
  sign: Sign | null;
  /** The ring's picture; a chart's asks for all twelve signs, so its requests name none. */
  src: string | null;
  empty: string;
}

const EMPTY_TILES: TileCell[] = [
  { key: 'sun', label: 'Sun', sign: null, src: null, empty: 'not yet' },
  { key: 'moon', label: 'Moon', sign: null, src: null, empty: 'not yet' },
  { key: 'rising', label: 'Rising', sign: null, src: null, empty: 'not yet' },
];

function sunTiles(sign: Sign): TileCell[] {
  return EMPTY_TILES.map((cell) => (cell.key === 'sun'
    ? { ...cell, sign, src: `/assets/zodiac-icons/128/${sign.slug}.webp` }
    : cell));
}

function chartTiles(chart: SavedChart): TileCell[] {
  const placements = chartPlacements(chart);
  const empty = chart.birth.timeKnown === true ? 'not settled' : 'needs a time';
  return EMPTY_TILES.map((cell) => {
    const placement = placements.find((row) => row.label === cell.label);
    const sign = placement ? SIGNS.find((row) => row.slug === placement.slug) ?? null : null;
    return sign ? { ...cell, sign, src: signIcon(128, sign.slug) } : { ...cell, empty };
  });
}

function Tiles({ cells }: { cells: TileCell[] }) {
  return (
    <ul class="pf-home__tiles" aria-label="Sun, Moon and rising">
      {cells.map((cell) => (
        <li
          key={cell.key}
          class={`pf-home__tile pf-home__tile--${cell.key}`}
          style={cell.sign ? `--sign:${cell.sign.hue}` : undefined}
          data-filled={cell.sign ? '' : undefined}
        >
          <span class="pf-home__ring" aria-hidden="true">
            {cell.src && <img src={cell.src} width="44" height="44" alt="" decoding="async" />}
          </span>
          <span class="pf-home__tile-label">{cell.label}</span>
          <span class="pf-home__tile-sign">{cell.sign ? cell.sign.name : <em>{cell.empty}</em>}</span>
        </li>
      ))}
    </ul>
  );
}

/** The twelve signs to tap; each one is also a plain link a guide's profile hook would make. */
function SignPicker({ onChoose, current = null }: {
  onChoose: (sign: Sign) => void;
  /** The sign kept now, marked when the picker is opened to change it. */
  current?: string | null;
}) {
  return (
    <nav class="pf-home__signs" aria-label="Choose your Sun sign">
      <ul>
        {SIGNS.map((sign) => (
          <li key={sign.slug}>
            <a
              class="pf-home__sign"
              href={`/profile/?sun=${sign.slug}`}
              style={`--sign:${sign.hue}`}
              aria-current={current === sign.slug ? 'true' : undefined}
              onClick={(event) => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onChoose(sign);
              }}
            >
              <img src={`/assets/zodiac-icons/128/${sign.slug}.webp`} width="44" height="44" alt="" loading="lazy" decoding="async" />
              <span>{sign.name}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Row({ href, kicker, children, mark, attrs, confidence }: {
  href: string;
  kicker: ComponentChildren;
  children: ComponentChildren;
  mark?: ComponentChildren;
  attrs?: Record<string, string>;
  /**
   * A forecast's "Reading confidence NN%" line. Given at all, the line
   * holds its room from the first paint, empty until it has a reading.
   */
  confidence?: string;
}) {
  return (
    <li>
      <a class="pf-home__row" href={href} {...attrs}>
        {mark}
        <span class="pf-home__row-body">
          <em class="pf-home__row-kicker">{kicker}</em>
          <span class="pf-home__row-text">{children}</span>
          {confidence !== undefined && <span class="pf-home__row-confidence" data-reading-confidence>{confidence}</span>}
        </span>
        <Go />
      </a>
    </li>
  );
}

function PlusMark() {
  return <span class="pf-home__plus" aria-hidden="true">+</span>;
}

export default function ProfileIdentity({
  accountBound = false,
  sunSignLines = {},
  datedSunSignLines = {},
  editionDate = '',
}: Props) {
  const { profile, ready: profileReady } = useProfile();
  const surface = useProfileSurface(accountBound);
  const me = useMe();
  const circle = useCircle();
  const [sun, setSun] = useState<Sign | null>(null);
  const [signRead, setSignRead] = useState(false);
  const [signError, setSignError] = useState<string | null>(null);
  // "Not your sign?" opens the twelve signs again, the kept one marked.
  const [changingSign, setChangingSign] = useState(false);
  const changeButton = useRef<HTMLButtonElement>(null);
  const changePicker = useRef<HTMLDivElement>(null);
  const visitRead = useVisitRead();
  const ready = profileReady && surface && signRead && visitRead;
  // A chart made on this site moments ago and not saved is yours for this
  // visit, ahead of a saved one (src/lib/profile/visit-chart.ts).
  const visit = ready ? visitReading()?.chart ?? null : null;
  const self = useMemo(() => visit ?? (ready ? explicitSelfChart(profile.charts) : null), [visit, ready, profile.charts]);
  const state: HomeState | null = ready ? (self ? 'chart' : sun ? 'sun' : 'none') : null;
  const savedName = resolvedDisplayName(me, self?.name ?? null);
  const hue = self ? savedChartSunHue(self) : null;
  const [now] = useState(() => new Date());
  const people = useMemo(() => buildPeople(profile.charts, circle, now), [profile.charts, circle, now]);
  // Kept: something a backup carries. A remembered sign alone is not in one,
  // so the closing block names it on its own line and offers no download.
  const kept = profile.charts.length > 0 || circle.length > 0 || Boolean(me.displayName || me.photo);
  const [panel, setPanel] = useState<Panel>(null);
  // While you type a new name, the photo disc shows it (and its initial) live.
  const [draft, setDraft] = useState<string | null>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const photoButton = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const editFromPhoto = useRef(false);
  const openPhoto = () => { editFromPhoto.current = true; setPanel('edit'); };
  const closedPanel = useRef<Panel>(null);
  // A card waiting at the top of the page holds the one white action.
  const inboxHoldsPrimary = useInboxHoldsPrimary();
  // An unsaved chart has no year ahead yet: the scan is kept only for saved ones.
  const yearAhead = useYearAheadLead(visit ? null : self?.id ?? null);
  const savedReadings = useSavedReadings();
  // The edition's lines say "today" only on their own UTC day; the server
  // and the guard (EditionFreshnessGuard) date them otherwise, and so does this.
  const [editionCurrent] = useState(() => (typeof window === 'undefined' ? false : isCurrentUtcEdition(editionDate)));
  const signLine = (slug: string) => (editionCurrent ? sunSignLines[slug] : datedSunSignLines[slug]) ?? '';

  useDocumentIdentity(self, savedName, hue);
  // An unsaved chart keeps the lead row's larger room: the root mark was set
  // before its details could be read (ProfilePrepaint).
  useRootMarks(state, sun, kept, !visit && leadsWithHouse(self), Boolean(visit));
  const locked = useStaysLocked(accountBound, state);
  useReveal(state !== null || locked);

  useEffect(() => {
    const sync = () => {
      setSun(readHomeSign());
      setSignRead(true);
    };
    sync();
    window.addEventListener('zodiacs:profile-sun-sign', sync);
    window.addEventListener('zodiacs:profile-access', sync);
    return () => {
      window.removeEventListener('zodiacs:profile-sun-sign', sync);
      window.removeEventListener('zodiacs:profile-access', sync);
    };
  }, []);

  // "Send your card" elsewhere on the page (your people, a received card)
  // opens the same sign-level big three card as the header's button.
  useEffect(() => {
    const open = () => {
      // The card is made from a saved chart. An unsaved one opens itself,
      // where it can be saved or sent.
      const saved = visit ? explicitSelfChart(profile.charts) : self;
      if (saved) window.location.assign(bigThreeCardHref(saved));
      else document.querySelector<HTMLElement>('[data-profile-identity] [data-visit-open]')?.click();
    };
    window.addEventListener(OPEN_CARD_EVENT, open);
    return () => window.removeEventListener(OPEN_CARD_EVENT, open);
  }, [self, visit, profile.charts]);

  // The form holds a name and a photo. When the page locks (someone signs in
  // or out), it goes with everything else, and does not come back filled in.
  useLayoutEffect(() => {
    if (state === null) setPanel(null);
  }, [state]);

  // Closing a panel hands focus back to the action that opened it.
  useEffect(() => {
    if (panel !== 'edit') setDraft(null);
    if (panel !== null || closedPanel.current === null) return;
    (editFromPhoto.current ? photoButton : editButton).current?.focus();
    closedPanel.current = null;
  }, [panel]);

  // The wheel loads only once a chart is marked as yours.
  const [ChartWheel, setChartWheel] = useState<ComponentType<{ chart: SavedChart }> | null>(null);
  useEffect(() => {
    if (state !== 'chart' || ChartWheel) return;
    let alive = true;
    void import('./profile-home/ChartHomeWheel').then(
      (module) => { if (alive) setChartWheel(() => module.default); },
      () => {},
    );
    return () => { alive = false; };
  }, [state]);

  const chooseSign = (sign: Sign) => {
    runAfterProfileAccess(() => {
      const stored = setProfileSunSign(sign.slug);
      setSignError(stored ? null : STORAGE_ERROR);
      // Not kept, so not shown as yours: the page says why, where you tapped.
      if (!stored) return;
      setSun(sign);
      setChangingSign(false);
      // The picker goes; the reader lands on the sign that replaced it.
      requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
    }, () => setSignError(t('en', 'profileSaveUnavailable')));
  };

  const openSignChange = () => {
    setChangingSign(true);
    // Focus goes to the kept sign, so the reader starts from where they are.
    requestAnimationFrame(() => {
      changePicker.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true });
    });
  };
  // Clear lets the unsaved chart go; the page falls back to what is kept.
  const clearVisit = () => {
    forgetVisit();
    requestAnimationFrame(() => titleRef.current?.focus({ preventScroll: true }));
  };
  const keepSign = () => {
    setChangingSign(false);
    requestAnimationFrame(() => changeButton.current?.focus({ preventScroll: true }));
  };
  // The picker is for the Sun-sign page only; any other state closes it.
  // While it is open, Escape keeps the sign wherever focus happens to be,
  // listened for from the moment the picker is drawn.
  useLayoutEffect(() => {
    if (!changingSign) return;
    if (state !== 'sun') {
      setChangingSign(false);
      return;
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      keepSign();
    };
    document.addEventListener('keydown', escape);
    return () => document.removeEventListener('keydown', escape);
  }, [state, changingSign]);

  const name = draft === null
    ? savedName
    : cleanDisplayName(draft) ?? resolvedDisplayName(DEFAULT_ME, self?.name ?? null);
  // The chart's own signs: its Sun marks the photo disc while no name is set,
  // and all of them go into the Big Three story image.
  const placements = state === 'chart' && self ? chartPlacements(self) : [];
  const chartSun = placements.find((placement) => placement.label === 'Sun');
  const close = () => {
    closedPanel.current = panel;
    setPanel(null);
  };
  const show = (which: HomeState) => (state === null ? !locked : state === which);
  const lead = state === 'chart' && self ? todayLead(self) : null;
  const primary = `btn ${inboxHoldsPrimary ? 'btn--ghost' : 'btn--primary'} pf-home__wide`;

  const title = locked ? LOCKED_TITLE : state === null ? TITLE.none : state === 'sun' ? sun!.name : TITLE[state];
  // The Big Three as a story image, made only when asked for. Until the chart
  // is read, a word of the same size holds its place, as Edit does.
  const bigThreeStory = placements.length > 0 ? (
    <StoryShare story={{ signs: placements.map(({ label, name, slug }) => ({ label, name, slug })) }} />
  ) : (
    <span class="story-open" aria-hidden="true"><ShareIcon />Share my Big Three</span>
  );

  return (
    <>
      <section
        class="pf-home pf-me"
        data-pf-live={state || locked ? '' : undefined}
        data-pf-state={state ?? undefined}
        style={hue ? `--sign:${hue}` : undefined}
        aria-labelledby="pf-home-title"
        data-profile-identity
      >
        {state === null && !locked && <p class="pf-home__wait" role="status">Opening your page.</p>}
        {show('sun') && <div class="pf-home__art" aria-hidden="true" />}

        <div class="pf-home__top">
          <em class="kicker pf-home__kicker">Your page</em>
          {!locked && <div class="pf-home__me">
            <div class="pf-me__initial">
              {state === null ? (
                <span class="initial initial--unnamed pf-me__add-name" aria-hidden="true"><PhotoMark /></span>
              ) : me.photo ? (
                <button class="pf-photo-button" type="button" ref={photoButton} onClick={openPhoto} aria-label="Change profile photo">
                  <img class="pf-photo" src={me.photo} alt="Your profile photo" width="40" height="40" /><span class="pf-photo-button__edit"><PhotoMark /></span>
                </button>
              ) : name === null ? (
                <button class="initial initial--unnamed pf-me__add-name" type="button" ref={photoButton} onClick={openPhoto} aria-label="Add profile photo">
                  {chartSun ? <img src={signIcon(48, chartSun.slug)} width="36" height="36" alt="" /> : <PhotoMark />}
                </button>
              ) : (
                <button class="pf-photo-button" type="button" ref={photoButton} onClick={openPhoto} aria-label="Add profile photo">
                  <Initial name={name} hue={hue} /><span class="pf-photo-button__edit"><PhotoMark /></span>
                </button>
              )}
            </div>
            {/* A button only once it works: before this browser's profile is
                read the word holds its place, so nothing can be pressed that
                would do nothing (and nothing moves when it becomes one). */}
            {state === null ? (
              <span class="pf-quiet pf-home__edit" aria-hidden="true">Edit</span>
            ) : (
              <button
                class="pf-quiet pf-home__edit"
                type="button"
                ref={editButton}
                aria-label="Edit profile"
                aria-expanded={panel === 'edit'}
                onClick={() => {
                  editFromPhoto.current = false;
                  setPanel('edit');
                }}
              >
                Edit
              </button>
            )}
          </div>}
        </div>

        <h1 class="display pf-home__title" id="pf-home-title" ref={titleRef} tabIndex={-1}>
          <span class="pf-home__title-text">{title}</span>
        </h1>

        {panel === 'edit' && state !== null ? (
          <>
            {/* The birth details live with the chart: this opens its form there. */}
            {state === 'chart' && self && (
              <a class="pf-birth-edit" href="/birth-chart/#edit-details" data-visit-open>
                Edit birth details <span aria-hidden="true">↗</span>
              </a>
            )}
            <EditPanel initialName={me.displayName ?? savedName ?? ''} initialPhoto={me.photo} onDraft={setDraft} onClose={close} />
          </>
        ) : (
          <>
            {locked && (
              <div class="pf-home__body" data-pf-body="locked">
                <p class="pf-home__lede">Keep your birth chart and the people you’ve added here. Today uses the chart you mark as yours; your timeline keeps the readings and observations you choose to save.</p>
                <a class="btn btn--ghost pf-home__wide" href="/birth-chart/"><span>Make a birth chart</span></a>
              </div>
            )}

            {show('none') && (
              <div class="pf-home__body" data-pf-body="none">
                <Tiles cells={EMPTY_TILES} />
                <p class="pf-home__lede">
                  Start with one tap.{' '}
                  <span class="pf-device__phone">Your sign is remembered on this phone.</span>
                  <span class="pf-device__other">Your sign is remembered on this device.</span>
                </p>
                <SignPicker onChoose={chooseSign} />
                {signError && state !== 'sun' && <p class="field__error" role="alert">{signError}</p>}
                <a class="btn btn--ghost pf-home__wide" href="/birth-chart/"><span>Enter your birth details for all three</span></a>
              </div>
            )}

            {show('sun') && (
              <div class="pf-home__body" data-pf-body="sun">
                <Tiles cells={sun && state === 'sun' ? sunTiles(sun) : EMPTY_TILES} />
                {/* Under the Sun ring: a wrong tap is put right here, on the
                    same key Today keeps. A button only once it works, as Edit. */}
                {state === 'sun' && sun && changingSign ? (
                  <div class="pf-home__change-picker" ref={changePicker}>
                    <SignPicker onChoose={chooseSign} current={sun.slug} />
                    <button class="pf-quiet pf-home__change" type="button" onClick={keepSign}>Keep {sun.name}</button>
                  </div>
                ) : state === 'sun' ? (
                  <button
                    class="pf-quiet pf-home__change"
                    type="button"
                    ref={changeButton}
                    onClick={openSignChange}
                  >
                    Not your sign?
                  </button>
                ) : (
                  <span class="pf-quiet pf-home__change" aria-hidden="true">Not your sign?</span>
                )}
                <p class="pf-home__lede">
                  One of your three signs so far. The Moon and rising sign come from your birth date, time and place.{' '}
                  <span class="pf-device__phone">About twenty seconds, and it stays on this phone.</span>
                  <span class="pf-device__other">About twenty seconds, and it stays on this device.</span>
                </p>
                {signError && state === 'sun' && <p class="field__error" role="alert">{signError}</p>}
                <a class={primary} href="/birth-chart/">
                  <span>Find my Moon and rising</span><span class="orb" aria-hidden="true">↗</span>
                </a>
              </div>
            )}

            {show('chart') && (
              <div class="pf-home__body" data-pf-body="chart">
                <div class="pf-home__wheel">
                  {state === 'chart' && self && ChartWheel && <ChartWheel chart={self} />}
                </div>
                <Tiles cells={state === 'chart' && self ? chartTiles(self) : EMPTY_TILES} />
                <ul class="pf-home__rows pf-home__rows--lead">
                  <Row
                    href="/today/"
                    kicker={visit ? 'Today for the chart you just made' : 'Today for your chart'}
                    attrs={lead ? { 'data-today-lead': '' } : undefined}
                    confidence={lead ? lead.confidenceLabel : ''}
                  >
                    {state !== 'chart' ? '' : lead ? lead.text : 'See where today’s sky falls in your chart.'}
                  </Row>
                </ul>
                {visit ? (
                  /* Unsaved: the chart page keeps it for this visit, where it
                     can be saved or sent; Clear lets it go, as on Today. */
                  <div class="pf-home__actions">
                    <a class={`btn ${inboxHoldsPrimary ? 'btn--ghost' : 'btn--primary'}`} href="/birth-chart/" data-visit-open>
                      <span>Open my chart</span>
                    </a>
                    <button class="btn btn--ghost" type="button" onClick={clearVisit}>
                      <span>Clear</span>
                    </button>
                    {bigThreeStory}
                  </div>
                ) : (
                  <div class="pf-home__actions">
                    <a class={`btn ${inboxHoldsPrimary ? 'btn--ghost' : 'btn--primary'}`} href={self ? openChartHref(self) : '/birth-chart/'}>
                      <span>Open my chart</span>
                    </a>
                    <a
                      class="btn btn--ghost pf-me__share-action"
                      href={self ? bigThreeCardHref(self) : '/big-three/'}
                      {...(self ? { 'data-card-share-toggle': '' } : {})}
                    >
                      <span>Send my card</span>
                    </a>
                    {bigThreeStory}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      {state !== null && !self && profile.charts.length > 0 && <SelfChooser charts={profile.charts} />}

      {show('none') && (
        <ul class="pf-home__rows" data-pf-rows="none" data-pf-pre={state === null ? '' : undefined}>
          <Row href={SAMPLE_CHART_HREF} kicker="See a finished page">A sample chart, so you can see what you get</Row>
        </ul>
      )}

      {show('sun') && (
        <ul class="pf-home__rows" data-pf-rows="sun" data-pf-pre={state === null ? '' : undefined}>
          <Row
            href="/today/"
            kicker={<>Today for <span class="pf-home__sign-name">{state === 'sun' && sun ? sun.name : ''}</span></>}
            confidence={SUN_SIGN_READING_CONFIDENCE_LABEL}
          >
            {state === 'sun' && sun
              ? <span key={sun.slug} data-edition-text data-edition-current={sunSignLines[sun.slug] ?? ''} data-edition-dated={datedSunSignLines[sun.slug] ?? ''} data-sign={sun.slug}>{signLine(sun.slug)}</span>
              : SIGNS.map((sign) => (
                <span key={sign.slug} data-edition-text data-edition-current={sunSignLines[sign.slug] ?? ''} data-edition-dated={datedSunSignLines[sign.slug] ?? ''} data-sign={sign.slug}>{signLine(sign.slug)}</span>
              ))}
          </Row>
          <Row href="/compatibility/" kicker="People" mark={<PlusMark />}>Add someone to compare with</Row>
        </ul>
      )}

      {show('chart') && (
        <ul class="pf-home__rows" data-pf-rows="chart" data-pf-pre={state === null ? '' : undefined}>
          <Row
            href={people.length > 0 ? '#your-people' : '/birth-chart/someone-else/'}
            kicker="People"
            mark={<PlusMark />}
          >
            {state === 'chart' && people.length > 0
              ? `${people.length === 1 ? 'One person' : `${people.length} people`} to compare with`
              : 'Add someone to compare with'}
          </Row>
          {visit ? (
            <Row href="/birth-chart/" kicker="Ahead" attrs={{ 'data-visit-open': '' }}>
              Save this chart to see the next twelve months.
            </Row>
          ) : (
            <Row href="#year-ahead" kicker="Ahead">
              {yearAhead ? yearAhead.line ?? 'Nothing major on your chart’s horizon in the next twelve months.' : 'The next twelve months for your chart.'}
            </Row>
          )}
          {visit ? (
            <Row href="/birth-chart/" kicker="Your saved readings" attrs={{ 'data-visit-open': '' }}>
              Save this chart first to keep readings and notes from Today.
            </Row>
          ) : (
            <Row
              href={savedReadings && savedReadings.count > 0 ? '#living-chart' : '/today/#save-moment'}
              kicker="Your saved readings"
            >
              {savedReadings === null
                ? 'Readings and notes you keep from Today.'
                : savedReadings.count === 0
                  ? 'Nothing saved yet. Keep a line from Today and it lands here.'
                  : `${savedReadings.count} saved so far, in date order.`}
            </Row>
          )}
        </ul>
      )}
    </>
  );
}

function EditPanel({ initialName, initialPhoto, onDraft, onClose }: {
  initialName: string;
  initialPhoto?: string;
  onDraft: (name: string) => void;
  onClose: () => void;
}) {
  const [draftName, setDraftName] = useState(initialName);
  const [message, setMessage] = useState('');
  const [photo, setPhoto] = useState(initialPhoto);
  const [preparing, setPreparing] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  // The body this replaces is gone, so focus moves in: to the name with a
  // mouse or keyboard, to the panel on touch (no keyboard pop-up).
  useEffect(() => {
    if (window.matchMedia?.('(pointer: fine)').matches) nameRef.current?.focus();
    else formRef.current?.focus({ preventScroll: true });
  }, []);

  function onInput(event: Event) {
    const value = (event.currentTarget as HTMLInputElement).value;
    setDraftName(value);
    onDraft(value);
  }

  function onSubmit(event: Event) {
    event.preventDefault();
    if (preparing) return;
    const patch = { displayName: cleanDisplayName(draftName), photo };
    runAfterProfileAccess(() => {
      if (!saveMe(patch)) {
        setMessage(STORAGE_ERROR);
        return;
      }
      onClose();
    }, () => setMessage(t('en', 'profileSaveUnavailable')));
  }

  return (
    <form class="pf-me__panel" id="pf-me-edit" ref={formRef} tabIndex={-1} onSubmit={onSubmit} aria-label="Edit profile">
      <div class="pf-photo-editor" aria-busy={preparing}>
        <button class="pf-photo-editor__preview" type="button" disabled={preparing} onClick={() => photoInput.current?.click()} aria-label={photo ? 'Change profile photo' : 'Add profile photo'}>
          {photo ? <img class="pf-photo" src={photo} alt="Photo preview" width="96" height="96" /> : <Initial name={draftName || null} hue={null} size={96} />}
          <span class="pf-photo-button__edit"><PhotoMark /></span>
        </button>
        <div class="pf-photo-editor__body">
          <label class="field__label" for="pf-me-photo">Profile photo <span class="muted">(optional)</span></label>
          <input ref={photoInput} class="pf-photo-input" id="pf-me-photo" type="file" tabIndex={-1} aria-describedby="pf-photo-help" accept="image/jpeg,image/png,image/webp" disabled={preparing} onChange={async (event) => {
            const input = event.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            if (!file) return;
            setPreparing(true); setMessage('');
            try { setPhoto(await prepareProfilePhoto(file)); }
            catch (error) { setMessage(error instanceof Error ? error.message : 'Try another photo.'); }
            finally { setPreparing(false); input.value = ''; }
          }} />
          <div class="pf-photo-editor__actions">
            <button class="pf-photo-choose" type="button" disabled={preparing} onClick={() => photoInput.current?.click()}>{photo ? 'Change profile photo' : 'Add profile photo'}</button>
            {photo && <button class="pf-quiet" type="button" disabled={preparing} onClick={() => setPhoto(undefined)}>Remove photo</button>}
          </div>
          <p class="field__help" id="pf-photo-help">Center-cropped. Saved in this browser and included in your backup. Your photo is not sent with shared cards or chart sync.</p>
          {preparing && <p role="status">Preparing photo…</p>}
        </div>
      </div>
      <div class="field pf-me__name">
        <label class="field__label" for="pf-me-name">Your name</label>
        <input
          ref={nameRef}
          id="pf-me-name"
          class="field__input"
          type="text"
          value={draftName}
          maxLength={DISPLAY_NAME_MAX}
          autoComplete="given-name"
          placeholder="A first name or nickname"
          onInput={onInput}
        />
        <p class="field__help">Shown on any card you send. Its first letter is your initial.</p>
      </div>
      {message && <p class="field__error" role="alert">{message}</p>}
      <div class="pf-me__panel-actions">
        <button class="btn btn--primary" type="submit" disabled={preparing}>
          <span>Save</span>
        </button>
        <button class="pf-quiet" type="button" onClick={onClose}>Cancel</button>
      </div>
    </form>
  );
}
