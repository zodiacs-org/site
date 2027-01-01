import { useEffect, useRef, useState } from 'preact/hooks';
import { useProfile } from '../lib/hooks/useProfile';
import { explicitSelfChart } from '../lib/profile/read-store';
import { visitReading } from '../lib/profile/visit-chart';
import type { CalendarChoice } from './BirthFields';
import { GatedBirthFields, birthDateOpen, checkedBirthDate, useBirthDateCheck } from './GatedBirthFields';
import CalculationReload, { calculationError } from './CalculationReload';
import { CopyLinkButton, type CopyLinkState } from './CopyLinkButton';
import type { City } from '../lib/geo/search';
import { keepEarlyEntry, loadModule } from '../lib/module-load';
import { dateOn, dayLabel, daysBetween, shiftDate } from '../lib/personal-day/clock';
import { BODY_SIGN } from '../lib/personal-day/score';
import { yourDayShareUrl } from '../lib/personal-day/share';
import type { DayContact, PersonalDayReading } from '../lib/personal-day/day';
import type { TransitBody } from '../lib/engine/transit-scan-shared';
import { SIGNS } from '../lib/signs';
import { SKIPPED_BIRTH_DATE, SKIPPED_BIRTH_TIME, SkippedBirthDateError, SkippedBirthTimeError } from '../lib/vedic-signs/clock';
import { birthDateRefusal, birthDateRefusalText } from '../lib/birth-date-policy';
import { CONTACT_CONFIDENCE_NOTE } from '../lib/reading-confidence-note';
import { contactLine, contactTiming, dayHeadline, plainContact } from '../lib/personal-day/plain';

/** How far from today a day may be read, either side, as the get_personal_day tool allows. */
const MAX_DAYS = 366;
const SELECTED_DAY_KEY = 'zodiacs.your-day.selected.v1';

function readRememberedDay(): string | null {
  try {
    const value = sessionStorage.getItem(SELECTED_DAY_KEY);
    return value && /^\d{4}-\d{2}-\d{2}$/u.test(value) ? value : null;
  } catch {
    return null;
  }
}

function writeRememberedDay(value: string | null): void {
  try {
    if (value) sessionStorage.setItem(SELECTED_DAY_KEY, value);
    else sessionStorage.removeItem(SELECTED_DAY_KEY);
  } catch { /* in-tab handoff is best effort */ }
}
export const UNDER_13 = 'Zodiacs is not directed at children under 13, so it gives no reading for a birth date less than 13 years ago. Nothing was worked out.';

/**
 * The form's message when the shared birth date policy (src/lib/birth-date-policy.ts)
 * refuses a converted Gregorian birth date, or null. The policy reads today at
 * UTC-12, whatever this device's clock and zone say, so nobody is read before
 * their 13th birthday has begun everywhere; a date after the calendar date at
 * UTC+14 is still to come.
 */
export function yourDayRefusal(birthDate: string, now: Date = new Date()): string | null {
  const refusal = birthDateRefusal(birthDate, now);
  if (refusal === null) return null;
  return refusal === 'under_13' ? UNDER_13 : birthDateRefusalText(refusal);
}
const signName = (slug: string) => SIGNS.find((sign) => sign.slug === slug)?.name ?? slug;
const hue = (planet: TransitBody) => `var(--sign-${BODY_SIGN[planet]})`;

/** The browser's own clock: its zone and today's date there. */
export function deviceClock(at: Date = new Date()): { zone: string; today: string } {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    return { zone, today: dateOn(at, zone) };
  } catch {
    return { zone: 'UTC', today: at.toISOString().slice(0, 10) };
  }
}

/** The share link names only the sky date and the person's settled Sun sign (src/lib/personal-day/share.ts). */
interface Shown { reading: PersonalDayReading; shareUrl: string | null; timed: boolean }

function ContactGroup({ group, contacts, timed, isToday }: { group: DayContact['group']; contacts: DayContact[]; timed: boolean; isToday: boolean }) {
  const headingId = `yd-${group}-heading`;
  return (
    <section class="yd__group" aria-hidden={contacts.length === 0 || undefined}>
      <h2 class="yd__group-title" id={headingId}>{group === 'today' ? (isToday ? 'Today' : 'Active that day') : 'In the background'}</h2>
      {contacts.length > 0 && (
        <ol class="yd__contacts" aria-labelledby={headingId}>
          {contacts.map((contact) => (
            <li class="tile yd__contact" key={`${contact.planet}${contact.aspect}${contact.point}${contact.exactAt ?? ''}`} style={{ '--hue': hue(contact.planet) }}>
              <div class="yd__contact-head">
                <span class="yd__swatch" aria-hidden="true" />
                <h3>{plainContact(contact)}</h3>
              </div>
              <p class="yd__line">{contactLine(contact)}</p>
              <p class="yd__when">{contactTiming(contact)}</p>
              {/* The basis, quiet: the aspect, the distance from exact it rests on and the reading confidence that follows from them. */}
              <p class="yd__details">
                <span>{contact.title}</span>
                <span>{contact.exactLocal ? 'exact that day' : contact.applying ? 'getting closer' : 'moving apart'} · {!timed ? `about ${contact.orb.toFixed(1)}° from exact at midday` : `${contact.orb.toFixed(2)}° from exact at midday`}</span>
                <span class="yd__confidence">{contact.confidenceLabel}</span>
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function YourDay() {
  const [date, setDate] = useState('');
  const [calendar, setCalendar] = useState<CalendarChoice>('gregorian');
  const [time, setTime] = useState('');
  const [timeKnown, setTimeKnown] = useState(true);
  const [city, setCity] = useState<City | null>(null);
  const [clock, setClock] = useState<{ zone: string; today: string } | null>(null);
  const [day, setDay] = useState('');
  const [shown, setShown] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copy, setCopy] = useState<CopyLinkState>('idle');
  const [autoOpenPending, setAutoOpenPending] = useState(false);
  const [formExpanded, setFormExpanded] = useState(true);
  const revision = useRef(0);
  const resultRef = useRef<HTMLElement>(null);
  const { profile, ready: profileReady } = useProfile();
  const visit = profileReady ? visitReading() : null;
  const personal = visit?.chart ?? (profileReady ? explicitSelfChart(profile.charts) : null);
  const filledFrom = useRef<string | null>(null);
  const touched = useRef(false);

  function applyPersonalChart(autoOpen = false) {
    if (!personal?.birth.place) return;
    const { birth } = personal;
    touched.current = false;
    filledFrom.current = `${personal.id}/${personal.updatedAt}`;
    const julianDate = visit?.writtenJulianDate ?? birth.writtenJulianDate;
    setDate(julianDate ?? birth.date);
    setCalendar(julianDate ? 'julian' : 'gregorian');
    setTimeKnown(birth.timeKnown);
    setTime(birth.time ?? '');
    setCity({ ...personal.birth.place, pop: 0 });
    if (autoOpen) setAutoOpenPending(true);
  }

  useEffect(() => {
    const key = personal ? personal.id + '/' + personal.updatedAt : null;
    if (filledFrom.current && key !== filledFrom.current) {
      filledFrom.current = null;
      setAutoOpenPending(false);
      setFormExpanded(true);
      clear();
      setDate(''); setTime(''); setCity(null);
      setTimeKnown(true); setCalendar('gregorian');
    }
    if (touched.current || filledFrom.current || !personal?.birth.place || !key) return;
    applyPersonalChart(true);
  }, [profileReady, personal?.id, personal?.updatedAt]);

  // The day defaults to today on this device's clock, read after the page loads so the server's clock never shows.
  useEffect(() => {
    const now = deviceClock();
    setClock(now);
    const remembered = readRememberedDay();
    const min = shiftDate(now.today, -MAX_DAYS);
    const max = shiftDate(now.today, MAX_DAYS);
    const restored = remembered && remembered >= min && remembered <= max ? remembered : now.today;
    setDay((current) => current || restored);
  }, []);

  // The date is checked as it is entered; the time and birthplace open only once the converted date is accepted.
  const check = useBirthDateCheck(date, calendar, yourDayRefusal);
  const ready = birthDateOpen(check) && city !== null && (!timeKnown || time !== '') && day !== '' && clock !== null;
  const minDay = clock ? shiftDate(clock.today, -MAX_DAYS) : undefined;
  const maxDay = clock ? shiftDate(clock.today, MAX_DAYS) : undefined;

  useEffect(() => {
    if (!autoOpenPending || !ready || busy || shown) return;
    setAutoOpenPending(false);
    setFormExpanded(false);
    void read(day, false);
  }, [autoOpenPending, busy, day, ready, shown]);

  function clear() {
    revision.current += 1;
    setShown(null);
    setError('');
    setBusy(false);
  }

  async function read(target: string, scroll: boolean) {
    if (!ready || !clock || !city) return;
    const request = ++revision.current;
    // The device's clock as the form is sent, not as the page loaded: a tab left open past midnight, or moved to
    // another zone, reads today and its bounds afresh. The day chosen stays as chosen.
    const now = new Date();
    const current = deviceClock(now);
    setClock(current);
    setBusy(true);
    setError('');
    setCopy('idle');
    try {
      // The shared policy (UTC-12) on the converted date, before the calculation loads.
      const entry = await checkedBirthDate(date, calendar, yourDayRefusal);
      if (request !== revision.current) return;
      if ('error' in entry) { setError(entry.error); setShown(null); return; }
      const birthDate = entry.date;
      if (Math.abs(daysBetween(current.today, target)) > MAX_DAYS) { setError(`Choose a day within ${MAX_DAYS} days of today.`); setShown(null); return; }
      if (target < birthDate) { setError('Choose a day on or after the birth date.'); setShown(null); return; }
      const { computeYourDay } = await loadModule(() => import('./your-day/compute'));
      const reading = await computeYourDay({
        birthDate, time: timeKnown ? time : undefined, birthZone: city.tz, latitude: city.lat, longitude: city.lon,
        date: target, zone: current.zone, today: current.today, now,
      });
      if (request !== revision.current) return;
      setDay(target);
      writeRememberedDay(target === current.today ? null : target);
      setShown({ reading, shareUrl: yourDayShareUrl(window.location.origin, { date: reading.date, sun: reading.sunSign }), timed: timeKnown });
      if (scroll) requestAnimationFrame(() => resultRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    } catch (cause) {
      if (request !== revision.current) return;
      setShown(null);
      setFormExpanded(true);
      // A birth time or date the clock skipped gets its own sentence; anything else the general one.
      setError(cause instanceof SkippedBirthTimeError ? SKIPPED_BIRTH_TIME : cause instanceof SkippedBirthDateError ? SKIPPED_BIRTH_DATE
        : calculationError(cause, 'en', 'The day could not be read. Check the details and try again.'));
    } finally {
      if (request === revision.current) setBusy(false);
    }
  }

  const reading = shown?.reading ?? null;
  const formCollapsed = Boolean(reading && !formExpanded);
  const partialRestored = Boolean(personal?.birth.place && date !== '' && (!city || (timeKnown && time === '')));

  return (
    <div class="calc yd" data-your-day>
      {formCollapsed && (
        <div class="bc-edit" data-your-day-collapsed-bar>
          <span>{visit ? 'Reading this visit’s chart' : personal?.name ? `Reading ${personal.name}` : 'Reading your saved chart'}</span>
          <button
            type="button"
            class="textlink"
            data-your-day-change-details
            onClick={() => setFormExpanded(true)}
          >
            Use different details
          </button>
        </div>
      )}
      <form class="calc__form shell" onSubmit={(event) => { event.preventDefault(); void read(day, true); }} aria-busy={busy} hidden={formCollapsed || undefined}>
        <div class="core calc__core">
          {partialRestored && (
            <p class="field__help">
              Some saved details did not come back with this page.{' '}
              <button
                type="button"
                class="textlink"
                data-your-day-use-saved
                onClick={() => applyPersonalChart(false)}
              >
                Use my saved chart
              </button>
            </p>
          )}
          <div class="calc__fields">
            <GatedBirthFields
              locale="en" dateId="yd-date" timeId="yd-time" placeId="yd-place"
              date={date} check={check} time={time} timeKnown={timeKnown} city={city}
              onDateChange={(value) => { touched.current = true; setAutoOpenPending(false); clear(); setDate(value); }}
              calendar={calendar} onCalendarChange={(value) => { touched.current = true; setAutoOpenPending(false); clear(); setCalendar(value); }}
              onTimeChange={(value) => { touched.current = true; setAutoOpenPending(false); clear(); setTime(value); }}
              onTimeKnownChange={(known) => { touched.current = true; setAutoOpenPending(false); clear(); setTimeKnown(known); }}
              onCityChange={(value) => { touched.current = true; setAutoOpenPending(false); clear(); setCity(value); }}
              toggleBelowTime
              timeHelp="Without a birth time the natal Moon, rising degree and Midheaven are left out."
              placeHelp="The birthplace sets the clock the birth time was read on."
            />
            <div class="field">
              <label class="field__label" for="yd-day">Day to read</label>
              <input ref={keepEarlyEntry} id="yd-day" class="field__input" type="date" required value={day} min={minDay} max={maxDay}
                onInput={(event) => {
                  const nextDay = (event.target as HTMLInputElement).value;
                  clear();
                  setDay(nextDay);
                  writeRememberedDay(clock && nextDay === clock.today ? null : nextDay || null);
                }} />
              {/* One text node: the zone is filled in after load, and nothing already drawn may move when it is (zero CLS). */}
              <p class="field__help yd__clock">{`Times are on this device’s clock${clock ? ` (${clock.zone.replaceAll('_', ' ')})` : ''}.`}</p>
            </div>
          </div>
          <button class="btn btn--primary calc__submit" type="submit" disabled={!ready || busy}><span>{busy ? 'Reading…' : 'Read my day'}</span><span class="orb" aria-hidden="true">↗</span></button>
          <p class="calc__privacy"><strong>Private by default.</strong> Your day is worked out on this device; nothing is uploaded or kept.</p>
          <p class="calc__guide">Need a hand? <a href="/ask/#guide" target="_blank" rel="noopener noreferrer">Ask the Astrology Guide</a></p>
          {error && <p class="calc__error" role="alert">{error}</p>}
          <CalculationReload error={error} locale="en" />
        </div>
      </form>

      {(reading || (busy && !shown)) && (
        <section class="yd__result" ref={resultRef} aria-live="polite" aria-busy={busy} aria-label="Your day">
          {reading && (
            <>
              <div class="yd__head">
                <button type="button" class="btn btn--ghost yd__step" disabled={busy || reading.date <= (minDay ?? '') || reading.date <= date} onClick={() => void read(shiftDate(reading.date, -1), false)} aria-label="Read the day before">
                  <span aria-hidden="true">←</span><span class="yd__step-word">Previous day</span>
                </button>
                <p class="yd__date">{reading.dayLabel}</p>
                <button type="button" class="btn btn--ghost yd__step" disabled={busy || reading.date >= (maxDay ?? '')} onClick={() => void read(shiftDate(reading.date, 1), false)} aria-label="Read the day after">
                  <span class="yd__step-word">Next day</span><span aria-hidden="true">→</span>
                </button>
              </div>
              {(() => {
                const { headline, subline } = dayHeadline(reading, reading.date === clock?.today);
                return (
                  <>
                    <p class="yd__theme display">{headline}</p>
                    {subline && <p class="yd__subline">{subline}</p>}
                  </>
                );
              })()}

              <div class="tile yd__moon" style={{ '--hue': 'var(--sign-cancer)' }}>
                <p class="kicker">The Moon {reading.date === clock?.today ? 'today' : 'that day'}</p>
                <p class="yd__moon-sign">Moon in {signName(reading.moon.sign)}{reading.moon.house ? <span class="yd__mono"> · your {reading.moon.house.number}{['', 'st', 'nd', 'rd'][reading.moon.house.number] ?? 'th'} house</span> : null}</p>
                <p>{reading.moon.line}</p>
              </div>
            </>
          )}
          {busy && !reading && <p class="yd__pending">Reading {day ? dayLabel(`${day}T12:00:00Z`, 'UTC') : 'the day'}…</p>}
          {(['today', 'background'] as const).map((group) => (
            <ContactGroup
              key={group}
              group={group}
              contacts={reading?.contacts.filter((contact) => contact.group === group) ?? []}
              timed={shown?.timed === true}
              isToday={!reading || reading.date === clock?.today}
            />
          ))}
          {reading && (
            <>
              {reading.contacts.length === 0 && <p class="yd__none">No moving planet is within orb of your chart on this day.</p>}
              {reading.contacts.length > 0 && <p class="field__help yd__confidence-note">{CONTACT_CONFIDENCE_NOTE}</p>}
              {reading.limits.length > 0 && (
                <ul class="yd__limits">{reading.limits.map((limit) => <li key={limit}>{limit}</li>)}</ul>
              )}

              {visit && (
                <p class="field__help" data-your-day-visit-save>
                  This chart is open for this visit.{' '}
                  <a
                    href="/birth-chart/"
                    data-visit-open
                    onClick={() => writeRememberedDay(clock && reading.date === clock.today ? null : reading.date)}
                  >
                    Save it on the Chart page
                  </a>{' '}
                  to keep your details on this device.
                </p>
              )}

              {shown?.shareUrl && (
                <div class="yd__share">
                  <p class="kicker">Share the day</p>
                  <p class="field__help">The card shows the day and your Sun sign. It never shows your birth date, time or place.</p>
                  <div class="yd__share-actions">
                    <a class="btn btn--glass" href={shown.shareUrl} target="_blank" rel="noopener" data-your-day-share><span>Share my day</span><span class="orb" aria-hidden="true">↗</span></a>
                    <CopyLinkButton url={shown.shareUrl} state={copy} onStateChange={setCopy} idleLabel="Copy the link" copiedLabel="Link copied" ariaLabel="Copy the share link" buttonClass="btn btn--ghost" dataHook="share" />
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </div>
  );
}
