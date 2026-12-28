/**
 * Today in three cards (phone, a remembered Sun sign; owner-approved
 * 2026-12-10). The day's three passages for the sign, one card each, then an
 * ending card: one ring for each local day of the current Moon, filled for
 * the days this browser read to the end, and the next event in the sky on
 * the reader's own clock.
 *
 * Below the cards, the twelve signs are one dial to turn with a thumb
 * (ZOD-468): the sign that comes to rest under the index is the one whose
 * cards show. A card or a sign that comes to rest on another gives one light
 * tick on a phone that can (`settleTick`). The first card can say what
 * differs from the edition before (ZOD-473, src/lib/today/what-changed.ts).
 *
 * Plain JavaScript with no imports, so the page can inline this file as its
 * own small module script (src/pages/today/index.astro) and the server render
 * and the tests import the same functions. Nothing here is sent anywhere: the
 * days read stay in this browser's `zodiacs.today.v1` record, as dates only,
 * and the comparison reads that record without writing to it.
 */

/** The browser record the days read are kept in, beside the visit count. */
export const TODAY_RECORD_KEY = 'zodiacs.today.v1';

/** At most one lunation of local dates is kept (a lunation spans 29 or 30). */
export const READ_DAYS_MAX = 31;

/** One ring slot per day of the longest lunation, so the row never changes width. */
export const RING_SLOTS = 30;

const DAY_MS = 86_400_000;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/u;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/**
 * A passage as its first sentence and the rest. The first sentence ends at
 * the first full stop, question or exclamation mark (and any closing quote
 * or bracket) that is followed by a space and a capital, a digit or an
 * opening quote. Nothing is dropped or added: `lead`, one space and `rest`
 * give back the passage with its outer whitespace trimmed.
 * @param {string} text
 * @returns {{ lead: string, rest: string }}
 */
export function leadAndRest(text) {
  const clean = String(text ?? '').trim();
  const match = /^([\s\S]+?[.!?][’”"')\]]*)\s+(?=[\p{Lu}\p{N}“‘"'(])/u.exec(clean);
  if (!match) return { lead: clean, rest: '' };
  return { lead: match[1], rest: clean.slice(match[0].length) };
}

const dayFormats = new Map();

/**
 * The calendar date of an instant in a time zone, as YYYY-MM-DD.
 * `timeZone` undefined means the reader's own.
 * @param {string | number | Date} instant
 * @param {string} [timeZone]
 */
export function localDayKey(instant, timeZone) {
  const key = timeZone ?? '';
  let format = dayFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hourCycle: 'h23',
    });
    dayFormats.set(key, format);
  }
  const parts = format.formatToParts(new Date(instant));
  const part = (type) => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year').padStart(4, '0')}-${part('month')}-${part('day')}`;
}

/** @param {string} day */
function dayNumber(day) {
  return Math.round(Date.parse(`${day}T00:00:00Z`) / DAY_MS);
}

/** The date `count` days after `day` (both YYYY-MM-DD). @param {string} day @param {number} count */
export function addDays(day, count) {
  return new Date((dayNumber(day) + count) * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (YYYY-MM-DD). @param {string} from @param {string} to */
export function daysBetween(from, to) {
  return dayNumber(to) - dayNumber(from);
}

/** "Dec 9", from YYYY-MM-DD. @param {string} day */
export function shortDayLabel(day) {
  return `${MONTHS[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;
}

/** "Thursday", from YYYY-MM-DD. @param {string} day */
export function weekdayOf(day) {
  return WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()];
}

/**
 * The lunation a local date falls in: from the new Moon whose local date is
 * on or before it to the next new Moon, with the full Moon between them.
 * `null` when the list does not reach that far.
 * @param {string} day YYYY-MM-DD in `timeZone`
 * @param {{ newMoons: string[], fullMoons: string[] }} moons ISO instants, in order
 * @param {string} [timeZone]
 * @returns {{ newMoon: string, full: string, nextNew: string } | null}
 */
export function lunationFor(day, { newMoons, fullMoons }, timeZone) {
  for (let index = 0; index + 1 < newMoons.length; index += 1) {
    const start = localDayKey(newMoons[index], timeZone);
    const end = localDayKey(newMoons[index + 1], timeZone);
    if (start <= day && day < end) {
      const full = fullMoons.find((at) => at > newMoons[index] && at < newMoons[index + 1]);
      if (!full) return null;
      return { newMoon: newMoons[index], full, nextNew: newMoons[index + 1] };
    }
  }
  return null;
}

/**
 * One ring for each local date from the new Moon's date up to the day before
 * the next new Moon's date (29 or 30 rings), the full Moon's ring, and the
 * three dates under the row.
 * @param {{ newMoon: string, full: string, nextNew: string }} lunation
 * @param {string} [timeZone]
 */
export function lunationRings(lunation, timeZone) {
  const first = localDayKey(lunation.newMoon, timeZone);
  const next = localDayKey(lunation.nextNew, timeZone);
  const fullDay = localDayKey(lunation.full, timeZone);
  const count = Math.max(0, Math.min(RING_SLOTS, daysBetween(first, next)));
  return {
    first,
    next,
    days: Array.from({ length: count }, (_, index) => addDays(first, index)),
    fullIndex: daysBetween(first, fullDay),
    labels: {
      newMoon: `New Moon, ${shortDayLabel(first)}`,
      full: `Full, ${shortDayLabel(fullDay)}`,
      next: shortDayLabel(next),
    },
  };
}

/**
 * The valid dates in a stored record's list of days read, sorted and once
 * each. Anything else (the older visit-count shape, a broken value) has none.
 * @param {unknown} record
 * @returns {string[]}
 */
export function readDaysOf(record) {
  const list = record && typeof record === 'object' ? /** @type {{ readLocalDays?: unknown }} */ (record).readLocalDays : null;
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((day) => typeof day === 'string' && DAY_KEY.test(day) && Number.isFinite(Date.parse(`${day}T00:00:00Z`))))]
    .sort()
    .slice(-READ_DAYS_MAX);
}

/**
 * The record with `day` added to its days read and every day before
 * `keepFrom` (the current lunation's first local date) left out. The visit
 * count and anything else the record holds stay as they are; a record that
 * is not an object starts again with only this day.
 * @param {unknown} record
 * @param {string} day YYYY-MM-DD, the reader's local date
 * @param {string} [keepFrom] YYYY-MM-DD
 * @returns {Record<string, unknown>}
 */
export function withReadDay(record, day, keepFrom) {
  const base = record && typeof record === 'object' && !Array.isArray(record)
    ? { .../** @type {Record<string, unknown>} */ (record) }
    : { version: 1 };
  const days = [...new Set([...readDaysOf(record), day])]
    .filter((entry) => !keepFrom || entry >= keepFrom)
    .sort()
    .slice(-READ_DAYS_MAX);
  return { ...base, readLocalDays: days };
}

/**
 * The line under the rings.
 * @param {number} count days read in this lunation
 */
export function readCountSentence(count) {
  const lead = count > 0
    ? `${count} ${count === 1 ? 'day' : 'days'} read this Moon.`
    : 'Each day you read fills a ring.';
  return `${lead} A missed day stays an empty ring. Nothing resets.`;
}

const clockFormats = new Map();

/** @param {string} at @param {string} [timeZone] */
function clockOf(at, timeZone) {
  const key = timeZone ?? '';
  let format = clockFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    clockFormats.set(key, format);
  }
  return format.format(new Date(at));
}

/** "Saturday, December 12" @param {string} day */
function longDayLabel(day) {
  return `${weekdayOf(day)}, ${MONTHS_LONG[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8, 10))}`;
}

/**
 * When an event happens, in UTC, for the page as it is served: "on Saturday,
 * December 12, at 22:18 UTC".
 * @param {string} at
 */
export function utcWhen(at) {
  return `on ${longDayLabel(at.slice(0, 10))}, at ${clockOf(at, 'UTC')} UTC`;
}

/**
 * When an event happens on the reader's clock, counted from their own date:
 * "at 22:18, your time", "tomorrow at 22:18, your time", "on Saturday at
 * 22:18, your time", or a week or more ahead "on Saturday, December 19, at
 * 22:18, your time". Never the word "today", which the dated edition rewrites.
 * @param {string} at
 * @param {number} now
 * @param {string} [timeZone]
 */
export function localWhen(at, now, timeZone) {
  const day = localDayKey(at, timeZone);
  const ahead = daysBetween(localDayKey(now, timeZone), day);
  const clock = clockOf(at, timeZone);
  if (ahead === 0) return `at ${clock}, your time`;
  if (ahead === 1) return `tomorrow at ${clock}, your time`;
  if (ahead > 1 && ahead < 7) return `on ${weekdayOf(day)} at ${clock}, your time`;
  return `on ${longDayLabel(day)}, at ${clock}, your time`;
}

/**
 * The first event after `now`, as one sentence on the reader's clock.
 * @param {{ at: string, text: string }[]} events in time order
 * @param {number} now
 * @param {string} [timeZone]
 */
export function nextSkySentence(events, now, timeZone) {
  const next = events.find((event) => Date.parse(event.at) > now);
  return next ? `${next.text} ${localWhen(next.at, now, timeZone)}.` : null;
}

/**
 * The longest sentence the next-event line can come to hold, for the room
 * the page keeps under it: each event in UTC, and in the longest form a
 * reader's clock can give it ("on Wednesday, September 30, at 23:59, your
 * time"). Null when there is no event.
 * @param {{ at: string, text: string }[]} events
 */
export function nextSkyRoom(events) {
  let room = '';
  for (const event of events) {
    for (const sentence of [`${event.text} ${utcWhen(event.at)}.`, `${event.text} on Wednesday, September 30, at 23:59, your time.`]) {
      if (sentence.length > room.length) room = sentence;
    }
  }
  return room || null;
}

/** How long the tick lasts, in milliseconds: one click, not a buzz. */
export const SETTLE_TICK_MS = 8;

/**
 * The stop nearest a scroll position, by index; -1 when there is none.
 * @param {number[]} offsets the scroll position each stop rests at
 * @param {number} position
 */
export function nearestIndex(offsets, position) {
  let best = -1;
  let gap = Infinity;
  offsets.forEach((offset, index) => {
    const distance = Math.abs(offset - position);
    if (distance < gap) {
      gap = distance;
      best = index;
    }
  });
  return best;
}

/**
 * One light tick as a card or a sign comes to rest: Android's vibration,
 * where the browser has it. Never with reduced motion asked for, never when
 * that preference cannot be read, and never before the reader has tapped the
 * page (Chrome refuses it until then, with a console warning). An iPhone has
 * no such call, so nothing happens there. Returns whether a tick was asked
 * for and accepted.
 * @param {Window} win
 */
export function settleTick(win) {
  try {
    const nav = win.navigator;
    if (!nav || typeof nav.vibrate !== 'function') return false;
    if (typeof win.matchMedia !== 'function' || win.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (nav.userActivation && !nav.userActivation.hasBeenActive) return false;
    return nav.vibrate(SETTLE_TICK_MS) === true;
  } catch {
    return false;
  }
}

/**
 * Calls `settled` each time `el` comes to rest after scrolling: on the
 * browser's own `scrollend`, or without it once no scroll event has come for
 * a moment and no finger is on the row. Scrolling stays the row's own;
 * every listener is passive.
 * @param {HTMLElement} el
 * @param {Window} win
 * @param {() => void} settled
 */
export function onSettle(el, win, settled) {
  if ('onscrollend' in win) {
    el.addEventListener('scrollend', () => settled());
    return;
  }
  let timer = 0;
  let touching = false;
  const rest = () => {
    timer = 0;
    if (!touching) settled();
  };
  const wait = () => {
    win.clearTimeout(timer);
    timer = win.setTimeout(rest, 140);
  };
  el.addEventListener('scroll', wait, { passive: true });
  el.addEventListener('touchstart', () => { touching = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach((type) => {
    el.addEventListener(type, () => {
      touching = false;
      wait();
    }, { passive: true });
  });
}

/**
 * The twelve signs as a dial (phone, a remembered sign; the page's stylesheet
 * says when, with `--today-dial`). The row scrolls by itself and snaps each
 * sign to the middle; this only reads where it came to rest. A turn by hand
 * (a finger, a wheel) that rests on another sign asks the brief for that
 * sign's cards with a `today-dial` event, and holds the dial where the thumb
 * is while the cards above change height. A tap or Enter picks as it always
 * did and brings the sign to the middle; the arrow keys, Home and End move
 * along the dial; scrolling that came from the keyboard or from this script
 * never picks a sign.
 * @param {Document} doc
 * @param {Window & typeof globalThis} win
 * @param {Element} cards the cards' wrapper
 * @param {() => boolean} reduced
 */
function bootSignDial(doc, win, cards, reduced) {
  const dial = /** @type {HTMLElement | null} */ (doc.querySelector('.today-sign-picker__grid'));
  if (!dial) return;
  const isDial = () => win.getComputedStyle(dial).getPropertyValue('--today-dial').trim() === '1';
  const stops = () => /** @type {HTMLElement[]} */ ([...dial.querySelectorAll('.today-sign')]);
  const stopOf = (/** @type {EventTarget | null} */ target) => /** @type {HTMLElement | null} */ (
    /** @type {Element | null} */ (target)?.closest?.('.today-sign') ?? null
  );
  const restOf = (/** @type {HTMLElement} */ stop) => stop.offsetLeft - dial.offsetLeft - (dial.clientWidth - stop.offsetWidth) / 2;
  const turnTo = (/** @type {HTMLElement} */ stop, smooth = true) => {
    dial.scrollTo({ left: restOf(stop), behavior: smooth && !reduced() ? 'smooth' : 'auto' });
  };
  const rows = () => /** @type {HTMLElement[]} */ ([...cards.querySelectorAll('.today-cards__row')]);
  const shownRow = () => rows().find((row) => row.offsetParent !== null) ?? null;

  // The remembered sign starts in the middle, before the brief hydrates.
  const remembered = doc.documentElement.getAttribute('data-today-sun-sign');
  const first = remembered ? /** @type {HTMLElement | null} */ (dial.querySelector(`.today-sign[href="#today-sun-sign-${remembered}"]`)) : null;
  if (first && isDial()) dial.scrollLeft = restOf(first);

  // Only a turn that a hand began can pick a sign. A second flick can land
  // before the first turn is reported at rest, so a finger that is down when
  // the dial settles has already begun the next turn.
  let armed = false;
  let held = false;
  ['pointerdown', 'touchstart', 'wheel'].forEach((type) => {
    dial.addEventListener(type, () => { armed = true; }, { passive: true });
  });
  ['touchstart', 'touchend', 'touchcancel'].forEach((type) => {
    dial.addEventListener(type, (event) => {
      held = /** @type {TouchEvent} */ (event).touches.length > 0;
    }, { passive: true });
  });

  /** Where the dial and the cards stood just before a turn changed the sign. */
  let hold = /** @type {{ top: number, height: number } | null} */ (null);

  onSettle(dial, win, () => {
    if (!armed || !isDial()) return;
    armed = held;
    const all = stops();
    const stop = all[nearestIndex(all.map(restOf), dial.scrollLeft)];
    if (!stop || stop.getAttribute('aria-current') === 'true') return;
    hold = { top: dial.getBoundingClientRect().top, height: shownRow()?.getBoundingClientRect().height ?? 0 };
    dial.dispatchEvent(new win.CustomEvent('today-dial', {
      bubbles: true,
      detail: (stop.getAttribute('href') ?? '').replace('#today-sun-sign-', ''),
    }));
    win.requestAnimationFrame(() => { hold = null; });
    settleTick(win);
  });

  // The turned-to sign's cards may be shorter or taller than the last. A
  // shorter row keeps the last one's height and a taller one is met by
  // scrolling the page the same distance, so the dial stays under the thumb
  // and nothing on screen jumps. The brief renders in a microtask and this
  // runs right after it, before the next paint.
  const brief = dial.closest('.today-fallback');
  if (brief && 'MutationObserver' in win) {
    new win.MutationObserver(() => {
      const was = hold;
      hold = null;
      if (!was) return;
      const row = shownRow();
      if (row && row.getBoundingClientRect().height < was.height) row.style.minHeight = `${was.height}px`;
      const moved = dial.getBoundingClientRect().top - was.top;
      if (Math.abs(moved) >= 1) win.scrollBy({ top: moved, behavior: 'instant' });
    }).observe(brief, { attributes: true, attributeFilter: ['data-today-picked'] });
  }

  dial.addEventListener('click', (event) => {
    const stop = stopOf(event.target);
    if (!stop || !isDial()) return;
    armed = false;
    hold = null;
    rows().forEach((row) => { row.style.minHeight = ''; });
    turnTo(stop);
  });

  const steps = new Map([['ArrowRight', 1], ['ArrowLeft', -1], ['Home', -12], ['End', 12]]);
  dial.addEventListener('keydown', (event) => {
    const step = steps.get(event.key);
    const stop = stopOf(event.target);
    if (!step || !stop || event.altKey || event.ctrlKey || event.metaKey || !isDial()) return;
    const all = stops();
    const next = all[Math.min(all.length - 1, Math.max(0, all.indexOf(stop) + step))];
    event.preventDefault();
    if (next && next !== stop) next.focus({ preventScroll: true });
  });
  dial.addEventListener('focusin', (event) => {
    const stop = stopOf(event.target);
    if (!stop || !isDial()) return;
    let byKeyboard = true;
    try { byKeyboard = stop.matches(':focus-visible'); } catch { /* An older browser: bring it to the middle. */ }
    if (!byKeyboard) return;
    // A hand may have touched the dial without turning it (a vertical swipe
    // or wheel scrolls the page, so no turn settles to clear it). The turn
    // the keyboard starts here must never pick a sign.
    armed = false;
    turnTo(stop);
  });
}

/**
 * The browser side: Next and Done, the rings, the count and the next event
 * on the reader's clock. Runs once, after the page is parsed, and once more
 * for each time the brief builds the section again. Every text it
 * writes has its room kept in the server's markup (the count and the next
 * event each over a hidden copy of the longest they can be, the rings and
 * dates in boxes that only colour and transforms change), so nothing on
 * screen moves.
 * @param {Document} doc
 * @param {Window & typeof globalThis} win
 */
export function bootTodayCards(doc, win) {
  const source = doc.getElementById('today-cards-data');
  const wrap = doc.querySelector('[data-today-cards]');
  if (!source || !wrap) return;
  let data;
  try {
    data = JSON.parse(source.textContent || '{}');
  } catch {
    return;
  }

  // Clearing a chart that was open for this visit only builds this section
  // again from the same markup (src/islands/today/TodayBrief.tsx), without
  // the listeners the first one was given here. The new one starts the same
  // way, so its cards and its dial answer at once.
  const brief = wrap.closest('astro-island');
  if (brief && 'MutationObserver' in win) {
    const rebuilt = new win.MutationObserver(() => {
      if (wrap.isConnected || !doc.querySelector('[data-today-cards]')) return;
      rebuilt.disconnect();
      bootTodayCards(doc, win);
    });
    rebuilt.observe(brief, { childList: true, subtree: true });
  }

  const storage = (() => {
    try { return win.localStorage; } catch { return null; }
  })();
  const readRecord = () => {
    try {
      const raw = storage?.getItem(TODAY_RECORD_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const today = localDayKey(Date.now());
  const lunation = lunationFor(today, data, undefined);
  const rings = lunation ? lunationRings(lunation) : null;
  let readDays = new Set(readDaysOf(readRecord()));

  const paint = () => {
    if (!rings) return;
    const count = rings.days.filter((day) => readDays.has(day)).length;
    wrap.querySelectorAll('.today-lunation').forEach((moon) => {
      moon.querySelectorAll('.today-lunation__rings > i').forEach((ring, index) => {
        const day = rings.days[index];
        ring.className = [
          day ? '' : 'o',
          index === rings.fullIndex ? 'f' : '',
          day && readDays.has(day) ? 'r' : '',
        ].filter(Boolean).join(' ');
      });
      const full = /** @type {HTMLElement | null} */ (moon.querySelector('.today-lunation__full'));
      if (full?.firstElementChild) {
        full.style.setProperty('--at', String(rings.fullIndex));
        full.firstElementChild.textContent = rings.labels.full;
      }
      const ends = moon.querySelectorAll('.today-lunation__ends > span');
      if (ends.length === 2) {
        ends[0].textContent = rings.labels.newMoon;
        ends[1].textContent = rings.labels.next;
      }
    });
    wrap.querySelectorAll('[data-today-read-count]').forEach((line) => {
      line.textContent = readCountSentence(count);
    });
  };

  const sentence = nextSkySentence(Array.isArray(data.events) ? data.events : [], Date.now());
  if (sentence) {
    wrap.querySelectorAll('[data-today-next-sky]').forEach((line) => { line.textContent = sentence; });
  }
  paint();

  // "Send today's card" on the ending card opens its sheet, whose script
  // (src/lib/today/send-card.js) is fetched on the first tap and not before.
  /** @type {Promise<{ openSendSheet: Function }> | null} */
  let sendSheet = null;
  const openSend = (/** @type {HTMLElement} */ button) => {
    const send = data.send;
    const sign = button.closest('[data-sign]')?.getAttribute('data-sign');
    if (!send?.src || !sign) return;
    if (!sendSheet) sendSheet = import(send.src);
    const dated = doc.documentElement.getAttribute('data-edition-state') === 'dated' ? send.label : null;
    sendSheet
      .then((module) => module.openSendSheet(doc, win, { opener: button, sign, date: send.date, dated }))
      .catch(() => { sendSheet = null; });
  };

  // Both the lead and the disclosure use the same native details state.
  // The comparison and the reason share the room of the passage's second
  // half, so opening one closes the other.
  wrap.addEventListener('toggle', (event) => {
    const panel = /** @type {HTMLDetailsElement} */ (event.target);
    if (!panel.matches?.('.card-why, .card-since')) return;
    const card = panel.closest('article');
    if (panel.open) {
      card?.querySelectorAll('.card-why[open], .card-since[open]').forEach((other) => {
        if (other !== panel) /** @type {HTMLDetailsElement} */ (other).open = false;
      });
    }
    if (panel.matches('.card-why')) card?.querySelector('[data-why-lead]')?.setAttribute('aria-expanded', String(panel.open));
  }, true);

  // "New in part 3" is for a reader who was here for the edition before:
  // this browser's own record says it last opened Today on that edition's
  // date. The record is read, never written, and the page's stylesheet shows
  // the label only while the edition is the day's own, so the same edition
  // is never called new twice and no day is called missed.
  if (typeof data.prior === 'string' && readRecord()?.lastOpenedUtcDay === data.prior) {
    wrap.setAttribute('data-today-returning', '');
  }

  // Next and Done move the row by one card. Swiping is the row's own scroll.
  const reduced = () => win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  wrap.addEventListener('click', (event) => {
    const lead = /** @type {Element} */ (event.target).closest?.('[data-why-lead]');
    if (lead) {
      const panel = /** @type {HTMLDetailsElement | null} */ (lead.closest('article')?.querySelector('.card-why'));
      if (panel) panel.open = !panel.open;
      return;
    }
    const sendButton = /** @type {Element} */ (event.target).closest?.('[data-today-send]');
    if (sendButton) {
      openSend(/** @type {HTMLElement} */ (sendButton));
      return;
    }
    const show = (/** @type {HTMLElement | null} */ next) => {
      const row = /** @type {HTMLElement | null} */ (next?.parentElement ?? null);
      if (!next || !row) return false;
      const first = /** @type {HTMLElement} */ (row.firstElementChild);
      row.scrollTo({ left: next.offsetLeft - first.offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
      next.focus({ preventScroll: true });
      return true;
    };
    // The comparison's jump goes straight to the part that changed.
    const jump = /** @type {Element} */ (event.target).closest?.('[data-today-cards-jump]');
    if (jump) {
      const part = doc.getElementById((jump.getAttribute('href') ?? '').slice(1));
      if (part?.matches('.today-cards__card') && show(part)) event.preventDefault();
      return;
    }
    const button = /** @type {Element} */ (event.target).closest?.('[data-today-cards-go]');
    if (!button) return;
    show(/** @type {HTMLElement | null} */ (button.closest('.today-cards__card')?.nextElementSibling ?? null));
  });

  // One light tick as a card comes to rest on another (settleTick).
  wrap.querySelectorAll('.today-cards__row').forEach((row) => {
    let rested = 0;
    onSettle(/** @type {HTMLElement} */ (row), win, () => {
      const first = /** @type {HTMLElement | null} */ (row.firstElementChild);
      if (!first) return;
      const now = nearestIndex(
        [...row.children].map((card) => /** @type {HTMLElement} */ (card).offsetLeft - first.offsetLeft),
        row.scrollLeft,
      );
      if (now === rested) return;
      rested = now;
      settleTick(win);
    });
  });

  bootSignDial(doc, win, wrap, reduced);

  // A day counts as read when the ending card comes into view in its row
  // (by swiping or by Done); the date is the reader's own. On phones the
  // ending card's edge shows beside the third card, and the observer reports
  // that edge as intersecting even under its threshold, so the ratio is
  // checked too.
  const record = () => {
    if (readDays.has(today)) return;
    readDays.add(today);
    try {
      const next = withReadDay(readRecord(), today, rings?.first);
      storage?.setItem(TODAY_RECORD_KEY, JSON.stringify(next));
      readDays = new Set([...readDaysOf(next), today]);
    } catch {
      // Storage refused: this visit still shows its ring.
    }
    paint();
    // The Moons at the top of the page light too (src/components/LightMoon.astro).
    win.dispatchEvent?.(new win.Event('today-read'));
  };
  // The same moment shows the line under the row that offers the exact chart
  // (ZOD-470): its room is kept, so showing it moves nothing.
  if (!('IntersectionObserver' in win)) return;
  wrap.querySelectorAll('.today-cards__end').forEach((card) => {
    const watch = new win.IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.6)) return;
      wrap.setAttribute('data-today-cards-ended', '');
      record();
    }, { root: card.parentElement, threshold: 0.6 });
    watch.observe(card);
  });
}
