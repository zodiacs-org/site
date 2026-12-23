/**
 * The script behind every event page's countdown (EventCountdown.astro and
 * EclipseHero.astro). It fills the boxes under each `data-countdown` element
 * from its `data-moments`, on the reader's own clock. Nothing is fetched or
 * sent, and the boxes are sized in advance, so nothing moves.
 */
import {
  countdownHeadline, countdownParts, lastMoment, localMomentLabel, nextMoment, pad2, sinceLabel,
  type CountdownMoment,
} from './countdown';

function start(root: HTMLElement): void {
  let moments: CountdownMoment[] = [];
  try {
    moments = JSON.parse(root.dataset.moments ?? '[]') as CountdownMoment[];
  } catch {
    return;
  }
  if (moments.length === 0) return;
  const section = root.closest('[data-event-countdown]');
  const label = root.querySelector<HTMLElement>('[data-countdown-label]');
  const unitsBox = root.querySelector<HTMLElement>('[data-countdown-units]');
  const past = root.querySelector<HTMLElement>('[data-countdown-past]');
  const spoken = root.querySelector<HTMLElement>('[data-countdown-spoken]');
  const local = root.querySelector<HTMLTimeElement>('[data-countdown-local]');
  const zone = root.querySelector<HTMLElement>('[data-countdown-zone]');
  // The big countdown (EclipseHero.astro) has one large number, which turns to hours on the last day.
  const headline = root.querySelector<HTMLElement>('[data-headline]');
  const headlineUnit = root.querySelector<HTMLElement>('[data-headline-unit]');
  const rest = [...root.querySelectorAll<HTMLElement>('[data-rest]')];
  const cells = {
    days: root.querySelector<HTMLElement>('[data-unit="days"]'),
    hours: root.querySelector<HTMLElement>('[data-unit="hours"]'),
    minutes: root.querySelector<HTMLElement>('[data-unit="minutes"]'),
    seconds: root.querySelector<HTMLElement>('[data-unit="seconds"]'),
  };

  // Each listed moment in the reader's own zone, once.
  section?.querySelectorAll<HTMLTimeElement>('[data-countdown-time]').forEach((node) => {
    try { node.textContent = localMomentLabel(node.dateTime).replace(/ \([^)]*\)$/, ''); } catch { /* keep UTC */ }
  });

  // The moment on the reader's clock. The big countdown gives the zone a line of its own, so a long
  // zone name never adds one.
  let shownAt = '';
  const showLocal = (at: string) => {
    if (!local || shownAt === at) return;
    shownAt = at;
    local.dateTime = at;
    try {
      const text = localMomentLabel(at);
      const [, time, place] = /^(.*) \(([^)]*)\)$/u.exec(text) ?? [];
      if (zone && time) {
        local.textContent = time;
        zone.textContent = `Your time, ${place}`;
      } else local.textContent = text;
    } catch { /* keep UTC */ }
  };
  let spokenMinute = -1;
  let timer = 0;
  const tick = () => {
    const now = Date.now();
    const target = nextMoment(moments, now);
    if (!target) {
      const last = lastMoment(moments, now) ?? moments[moments.length - 1];
      if (label) label.textContent = last.label;
      if (unitsBox) unitsBox.style.visibility = 'hidden';
      if (past) {
        past.hidden = false;
        past.textContent = `This happened ${sinceLabel(Date.parse(last.at), now)}.`;
      }
      if (spoken) spoken.textContent = past?.textContent ?? '';
      showLocal(last.at);
      window.clearInterval(timer);
      return;
    }
    const parts = countdownParts(Date.parse(target.at), now);
    if (label) label.textContent = target.label;
    if (cells.days) cells.days.textContent = String(parts.days);
    if (headline && headlineUnit) {
      const big = countdownHeadline(parts);
      headline.textContent = String(big.value);
      headlineUnit.textContent = big.unit;
      for (const node of rest) node.hidden = !(big.rest as readonly string[]).includes(node.dataset.rest ?? '');
    }
    if (cells.hours) cells.hours.textContent = pad2(parts.hours);
    if (cells.minutes) cells.minutes.textContent = pad2(parts.minutes);
    if (cells.seconds) cells.seconds.textContent = pad2(parts.seconds);
    showLocal(target.at);
    // A screen reader hears the time left when it reads the box, not every second.
    const minute = Math.floor(parts.totalMs / 60_000);
    if (spoken && minute !== spokenMinute) {
      spokenMinute = minute;
      spoken.textContent = `${parts.days} days, ${parts.hours} hours and ${parts.minutes} minutes to go.`;
    }
  };
  tick();
  timer = window.setInterval(tick, 1000);
}

document.querySelectorAll<HTMLElement>('[data-countdown]').forEach(start);
