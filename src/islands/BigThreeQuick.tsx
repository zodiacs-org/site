import { useEffect, useRef, useState } from 'preact/hooks';
import { BirthFields, birthDateForChart, calendarInPlay, type CalendarChoice } from './BirthFields';
import type { City } from '../lib/geo/search';
import { useEngine } from '../lib/hooks/useEngine';
import CalculationReload, { calculationError, calculationLoadMessage } from './CalculationReload';
import { createModuleLoader, loadModule } from '../lib/module-load';
import { SIGNS, formatLongitude, signForLongitude, signName } from '../lib/signs';
import {
  followWithHandoff,
  profileChartHandoffFragment,
  profileChartIdFromHash,
  sessionHandoffAvailable,
  stashChartHandoff,
} from '../lib/chart-handoff';
import { birthDateRefusal, birthDateRefusalLang, birthDateRefusalText } from '../lib/birth-date-policy';
import { profileAccessAllowed } from '../lib/account-v2/profile-access-reader';
import { useProfileAccessGeneration } from '../lib/hooks/useProfileAccessGeneration';
import type { ShareChartInput } from '../lib/share';
import type { Chart } from '../lib/engine/types';
import type { Engine2NoticeItem } from '../lib/chart-notices';
import type { PreparedChartCard } from '../lib/share-card';
import type { RepeatedChoice } from './RepeatedTime';
import { formatSharingCopy, type SharingCopy, type SharingKey } from '../lib/sharing/copy-en';
import { localizePath, t, type CatalogLocale } from '../lib/i18n';

/**
 * Three fields, one answer: Sun, Moon, and Rising from the same client-side
 * engine as the full calculator, with a share image and a hand-off into the
 * whole chart. The ephemeris loads on demand (warmed when the time field is
 * focused) and never enters this route's static bundle; the share card and
 * its renderer load only after a chart exists. Nothing leaves the browser:
 * the hand-off to the whole chart is stashed in sessionStorage when it is
 * followed, and its link carries only a random key. A chart saved on this
 * device can open here by its opaque id (#profileChartId=, the profile's
 * "Send your card"); the fragment is stripped before anything else.
 */

/** A saved chart's birth details, read on this device only. */
interface SavedBirth {
  date: string;
  time: string;
  savedUtc?: string;
  city: City;
}

type CardModule = typeof import('../lib/share-card');
const loadReading = createModuleLoader(() => import('../lib/interpretations'));
const loadResultTrust = createModuleLoader(() => import('./ChartTrust'));
const loadLocalTime = createModuleLoader(() => import('../lib/time/localToUtc'));
const loadNotices = createModuleLoader(() => import('../lib/chart-notices'));
const loadRepeatedTime = createModuleLoader(() => import('./RepeatedTime'));
type ResultTrust = typeof import('./ChartTrust');

interface Placement {
  kind: 'sun' | 'moon' | 'rising';
  title: string;
  lon: number;
}

let heldDiscs: HTMLImageElement[] | undefined;

/**
 * All twelve discs, in zodiac order, before the three a chart shows, so the
 * requests do not show its signs. lib/sign-icon.ts does this for the other
 * pages; it is written out here to keep this route's static bundle small.
 */
function requestAllDiscs(): void {
  if (typeof Image === 'undefined' || heldDiscs) return;
  heldDiscs = SIGNS.map(({ slug }) => Object.assign(new Image(), { src: `/assets/zodiac-icons/128/${slug}.webp` }));
}

function track(name: string, props: Record<string, string>): void {
  const analytics = (window as Window & {
    zodiacsAnalytics?: { track?: (name: string, props: Record<string, string>) => void };
  }).zodiacsAnalytics;
  analytics?.track?.(name, props);
}

export default function BigThreeQuick({ locale = 'en', copy }: { locale?: CatalogLocale; copy: SharingCopy }) {
  const s = (_locale: CatalogLocale, key: SharingKey, values: Record<string, string | number> = {}) => formatSharingCopy(copy, key, values);
  const loadEngine = useEngine();
  const [date, setDate] = useState('');
  const [calendar, setCalendar] = useState<CalendarChoice>('gregorian');
  const [time, setTime] = useState('');
  const [city, setCity] = useState<City | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [readingModule, setReadingModule] = useState<typeof import('../lib/interpretations') | null>(null);
  const [placements, setPlacements] = useState<Placement[] | null>(null);
  const [resultNotices, setResultNotices] = useState<Engine2NoticeItem[]>([]);
  const [dstGap, setDstGap] = useState(false);
  const [repeated, setRepeated] = useState<RepeatedChoice | null>(null);
  const [resultTrust, setResultTrust] = useState<ResultTrust | null>(null);
  const [resultUtc, setResultUtc] = useState<Date | null>(null);
  const [handoff, setHandoff] = useState<{
    input: ShareChartInput;
    oldStyle?: boolean;
    fromSavedChart?: true;
    savedCalendarUnknown?: boolean;
    calendarUnverified?: true;
  } | null>(null);
  const [card, setCard] = useState<{ module: CardModule; prepared: PreparedChartCard; run: number } | null>(null);
  const [cardState, setCardState] = useState<'idle' | 'preparing' | 'ready' | 'sharing' | 'shared' | 'downloaded' | 'failed'>('idle');
  const [cardError, setCardError] = useState('');
  const resultRef = useRef<HTMLDivElement>(null);
  const generation = useRef(0);
  const cardAttempt = useRef(0);
  const cardSource = useRef<{ chart: Chart; run: number } | null>(null);

  useEffect(() => {
    // Warm the same index without placing the search module in the form's
    // initial JavaScript closure; PlaceSearch also warms it on first focus.
    void import('../lib/geo/search').then(({ preloadIndex }) => preloadIndex()).catch(() => {});
    return () => { generation.current += 1; };
  }, []);

  // A chart from this tab, or a saved chart opened by its opaque id. The fragment is
  // stripped first; the chart is read only behind the profile access guard,
  // and its date passes the same birth date policy as the form.
  const profileOriginRef = useRef(false);
  const profileChartIdRef = useRef<string | null>(null);
  const savedCalendarRef = useRef<{ date: string; tz: string; savedCalendarUnknown?: boolean; savedUtc?: string } | null>(null);
  const profileHandoffIdRef = useRef(0);
  const profileAccessGeneration = useProfileAccessGeneration(() => {
    // Always drop a pending saved-chart load, even if the chart has not been
    // applied yet, so a later grant cannot reopen it.
    profileHandoffIdRef.current += 1;
    if (!profileOriginRef.current) return;
    profileOriginRef.current = false;
    profileChartIdRef.current = null;
    savedCalendarRef.current = null;
    generation.current += 1;
    cardAttempt.current += 1;
    cardSource.current = null;
    setDate('');
    setCalendar('gregorian');
    setTime('');
    setCity(null);
    setPlacements(null);
    setResultNotices([]);
    setDstGap(false);
    setRepeated(null);
    setHandoff(null);
    setCard(null);
    setCardState('idle');
    setCardError('');
    setError('');
    setBusy(false);
  });

  useEffect(() => {
    const hash = typeof location === 'undefined' ? '' : location.hash;
    const visit = hash === '#from-chart';
    if (!visit && !new URLSearchParams(hash.slice(1)).has('profileChartId')) return;
    const chartId = visit ? 'visit' : profileChartIdFromHash(hash);
    history.replaceState(null, '', location.pathname + location.search);
    if (!chartId) return;
    let active = true;
    let resolving = false;
    const handoffId = ++profileHandoffIdRef.current;
    const handoffIsCurrent = () => active && handoffId === profileHandoffIdRef.current;
    const open = () => {
      if (!handoffIsCurrent() || resolving || !profileAccessAllowed()) return;
      resolving = true;
      const accessGeneration = profileAccessGeneration.current;
      void import('../lib/profile/profile-chart-handoff').then(async (local) => {
        if (visit) await window.zodiacsVisitLoad?.();
        resolving = false;
        if (!handoffIsCurrent() || !profileAccessAllowed()) return;
        if (accessGeneration !== profileAccessGeneration.current) {
          // Access is still allowed; a refresh just bumped the generation.
          queueMicrotask(open);
          return;
        }
        const current = visit ? window.zodiacsVisit?.read()?.chart : null;
        const saved = visit
          ? current && local.profileChartRunInput([current], chartId)
          : local.loadProfileChartRunInput(chartId);
        const record = saved || visit ? null : local.loadProfileChart(chartId);
        if (!saved && !record) {
          if (visit) setError('This visit has ended. Enter your details below to start a new chart.');
          active = false;
          window.removeEventListener('zodiacs:profile-access', open);
          return;
        }
        // The first successful load is enough; later access grants must not
        // overwrite a chart the visitor has since entered. Revocation is
        // handled by useProfileAccessGeneration, not this listener.
        active = false;
        window.removeEventListener('zodiacs:profile-access', open);
        profileOriginRef.current = true;
        profileChartIdRef.current = chartId;
        if (!saved) {
          savedCalendarRef.current = { date: record!.birth.date, tz: '' };
          // A supported saved chart with no birthplace cannot be recomputed
          // until a place is added. Prefill what we have and say so.
          setDate(record!.birth.date);
          setCalendar('gregorian');
          setTime(record!.birth.time ?? '');
          setCity(null);
          setPlacements(null);
          setResultNotices([]);
          setHandoff(null);
          setCard(null);
          setCardState('idle');
          setError('This saved chart has no birthplace. The date is filled in. Add a place to see Sun, Moon and Rising.');
          return;
        }
        const from: SavedBirth = { date: saved.date, time: saved.time, city: saved.city, savedUtc: saved.savedUtc };
        savedCalendarRef.current = {
          date: from.date,
          tz: from.city.tz,
          savedUtc: from.savedUtc,
          savedCalendarUnknown: saved.savedCalendarUnknown,
        };
        setDate(from.date);
        setCalendar('gregorian');
        setTime(from.time);
        setCity(from.city);
        if (!saved.timeKnown || !saved.time) {
          setPlacements(null);
          setResultNotices([]);
          setHandoff(null);
          setCard(null);
          setCardState('idle');
          setError('This chart has no birth time. The date and place are filled in. Add a time to make a Big Three card.');
          return;
        }
        void compute(null, from);
      }).catch(() => {
        resolving = false;
        if (visit && handoffIsCurrent()) setError(calculationLoadMessage(locale));
      });
    };
    window.addEventListener('zodiacs:profile-access', open);
    open();
    return () => {
      active = false;
      window.removeEventListener('zodiacs:profile-access', open);
    };
  }, []);

  function edit<T>(setter: (value: T) => void, value: T): void {
    generation.current += 1; cardAttempt.current += 1;
    // Drop the saved id so a later full-chart link is not the stale chart,
    // but keep profile origin so a revoke still clears inherited fields.
    profileHandoffIdRef.current += 1;
    profileChartIdRef.current = null;
    setter(value); setBusy(false); setPlacements(null); setResultNotices([]); setDstGap(false); setRepeated(null); setHandoff(null);
    cardSource.current = null; setCard(null); setCardState('idle'); setCardError(''); setError('');
  }

  async function prepareCard(): Promise<void> {
    const source = cardSource.current;
    if (!source || source.run !== generation.current) return;
    const attempt = ++cardAttempt.current;
    const isCurrent = () => source.run === generation.current && attempt === cardAttempt.current;
    setCardState('preparing');
    setCardError('');
    try {
      const module = await loadModule(() => import('../lib/share-card'));
      if (!isCurrent()) return;
      const { chart } = source;
      const prepared = await module.prepareBigThreeCard(
        { bodies: chart.bodies, angles: chart.angles, engineVersion: chart.engineVersion, utc: chart.input?.utc },
        locale,
      );
      if (!isCurrent()) return;
      setCard({ module, prepared, run: source.run });
      setCardState('ready');
    } catch (cause) {
      if (!isCurrent()) return;
      setCardError(calculationError(cause, locale, s(locale, 'cardError')));
      setCardState('failed');
    }
  }

  async function compute(event: Event | null, from?: SavedBirth, chosenFold?: 'earlier' | 'later'): Promise<void> {
    event?.preventDefault();
    // A saved chart opened by id brings its own Gregorian date, time and place.
    const birthDate = from ? from.date : date;
    const birthTime = from ? from.time : time;
    const place = from ? from.city : city;
    const birthCalendar: CalendarChoice = from ? 'gregorian' : calendar;
    if (!birthDate || !birthTime || !place) {
      setError(s(locale, 'required'));
      return;
    }
    const run = ++generation.current;
    const accessGeneration = profileAccessGeneration.current;
    setBusy(true);
    setError('');
    setDstGap(false);
    setRepeated(null);
    cardSource.current = null;
    setCard(null);
    setCardState('idle');
    setCardError('');
    try {
      let day = birthDate;
      let writtenJulianDate: string | undefined;
      if (calendarInPlay(birthDate, birthCalendar)) {
        // A date before 1924 is read in its calendar; the chart and the handoff use the Gregorian date.
        const entry = await birthDateForChart(locale, birthDate, birthCalendar);
        if (run !== generation.current) return;
        if ('error' in entry) {
          setError(entry.error);
          setPlacements(null);
          setResultNotices([]);
          setHandoff(null);
          return;
        }
        day = entry.date;
        writtenJulianDate = entry.writtenJulianDate;
      }
      // Under 13 or not yet born: nothing is computed, shared or counted.
      const refusal = birthDateRefusal(day);
      if (refusal) {
        setError(birthDateRefusalText(refusal));
        setPlacements(null);
        setResultNotices([]);
        setHandoff(null);
        return;
      }
      const time = birthTime;
      const city = place;
      const savedCal = savedCalendarRef.current;
      const keepSavedCalendar = Boolean(
        savedCal && !writtenJulianDate && birthCalendar === 'gregorian'
        && day === savedCal.date,
      );
      const preservedSavedUnknown = keepSavedCalendar
        && city.tz.toLowerCase() === savedCal!.tz.toLowerCase()
        ? savedCal!.savedCalendarUnknown
        : undefined;
      const { prepareLocalTime, resolveLocalToUtc } = await loadLocalTime();
      if (run !== generation.current) return;
      await prepareLocalTime(day, city.tz);
      const savedUtc = profileChartIdRef.current ? savedCal?.savedUtc : undefined;
      const resolution = resolveLocalToUtc(day, time, city.tz, {
        longitude: city.lon,
        savedUtc,
        fold: chosenFold,
        writtenJulianDate,
        reconstructedCalendar: keepSavedCalendar && preservedSavedUnknown === undefined,
      });
      const resolvedFlags = preservedSavedUnknown === undefined
        ? resolution.flags
        : preservedSavedUnknown && day >= '1582-10-05' && day <= '1918-02-26'
          ? [...resolution.flags.filter((flag) => flag !== 'calendar-unknown'), 'calendar-unknown' as const]
          : resolution.flags.filter((flag) => flag !== 'calendar-unknown');
      const [engine, trust, noticesModule, reading] = await Promise.all([
        loadEngine(),
        loadResultTrust(),
        loadNotices(),
        locale === 'en' ? loadReading().catch(() => null) : Promise.resolve(null),
      ]);
      if (run === generation.current) setReadingModule(reading);
      if (run !== generation.current) return;
      if (profileOriginRef.current && accessGeneration !== profileAccessGeneration.current) return;
      if (resolution.flags.includes('dst-fold')) {
        const selectedPass = chosenFold ?? (savedUtc ? resolution.fold : undefined);
        const { default: View } = await loadRepeatedTime();
        if (run !== generation.current) return;
        const other = resolveLocalToUtc(day, time, city.tz, {
          longitude: city.lon,
          fold: resolution.fold === 'later' ? 'earlier' : 'later',
          writtenJulianDate,
          reconstructedCalendar: keepSavedCalendar && preservedSavedUnknown === undefined,
        });
        const times = resolution.fold === 'later'
          ? { earlier: other, later: resolution }
          : { earlier: resolution, later: other };
        setRepeated({
          View,
          props: {
            locale,
            time,
            selected: selectedPass,
            times,
            engine,
            latitude: city.lat,
            longitude: city.lon,
            onChoose: (pass) => {
              if (pass === selectedPass) return;
              void compute(null, from, pass);
            },
          },
        });
        if (!selectedPass) {
          setPlacements(null);
          setResultNotices([]);
          setHandoff(null);
          return;
        }
      }
      const chart: Chart = engine.computeChart({
        utc: resolution.utc,
        latitude: city.lat,
        longitude: city.lon,
        houseSystem: 'whole',
        timeKnown: true,
        flags: resolvedFlags,
      });
      if (run !== generation.current) return;
      const chartFlags = chart.flags ?? [];
      setDstGap(chartFlags.includes('dst-gap'));
      const notices = noticesModule.resolveEngine2Notices(locale, chartFlags, {
        convertedFromJulian: Boolean(writtenJulianDate),
        fromSavedChart: keepSavedCalendar,
      });
      if (run !== generation.current) return;
      if (profileOriginRef.current && accessGeneration !== profileAccessGeneration.current) return;
      const sun = chart.bodies.find((body) => body.body === 'Sun');
      const moon = chart.bodies.find((body) => body.body === 'Moon');
      if (!sun || !moon || !chart.angles) throw new Error('incomplete chart');
      cardSource.current = { chart, run };
      requestAllDiscs();
      setResultTrust(trust);
      setResultUtc(chart.input.utc);
      setResultNotices(notices);
      setPlacements([
        { kind: 'sun', title: t(locale, 'sun'), lon: sun.lon },
        { kind: 'moon', title: t(locale, 'moon'), lon: moon.lon },
        { kind: 'rising', title: t(locale, 'rising'), lon: chart.angles.asc },
      ]);
      if (!keepSavedCalendar) savedCalendarRef.current = null;
      const calendarUnknown = preservedSavedUnknown ?? resolution.flags.includes('calendar-unknown');
      const reconstructed = keepSavedCalendar && preservedSavedUnknown === undefined;
      setHandoff({
        input: {
          date: day,
          time,
          timeKnown: true,
          ...(resolution.flags.includes('dst-fold') && resolution.fold ? { fold: resolution.fold } : {}),
          lat: city.lat,
          lon: city.lon,
          tz: city.tz,
          place: city.name,
          houseSystem: 'whole',
        },
        ...(writtenJulianDate ? { oldStyle: true } : {}),
        ...(keepSavedCalendar
          ? {
              fromSavedChart: true as const,
              ...(day >= '1582-10-05' && day <= '1918-02-26'
                ? {
                    savedCalendarUnknown: calendarUnknown,
                    ...(reconstructed ? { calendarUnverified: true as const } : {}),
                  }
                : {}),
            }
          : {}),
      });
      track('chart_computed', { mode: 'rising', source: 'fresh' });
      track('result_rendered', { mode: 'rising' });
      requestAnimationFrame(() => {
        if (run !== generation.current) return;
        resultRef.current?.scrollIntoView({
          behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
          block: 'start',
        });
      });
    } catch (cause) {
      if (run !== generation.current) return;
      if (cause instanceof RangeError) setError(s(locale, 'required'));
      else setError(calculationError(cause, locale, s(locale, 'computeError')));
      setPlacements(null);
      setResultNotices([]);
      setHandoff(null);
      cardSource.current = null;
      setCardState('idle');
      return;
    } finally {
      if (run === generation.current) setBusy(false);
    }

    // The result is complete even if its optional image cannot be prepared.
    // Prepare before the share tap to retain iOS user activation on that tap.
    void prepareCard();
  }

  function share(): void {
    if (!card) {
      void prepareCard();
      return;
    }
    const source = cardSource.current;
    if (!source || source.run !== generation.current || card.run !== source.run) return;
    const attempt = ++cardAttempt.current;
    const isCurrent = () => source.run === generation.current && attempt === cardAttempt.current;
    setCardError('');
    setCardState('sharing');
    const fail = () => {
      if (!isCurrent()) return;
      setCardError(s(locale, 'cardError'));
      setCardState('failed');
    };
    try {
      track('chart_share', { variant: 'big_three_card' });
      void card.module.savePreparedChartCard(card.prepared).then((outcome) => {
        if (!isCurrent()) return;
        if (outcome === 'shared' || outcome === 'downloaded') {
          setCardState(outcome);
          track('share_card_downloaded', { variant: 'big_three_card' });
        } else {
          setCardState('ready');
        }
      }).catch(fail);
    } catch {
      fail();
    }
  }

  return (
    <div class="big-three" id="big-three">
      <form class="big-three__form calc__form" onSubmit={compute} noValidate>
        <BirthFields
          locale={locale}
          dateId="bt-date"
          timeId="bt-time"
          placeId="bt-place"
          date={date}
          time={time}
          timeKnown={true}
          city={city}
          onDateChange={(value) => { savedCalendarRef.current = null; edit(setDate, value); }}
          calendar={calendar}
          onCalendarChange={(value) => { savedCalendarRef.current = null; edit(setCalendar, value); }}
          onTimeChange={(value) => edit(setTime, value)}
          onTimeKnownChange={() => {}}
          onCityChange={(value) => edit(setCity, value)}
          onWarm={() => { void loadEngine(); }}
          showUnknownTime={false}
          requireKnownTime
          timeHelp={<a href={localizePath(locale, '/birth-chart/')}>{s(locale, 'bigHelp')}</a>}
        />
        <div class="big-three__actions">
          {repeated && !placements ? <repeated.View {...repeated.props} /> : (
            <button type="submit" class="btn btn--primary" disabled={busy} data-big-three-submit>
              <span>{s(locale, busy ? 'computing' : 'bigSubmit')}</span>
              <span class="orb">→</span>
            </button>
          )}
          {profileChartIdRef.current && locale === 'en' && (
            <button type="button" class="btn btn--glass" onClick={() => {
              savedCalendarRef.current = null;
              profileOriginRef.current = false;
              edit(setDate, '');
              setTime('');
              setCalendar('gregorian');
              setCity(null);
              document.getElementById('bt-date')?.focus();
            }}>Start a new chart</button>
          )}
          {error && <p class="field__error big-three__error" role="alert" lang={birthDateRefusalLang(error)}>{error}</p>}
          <CalculationReload error={error} locale={locale} />
        </div>
      </form>

      {placements && (
        <div class="big-three__result" ref={resultRef} data-big-three-result>
          {resultTrust && <><resultTrust.ResultOpening locale={locale} /><resultTrust.CheckOurMath utc={resultUtc} locale={locale} /></>}
          {repeated && <repeated.View {...repeated.props} />}
          {dstGap && (
            <p class="calc__note" role="note" data-big-three-dst-gap>{t(locale, 'dstGapNotice')}</p>
          )}
          {resultNotices.map((notice) => (
            <p class="calc__note" role="note" key={notice.key} data-big-three-notice={notice.key}>{notice.text}</p>
          ))}
          <div class="calc__three calc__three--3">
            {placements.map(({ kind, title, lon }) => {
              const sign = signForLongitude(lon);
              return (
                <div class="three-card shell tinted" style={`--sign:${sign.hue}`} key={kind}>
                  <div class="core tinted three-card__core">
                    <span class="mono--label">{title}</span>
                    <span class="three-card__sign">
                      <picture class="three-card__icon">
                        <img src={`/assets/zodiac-icons/128/${sign.slug}.webp`} width="44" height="44" alt="" decoding="async" />
                      </picture>
                      {signName(sign, locale)}
                    </span>
                    <span class="three-card__deg">{formatLongitude(lon, locale)}</span>
                    {locale === 'en' && readingModule && <p class="three-card__read">{readingModule.bigThree(kind, sign.slug)}</p>}
                    <a class="three-card__more" href={localizePath(locale, `/${sign.slug}/`)}>{s(locale, 'readSign', { sign: signName(sign, locale) })} →</a>
                  </div>
                </div>
              );
            })}
          </div>

          <div class="big-three__next">
            {handoff && (profileChartIdRef.current || sessionHandoffAvailable()) && <a
              class="btn btn--primary"
              href={localizePath(locale, '/birth-chart/')}
              onClick={(event) => profileChartIdRef.current !== 'visit' && followWithHandoff(event, () => {
                const { input, ...opts } = handoff;
                const fragment = profileChartIdRef.current
                  ? profileChartHandoffFragment(profileChartIdRef.current)
                  : stashChartHandoff(input, { profileOrigin: profileOriginRef.current, ...opts });
                return fragment ? `${localizePath(locale, '/birth-chart/')}#${fragment}` : null;
              })}
              data-big-three-full
            >
              <span>{s(locale, 'fullChart')}</span>
              <span class="orb">↗</span>
            </a>}
            <button
              type="button"
              class="btn btn--glass"
              onClick={share}
              disabled={busy || cardState === 'idle' || cardState === 'preparing' || cardState === 'sharing'}
              data-big-three-share
            >
              <span>
                {s(locale, cardState === 'preparing' ? 'cardPreparing' : cardState === 'sharing' ? 'sharing' : cardState === 'shared' ? 'shared' : cardState === 'downloaded' ? 'saved' : cardState === 'failed' ? 'retry' : 'bigShare')}
              </span>
              <span class="orb">↑</span>
            </button>
          </div>
          {cardError && <p class="field__error big-three__error" role="alert">{cardError}</p>}
          <CalculationReload error={cardError} locale={locale} />
          <p class="big-three__note">{s(locale, 'cardNote')}
          </p>
        </div>
      )}
    </div>
  );
}
