/**
 * Today in three cards (phone, a remembered Sun sign; owner-approved
 * 2026-12-10). The day's three passages for the sign, one card each, then an
 * ending card: one ring for each local day of the current Moon, filled for
 * the days this browser read to the end, and the next event in the sky on
 * the reader's own clock.
 *
 * Plain JavaScript with no imports, so the page can inline this file as its
 * own small module script (src/pages/today/index.astro) and the server render
 * and the tests import the same functions. Nothing here is sent anywhere: the
 * days read stay in this browser's `zodiacs.today.v1` record, as dates only.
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

/**
 * The browser side: Next and Done, the rings, the count and the next event
 * on the reader's clock. Runs once, after the page is parsed. Every text it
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
  wrap.addEventListener('toggle', (event) => {
    const panel = /** @type {HTMLDetailsElement} */ (event.target);
    if (!panel.matches?.('.card-why')) return;
    panel.closest('article')?.querySelector('[data-why-lead]')?.setAttribute('aria-expanded', String(panel.open));
  }, true);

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
    const button = /** @type {Element} */ (event.target).closest?.('[data-today-cards-go]');
    if (!button) return;
    const card = button.closest('.today-cards__card');
    const next = /** @type {HTMLElement | null} */ (card?.nextElementSibling ?? null);
    const row = /** @type {HTMLElement | null} */ (card?.parentElement ?? null);
    if (!next || !row) return;
    const first = /** @type {HTMLElement} */ (row.firstElementChild);
    row.scrollTo({ left: next.offsetLeft - first.offsetLeft, behavior: reduced() ? 'auto' : 'smooth' });
    next.focus({ preventScroll: true });
  });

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
