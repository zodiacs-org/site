import { useState } from 'preact/hooks';
import type { TodayContact } from '../../lib/today/contacts';
import type { PersonalSkyWeather, SkyWeatherDay } from '../../lib/today/sky-weather';
import { dailyFocus, scenes, sceneUrl } from './focus';
import StoryShare from '../StoryShare';

interface Props {
  days: ReturnType<typeof dailyFocus>[];
  sun?: string;
  notice?: string;
  weather?: PersonalSkyWeather | null;
  saveCalendar?: (day: SkyWeatherDay) => boolean;
  receipt: (contact: TodayContact) => string;
}

function label(date: string, options: Intl.DateTimeFormatOptions) {
  return new Date(date + 'T12:00:00Z').toLocaleDateString('en-US', {
    ...options,
    timeZone: 'UTC',
  });
}

export default function FocusDeck({ days, sun, receipt, notice, weather, saveCalendar }: Props) {
  const [index, select] = useState(0);
  const [message, announce] = useState('');
  const { date, contact, contacts, status, before, title, line, why } = days[index];
  const aspect = contact ? [contact.transiting, contact.type, contact.natal].join(' ') : 'Quiet day';
  const art = scenes[contact?.transiting as keyof typeof scenes] ?? scenes.sky;
  const forecast = weather?.days.find((d) => d.date === date);
  const next = days[index + 1];
  const choose = (i: number) => {
    select(i);
    announce('');
  };
  return (
    <section class="focus-deck" aria-label="Your daily reading">
      <div class="focus-hero">
        {Object.values(scenes).map((name) => (
          <span
            key={name}
            aria-hidden="true"
            class="focus-scene"
            data-visible={name === art ? '' : undefined}
            style={{ backgroundImage: 'url(' + sceneUrl(name) + ')' }}
          />
        ))}
        <div class="focus-date">
          <div>
            <span>{days.length === 5 ? 'Five-day outlook' : 'Your chart'}</span>
            <time dateTime={date}>{label(date, { month: 'short', day: 'numeric' })}</time>
          </div>
          <StoryShare
            key={date}
            story={{
              date,
              sun,
              page: Math.floor(Date.parse(date) / 86400000) % 3,
              aspect,
              title,
              line,
            }}
          />
        </div>
      </div>
      {days.length > 1 && (
        <div class="focus-days" role="group" aria-label="Choose a day">
          {days.map((d, i) => (
            <button
              type="button"
              key={d.date}
              aria-pressed={i === index}
              onClick={() => choose(i)}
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
        </div>
      )}
      <div class="focus-reading">
        <div aria-live="polite" aria-atomic="true">
          <p class="focus-aspect">
            {status}
            {contact && <> · {aspect}</>}
          </p>
          <h2>{title}</h2>
          <p class="focus-note">{line}</p>
        </div>
        {notice && <p class="focus-notice">{notice}</p>}
        <details class="focus-why" key={date}>
          <summary>{contact ? 'Why this?' : 'What was checked'}</summary>
          <p>{why}</p>
          {contact && (
            <p>
              {receipt(contact)} Measured at noon UTC on {label(date, { month: 'long', day: 'numeric' })}.
            </p>
          )}
          {before && (
            <p>At the previous noon check this alignment was {before.orb.toFixed(2)}° from exact.</p>
          )}
          {contacts.length > 1 && (
            <>
              <p>Other close alignments at noon UTC</p>
              <ul>
                {contacts
                  .filter((c) => c !== contact)
                  .map((c) => (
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
                    saveCalendar({
                      ...forecast,
                      lead: contact ?? null,
                      headline: title,
                      level: contact ? 'active' : 'quiet',
                    })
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
        {days.length > 1 && (
          <button type="button" class="focus-next" onClick={() => choose(next ? index + 1 : 0)}>
            <span>
              {next
                ? label(next.date, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'short',
                  })
                : 'Back to the first day'}
              <strong>{(next ?? days[0]).title}</strong>
            </span>
            <span aria-hidden="true">{next ? '→' : '←'}</span>
          </button>
        )}
      </div>
    </section>
  );
}
