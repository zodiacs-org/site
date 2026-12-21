/**
 * "The sky on…": a keepsake card for a wedding, a birthday, a new home or
 * another day, from a date, an optional time and an optional place. Computed
 * on the device behind the lazy engine import. The card's link keeps the day,
 * and the time, zone and coordinates to two decimals, after the #, so it never
 * reaches the server; never the names or the place's name, and a birthday has
 * no link (src/lib/occasions/links.ts). An older link's names, place name and
 * birthday date leave the address bar as the page opens. A birthday on a day
 * that has come, less than 13 years ago, is refused before anything is worked
 * out. A signed-in person can save the card to their profile
 * (PUBLIC_ACCOUNT_SAVES_ENABLED): that keeps the same link, and only the page
 * address for a birthday, a baby or a coming of age
 * (src/lib/occasions/saved-path.ts). The picker no longer offers a new baby or
 * a coming of age (src/lib/occasions/picker.ts): a link that names one opens
 * the picker with one plain line and makes no card.
 *
 * A wedding, a new home or a new job on a day still to come also gets the good
 * day finder's reading of that day when tradition would pass over it
 * (src/lib/occasions/timing.ts), worked out with the card so both appear in one
 * paint, and shown under the card, never on it or in its print. A day that has
 * come gets no such note. `goodDays` (PUBLIC_GOOD_DAYS_ENABLED) adds the
 * finder's link to the note.
 */
import { signIcon } from '../lib/sign-icon';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { City } from '../lib/geo/search';
import { OCCASION_LABELS, type OccasionKind } from '../lib/occasions/kinds';
import { HIDDEN_OCCASION_NOTICE, PICKER_OCCASION_KINDS } from '../lib/occasions/picker';
import type { OccasionCard } from '../lib/occasions/card';
import { occasionCardHref, occasionCardRefusal, readOccasionLink } from '../lib/occasions/links';
import { birthDateRefusalLang, birthDateRefusalText } from '../lib/birth-date-policy';
import { keepEarlyEntry } from '../lib/module-load';
import OccasionKeepsake from './OccasionKeepsake';
import PlaceSearch from './PlaceSearch';
import { BRAND_ICON_PATHS } from '../lib/brand-icons.mjs';
import type { SavedPageDraft } from '../lib/profile/saved-pages-config';
import { occasionSavedPage } from '../lib/occasions/saved-path';
import { useAccountSaveModule } from './account-save-loader';
import { goodDayGoalFor } from '../lib/occasions/good-day-goals';
import type { OccasionTiming } from '../lib/occasions/timing';

const loadCard = () => Promise.all([import('../lib/occasions/card'), import('../lib/occasions/site-clock')]);
const loadTiming = () => import('../lib/occasions/timing');
const NAMES_MAX = 60;

function signName(slug: string): string {
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

function clock(iso: string | null | undefined, timeZone: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: timeZone ?? 'UTC' }).format(new Date(iso));
}

function longDate(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)));
}

function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function placeLabel(city: City): string {
  return [city.name, city.country].filter(Boolean).join(', ');
}

/** What a card is made from: the form's fields. The names stay on the card on screen and in print, never in a link. */
interface CardFields {
  occasion: OccasionKind;
  names: string;
  date: string;
  time: string;
  city: City | null;
}

export default function OccasionSky({ goodDays = false }: { goodDays?: boolean }) {
  const [occasion, setOccasion] = useState<OccasionKind>('wedding');
  const [names, setNames] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [card, setCard] = useState<OccasionCard | null>(null);
  // The good day finder's reading of a planned day, set with the card it belongs to.
  const [timing, setTiming] = useState<OccasionTiming | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [copied, setCopied] = useState(false);
  // What the card on screen was made from, so a copied link always opens that card.
  const [shown, setShown] = useState<CardFields | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const runIdRef = useRef(0);
  const fromLinkRef = useRef(false);

  async function compute(next: CardFields, checkTiming = true) {
    const runId = ++runIdRef.current;
    // A birthday on a day that has come can be a child's birth date: refused before anything is worked out, and the
    // typed values stay in the form.
    const refusal = occasionCardRefusal(next);
    if (refusal) {
      setBusy(false);
      setCard(null);
      setShown(null);
      setError(birthDateRefusalText(refusal));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const [{ occasionCard }, { SITE_CLOCK }] = await loadCard();
      // Worked out beside the card only when made on this page (never on a shared card link forwarded to guests);
      // a failure only leaves out the note.
      const reading = checkTiming && goodDayGoalFor(next.occasion)
        ? loadTiming().then(({ occasionTiming }) => occasionTiming({ occasion: next.occasion, date: next.date, timeZone: next.city?.tz ?? null }, SITE_CLOCK)).catch(() => null)
        : Promise.resolve(null);
      const result = await occasionCard({
        occasion: next.occasion,
        date: next.date,
        time: next.time || null,
        timeZone: next.city?.tz ?? null,
        place: next.city ? { name: placeLabel(next.city), lat: next.city.lat, lon: next.city.lon } : null,
      }, SITE_CLOCK);
      const note = await reading;
      if (runId !== runIdRef.current) return;
      setCard(result);
      setTiming(note);
      setShown(next);
      requestAnimationFrame(() => {
        cardRef.current?.focus({ preventScroll: true });
        cardRef.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
      });
    } catch (cause) {
      if (runId !== runIdRef.current) return;
      setCard(null);
      setShown(null);
      setError(cause instanceof RangeError ? cause.message : 'The sky could not be worked out for that date. Please try again.');
    } finally {
      if (runId === runIdRef.current) setBusy(false);
    }
  }

  useEffect(() => {
    // The address bar keeps only what the card's own link keeps: never the names or the place's name, and nothing
    // after the # for a birthday or for an occasion the picker no longer offers (whose link makes no card).
    // Runs on mount and on same-page history navigation so legacy links cannot linger in the address bar.
    const LINK_STATE_KEY = 'zodiacsLinkedCard';
    const isLinkedEntry = () => Boolean(
      history.state && typeof history.state === 'object' && (history.state as Record<string, unknown>)[LINK_STATE_KEY],
    );
    const markLinkedEntry = () => {
      if (isLinkedEntry()) return;
      const base = history.state && typeof history.state === 'object' ? history.state as Record<string, unknown> : {};
      history.replaceState({ ...base, [LINK_STATE_KEY]: true }, '', window.location.href);
    };
    function clearLinkState() {
      fromLinkRef.current = false;
      runIdRef.current += 1;
      setBusy(false);
      setCard(null);
      setShown(null);
      setNotice('');
      setError('');
      setNames('');
      setDate('');
      setTime('');
      setCity(null);
    }
    function applyLink(fromPopstate = false) {
      const linked = readOccasionLink(window.location);
      if (linked.replaceWith !== null) history.replaceState(history.state, '', linked.replaceWith);
      if (linked.hidden) {
        clearLinkState();
        setNotice(HIDDEN_OCCASION_NOTICE);
        return;
      }
      if (linked.refusal) {
        clearLinkState();
        setOccasion('birthday');
        setError(birthDateRefusalText(linked.refusal));
        return;
      }
      if (linked.birthdayIncomplete) {
        clearLinkState();
        setOccasion('birthday');
        setError('That birthday link could not be opened. Enter the date on this page to make the card.');
        return;
      }
      if (linked.unsupportedZone || linked.needsPlace || linked.invalidTime) {
        clearLinkState();
        if (linked.partial) {
          setOccasion(linked.partial.occasion);
          setDate(linked.partial.date);
          setTime(linked.partial.time);
          setCity(linked.partial.city);
        }
        setError(
          linked.invalidTime
            ? 'The time must be HH:MM.'
            : linked.unsupportedZone
              ? 'That link uses a time zone this page cannot open. Enter the place again to make the card.'
              : 'Add the place too: a time only makes sense with its time zone.',
        );
        return;
      }
      if (linked.invalid) {
        clearLinkState();
        setError('That link did not carry a valid occasion and date.');
        return;
      }
      if (!linked.card) {
        // Clear link-derived state only when Back/Forward leaves a linked entry for the bare page,
        // not on hashchange after popstate scrubbed a birthday link or on ordinary anchors like #main.
        if (fromPopstate && fromLinkRef.current && window.location.hash === '' && !isLinkedEntry()) clearLinkState();
        return;
      }
      // Refuse under-13 birthday links before filling the form so birth details cannot be reused under another occasion.
      const refusal = occasionCardRefusal(linked.card);
      if (refusal) {
        clearLinkState();
        setOccasion('birthday');
        setError(birthDateRefusalText(refusal));
        return;
      }
      markLinkedEntry();
      fromLinkRef.current = true;
      setCard(null);
      setShown(null);
      setNotice('');
      setNames('');
      setOccasion(linked.card.occasion);
      setDate(linked.card.date);
      setTime(linked.card.time);
      setCity(linked.card.city);
      void compute({ ...linked.card, names: '' }, false);
    }
    const onHashChange = () => applyLink(false);
    const onPopState = () => applyLink(true);
    applyLink(false);
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('popstate', onPopState);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  function selectOccasion(nextOccasion: OccasionKind) {
    if (occasion === 'birthday' && nextOccasion !== 'birthday') {
      runIdRef.current += 1;
      setBusy(false);
      setDate('');
      setTime('');
      setCity(null);
      setNames('');
      setCard(null);
      setShown(null);
      setError('');
    }
    setOccasion(nextOccasion);
  }

  function submit(event: Event) {
    event.preventDefault();
    fromLinkRef.current = false;
    setNotice('');
    // Check under-13 refusal before prompting for a place so a birthday form never asks for a child's birthplace.
    const refusal = occasionCardRefusal({ occasion, date, city });
    if (refusal) {
      runIdRef.current += 1;
      setBusy(false);
      setCard(null);
      setShown(null);
      setError(birthDateRefusalText(refusal));
      return;
    }
    if (time && !city) {
      setError('Add the place too: a time only makes sense with its time zone.');
      return;
    }
    void compute({ occasion, names, date, time, city });
  }

  // The card's own link, or null for a birthday: its day can be a birth date.
  const cardHref = shown ? occasionCardHref(shown) : null;

  async function copyLink() {
    if (!cardHref) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${cardHref}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('The link could not be copied. Copy it from the address bar instead.');
    }
  }

  const accountSave = useAccountSaveModule(Boolean(card));
  // Never the names or the place: see src/lib/occasions/saved-path.ts.
  const saveDraft: SavedPageDraft | null = card && shown ? occasionSavedPage(shown, card.words.title) : null;

  const tz = card?.input.timeZone ?? null;
  const sun = card?.sky.bodies.find((row) => row.body === 'Sun');
  const moon = card?.sky.bodies.find((row) => row.body === 'Moon');
  const evening = card?.evening;
  const retro = card?.sky.retrograde ?? [];
  const sub = card ? [
    longDate(card.input.date),
    card.input.place?.name,
    card.input.time ? card.input.time : null,
  ].filter(Boolean).join(' · ') : '';

  return (
    <div class="calc occasion">
      <form class="calc__form shell" onSubmit={submit} aria-busy={busy}>
        <div class="core calc__core">
          {notice && <p class="field__help" role="status">{notice}</p>}
          <div class="calc__fields">
            <div class="field">
              <label class="field__label" for="oc-kind">Occasion</label>
              <select ref={keepEarlyEntry} id="oc-kind" class="field__input" value={occasion} onChange={(event) => selectOccasion((event.target as HTMLSelectElement).value as OccasionKind)}>
                {PICKER_OCCASION_KINDS.map((kind) => <option value={kind} key={kind}>{OCCASION_LABELS[kind]}</option>)}
              </select>
            </div>
            <div class="field">
              <label class="field__label" for="oc-names">Names on the card <span class="field__optional">optional</span></label>
              <input ref={keepEarlyEntry} id="oc-names" class="field__input" type="text" maxLength={NAMES_MAX} value={names} placeholder="Ana & Luca"
                onInput={(event) => setNames((event.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label class="field__label" for="oc-date">Date</label>
              <input ref={keepEarlyEntry} id="oc-date" class="field__input" type="date" required min="1800-01-01" max="2199-12-31" value={date}
                onInput={(event) => setDate((event.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label class="field__label" for="oc-time">Time <span class="field__optional">optional</span></label>
              <input ref={keepEarlyEntry} id="oc-time" class="field__input" type="time" value={time}
                onInput={(event) => setTime((event.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label class="field__label" for="oc-place">Place <span class="field__optional">optional</span></label>
              <PlaceSearch id="oc-place" selected={city} onSelect={setCity} locale="en" />
              <p class="field__help">With a place, the card adds sunset, golden hour, the Moon and the planets you can see that evening.</p>
            </div>
          </div>
          <button class="btn btn--primary calc__submit" type="submit" disabled={!date || busy}>
            {busy ? 'Working out the sky…' : 'Make the card'}
          </button>
          <p class="calc__privacy">Worked out on your device. Nothing you enter is stored.</p>
          {error && <p class="calc__error" role="alert" lang={birthDateRefusalLang(error)}>{error}</p>}
        </div>
      </form>

      {card && sun && moon && (
        <div class="calc__result" ref={cardRef} tabIndex={-1} aria-label={card.words.title}>
          <OccasionKeepsake card={card} />
          <div class="occasion-card">
            {shown?.names.trim() ? <p class="kicker occasion-card__kicker">{shown.names.trim()}</p> : null}
            <h2 class="occasion-card__title">{card.words.title}</h2>
            <p class="occasion-card__sub">{sub}</p>
            <div class="occasion-card__discs">
              <div class="occasion-card__disc">
                <img src={signIcon(128, sun.sign)} width={64} height={64} alt="" />
                <div><strong>{signName(sun.sign)} Sun</strong><span>{sun.degree.toFixed(1)}°</span></div>
              </div>
              <div class="occasion-card__disc">
                <img src={signIcon(128, moon.sign)} width={64} height={64} alt="" />
                <div>
                  <strong>{card.moonSignChange ? `${signName(card.moonSignChange.from)} → ${signName(card.moonSignChange.to)} Moon` : `${signName(moon.sign)} Moon`}</strong>
                  <span>{card.sky.moon.phase.toLowerCase()} · {card.sky.moon.illuminationPercent}% lit</span>
                </div>
              </div>
            </div>
            <dl class="occasion-card__rows">
              {evening?.goldenHour && <div><dt>Golden hour</dt><dd>{clock(evening.goldenHour.start, tz)} to {clock(evening.goldenHour.end, tz)}</dd></div>}
              {evening?.sunset && <div><dt>Sunset</dt><dd>{clock(evening.sunset, tz)}</dd></div>}
              {evening?.civilDusk && <div><dt>Dusk</dt><dd>{clock(evening.civilDusk, tz)}</dd></div>}
              {evening?.moon.highest && evening.moon.highest.altitude > 0 && (
                <div><dt>Moon at its highest</dt><dd>{clock(evening.moon.highest.at, tz)} · {evening.moon.highest.altitude}° up</dd></div>
              )}
              {evening && evening.planetsAfterDusk.length > 0 && <div><dt>Bright after dark</dt><dd>{list(evening.planetsAfterDusk)}</dd></div>}
              {evening?.flags.includes('sun-never-sets') && <div><dt>The Sun</dt><dd>does not set that day</dd></div>}
              {retro.length > 0 && <div><dt>Also that day</dt><dd>{list(retro)} retrograde</dd></div>}
            </dl>
            <p class="occasion-card__note">{card.words.interpretation} {card.words.closing}</p>
            <p class="occasion-card__foot"><span>zodiacs.org/occasions</span><span class="occasion-card__brand"><img src={BRAND_ICON_PATHS.favicon} width={24} height={24} alt="" />Zodiacs.org</span></p>
          </div>
          {timing?.kind === 'needs-place' && <p class="field__help occasion-timing__place" data-occasion-timing="needs-place">{timing.line}</p>}
          {timing && timing.kind !== 'needs-place' && (
            <aside class="occasion-timing" aria-label="Timing for this day" data-occasion-timing={timing.kind}>
              <p class="occasion-timing__lead">{timing.lead}</p>
              <p>{timing.reason} {timing.clock}</p>
              <p class="occasion-timing__basis">{timing.basis}</p>
              {goodDays && <p><a href={timing.compare.href}>{timing.compare.label}</a></p>}
            </aside>
          )}
          <div class="calc__actions occasion__actions">
            <button type="button" class="btn" onClick={() => window.print()}>Print the card</button>
            {cardHref && <button type="button" class="btn" onClick={copyLink}>{copied ? 'Link copied' : 'Copy the card’s link'}</button>}
          </div>
          {!cardHref && <p class="field__help">A birthday card has no link to copy, because its day can be a birth date.</p>}
          {card.moonSignChange && (
            <p class="field__help">The Moon changes sign that day. Add the time to pin it down.</p>
          )}
          {accountSave && <accountSave.default kind="page" noun="card" draft={saveDraft} />}
        </div>
      )}
    </div>
  );
}
