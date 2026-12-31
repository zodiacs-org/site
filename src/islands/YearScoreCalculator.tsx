/**
 * Year Ahead Score calculator: a birth date in, a 0 to 10 score for the next
 * twelve months out, with the best and hardest months and the slow-planet
 * transits behind the number. The engine and the scorer lazy-load together
 * on submit and everything is calculated on this device; the birth details
 * are never sent, stored or put in the address bar.
 */
import { READING_CONFIDENCE_NOTE } from '../lib/reading-confidence-note';
import { useEffect, useRef, useState } from 'preact/hooks';
import PlaceSearch from './PlaceSearch';
import { SIGNS, signForLongitude } from '../lib/signs';
import { birthDayEnvelope, settledSunSign } from '../lib/sun-settled';
import { prepareLocalTime, resolveLocalToUtc } from '../lib/time/localToUtc';
import type { City } from '../lib/geo/search';
import { createModuleLoader, keepEarlyEntry } from '../lib/module-load';
import { birthDayEnds, rangeWorthShowing, untimedScoreNote, type ScoreRange } from '../lib/year-score/range';
import {
  SKIPPED_BIRTH_DATE,
  SKIPPED_BIRTH_TIME,
  SkippedBirthDateError,
  SkippedBirthTimeError,
  resolveYearScoreBirth,
} from '../lib/year-score/birth-clock';
import { yearScoreShareUrl } from '../lib/year-score/share';
import { dayName, scoreTier, shortMonth, yearReading, type YearReading } from '../lib/year-score/reading';
import { birthDateRefusal, birthDateRefusalLang, birthDateRefusalText } from '../lib/birth-date-policy';

const loadScorer = createModuleLoader(() => import('../lib/year-score/browser'));

// Islands never import the assistant tools (the compute privacy test holds that), so the under-18 softening and
// reading-confidence rule of src/ai-tools/reading-confidence.ts are restated here, while under-13 and future birth
// dates use the shared UTC-12 policy in src/lib/birth-date-policy.ts.
const underAge = (birthDate: string, today: string, years: number) => birthDate > `${String(Number(today.slice(0, 4)) - years).padStart(4, '0')}${today.slice(4)}`;
/** Under 18, the one romantic phrase a slow-planet line can carry (Venus as "way of loving") is left out. */
const softenMinor = (text: string) => text.replace(/\bway of loving\b/gu, 'way of caring');
const confidenceLabel = (timed: boolean) => `Reading confidence ${timed ? 70 : 55}%`;

/** The birthday reminder offer, shown only where the site build sets PUBLIC_BIRTHDAY_REMINDER_ENABLED=1 (off). */
const REMINDER_OFFERED = import.meta.env.PUBLIC_BIRTHDAY_REMINDER_ENABLED === '1';

/**
 * One email a year, on the birthday. Sends only the email and the birthday's month and day, in a POST body,
 * after two explicit yeses; the birth year, time and place never leave the device.
 */
function BirthdayReminderOffer({ month, day }: { month: number; day: number }) {
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [adult, setAdult] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  async function submit(event: Event) {
    event.preventDefault();
    if (!consent || !adult || state === 'sending') return;
    setState('sending');
    try {
      const response = await fetch('/api/email/birthday-reminder', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ email, month, day, consent: true, adult: true }) });
      setState(response.ok ? 'sent' : 'error');
    } catch { setState('error'); }
  }
  if (state === 'sent') return <p class="ys__remind-done" role="status">Check your inbox: the reminder starts once you confirm it.</p>;
  return (
    <form class="ys__remind tile" onSubmit={submit}>
      <h3>Remind me on my birthday</h3>
      <p>One email a year, on your birthday, to score the new year. We keep only your email and your birthday’s month and day, never the year, time or place.</p>
      <label class="field__label" for="ys-remind-email">Email</label>
      <input id="ys-remind-email" class="field__input" type="email" required autocomplete="email" value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
      <label class="ys__check"><input type="checkbox" checked={consent} onChange={(e) => setConsent((e.target as HTMLInputElement).checked)} /> Email me once a year on my birthday. I can stop at any time.</label>
      <label class="ys__check"><input type="checkbox" checked={adult} onChange={(e) => setAdult((e.target as HTMLInputElement).checked)} /> I am 13 or older.</label>
      <button class="btn btn--ghost" type="submit" disabled={!consent || !adult || state === 'sending'}><span>{state === 'sending' ? 'Sending' : 'Send me the confirmation'}</span></button>
      {state === 'error' && <p class="calc__error" role="alert">That did not go through. Try again in a minute.</p>}
    </form>
  );
}

/** A month's tone, on the year's own tiers (src/lib/year-score/tier.ts): 6.5 and up helps, under 3.5 presses. */
type Tone = 'support' | 'mixed' | 'pressure';
function monthTone(score: number): Tone {
  const { key } = scoreTier(score);
  return key === 'open' || key === 'supportive' ? 'support' : key === 'balanced' ? 'mixed' : 'pressure';
}
const TONE_WORD: Record<Tone, string> = { support: 'Supportive', mixed: 'Balanced', pressure: 'Under pressure' };
/** Each tone's scores, printed in the chart legend so the months read without colour. Month scores carry one decimal. */
const TONE_RANGE: Record<Tone, string> = { support: '6.5+', mixed: '3.5 to 6.4', pressure: 'under 3.5' };

const TIME_HELP = 'A birth time is read on the birthplace’s clock, so it needs the place too.';
const TIME_NEEDS_PLACE = 'Add the birthplace to use the birth time, or clear the time.';
const TIME_INCOMPLETE = 'Enter the full birth time, or clear the time.';

interface Result {
  reading: YearReading;
  /** The Sun sign, null when an untimed birth day starts and ends in different signs (then `candidates` names both). */
  sign: { name: string; slug: string } | null;
  candidates: string[];
  /** The tint: the sign of the chart the score was read from. */
  hue: string;
  from: string;
  to: string;
  confidence: string;
  timeKnown: boolean;
  /** Without a birth time: the lowest and highest score across the birth day. Null with a birth time. */
  range: ScoreRange | null;
  /** Set when a repeated DST-fold birth time was read at its earlier occurrence. */
  clockLimit: string | null;
}

export default function YearScoreCalculator() {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // A birth time is used only when complete and with a birthplace (its zone); otherwise submit is refused and the note
  // under the time says why. The form is noValidate (for the site's own date sentences), so an incomplete time, which
  // leaves the field's value empty, is caught here from the field's own validity rather than by the browser.
  const [timeNote, setTimeNote] = useState('');
  const timeRef = useRef<HTMLInputElement>(null);
  // Today's date as the date field's latest, set after hydration so the built page never carries the build day.
  const [maxDate, setMaxDate] = useState<string | undefined>(undefined);
  useEffect(() => { setMaxDate(new Date().toISOString().slice(0, 10)); }, []);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const generation = useRef(0);
  useEffect(() => () => { generation.current += 1; }, []);

  function invalidate() { generation.current++; setBusy(false); setResult(null); setError(''); setTimeNote(''); }

  async function compute(event: Event) {
    event.preventDefault();
    if (!date || busy) return;
    const run = ++generation.current;
    setBusy(true);
    setError('');
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/u.test(date) || date < '1800-01-01') { setError('Enter a birth date from 1800 on.'); return; }
      const refusal = birthDateRefusal(date);
      if (refusal) { setError(birthDateRefusalText(refusal)); return; }
      if (showDetail && timeRef.current && !timeRef.current.validity.valid) { setTimeNote(TIME_INCOMPLETE); return; }
      if (showDetail && time && !city) { setTimeNote(TIME_NEEDS_PLACE); return; }
      const placed = showDetail && city;
      const [scorer] = await Promise.all([loadScorer(), placed ? prepareLocalTime(date, city.tz) : null]);
      if (run !== generation.current) return;
      const timeKnown = !!(placed && time);
      const { utc, clockLimit } = await resolveYearScoreBirth(
        date,
        timeKnown ? time : null,
        placed ? city.tz : null,
        { prepareLocalTime, resolveLocalToUtc },
        placed ? city.lon : undefined,
      );
      if (run !== generation.current) return;
      // Without a birth time, the birth day's two ends: local midnight to 23:59 with a place, every clock's version of the date without.
      let local: [Date, Date] | null | undefined;
      if (!timeKnown && placed) {
        try {
          local = [resolveLocalToUtc(date, '00:00', city.tz, { longitude: city.lon }).utc, resolveLocalToUtc(date, '23:59', city.tz, { longitude: city.lon }).utc];
        } catch {
          local = null;
        }
      }
      const day = timeKnown ? undefined : birthDayEnds(date, utc, local);
      const { year, sunLon, range } = scorer.scoreBirth(utc, timeKnown, new Date(`${today}T00:00:00Z`), day);
      // The Sun sign is the birth day's only when both ends of the day agree: the birthplace clock's 00:00 and 23:59
      // (midday plus and minus 12 hours if either does not resolve), or every clock's version of the date.
      const ends: [Date, Date] = timeKnown ? [utc, utc] : placed ? day! : birthDayEnvelope(date);
      const settled = settledSunSign(ends, scorer.sunLonAt);
      const guard = underAge(date, today, 18) ? softenMinor : (text: string) => text;
      setResult({
        reading: yearReading(year, guard),
        sign: settled.sign === null ? null : { name: SIGNS[settled.sign].name, slug: SIGNS[settled.sign].slug },
        candidates: settled.candidates.map((index) => SIGNS[index].name),
        hue: signForLongitude(sunLon).hue,
        from: year.from,
        to: year.to,
        confidence: confidenceLabel(timeKnown && !!placed),
        timeKnown,
        range,
        clockLimit,
      });
      requestAnimationFrame(() => headingRef.current?.focus());
    } catch (err) {
      if (run !== generation.current) return;
      setError(
        err instanceof SkippedBirthTimeError ? SKIPPED_BIRTH_TIME
          : err instanceof SkippedBirthDateError ? SKIPPED_BIRTH_DATE
            : 'The score could not be calculated. Check the date and try again.',
      );
      console.error(err);
    } finally {
      if (run === generation.current) setBusy(false);
    }
  }

  return (
    <div class="calc" data-year-score-calculator>
      <form class="calc__form shell" onSubmit={compute} aria-busy={busy} noValidate>
        <div class="core calc__core">
          <div class="calc__fields">
            <div class="field">
              <label class="field__label" for="ys-date">Birth date</label>
              <input ref={keepEarlyEntry} id="ys-date" class="field__input" type="date" required min="1800-01-01" max={maxDate} value={date}
                onFocus={() => { void loadScorer(); }}
                onInput={(e) => { invalidate(); setDate((e.target as HTMLInputElement).value); }} />
              <p class="field__help">A date alone gives a first reading. A birth time and place settle it and add the Moon.</p>
            </div>
            {/* One grid for all three fields. Until the time and place are asked for, their place holds the way to add them. */}
            {!showDetail ? (
              <div class="field ys__detail">
                <span class="field__label">Birth time and place <span class="field__optional">optional</span></span>
                <button class="ys__more" type="button" onClick={() => { invalidate(); setShowDetail(true); }}><span aria-hidden="true">+</span>Add birth time and place</button>
              </div>
            ) : (
              <>
              <div class="field">
                <label class="field__label" for="ys-time">Birth time</label>
                <input id="ys-time" ref={timeRef} class="field__input" type="time" value={time} aria-invalid={!!timeNote || undefined} aria-describedby={timeNote ? 'ys-time-note' : 'ys-time-help'}
                  onInput={(e) => { invalidate(); setTime((e.target as HTMLInputElement).value); }} />
                {/* The help, the note and a hidden copy of the longer note share one cell, so the note taking the help's place moves nothing. */}
                <p class="field__help ys__time-note">
                  <span class="ys__time-note-space" aria-hidden="true">{TIME_NEEDS_PLACE}</span>
                  <span id="ys-time-help" class={timeNote ? 'ys__time-note-space' : undefined} aria-hidden={timeNote ? 'true' : undefined}>{TIME_HELP}</span>
                  <span id="ys-time-note" role="alert">{timeNote}</span>
                </p>
              </div>
              <div class="field">
                <label class="field__label" for="ys-place">Birthplace</label>
                <PlaceSearch id="ys-place" selected={city} onSelect={(value) => { invalidate(); setCity(value); }} locale="en" />
              </div>
              </>
            )}
          </div>
          <button class="btn btn--primary calc__submit" type="submit" disabled={!date || busy}>
            <span>{busy ? 'Calculating' : 'Score my year'}</span>
            <span class="orb" aria-hidden="true">↗</span>
          </button>
          <p class="calc__privacy">Calculated on your device. Your birth details are not sent or saved.</p>
          <p class="calc__guide">Need a hand? <a href="/ask/#guide" target="_blank" rel="noopener noreferrer">Ask Guide</a></p>
          {error && <p class="calc__error" role="alert" lang={birthDateRefusalLang(error)}>{error}</p>}
        </div>
      </form>

      {busy && !result && <div class="ys__pending" aria-hidden="true" />}
      {result && !error && !timeNote && (
        <div class="calc__result ys" style={`--sign:${result.hue}`}>
          <div class="ys__score shell tinted" style={`--sign:${result.hue}`}>
            <div class="core tinted ys__score-core">
              <h2 class="ys__heading" tabIndex={-1} ref={headingRef}>
                <span class="sr-only">Your Year Ahead Score: </span><span class="ys__number">{result.reading.score.toFixed(1)}</span><span class="ys__outof" aria-hidden="true">/10</span><span class="sr-only"> out of 10</span>
              </h2>
              <p class="ys__tier">{result.reading.tier.label}</p>
              {rangeWorthShowing(result.range) && (
                <p class="ys__range">Untimed samples without the Moon scored {result.range.low.toFixed(1)} to {result.range.high.toFixed(1)}. Adding your birth time and place includes the Moon and can place your score outside that range.</p>
              )}
              <p class="ys__summary">{result.reading.tier.summary}</p>
              {result.sign
                ? <p class="ys__meta">{result.sign.name} Sun · {dayName(result.from)} to {dayName(result.to)} · {result.confidence}</p>
                : <>
                  <p class="ys__meta" data-ys-sun-unsettled>Your Sun is in {result.candidates[0]} or {result.candidates[1]}: a birth time settles it.</p>
                  <p class="ys__meta">{dayName(result.from)} to {dayName(result.to)} · {result.confidence}</p>
                </>}
              <small class="field__help">{READING_CONFIDENCE_NOTE}</small>
            </div>
          </div>

          <div class="ys__chart">
            <ol class="ys__months" aria-label="Score by month">
              {result.reading.months.map((month, index) => {
                const tone = monthTone(month.score);
                return (
                  <li key={month.month} class="ys__month" data-tone={tone} title={`${month.name}: ${month.score.toFixed(1)}, ${TONE_WORD[tone].toLowerCase()}`}>
                    {/* A full 10 is printed without its decimal, so the widest value still fits a phone's narrow column. */}
                    <span class="ys__value" aria-hidden="true">{month.score >= 9.95 ? '10' : month.score.toFixed(1)}</span>
                    <span class="ys__bar" style={`--s:${month.score}`} aria-hidden="true" />
                    {/* The strip can hold the same month twice, a year apart, so the year shows under the first month and each January. */}
                    <span class="ys__month-label" aria-hidden="true">{shortMonth(month.month)}<span class="ys__month-year">{index === 0 || month.month.endsWith('-01') ? `’${month.month.slice(2, 4)}` : '\u00a0'}</span></span>
                    <span class="sr-only">{month.name}: {month.score.toFixed(1)} out of 10, {TONE_WORD[tone].toLowerCase()}</span>
                  </li>
                );
              })}
            </ol>
            <p class="ys__legend">
              {(['support', 'mixed', 'pressure'] as const).map((tone) => <span key={tone} data-tone={tone}><span class="ys__dot" aria-hidden="true" />{`${TONE_WORD[tone]} (${TONE_RANGE[tone]})`}</span>)}
            </p>
          </div>

          <div class="ys__picks">
            {result.reading.best && <div class="tile"><h3>Best month</h3><p>{result.reading.best.line}</p></div>}
            {result.reading.hardest && <div class="tile"><h3>Hardest month</h3><p>{result.reading.hardest.line}</p></div>}
          </div>

          {result.reading.drivers.length > 0 && (
            <div class="ys__drivers">
              <h3>What moves the number</h3>
              <ul>
                {result.reading.drivers.map((driver) => (
                  <li key={driver.title} data-tone={driver.tone}>
                    <span class="ys__dot" aria-hidden="true" />
                    <div>
                      <p class="ys__driver"><strong>{driver.title}</strong> <span class="ys__tone">{driver.tone}, {Math.round(driver.share * 100)}% of the year</span></p>
                      <p>{driver.line}</p>
                      {/* Two halves that each stay whole, so a narrow screen breaks the line between them and never inside a date. */}
                      <p class="ys__when"><span>In orb {dayName(driver.inOrbFrom)} to {dayName(driver.inOrbTo)},</span> <span>closest {dayName(driver.peak)}</span></p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {/* Offered only after a score, so only for a birth date that passed the under-13 check above. */}
          {REMINDER_OFFERED && <BirthdayReminderOffer month={Number(date.slice(5, 7))} day={Number(date.slice(8, 10))} />}
          {!result.timeKnown && <p class="field__help">{untimedScoreNote(result.range)}</p>}
          {result.clockLimit && <p class="field__help">{result.clockLimit}</p>}
          <div class="calc__actions">
            {(() => {
              // The link carries the Sun sign and the score only: never the birth date, time or place. No settled sign, no link.
              const share = result.sign ? yearScoreShareUrl(location.origin, { sun: result.sign.slug, score: result.reading.score }) : null;
              return share ? <a class="btn btn--primary" href={share}><span>Share your score</span><span class="orb" aria-hidden="true">↗</span></a> : null;
            })()}
            <a class="btn btn--ghost" href="/transits/"><span>See every transit to your chart</span><span class="orb" aria-hidden="true">↗</span></a>
          </div>
        </div>
      )}
    </div>
  );
}
