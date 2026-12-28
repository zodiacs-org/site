/**
 * Baby-shower card: the Sun's signs across the due-date window, the day it
 * changes sign, and the full and new moons in the window, with a guessing
 * game for guests. Facts only: no "most likely" sign and nothing about the
 * baby. Worked out on the device; nothing is stored. A due date can be a
 * child's birth date, so an older link's due date and names leave the address
 * bar as the page opens (the names are not read), and a due date that has
 * come, less than 13 years ago, is refused before anything is worked out
 * (src/lib/occasions/links.ts).
 */
import { signIcon } from '../lib/sign-icon';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { DueWindow } from '../lib/occasions/due-window';
import { BRAND_ICON_PATHS } from '../lib/brand-icons.mjs';
import { birthDateRefusalLang, birthDateRefusalText } from '../lib/birth-date-policy';
import { keepEarlyEntry } from '../lib/module-load';
import { dueDateRefusal, readDueLink } from '../lib/occasions/links';

const loadWindow = () => import('../lib/occasions/due-window');
const NAMES_MAX = 60;

function signName(slug: string): string {
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}

function dayMonth(isoDay: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${isoDay}T12:00:00Z`));
}

function shortDay(isoDay: string): string {
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(new Date(`${isoDay}T12:00:00Z`));
}

function utcClock(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(new Date(iso));
}

const DAY = 86_400_000;
const spanDays = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY) + 1;

export default function BabyShowerSky() {
  const [due, setDue] = useState('');
  const [names, setNames] = useState('');
  const [window_, setWindow] = useState<DueWindow | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const runIdRef = useRef(0);
  const fromLinkRef = useRef(false);

  async function compute(date: string) {
    const runId = ++runIdRef.current;
    // Refused before anything is worked out; the typed date stays in the form.
    const refusal = dueDateRefusal(date);
    if (refusal) {
      setBusy(false);
      setWindow(null);
      setError(birthDateRefusalText(refusal));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const { dueWindow } = await loadWindow();
      const result = dueWindow(date);
      if (runId !== runIdRef.current) return;
      setWindow(result);
    } catch (cause) {
      if (runId !== runIdRef.current) return;
      setWindow(null);
      setError(cause instanceof RangeError ? cause.message : 'The sky could not be worked out for that date. Please try again.');
    } finally {
      if (runId === runIdRef.current) setBusy(false);
    }
  }

  useEffect(() => {
    // The due date and names do not stay in the address bar: the link is scrubbed on load and on history navigation.
    const LINK_STATE_KEY = 'zodiacsDueLink';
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
      setWindow(null);
      setError('');
      setNames('');
      setDue('');
    }
    function applyLink(fromPopstate = false) {
      const linked = readDueLink(window.location);
      if (linked.replaceWith !== null) history.replaceState(history.state, '', linked.replaceWith);
      if (linked.invalid) {
        clearLinkState();
        setError('That link did not carry a valid due date.');
        return;
      }
      if (!linked.due) {
        if (fromPopstate && fromLinkRef.current && window.location.hash === '' && !isLinkedEntry()) clearLinkState();
        return;
      }
      setNames('');
      const refusal = dueDateRefusal(linked.due);
      if (refusal) {
        clearLinkState();
        setError(birthDateRefusalText(refusal));
        return;
      }
      markLinkedEntry();
      fromLinkRef.current = true;
      setWindow(null);
      setDue(linked.due);
      void compute(linked.due);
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

  const total = window_ ? spanDays(window_.from, window_.to) : 1;
  const dueOffset = window_ ? (spanDays(window_.from, window_.due) - 0.5) / total : 0;

  return (
    <div class="calc occasion">
      <form class="calc__form shell" onSubmit={(event) => { event.preventDefault(); fromLinkRef.current = false; void compute(due); }} aria-busy={busy}>
        <div class="core calc__core">
          <div class="calc__fields">
            <div class="field">
              <label class="field__label" for="bs-due">Due date</label>
              <input ref={keepEarlyEntry} id="bs-due" class="field__input" type="date" required min="1800-01-01" max="2199-12-31" value={due}
                onInput={(event) => setDue((event.target as HTMLInputElement).value)} />
            </div>
            <div class="field">
              <label class="field__label" for="bs-names">Whose shower <span class="field__optional">optional</span></label>
              <input ref={keepEarlyEntry} id="bs-names" class="field__input" type="text" maxLength={NAMES_MAX} value={names} placeholder="Sam & Alex"
                onInput={(event) => setNames((event.target as HTMLInputElement).value)} />
            </div>
          </div>
          <button class="btn btn--primary calc__submit" type="submit" disabled={!due || busy}>
            {busy ? 'Working out the sky…' : 'Make the shower card'}
          </button>
          <p class="calc__privacy">Worked out on your device. Nothing you enter is stored.</p>
          {error && <p class="calc__error" role="alert" lang={birthDateRefusalLang(error)}>{error}</p>}
        </div>
      </form>

      {window_ && (
        <div class="calc__result">
          <div class="occasion-card" tabIndex={-1}>
            <p class="kicker occasion-card__kicker">{names.trim() ? `For ${names.trim()}’s baby shower` : 'For the baby shower'}</p>
            <h2 class="occasion-card__title">The sky around your due date</h2>
            <p class="occasion-card__sub">Due {dayMonth(window_.due)} · window {dayMonth(window_.from)} to {dayMonth(window_.to)}</p>
            <div class="due-bar" role="img" aria-label={window_.sunSpans.map((span) => `${signName(span.sign)} from ${dayMonth(span.from)} to ${dayMonth(span.to)}`).join('; ')}>
              {window_.sunSpans.map((span, index) => (
                <div class={index > 0 ? 'due-bar__span due-bar__span--end' : 'due-bar__span'} key={span.sign} style={`flex:${spanDays(span.from, span.to)};background:var(--sign-${span.sign})`}>
                  <img src={signIcon(128, span.sign)} width={40} height={40} alt="" />
                  <span>{signName(span.sign)}</span>
                </div>
              ))}
              <i class="due-bar__due" style={`left:${(dueOffset * 100).toFixed(2)}%`} />
            </div>
            <div class="due-bar__scale">
              <span>{shortDay(window_.from)}</span>
              <span style={`left:${(dueOffset * 100).toFixed(2)}%`} class="due-bar__marker">▲ due {shortDay(window_.due)}</span>
              <span class="due-bar__end">{shortDay(window_.to)}</span>
            </div>
            <dl class="occasion-card__rows">
              {window_.sunSpans.length === 1 && (
                <div><dt>Born any day in the window</dt><dd>{signName(window_.sunSpans[0]!.sign)} Sun</dd></div>
              )}
              {window_.sunSpans.length > 1 && window_.sunSpans.map((span, index) => (
                <div key={span.sign}>
                  <dt>{index === 0
                    ? `Born before ${dayMonth(window_.sunSpans[1]!.enters!.slice(0, 10))}, ${utcClock(window_.sunSpans[1]!.enters!)} UTC`
                    : `Born from ${dayMonth(span.enters!.slice(0, 10))}, ${utcClock(span.enters!)} UTC`}</dt>
                  <dd>{signName(span.sign)} Sun</dd>
                </div>
              ))}
              {window_.sunSpans.slice(1).map((span) => (
                <div key={`change-${span.sign}`}>
                  <dt>On {dayMonth(span.enters!.slice(0, 10))} the Sun changes sign</dt>
                  <dd>{utcClock(span.enters!)} UTC</dd>
                </div>
              ))}
              {window_.lunations.map((lunation) => (
                <div key={lunation.at}>
                  <dt>{lunation.kind === 'full' ? 'Full moon' : 'New moon'} in the window</dt>
                  <dd>{shortDay(lunation.at.slice(0, 10))}</dd>
                </div>
              ))}
            </dl>
            <p class="occasion-card__note">Guests: pick a day on the line. When the baby arrives, the sky fills in the answer.</p>
            <p class="occasion-card__foot"><span>zodiacs.org/occasions/baby-shower</span><span class="occasion-card__brand"><img src={BRAND_ICON_PATHS.favicon} width={24} height={24} alt="" />Zodiacs.org</span></p>
          </div>
          <div class="calc__actions occasion__actions">
            <button type="button" class="btn" onClick={() => window.print()}>Print the card</button>
            <a class="btn" href="/baby-zodiac/">The Moon’s signs across the due week</a>
          </div>
        </div>
      )}
    </div>
  );
}
