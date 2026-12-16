import { useState } from 'preact/hooks';
import {
  buildSkyWeatherIcs,
  skyWeatherIcsFilename,
  type PersonalSkyWeather,
  type SkyWeatherDay,
} from '../../lib/today/sky-weather';

// TodayBrief loads this module with the saved-chart comparison, so neither the
// strip nor its arithmetic is in the page's first script.
export { buildPersonalSkyWeather } from '../../lib/today/sky-weather';

const PANEL_ID = 'today-weather-panel';
const tabId = (index: number) => `today-weather-tab-${index}`;

/** "Today" while the edition is current; the guard on the page shows the weekday once it is not. */
function EditionDay({ day, today, dated }: { day: SkyWeatherDay; today: string; dated: string }) {
  if (!day.isEditionDay) return <>{dated}</>;
  return <><span data-edition-current-only>{today}</span><span data-edition-dated-only>{dated}</span></>;
}

/** Saves the day's calendar file through a local blob link: no request leaves the page. */
export function saveCalendarFile(day: SkyWeatherDay): boolean {
  try {
    const href = URL.createObjectURL(new Blob([buildSkyWeatherIcs(day)], { type: 'text/calendar;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = href;
    link.download = skyWeatherIcsFilename(day);
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    // Some browsers read the blob after click() returns; free it once the save has started.
    window.setTimeout(() => URL.revokeObjectURL(href), 30_000);
    return true;
  } catch {
    return false;
  }
}

export function TodayWeather({ weather }: { weather: PersonalSkyWeather }) {
  const { days, peakDay } = weather;
  const [selected, setSelected] = useState(0);
  const [savedDate, setSavedDate] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const index = Math.min(selected, days.length - 1);
  const day = days[index];
  const first = days[0];
  const last = days[days.length - 1];
  const saved = savedDate === day.date;

  const choose = (next: number) => {
    setSelected(next);
    setStatus('');
  };
  // Tabs: arrows move and select, wrapping; Home and End jump to the ends.
  const onKeyDown = (event: KeyboardEvent) => {
    const keys: Record<string, number> = {
      ArrowRight: (index + 1) % days.length,
      ArrowLeft: (index - 1 + days.length) % days.length,
      Home: 0,
      End: days.length - 1,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    choose(next);
    (event.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')[next]?.focus();
  };
  const save = () => {
    if (saveCalendarFile(day)) {
      setSavedDate(day.date);
      setStatus(`Calendar file for ${day.longDate} downloaded. Open it to add the reminder.`);
    } else {
      setStatus('This browser could not save the calendar file.');
    }
  };

  return (
    <section class="today-weather" aria-labelledby="today-weather-title" data-today-weather>
      <div class="today-weather__head">
        <div class="today-weather__heading">
          <h4 class="today-weather__title" id="today-weather-title">Five-day outlook</h4>
          <p class="today-weather__range">
            {first.shortDate} to {last.shortDate}
            <span class="today-weather__peak">
              {' · '}
              {peakDay
                ? <>Peak <EditionDay day={peakDay} today="today" dated={`on ${peakDay.weekdayLong}`} /></>
                : days.some((entry) => entry.lead) ? 'No peak' : 'All quiet'}
            </span>
          </p>
        </div>
        <button
          type="button"
          class="today-weather__ics"
          aria-label={saved ? `Saved: reminder for ${day.longDate}` : `Remind me on ${day.longDate}`}
          data-today-weather-ics
          onClick={save}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
            {saved
              ? <path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" />
              : <>
                  <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" stroke="currentColor" stroke-width="1.5" />
                  <path d="M8 3.2V6.6M16 3.2V6.6M3.5 9.8h17M12 13v4.2M9.9 15.1h4.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
                </>}
          </svg>
          <span>{saved ? 'Saved' : 'Remind me'}</span>
        </button>
      </div>

      <div class="today-weather__days" role="tablist" aria-label="Five days for your chart" onKeyDown={onKeyDown}>
        {days.map((entry, position) => (
          <button
            key={entry.date}
            type="button"
            role="tab"
            id={tabId(position)}
            class={`today-weather__day today-weather__day--${entry.level}`}
            aria-selected={position === index ? 'true' : 'false'}
            aria-controls={PANEL_ID}
            tabIndex={position === index ? 0 : -1}
            data-weather-day={entry.date}
            data-weather-level={entry.level}
            onClick={() => choose(position)}
          >
            <span class="today-weather__wk"><EditionDay day={entry} today="Today" dated={entry.weekday} /></span>
            <span class="today-weather__dn">{entry.dayOfMonth}</span>
            <span class="today-weather__meter" aria-hidden="true"><i /><i /><i /></span>
            <span class="today-weather__lvl">{entry.label}</span>
          </button>
        ))}
      </div>

      <div class="today-weather__panel" role="tabpanel" id={PANEL_ID} aria-labelledby={tabId(index)} tabIndex={0}>
        <p class="today-weather__when">
          <strong><EditionDay day={day} today="Today" dated={day.weekday} />, {day.shortDate}</strong>
          {` · ${day.label}`}
        </p>
        <p class="today-weather__line">{day.headline}</p>
        <details class="today-weather__details" key={day.date}>
          <summary>See the calculation</summary>
          <p class="today-weather__receipt">At noon UTC · {day.receipt}</p>
        </details>
      </div>
      <p class="sr-only" role="status">{status}</p>
    </section>
  );
}
