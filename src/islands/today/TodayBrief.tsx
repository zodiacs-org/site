import type { ComponentChildren } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import { visitReading, forgetVisit } from '../../lib/profile/visit-chart';
import { useProfile } from '../../lib/hooks/useProfile';
import { explicitSelfChart } from '../../lib/profile/read-store';
import { SIGNS, signForLongitude } from '../../lib/signs';
import {
  newestSavedChart,
  recordTodayOpen,
  TODAY_STORAGE_KEY,
} from '../../lib/today/state';
import { dailyFocus, timingFor, scenes, sceneUrl } from './focus';
import FocusDeck from './FocusDeck';
import SunSignFallback from './SunSignFallback';
import { datedEditionText } from '../../lib/edition-freshness';
import type { SkyWeatherSamples } from '../../lib/today/sky-weather';
import { countFunnel } from '../../lib/funnel/count';

type PushOptInModule = typeof import('../PushOptIn');
type TransitsModule = typeof import('../../lib/transits') & typeof import('../../lib/today/contacts');
type WeatherModule = typeof import('./TodayWeather');
type LivingMomentCaptureModule = typeof import('../living-chart/LivingMomentCapture');
type LivingSelfChartChooserModule = typeof import('../living-chart/LivingSelfChartChooser');
type ForecastSnapshotFactory = typeof import('../../lib/living-chart/forecast-snapshot')['createLivingForecastSnapshot'];

// The edition date and the day's planetary positions arrive as island props.
// Importing daily.json here would bundle the whole edition (every sign's copy
// and receipts) into the /today/ client chunk and make its size track the
// day's text, which is what tripped the route budget in report-bundles.
interface DailyBody {
  body: string;
  lon: number;
  retrograde: boolean;
}

// The four noon-UTC snapshots after the edition's, for the five-day outlook.
interface UpcomingSkyDay {
  date: string;
  bodies: DailyBody[];
}

function dateLabel(day: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T12:00:00.000Z`));
}

function LivingReflection({
  prompt,
}: {
  prompt?: { question: string } | null;
}) {
  return (
    <aside
      class="today-useful"
      aria-label="Useful today"
      aria-hidden={!prompt}
    >
      <span class="today-useful__label">Useful today</span>
      <p class="today-useful__question">{prompt?.question}</p>
      <small>Use this symbolic reading as a prompt, not a prediction of events.</small>
    </aside>
  );
}

function LivingSelfChartPlaceholder() {
  return (
    <section class="living-self-chart living-self-chart--placeholder" aria-hidden="true">
      <div>
        <h2>Which chart is yours?</h2>
        <p>Choose your own birth chart to open a personal forecast.</p>
      </div>
      <span class="btn btn--primary"><span>Use this as my chart</span><span class="orb">→</span></span>
    </section>
  );
}

const WEB_PUSH_ENABLED = import.meta.env.PUBLIC_WEB_PUSH_ENABLED === '1';
const REFERENCE_NOTICE = 'Birth time is unknown. This comparison uses one time on your birth date; the Sun sign has not been checked across the whole birth date. Rising sign and houses are unavailable.';

interface Props {
  editionDate: string;
  bodies: DailyBody[];
  priorDays?: UpcomingSkyDay[];
  upcomingDays?: UpcomingSkyDay[];
  weatherSamples?: SkyWeatherSamples;
  sunSignReadings: Record<string, { text: string; receipt: string; house?: number }>;
  livingChartEnabled?: boolean;
  livingChartSyncEnabled?: boolean;
  generatorVersion: string;
  /**
   * The page's own words on how the notes are made, with the reading
   * confidence (Astro's `about` slot): static HTML the Sun-sign brief places
   * after its picker, so the answer leads and the reason follows.
   */
  about?: ComponentChildren;
  /** Today in three cards for each sign (Astro's `cards` slot), handed to the Sun-sign brief. */
  cards?: ComponentChildren;
}

export default function TodayBrief({
  editionDate,
  bodies,
  priorDays,
  upcomingDays,
  weatherSamples,
  sunSignReadings,
  livingChartEnabled = false,
  livingChartSyncEnabled = false,
  generatorVersion,
  about,
  cards,
}: Props) {
  const { profile, ready } = useProfile();
  const editionLabel = useMemo(() => dateLabel(editionDate), [editionDate]);
  const [streak, setStreak] = useState<number | null>(null);
  const [pushModule, setPushModule] = useState<PushOptInModule | null>(null);
  const [transitsModule, setTransitsModule] = useState<TransitsModule | null>(null);
  const [transitsFailed, setTransitsFailed] = useState(false);
  const [captureModule, setCaptureModule] = useState<LivingMomentCaptureModule | null>(null);
  const [chooserModule, setChooserModule] = useState<LivingSelfChartChooserModule | null>(null);
  const [snapshotFactory, setSnapshotFactory] = useState<ForecastSnapshotFactory | null>(null);
  const [weatherModule, setWeatherModule] = useState<WeatherModule | null>(null);

  useEffect(() => {
    let returning = false;
    try {
      returning = window.localStorage.getItem(TODAY_STORAGE_KEY) !== null;
    } catch {
      returning = false;
    }
    setStreak(recordTodayOpen(window.localStorage).count);
    if (returning && WEB_PUSH_ENABLED) {
      void import('../PushOptIn').then(setPushModule).catch(() => {});
    }
    (window as Window & {
      zodiacsAnalytics?: { track?: (name: string, properties: Record<string, never>) => void };
    }).zodiacsAnalytics?.track?.('today_view', {});
    // One anonymous funnel count (ZOD-428) only on a return 2 to 7 UTC days
    // after this browser first saved a chart; the counter decides from its own
    // dated record. With PUBLIC_FUNNEL_COUNTERS_ENABLED off this sends and loads nothing.
    countFunnel('return_today_d2_d7');
  }, []);

  const visit = ready ? visitReading()?.chart : null;
  // The button goes with the reading, so the keyboard keeps its place here.
  const clearVisit = () => {
    forgetVisit();
    document.getElementById('save-moment')?.focus({ preventScroll: true });
  };
  const chart = useMemo(
    () => {
      if (visit) return visit;
      if (!livingChartEnabled) return newestSavedChart(profile);
      return explicitSelfChart(profile.charts);
    },
    [livingChartEnabled, profile, visit],
  );
  const needsTransits = ready && chart !== null;
  const hasWeatherWindow = Boolean(upcomingDays?.length);

  useEffect(() => {
    if (!needsTransits) {
      setTransitsFailed(false);
      return;
    }
    if (transitsModule) return;
    let active = true;
    setTransitsFailed(false);
    // Start arithmetic and phrasing together only when personalization needs
    // them. Neither dependency waits for the other before its request starts.
    // No contact is read until stale saved summaries are rewritten; a refresh
    // that cannot load leaves the stored chart in use. Its modules load here,
    // not in the page's initial script.
    const refreshed = import('../../lib/profile/refresh')
      .then(({ refreshSavedChartSummaries }) => refreshSavedChartSummaries())
      .catch(() => 0);
    void Promise.all([
      import('../../lib/transits'),
      import('../../lib/today/contacts'),
      // The outlook is optional: if its chunk alone fails, the reading still resolves around its reserved box.
      hasWeatherWindow ? import('./TodayWeather').catch(() => null) : null,
      refreshed,
    ])
      .then(([transits, contacts, weather]) => {
        if (!active) return;
        setWeatherModule(weather);
        setTransitsModule({ ...transits, ...contacts });
      })
      .catch(() => {
        if (active) setTransitsFailed(true);
      });
    return () => { active = false; };
  }, [needsTransits, transitsModule]);

  const chartSunSign = useMemo(() => {
    if (chart?.birth?.timeKnown !== true) return null;
    const sun = chart?.summary?.bodies?.find((body) => (
      body?.body === 'Sun' && Number.isFinite(body.lon)
    ));
    return sun ? signForLongitude(sun.lon) : null;
  }, [chart]);
  const PushOptIn = pushModule?.default;
  const reading = useMemo(() => {
    if (!chart || !transitsModule) return null;
    try {
      const natal = transitsModule.natalPointsForChart(chart);
      const sample = (day: UpcomingSkyDay) => ({
        date: day.date,
        contacts: transitsModule.rankTodayContacts(natal, day.bodies, transitsModule.TRANSIT_ORB),
      });
      const days = [{ date: editionDate, bodies }, ...(upcomingDays ?? [])].map(sample);
      const history = (priorDays ?? []).map(sample);
      return {
        outlook: days.map(day => {
          const focus = dailyFocus(day, history.at(-1), history.slice(0, -1));
          history.push(day);
          return { ...focus, timing: timingFor(focus.contact, days) };
        }),
        contacts: days[0].contacts.slice(0, 3),
        nearest: transitsModule.nearestTodayContact(natal, bodies),
        weather: weatherModule && upcomingDays?.length
          ? weatherModule.buildPersonalSkyWeather(natal, [{ date: editionDate, bodies }, ...upcomingDays], {
            ...weatherSamples,
            maxOrb: transitsModule.TRANSIT_ORB,
            timeKnown: chart.birth?.timeKnown === true,
          })
          : null,
      };
    } catch {
      return null;
    }
  }, [bodies, chart, editionDate, transitsModule, priorDays, upcomingDays, weatherSamples, weatherModule]);
  const hasSavedChartHint = typeof document !== 'undefined'
    && document.documentElement.hasAttribute('data-today-saved-chart');
  // Why this chart is read. Rendered identically in the pre-hydration
  // placeholder and the resolved reading; the page head decides whether the
  // quick-read Sun-sign preference differs and reveals that sentence by CSS,
  // so the head's height never changes at hydration.
  const chartSourceLine = visit ? (
    <p class="today-reading__source" data-today-chart-source>
      This visit · <a href="/birth-chart/" data-visit-open>Open my chart</a>
      {' · '}<button type="button" class="textlink" onClick={clearVisit}>Clear</button>
    </p>
  ) : (
    <p class="today-reading__source" data-today-chart-source>
      {livingChartEnabled
        ? 'This is the birth chart marked as yours on this device.'
        : 'This is the birth chart you saved most recently on this device.'}
      <span class="today-reading__source-mismatch"> Your quick-read Sun sign is different from this chart’s Sun; the chart is used here.</span>
      {' '}<a href="/profile/">Change in Saved charts</a>
    </p>
  );
  const comparisonUnavailable = (needsTransits && transitsFailed)
    || (ready && chart === null && hasSavedChartHint)
    || (ready && chart !== null && transitsModule !== null && reading === null);
  const personalized = ready && chart && reading && transitsModule
    ? { chart, reading, transits: transitsModule }
    : null;

  useEffect(() => {
    if (visit || !livingChartEnabled || !ready) return;
    let live = true;
    if (chart) {
      void Promise.all([
        import('../../lib/living-chart/forecast-snapshot'),
        import('../living-chart/LivingMomentCapture'),
      ]).then(([snapshotModule, nextCaptureModule]) => {
        if (!live) return;
        setSnapshotFactory(() => snapshotModule.createLivingForecastSnapshot);
        setCaptureModule(nextCaptureModule);
      }).catch(() => {});
    } else if (profile.charts.length > 0) {
      void import('../living-chart/LivingSelfChartChooser')
        .then((nextChooserModule) => {
          if (live) setChooserModule(nextChooserModule);
        })
        .catch(() => {});
    }
    return () => { live = false; };
  }, [chart?.id, livingChartEnabled, profile.charts.length, ready]);
  const streakDisplay = streak !== null && streak > 999 ? '999+' : (streak ?? 1);
  const editionSunSignLines = useMemo(
    () => Object.fromEntries(Object.entries(sunSignReadings).map(([sign, reading]) => (
      [sign, datedEditionText(reading.text, editionDate)]
    ))),
    [editionDate, sunSignReadings],
  );
  // The twelve notes print the publication's own words. On a dated edition
  // the page's edition guard dates them as the parser adds them, as it does
  // every other line of the page, so the first paint is already final.
  const publishedSunSignLines = useMemo(
    () => Object.fromEntries(Object.entries(sunSignReadings).map(([sign, reading]) => [sign, reading.text])),
    [sunSignReadings],
  );
  const sunSignHouses = useMemo(
    () => Object.fromEntries(Object.entries(sunSignReadings).flatMap(([sign, reading]) => (
      typeof reading.house === 'number' ? [[sign, reading.house]] : []
    ))),
    [sunSignReadings],
  );
  const snapshotCapturedAt = useMemo(
    () => new Date().toISOString(),
    [chart?.id],
  );
  const livingForecast = useMemo(() => {
    if (visit || !livingChartEnabled || !chart || !reading || !transitsModule || !snapshotFactory || !captureModule) return null;
    const active = reading.contacts.length > 0;
    const lines = active
      ? reading.contacts.map((contact) => ({
          id: `contact:${contact.transiting.toLowerCase()}:${contact.type}:${contact.natal.toLowerCase()}`,
          text: captureModule.possibleContactLine(contact),
          receipt: transitsModule.contactReceipt(contact),
        }))
      : [{
          id: `quiet:${editionDate}`,
          text: `The ${editionLabel} edition looks quieter against your chart. There is less pressure to act on anything immediately.`,
          receipt: reading.nearest
            ? `Nearest checked contact · ${transitsModule.contactReceipt(reading.nearest)}`
            : 'No major contact falls within 3° of the valid points in this saved chart.',
        }];
    if (!active && chartSunSign && lines.length < 3) {
      const baseline = sunSignReadings[chartSunSign.slug];
      if (baseline) lines.push({
        id: `sun-sign:${chartSunSign.slug}:${editionDate}`,
        text: datedEditionText(baseline.text, editionDate),
        receipt: baseline.receipt,
      });
    }
    if (chart.birth?.timeKnown !== true) {
      lines[0].text = `${REFERENCE_NOTICE} ${lines[0].text}`;
    }
    return snapshotFactory({
      editionDate,
      chartId: chart.id,
      source: active ? 'personalized' : 'quiet',
      generatorVersion,
      capturedAt: snapshotCapturedAt,
      lines,
    });
  }, [captureModule, chart, chartSunSign, editionDate, editionLabel, generatorVersion, livingChartEnabled, reading, snapshotCapturedAt, snapshotFactory, sunSignReadings, transitsModule]);
  const reflectionPrompt = !visit && livingChartEnabled && personalized && captureModule
    ? captureModule.reflectionForContact(personalized.reading.contacts[0] ?? null)
    : null;
  const LivingMomentCapture = captureModule?.default;
  const LivingSelfChartChooser = chooserModule?.default;
  const TodayWeather = weatherModule?.TodayWeather;
  // The outlook keeps one fixed height from the first paint: an empty twin
  // holds its place until the comparison resolves, and stays if it cannot.
  const weatherPlaceholder = <div class="today-weather today-weather--placeholder" aria-hidden="true" />;

  return (
    <section
      id="save-moment"
      tabIndex={-1}
      class="today-card shell tinted"
      style="--sign:var(--sign-cancer)"
      data-today-state={personalized ? 'chart' : ready && !chart ? 'empty' : 'sun-sign'}
    >
      <div class="today-card__core core tinted">
        <header class="today-card__head">
          {/* The fixed two-column shell is present during SSR, so recording the
              local streak never changes header geometry after hydration. */}
          <p
            class="today-streak"
            data-ready={streak !== null ? '' : undefined}
            aria-label={streak !== null ? `${streak} day streak` : undefined}
            aria-hidden={streak === null ? 'true' : undefined}
          >
            <strong class="today-streak__count">{streakDisplay}</strong>
            <span>day streak</span>
          </p>
        </header>

        {!personalized ? (
          <>
            <div class="today-returning-chart-placeholder today-reading" aria-label="Saved-chart fallback">
              {!comparisonUnavailable && <div class="focus-pending" role="status">
                <div class="focus-art" style={{backgroundImage: 'url(' + sceneUrl(scenes.sky) + ')'}}>
                  <time dateTime={editionDate}>{editionLabel}</time>
                </div>
                <p>Reading your chart…</p>
              </div>}
              <div class="today-reading__head">
                <h3>For your {visit ? '' : 'saved '}chart</h3>
                <p class="today-reading__intro">A few themes from the {editionLabel} sky, compared with your {visit ? '' : 'saved '}birth chart.</p>
                {chartSourceLine}
              </div>
              <div class="today-reading__body today-reading__body--fallback">
                <p
                  class={`today-returning-chart-status${comparisonUnavailable ? ' is-visible' : ''}`}
                  aria-hidden={comparisonUnavailable ? undefined : 'true'}
                >
                  {chart && chart.birth?.timeKnown !== true
                    ? REFERENCE_NOTICE
                    : 'Your saved-chart comparison is temporarily unavailable. Your Sun-sign baseline is ready below.'}
                </p>
                <div class="today-returning-sun-baselines" data-nosnippet>
                  {SIGNS.map((sign) => (
                    <section
                      class="today-returning-sun-baseline"
                      data-today-chart-sun={sign.slug}
                      style={`--sign:${sign.hue}`}
                    >
                      <p class="kicker">{sign.name} Sun-sign baseline</p>
                      <p>{editionSunSignLines[sign.slug]}</p>
                      <a href={`/horoscopes/${sign.slug}/`}>
                        Read the full {sign.name} horoscope <span aria-hidden="true">→</span>
                      </a>
                    </section>
                  ))}
                  <nav class="today-returning-sign-links" aria-label="Open a Sun-sign horoscope">
                    {SIGNS.map((sign) => <a href={`/horoscopes/${sign.slug}/`}>{sign.name}</a>)}
                  </nav>
                </div>
              </div>
              {hasWeatherWindow && weatherPlaceholder}
              {livingChartEnabled && <LivingReflection />}
              {livingChartEnabled && (
                <div class="living-moment-slot" aria-hidden="true">
                  <div class="living-moment-slot__fallback">
                    <button class="btn btn--ghost living-moment-trigger">
                      <span>Save this moment</span>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-4-6 4V4.75Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /></svg>
                    </button>
                    <p class="field__help">Keep today’s reading with a short observation, then revisit it in your timeline. Saving starts on this device.</p>
                  </div>
                </div>
              )}
              <p class="today-private">
                {livingChartEnabled
                  ? livingChartSyncEnabled
                    ? 'Saved moments start on this device. Account sync is a separate choice you can make after saving.'
                    : 'Saved moments stay on this device now. Existing account sync and privacy controls remain available in Saved charts.'
                  : 'Your saved chart and this comparison stay in this browser.'}
              </p>
              <details class="today-method-details">
                <summary>How this comparison works</summary>
                <div class="today-method-details__body">
                  <p>
                    {livingChartEnabled
                      ? 'The saved-chart layer uses the chart you explicitly selected as yours. If it cannot load, the complete Sun-sign reading remains available here.'
                      : 'The saved-chart layer runs privately in this browser. If it cannot load, the complete Sun-sign reading remains available here.'}
                  </p>
                </div>
              </details>
            </div>
            {livingChartEnabled && !ready && <LivingSelfChartPlaceholder />}
            {livingChartEnabled && ready && !chart && profile.charts.length > 0 && (
              LivingSelfChartChooser
                ? <LivingSelfChartChooser charts={profile.charts} />
                : <LivingSelfChartPlaceholder />
            )}
            {!comparisonUnavailable && !(ready && profile.charts.length) && <div class="focus-guest">
              <p>Get five days of personal readings from your birth chart, with one thing to try each day.</p>
              <a class="btn btn--primary" href="/birth-chart/">Make my free chart <span aria-hidden="true">→</span></a>
              <a class="btn btn--ghost" href="/horoscopes/">Read my Sun sign</a>
              <small>Calculated in your browser. No account needed.</small>
            </div>}
            <SunSignFallback
              noChartConfirmed={ready && !chart && profile.charts.length === 0}
              selfChartUnselected={ready && !chart && profile.charts.length > 0}
              comparisonUnavailable={comparisonUnavailable}
              sunSignLines={publishedSunSignLines}
              sunSignHouses={sunSignHouses}
              editionDate={editionDate}
              about={about}
              cards={cards}
            />

          </>
        ) : (
          <div
            class={`today-reading today-reading--resolved${personalized.reading.contacts.length > 0 ? ' today-reading--active' : ' today-reading--quiet'}`}
          >
            <div class="today-reading__head">
              <h3 aria-label={`For ${personalized.chart.name || (visit || livingChartEnabled ? 'your chart' : 'your latest chart')}`}>
                <span>For</span>{' '}
                <span
                  class="today-reading__chart-name"
                  title={personalized.chart.name || undefined}
                >
                  {personalized.chart.name || (visit || livingChartEnabled ? 'your chart' : 'your latest chart')}
                </span>
              </h3>
              <p class={personalized.chart.birth?.timeKnown === true ? 'today-reading__intro' : undefined}>{personalized.chart.birth?.timeKnown !== true
                ? REFERENCE_NOTICE
                : <>A few themes from the {editionLabel} sky, compared with your {visit ? '' : 'saved '}birth chart.</>}</p>
              {chartSourceLine}
            </div>

            <FocusDeck key={personalized.chart.id + editionDate} days={personalized.reading.outlook}
              sun={chartSunSign?.slug} weather={personalized.reading.weather}
              saveCalendar={weatherModule?.saveCalendarFile}
              notice={personalized.chart.birth?.timeKnown ? undefined : REFERENCE_NOTICE}
              />
            <div class="today-reading__body">
              {personalized.reading.contacts.length > 0 ? (
                <ol class="today-lines">
                  {personalized.reading.contacts.map((contact, index) => (
                    <li key={`${contact.transiting}-${contact.type}-${contact.natal}`}>
                      {livingChartEnabled && (
                        <span class="today-lines__rank">
                          {index === 0 ? 'Strongest contact · closest to exact' : 'Also active'}
                        </span>
                      )}
                      <p class="today-lines__sentence">
                        {personalized.transits.transitLine(contact.transiting, contact.type, contact.natal)}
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

            {hasWeatherWindow && (TodayWeather && personalized.reading.weather?.days.length
              ? <TodayWeather key={personalized.chart.id} weather={personalized.reading.weather} />
              : weatherPlaceholder)}

            {!visit && livingChartEnabled && (
              <LivingReflection prompt={reflectionPrompt} />
            )}

            {livingForecast && LivingMomentCapture ? (
              <LivingMomentCapture
                chartLabel={personalized.chart.name || 'your chart'}
                forecast={livingForecast}
                reflectionQuestionId={reflectionPrompt?.id ?? 'reflection:notice.v1'}
                syncEnabled={livingChartSyncEnabled}
              />
            ) : !visit && livingChartEnabled ? (
              <div class="living-moment-slot" aria-hidden="true">
                <div class="living-moment-slot__fallback">
                  <button class="btn btn--ghost living-moment-trigger">
                    <span>Save this moment</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-4-6 4V4.75Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" /></svg>
                  </button>
                  <p class="field__help">Keep today’s reading with a short observation, then revisit it in your timeline. Saving starts on this device.</p>
                </div>
              </div>
            ) : null}

            <p class="today-private">
              {visit ? 'This chart is open for this visit. Save it on the Chart page to use it later.' : livingChartEnabled
                ? livingChartSyncEnabled
                  ? 'Saved moments start on this device. You decide separately whether to sync them with your account.'
                  : 'Saved moments stay on this device now. Existing account sync and privacy controls remain available in Saved charts.'
                : 'Your saved chart and this comparison stay in this browser.'}
            </p>
            <details class="today-method-details">
              <summary>How this was calculated</summary>
              <div class="today-method-details__body">
                <p>
                  We compare your {visit ? 'birth chart' : livingChartEnabled ? 'selected self chart' : 'latest saved chart'} with the day’s precomputed
                  planet positions. Active contacts are major aspects within 3° of exact. The
                  positions use a noon-UTC snapshot for the date shown.
                </p>
                {personalized.reading.contacts.length > 0 ? (
                  <ul>
                    {personalized.reading.contacts.map((contact) => (
                      <li key={`${contact.transiting}-${contact.type}-${contact.natal}`}>
                        {personalized.transits.contactReceipt(contact)}
                      </li>
                    ))}
                  </ul>
                ) : personalized.reading.nearest ? (
                  <p>Nearest contact: {personalized.transits.contactReceipt(personalized.reading.nearest)}</p>
                ) : null}
              </div>
            </details>
            {PushOptIn && <PushOptIn locale="en" context="today-return" />}
          </div>
        )}
      </div>
    </section>
  );
}
