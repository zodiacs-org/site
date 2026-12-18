import { useState } from 'preact/hooks';
import { rankTodayContacts, type TodayNatalPoint, type TodaySkyBody, type TodayContact } from '../../lib/today/contacts';
import type { PersonalSkyWeather, SkyWeatherDay } from '../../lib/today/sky-weather';
import { aspects, dailyFocus, timingFor, scenes, sceneUrl, solarTint } from './focus';
import StoryShare from '../StoryShare';
import { chartPlacements } from '../../components/PlacementList';
import type { CardSign } from '../portrait';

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

interface Props {
  days: (ReturnType<typeof dailyFocus> & { timing: ReturnType<typeof timingFor> })[];
  chartName?: string;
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

export default function FocusDeck({ days, chartName, placements, notice, weather, saveCalendar }: Props) {
  const [index, select] = useState(0);
  const [message, announce] = useState('');
  const [instant, setInstant] = useState(false);
  const { date, contact, contacts, title, line, why, reason, takeaway, timing } = days[index];
  const subject = contact?.transiting;
  const art = scenes[subject as keyof typeof scenes] ?? scenes.sky;
  const others = contacts.filter(
    (c) =>
      c !== contact &&
      !(c.transiting === subject && contact?.natal.endsWith(' Node') && c.natal.endsWith(' Node')),
  );
  const forecast = weather?.days.find((d) => d.date === date);
  const choose = (i: number, keyboard: boolean) => {
    if (index === i) return;
    setInstant(keyboard);
    select(i);
    announce('');
  };
  return (
    <section class="focus-deck" data-instant={instant || undefined} aria-label="Your daily reading">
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
          <div>
            {chartName && chartName !== 'My chart'
              ? <h3 title={chartName}>For {chartName}</h3>
              : <span>{days.length === 5 ? 'Five-day outlook' : 'Your chart'}</span>}
            <time dateTime={date}>{label(date, { month: 'short', day: 'numeric' })}</time>
          </div>
          <span class="focus-caption">{art === scenes.sky ? 'Star nursery' : subject}</span>
        </div>
      </div>
      {days.length > 1 && (
        <div class="focus-days" role="group" aria-label="Choose a day" style={{ '--count': days.length }}>
          {days.map((d, i) => (
            <button
              type="button"
              key={d.date}
              aria-pressed={i === index}
              onClick={(e) => choose(i, e.detail === 0)}
              onKeyDown={(e) => {
                const target = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: days.length - 1 }[e.key];
                if (target === undefined) return;
                e.preventDefault();
                const n = (target + days.length) % days.length;
                e.currentTarget.parentElement?.querySelectorAll('button')[n].focus({ preventScroll: true });
                choose(n, true);
              }}
              aria-label={label(d.date, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            >
              {i === 0 ? (
                <>
                  <span data-edition-current-only>Today</span>
                  <span data-edition-dated-only>{label(d.date, { weekday: 'short' })}</span>
                </>
              ) : (
                <span>{label(d.date, { weekday: 'short' })}</span>
              )}
              <b>{Number(d.date.slice(-2))}</b>
            </button>
          ))}
          {timing?.ranges.map(({ start, end }, i) => (
            <span
              class="focus-range"
              key={i}
              aria-hidden="true"
              style={{ transform: `translateX(${start * 100}%) scaleX(${end - start + 0.9})` }}
            />
          ))}
        </div>
      )}
      <div class="focus-reading">
        <div aria-live="polite" aria-atomic="true">
          {timing && (
            <p class="focus-duration">
              {timing.label} <span>in this outlook</span>
            </p>
          )}
          <p class="focus-aspect">{reason}</p>
          <h2>{title}</h2>
          <p class="focus-note">{line}</p>
        </div>
        {notice && <p class="focus-notice">{notice}</p>}
        <div class="focus-actions">
          <details class="focus-why">
            <summary>Why this?</summary>
            <p>{why} The question is an interpretation.</p>
            {contact && (
              <>
                <p>
                  {receipt(contact)} at noon UTC on {label(date, { month: 'long', day: 'numeric' })}.
                </p>
                {timing && (
                  <p>
                    The line marks dates in this outlook when the noon UTC check falls within 3° of exact.{' '}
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
          <StoryShare key={date} story={{ date, placements, line: takeaway, approximate: Boolean(notice) }} />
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

export function ContactReading({ contacts, transitLine, chartSunSign, editionLabel, editionSunSignLines, visit, livingChartEnabled }: {
  contacts: TodayContact[];
  transitLine: typeof import('../../lib/transits')['transitLine'];
  chartSunSign: { slug: string; hue: string; name: string } | null;
  editionLabel: string;
  editionSunSignLines: Record<string, string>;
  visit: boolean;
  livingChartEnabled: boolean;
}) {
  return (
    <div class="today-reading__body">
      {contacts.length > 0 ? (
        <ol class="today-lines">
          {contacts.map((contact, index) => (
            <li key={`${contact.transiting}-${contact.type}-${contact.natal}`}>
              {livingChartEnabled && (
                <span class="today-lines__rank">
                  {index === 0 ? 'Strongest contact · closest to exact' : 'Also active'}
                </span>
              )}
              <p class="today-lines__sentence">
                {transitLine(contact.transiting, contact.type, contact.natal)}
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <div class="today-quiet" data-today-quiet>
          <p>
            The {editionLabel} edition looks quieter against your chart. There is less pressure to act on
            anything immediately.
          </p>
          {chartSunSign ? (
            <section class="today-quiet__baseline" style={`--sign:${chartSunSign.hue}`}>
              <p class="kicker">{chartSunSign.name} Sun-sign baseline</p>
              <p>{editionSunSignLines[chartSunSign.slug]}</p>
              <a href={`/horoscopes/${chartSunSign.slug}/`}>
                Read the full {chartSunSign.name} horoscope <span aria-hidden="true">→</span>
              </a>
            </section>
          ) : (
            <div class="today-quiet__baseline">
              <strong>What was checked</strong>
              <p>No major contact falls within 3° of the valid points in this {visit ? '' : 'saved '}chart.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
