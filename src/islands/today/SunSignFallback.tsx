import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { SIGNS, type Sign } from '../../lib/signs';
import { signDateRange } from '../../lib/sign-display';
import { editionDateLabel } from '../../lib/edition-freshness';
import { profileAccessAllowed } from '../../lib/account-v2/profile-access-reader';

// The same two keys as the head script. Keep the profile reader out of this first view.
const MY_SIGN_KEY = 'zodiacs.my-sign.v1';
export const TODAY_SUN_SIGN_STORAGE_KEY = 'zodiacs:today-sun-sign:v1';

type NextAction = 'choose-sun-sign' | 'open-horoscope' | 'open-transits' | 'get-birth-chart';

interface Props {
  noChartConfirmed?: boolean;
  selfChartUnselected?: boolean;
  comparisonUnavailable?: boolean;
  sunSignLines: Record<string, string>;
  /** The part of life the edition's Moon falls in, counted from each Sun sign, the way a person would say it. */
  sunSignTopics?: Record<string, string | undefined>;
  editionDate: string;
  /** How the notes are made, with the reading confidence: the page's static HTML, placed after the picker. */
  about?: ComponentChildren;
  /**
   * Today in three cards for each sign (the page's static HTML, Astro's
   * `cards` slot). First in the brief's source order: on a phone with a
   * remembered sign the page's stylesheet shows that sign's cards in place of
   * its note, so nothing above them can arrive later and move them. A sign
   * picked here shows its own cards, below the picker. A wide screen lays the
   * same passages out as one spread (today-sign-spread.css).
   */
  cards?: ComponentChildren;
}

interface PastelSignIconProps {
  sign: Sign;
  size: number;
  className: string;
  /**
   * 48 (AVIF with a WebP fallback) for the small picker discs; 128 (WebP)
   * for the larger note discs, the same files the sky wheel above already
   * asked for, all twelve.
   */
  tier?: 48 | 128;
}

function PastelSignIcon({ sign, size, className, tier = 48 }: PastelSignIconProps) {
  return (
    <picture
      class={className}
      aria-hidden="true"
      style={`display:block;inline-size:${size}px;block-size:${size}px;aspect-ratio:1;contain:layout size`}
    >
      {tier === 48 && <source srcset={`/assets/zodiac-icons/48/${sign.slug}.avif`} type="image/avif" />}
      <img
        src={`/assets/zodiac-icons/${tier}/${sign.slug}.webp`}
        width={size}
        height={size}
        alt=""
        decoding="sync"
        style="display:block;width:100%;height:100%;aspect-ratio:1;object-fit:contain"
      />
    </picture>
  );
}

function trackNextAction(state: 'no-chart' | 'sun-sign', action: NextAction): void {
  if (typeof window === 'undefined') return;
  (window as Window & {
    zodiacsAnalytics?: {
      track?: (name: string, properties: { state: string; action: string }) => void;
    };
  }).zodiacsAnalytics?.track?.('next_action_clicked', { state, action });
}

/** The sign of the guide read last on this device, written by
 *  `SignGuideHint.astro`. A hint for where Today opens, never a chosen sign:
 *  the profile and the Signs tab read only the key above. */
export const LAST_SIGN_GUIDE_STORAGE_KEY = 'zodiacs:last-sign-guide:v1';
const PROFILE_STORAGE_KEY = 'zodiacs.profile.v1';

const isSign = (value: string | null): value is string => SIGNS.some((sign) => sign.slug === value);

/** Today opens on the explicit device sign, then a choice here. A visitor
 *  with neither and no saved chart gets the last guide. Saved charts are
 *  looked for only when the profile access guard allows it; until it does,
 *  the hint stands. The page's head script applies the same rule before
 *  first paint. */
export function readOpeningSign(
  storage: Pick<Storage, 'getItem'>,
  profileReadable: boolean = profileAccessAllowed(),
): string | null {
  const mine = storage.getItem(MY_SIGN_KEY);
  if (isSign(mine)) return mine;
  const saved = storage.getItem(TODAY_SUN_SIGN_STORAGE_KEY);
  if (isSign(saved)) return saved;
  if (profileReadable && storage.getItem(PROFILE_STORAGE_KEY)) return null;
  const guide = storage.getItem(LAST_SIGN_GUIDE_STORAGE_KEY);
  return isSign(guide) ? guide : null;
}

function readSavedSign(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return readOpeningSign(window.localStorage);
  } catch {
    return null;
  }
}

function saveSign(slug: string): void {
  try {
    window.localStorage.setItem(TODAY_SUN_SIGN_STORAGE_KEY, slug);
    // A deliberate new pick can change an existing device preference.
    // Today alone never opts someone into a second storage lifetime.
    if (isSign(window.localStorage.getItem(MY_SIGN_KEY))) {
      window.localStorage.setItem(MY_SIGN_KEY, slug);
      window.dispatchEvent(new CustomEvent('zodiacs:my-sign', { detail: slug }));
    }
  } catch {
    // The reading still works when local storage is unavailable.
  }
}

export default function SunSignFallback({
  noChartConfirmed = false,
  selfChartUnselected = false,
  comparisonUnavailable = false,
  sunSignLines,
  sunSignTopics = {},
  editionDate,
  about,
  cards,
}: Props) {
  const [selected, setSelected] = useState<string | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  useEffect(() => {
    // The page may have opened on a shared ?sun= link. Keep that first
    // reading without letting a URL replace an explicit device preference.
    const sync = () => {
      const opening = document.documentElement.getAttribute('data-today-sun-sign');
      setHasInteracted(false);
      setSelected(isSign(opening) ? opening : readSavedSign());
    };
    const restore = (event: PageTransitionEvent) => { if (event.persisted) sync(); };
    const change = (event: StorageEvent) => {
      if (!event.key || event.key === MY_SIGN_KEY || event.key === TODAY_SUN_SIGN_STORAGE_KEY) sync();
    };
    sync();
    window.addEventListener('pageshow', restore);
    window.addEventListener('storage', change);
    return () => {
      window.removeEventListener('pageshow', restore);
      window.removeEventListener('storage', change);
    };
  }, []);

  // On a narrow screen the picker is a dial; a remembered sign rests in the
  // middle of it. Only the dial scrolls, never the page.
  useEffect(() => {
    if (!selected || hasInteracted) return;
    const chip = document.querySelector<HTMLElement>(`.today-sign[href="#today-sun-sign-${selected}"]`);
    const strip = chip?.parentElement;
    if (!chip || !strip || strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollLeft = Math.max(0, chip.offsetLeft - strip.offsetLeft - (strip.clientWidth - chip.offsetWidth) / 2);
  }, [selected]);

  // A sign the dial was turned to (src/lib/today/cards.mjs sends `today-dial`
  // once the dial rests on it) is chosen like a tapped one, without counting
  // a click, and its cards change where they are: the page stays under the
  // thumb.
  const picker = useRef<HTMLElement>(null);
  const turned = useRef(false);
  useEffect(() => {
    const nav = picker.current;
    if (!nav) return undefined;
    const onDial = (event: Event) => {
      const slug = (event as CustomEvent<unknown>).detail;
      if (typeof slug !== 'string' || !isSign(slug)) return;
      turned.current = true;
      chooseSign(slug, false);
    };
    nav.addEventListener('today-dial', onDial);
    return () => nav.removeEventListener('today-dial', onDial);
  }, []);

  // A sign just picked opens its cards; the hash jump goes to its note, which
  // the cards replace, so bring the cards up instead. The spread of a wide
  // screen scrolls only as far as it is out of view, and takes the focus: it
  // stands before the picker in the page's own order.
  useEffect(() => {
    if (!selected || !hasInteracted) return;
    const row = document.querySelector<HTMLElement>(`.today-cards__row[data-sign="${selected}"]`);
    if (!row || row.offsetParent === null) return;
    row.scrollLeft = 0;
    if (turned.current) {
      turned.current = false;
      return;
    }
    const spread = getComputedStyle(row).display === 'grid';
    row.scrollIntoView({ block: spread ? 'nearest' : 'start' });
    if (spread) {
      row.tabIndex = -1;
      row.focus({ preventScroll: true });
    }
  }, [selected, hasInteracted]);

  const active = useMemo<Sign | null>(
    () => SIGNS.find((sign) => sign.slug === selected) ?? null,
    [selected],
  );
  const dailyLine = active ? sunSignLines[active.slug] ?? null : null;
  const editionLabel = editionDateLabel(editionDate);
  const introCopy = `This is usually the zodiac sign you know from your birthday. Choose it for one clear note for the ${editionLabel} edition, no birth time needed.`;
  const allReadings = useMemo(
    () => SIGNS.map((sign) => ({
      sign,
      line: sunSignLines[sign.slug]
        ?? `The ${editionLabel} edition note is temporarily unavailable.`,
    })),
    [editionLabel, sunSignLines],
  );

  const chooseSign = (slug: string, tapped = true) => {
    setSelected(slug);
    setHasInteracted(true);
    saveSign(slug);
    if (tapped) trackNextAction('no-chart', 'choose-sun-sign');
  };

  return (
    <div
      class={`today-fallback${active && dailyLine && hasInteracted ? ' today-fallback--picked' : ''}`}
      data-today-picked={active && dailyLine && hasInteracted ? active.slug : undefined}
    >
      {cards}
      <div class="today-fallback__intro">
        <h3>Start with your Sun sign</h3>
        <p>{introCopy}</p>
        {/* Keep this line in the server layout. Revealing it after local profile
            lookup must not push the sign picker down after first paint. */}
        <p
          class={`today-fallback__status${noChartConfirmed || selfChartUnselected || comparisonUnavailable ? ' is-visible' : ''}`}
          aria-hidden={noChartConfirmed || selfChartUnselected || comparisonUnavailable ? undefined : 'true'}
        >
          {comparisonUnavailable
            ? 'Your saved-chart comparison is temporarily unavailable. Your Sun sign still gives you a useful starting point.'
            : selfChartUnselected
              ? 'No chart selected as yours. You can also start with your Sun sign.'
              : 'No saved chart on this device. Your Sun sign still gives you a useful starting point.'}
        </p>
      </div>

      <nav class="today-sign-picker" aria-label="Choose your Sun sign" ref={picker}>
        <div class="today-sign-picker__grid">
          {SIGNS.map((sign) => (
            <a
              key={sign.slug}
              href={`#today-sun-sign-${sign.slug}`}
              class={`today-sign${selected === sign.slug ? ' today-sign--selected' : ''}`}
              style={`--sign:${sign.hue}`}
              aria-current={selected === sign.slug ? 'true' : undefined}
              onClick={(event) => {
                if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
                  return;
                }
                // Narrow to the chosen sign now: the render lands before the
                // native fragment jump, which then goes straight to the note
                // itself, not to where its row stood among the twelve.
                // Modified clicks stay native.
                turned.current = false;
                chooseSign(sign.slug);
              }}
            >
              {/* The chosen sign's disc is drawn larger in the dial, so it takes the sharper file. */}
              <PastelSignIcon sign={sign} size={30} className="today-sign__icon" tier={selected === sign.slug ? 128 : 48} />
              <span class="today-sign__name">{sign.name}</span>
              <span class="today-sign__dates">{signDateRange(sign)}</span>
            </a>
          ))}
        </div>
      </nav>

      <div
        id="today-sun-sign-reading"
        class="today-fallback__result"
        aria-live={hasInteracted ? 'polite' : undefined}
      >
        {active && dailyLine && hasInteracted ? (
          <section
            id={`today-sun-sign-${active.slug}`}
            class="today-sign-reading"
            style={`--sign:${active.hue}`}
            data-today-sun-sign={active.slug}
          >
            <PastelSignIcon sign={active} size={46} tier={128} className="today-sign-reading__icon" />
            <p class="kicker">Your quick read</p>
            <h3 class="today-sign-reading__title">
              <span>{active.name}</span>
              {sunSignTopics[active.slug] && <small>{sunSignTopics[active.slug]}</small>}
            </h3>
            <p class="today-sign-reading__line">{dailyLine}</p>
            <a
              class="btn btn--primary"
              href={`/horoscopes/${active.slug}/`}
              onClick={() => trackNextAction('sun-sign', 'open-horoscope')}
            >
              <span>Read the {active.name} horoscope</span>
              <span class="orb" aria-hidden="true">→</span>
            </a>
          </section>
        ) : (
          <div class="today-sign-readings" data-today-all-signs>
            {allReadings.map(({ sign, line }) => (
              <article
                key={sign.slug}
                id={`today-sun-sign-${sign.slug}`}
                class="today-sign-reading today-sign-reading--compact"
                style={`--sign:${sign.hue}`}
                data-today-sun-sign={sign.slug}
              >
                <PastelSignIcon sign={sign} size={38} tier={128} className="today-sign-reading__icon" />
                <h3 class="today-sign-reading__title">
                  <span>{sign.name}</span>
                  {sunSignTopics[sign.slug] && <small>{sunSignTopics[sign.slug]}</small>}
                </h3>
                <p class="today-sign-reading__line">{line}</p>
                <a
                  class="today-sign-reading__more"
                  href={`/horoscopes/${sign.slug}/`}
                  onClick={() => trackNextAction('sun-sign', 'open-horoscope')}
                >
                  <span class="today-sign-reading__more-label">Read the full {sign.name} horoscope</span>{' '}
                  <span class="today-sign-reading__arrow" aria-hidden="true">→</span>
                </a>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* The answer leads (on a phone the page's stylesheet lays a stored sign's
          note first of all); the reason and its confidence follow it. */}
      {about}

      <div class="today-fallback__personalize">
        <div>
          <strong>Want the version that is only yours?</strong>
          <p>Your birth chart shows where the day’s planets fall for you, house by house. A saved chart stays on this device unless you choose account sync.</p>
        </div>
        <div class="today-fallback__actions">
          <a
            class="btn btn--primary"
            href="/transits/"
            onClick={() => trackNextAction('sun-sign', 'open-transits')}
          >
            <span>Compare with your chart</span>
            <span class="orb" aria-hidden="true">↗</span>
          </a>
          <a
            class="textlink"
            href="/birth-chart/"
            onClick={() => trackNextAction('sun-sign', 'get-birth-chart')}
          >
            No chart yet? Make one free <span class="arr" aria-hidden="true">→</span>
          </a>
        </div>
      </div>
    </div>
  );
}
