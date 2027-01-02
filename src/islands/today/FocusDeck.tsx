import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { rankTodayContacts, type TodayNatalPoint, type TodaySkyBody, type TodayContact } from '../../lib/today/contacts';
import type { PersonalSkyWeather, SkyWeatherDay } from '../../lib/today/sky-weather';
import { aspects, dailyFocus, timingFor, scenes, sceneUrl, solarTint } from './focus';
import StoryShare from '../StoryShare';
import { chartPlacements } from '../../components/PlacementList';
import type { CardSign } from '../portrait';
import { MANNERS, PLACES, YOUNG_PLACES } from '../../lib/chart-words/copy';
import { birthDateUnder18 } from '../../lib/birth-date-policy';
import { DIAL_TOPICS } from '../../lib/horoscope-dial';
import { todayConfidence } from '../../lib/today/confidence';
import { SIGNS } from '../../lib/signs';
import { chartMarks, placeOf, signIndex } from '../../lib/today/moon-ring';

export function sharePlacements(chart: Parameters<typeof chartPlacements>[0]): CardSign[] {
  if (!chart.birth || !chart.summary?.bodies) return [];
  return chartPlacements(chart).map(({ label, name, slug }) => ({ label, name, slug }));
}

type SkySample = { date: string; bodies: TodaySkyBody[] };

export function buildOutlook(natal: TodayNatalPoint[], upcoming: SkySample[], prior: SkySample[], orb: number) {
  const sample = ({ date, bodies }: SkySample) => ({ date, contacts: rankTodayContacts(natal, bodies, orb) });
  const days = upcoming.map(sample);
  const history = prior.map(sample);
  return {
    contacts: days[0].contacts.slice(0, 3),
    outlook: days.map(day => {
      const focus = dailyFocus(day, history.at(-1), history.slice(0, -1));
      history.push(day);
      return { ...focus, timing: timingFor(focus.contact, days) };
    }),
  };
}

/** What the day's sentence needs from a chart: where its places start, and whether its reader is under 18. */
export function chartPlaces(birthDate: string | undefined, natal: readonly TodayNatalPoint[]) {
  const rising = natal.find(({ body }) => body === 'Ascendant');
  return { rising: rising ? signIndex(rising.lon) : null, young: birthDate ? birthDateUnder18(birthDate) : false };
}

/** Under 18 two places are read as school and other people, as the chart reader does. */
const YOUNG_TOPICS: Readonly<Record<number, string>> = { 7: 'other people', 8: 'trust', 10: 'school and goals' };

/** A day of the row under the Moon (src/components/TodayMoon.astro). */
interface MoonDay {
  date: string;
  /** Where the Moon stands at noon UTC, or at the moment it is new or full. */
  lon: number;
  /** That moment, on the two days that have one, and what the Moon is then. */
  exact: { at: string; name: string } | null;
  /** The day's event, when it has one besides the Moon's own way through the signs. */
  event: string | null;
}

/** The page's one row of days turns the reading too: the days it has, and the one it stands on. */
function pageDays(): MoonDay[] {
  const opening = document.querySelector<HTMLElement>('[data-today-moon]');
  const lons = opening?.querySelector<SVGElement>('[data-moon-ring]')?.dataset.lons?.split(' ').map(Number) ?? [];
  const words = JSON.parse(opening?.querySelector('[data-moon-days]')?.textContent ?? '[]') as string[][];
  return [...opening?.querySelectorAll<HTMLElement>('[role="tab"]') ?? []].map((tab, index) => ({
    date: tab.dataset.date!,
    lon: lons[index] % 360,
    exact: words[index][6] ? { at: words[index][6], name: words[index][1] } : null,
    // A new or full Moon's day is titled by its sign, which the reading names itself.
    event: !tab.classList.contains('is-marked') ? null : words[index][3].startsWith('Moon in ') ? words[index][1] : words[index][3],
  }));
}
const pageDate = () => document.querySelector<HTMLElement>('[data-today-moon] [aria-selected="true"]')?.dataset.date;

interface Props {
  days: (ReturnType<typeof dailyFocus> & { timing: ReturnType<typeof timingFor> })[];
  chartName?: string;
  natal: TodayNatalPoint[];
  places: ReturnType<typeof chartPlaces>;
  placements: CardSign[];
  notice?: string;
  weather?: PersonalSkyWeather | null;
  saveCalendar?: (day: SkyWeatherDay) => boolean;
}

function label(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  });
}

function receipt(c: TodayContact) {
  const orb = c.orb > 0 && c.orb < 0.0005 ? 'under 0.0005' : c.orb.toFixed(3);
  const motion = (retrograde: boolean) => (retrograde ? ' (retrograde)' : '');
  return `${c.transiting}${motion(c.transitingRetrograde)} ${aspects[c.type][0]} your ${c.natal}${motion(c.natalRetrograde)} · ${orb}° from exact`;
}

const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth', 'eleventh', 'twelfth'];

export default function FocusDeck({ days, chartName, natal, places, placements, notice, weather, saveCalendar }: Props) {
  const moons = useMemo(pageDays, []);
  const [date, turnTo] = useState(() => pageDate() ?? days[0].date);
  const [message, announce] = useState('');
  const whyRef = useRef<HTMLDetailsElement>(null);

  // The row of days under the Moon turns this reading, and a tap on the lit sign asks for its reason.
  useEffect(() => {
    const turn = () => {
      turnTo(pageDate() ?? days[0].date);
      announce('');
    };
    const why = () => {
      const details = whyRef.current;
      if (!details) return;
      details.open = true;
      details.querySelector('summary')?.focus({ preventScroll: true });
      details.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    turn();
    window.addEventListener('zodiacs:today-day', turn);
    window.addEventListener('zodiacs:today-why', why);
    return () => {
      window.removeEventListener('zodiacs:today-day', turn);
      window.removeEventListener('zodiacs:today-why', why);
    };
  }, [days]);

  // The ring round the Moon becomes the reader's own: turned to their rising sign, with their chart's symbols in it.
  useEffect(() => {
    const ring = document.querySelector<SVGElement>('[data-moon-ring]');
    const marks = ring?.querySelector('[data-ring-marks]');
    if (!ring || !marks) return;
    if (places.rising !== null) ring.style.setProperty('--today-turn', `${places.rising * 30}deg`);
    marks.innerHTML = chartMarks(natal, places.rising !== null);
    return () => {
      ring.style.removeProperty('--today-turn');
      marks.innerHTML = '';
    };
  }, [natal, places.rising]);

  const focus = days.find((day) => day.date === date);
  const contact = focus?.contact;
  const contacts = focus?.contacts ?? [];
  const timing = focus?.timing;
  const subject = contact?.transiting;
  const art = focus ? scenes[subject as keyof typeof scenes] ?? scenes.sky : scenes.Moon;
  const others = contacts.filter(
    (c) =>
      c !== contact &&
      !(c.transiting === subject && contact?.natal.endsWith(' Node') && c.natal.endsWith(' Node')),
  );
  const forecast = weather?.days.find((d) => d.date === date);

  const moon = moons.find((day) => day.date === date);
  const sign = moon && Number.isFinite(moon.lon) ? signIndex(moon.lon) : null;
  const place = sign !== null && places.rising !== null ? placeOf(sign, places.rising) : null;
  const rawManner = sign === null ? '' : MANNERS[sign];
  // In "A fair day", "fair" reads as so-so; "balanced" keeps Libra's meaning without the misfire.
  const manner = rawManner === 'fair' ? 'balanced' : rawManner;
  const about = place === null ? '' : (places.young && YOUNG_PLACES[place]) || PLACES[place - 1];
  const topic = place === null ? '' : (places.young && YOUNG_TOPICS[place]) || DIAL_TOPICS[place];
  const was = date === days[0].date ? 'is' : date < days[0].date ? 'was' : 'will be';
  const long = { month: 'long', day: 'numeric' } as const;
  // A chart saved under its birth date is not called by it here.
  const called = chartName && chartName !== 'My chart' && !/\d{6}|\d+[./-]\d+[./-]\d+|\b(?:1[6-9]|20)\d\d\b/u.test(chartName) ? chartName : null;
  // The question is written for the edition's day and the four after it. A later day says when its own comes.
  const opensOn = new Date(Date.parse(`${date}T12:00:00Z`) - (days.length - 1) * 86_400_000).toISOString().slice(0, 10);

  return (
    <section class="focus-deck" aria-label="Your daily reading">
      <div class="focus-hero">
        {Object.values(scenes).map((name) => (
          <span
            key={name}
            aria-hidden="true"
            class="focus-scene"
            data-visible={name === art ? '' : undefined}
            style={name === scenes.Sun ? { backgroundColor: solarTint } : undefined}
          >
            <img alt="" loading="lazy" src={sceneUrl(name)} />
          </span>
        ))}
        <div class="focus-date">
          {called
            ? <h3 title={called}>For {called}</h3>
            : <span>Your chart</span>}
          <time dateTime={date}>{label(date, { month: 'short', day: 'numeric' })}</time>
        </div>
      </div>
      <div class="focus-reading">
        <div aria-live="polite" aria-atomic="true">
          {moon?.event && <p class="focus-event">{moon.event}</p>}
          {sign === null ? (
            <h2>{focus?.title}</h2>
          ) : (
            <>
              <h2 style={`--sign:${SIGNS[sign].hue}`}>
                {/^[aeiou]/u.test(manner) ? 'An' : 'A'} <em>{manner}</em> day{about && <> for <i>{about}</i></>}.
              </h2>
              <p class="focus-aspect">
                The Moon {was} in {SIGNS[sign].name}{topic && `, the part of your chart about ${topic}`}.
              </p>
            </>
          )}
          <p class="focus-note">
            {focus ? focus.line : date > days[0].date ? `Your question for this day opens on ${label(opensOn, long)}.` : ''}
          </p>
        </div>
        {notice && <p class="focus-notice">{notice}</p>}
        <div class="focus-actions">
          <details class="focus-why" ref={whyRef}>
            <summary>Why this?</summary>
            {moon && sign !== null && (
              <p>
                {moon.exact ? `At ${moon.exact.at.slice(11, 16)} UTC on ${label(date, long)}, the moment of the ${moon.exact.name.toLowerCase()},` : `At noon UTC on ${label(date, long)}`} the Moon {was} at {Math.floor(moon.lon % 30)}° {SIGNS[sign].name}, the sign that is lit in the ring.{' '}
                {place !== null && places.rising !== null
                  ? `Your rising sign is ${SIGNS[places.rising].name}, so ${SIGNS[sign].name} is the ${ORDINALS[place]} place in your chart, counted by whole signs. Astrology links it to ${topic === 'you' ? 'you, and how you come across' : topic}.`
                  : 'Without a birth time a chart has no places, so this day has a mood and no part of life.'}{' '}
                Astrology has long linked {SIGNS[sign].name} with {/^[aeiou]/u.test(manner) ? 'an' : 'a'} {manner} way of doing things.
              </p>
            )}
            {focus && (
              <p>The question has its own reason. {focus.reason} {focus.why} The question is an interpretation.</p>
            )}
            {focus && contact && (
              <>
                <p>
                  {receipt(contact)} at noon UTC on {label(date, long)}.
                </p>
                {timing && (
                  <p>
                    Within 3° of exact at noon UTC: {timing.label === 'All five days' ? 'all five days from today' : timing.label}.{' '}
                    {subject === 'Moon'
                      ? 'The Moon moves quickly and may be outside that range just hours later.'
                      : 'These checks don’t give an exact start or end time.'}
                  </p>
                )}
              </>
            )}
            {others.length > 0 && (
              <>
                <p>
                  {others.length === 1 ? 'Another close alignment' : 'Other close alignments'} at noon UTC
                </p>
                <ul>
                  {others.map((c) => (
                    <li key={c.transiting + c.type + c.natal}>{receipt(c)}</li>
                  ))}
                </ul>
              </>
            )}
            <p class="focus-from">
              Read against {called ? `the chart you saved as ${called}` : 'your chart'}. Reading confidence {todayConfidence(places.rising !== null).value}%. {todayConfidence(places.rising !== null).note}
            </p>
            {forecast && saveCalendar && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    announce(
                      saveCalendar(forecast)
                        ? 'Open the downloaded calendar file to add this reminder.'
                        : 'Could not download a calendar file.',
                    )
                  }
                >
                  Add this day to my calendar
                </button>
                <span role="status">{message}</span>
              </>
            )}
          </details>
          {focus && <StoryShare key={date} story={{ date, placements, line: focus.takeaway, approximate: Boolean(notice) }} />}
        </div>
      </div>
    </section>
  );
}

// The calculation receipt belongs to the same chart-only download as the outlook.
export function MethodDetails({ contacts, nearest, contactReceipt, visit, livingChartEnabled }: {
  contacts: TodayContact[];
  nearest: TodayContact | null;
  contactReceipt: (contact: TodayContact) => string;
  visit: boolean;
  livingChartEnabled: boolean;
}) {
  return (
    <details class="today-method-details">
      <summary>How this was calculated</summary>
      <div class="today-method-details__body">
        <p>
          We compare your {visit ? 'birth chart' : livingChartEnabled ? 'selected self chart' : 'latest saved chart'} with the day’s precomputed
          planet positions. Active contacts are major aspects within 3° of exact. The
          positions use a noon-UTC snapshot for the date shown.
        </p>
        {contacts.length > 0 ? (
          <ul>
            {contacts.map((contact) => (
              <li key={`${contact.transiting}-${contact.type}-${contact.natal}`}>
                {contactReceipt(contact)}
              </li>
            ))}
          </ul>
        ) : nearest ? (
          <p>Nearest contact: {contactReceipt(nearest)}</p>
        ) : null}
      </div>
    </details>
  );
}
