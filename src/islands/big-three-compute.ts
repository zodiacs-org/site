import type { City } from '../lib/geo/search';
import type { EngineModule } from '../lib/hooks/useEngine';
import type { Chart } from '../lib/engine/types';
import type { ShareChartInput } from '../lib/share';
import type { CatalogLocale } from '../lib/i18n';
import type { Engine2NoticeItem, resolveEngine2Notices } from '../lib/chart-notices';
import { prepareLocalTime, resolveLocalToUtc } from '../lib/time/localToUtc';
import type { RepeatedChoice } from './RepeatedTime';

export interface BigThreeHandoff {
  input: ShareChartInput;
  oldStyle?: boolean;
  fromSavedChart?: true;
  savedCalendarUnknown?: boolean;
  calendarUnverified?: true;
}

export type BigThreeComputeOutcome =
  | { kind: 'choose-fold'; repeated: RepeatedChoice }
  | {
      kind: 'result';
      chart: Chart;
      sunLon: number;
      moonLon: number;
      ascLon: number;
      notices: Engine2NoticeItem[];
      dstGap: boolean;
      repeated: RepeatedChoice | null;
      handoff: BigThreeHandoff;
    };

export async function runBigThreeCompute(args: {
  locale: CatalogLocale;
  day: string;
  time: string;
  city: City;
  engine: EngineModule;
  savedUtc?: string;
  chosenFold?: 'earlier' | 'later';
  writtenJulianDate?: string;
  keepSavedCalendar: boolean;
  preservedSavedUnknown?: boolean;
  resolveNotices: typeof resolveEngine2Notices;
  onChooseFold: (pass: 'earlier' | 'later') => void;
}): Promise<BigThreeComputeOutcome> {
  const {
    locale, day, time, city, engine, savedUtc, chosenFold,
    writtenJulianDate, keepSavedCalendar, preservedSavedUnknown, resolveNotices, onChooseFold,
  } = args;
  await prepareLocalTime(day, city.tz);
  const reconstructedCalendar = keepSavedCalendar && preservedSavedUnknown === undefined;
  const resolution = resolveLocalToUtc(day, time, city.tz, {
    longitude: city.lon,
    savedUtc,
    fold: chosenFold,
    writtenJulianDate,
    reconstructedCalendar,
  });
  const resolvedFlags = preservedSavedUnknown === undefined
    ? resolution.flags
    : preservedSavedUnknown && day >= '1582-10-05' && day <= '1918-02-26'
      ? [...resolution.flags.filter((flag) => flag !== 'calendar-unknown'), 'calendar-unknown' as const]
      : resolution.flags.filter((flag) => flag !== 'calendar-unknown');

  let repeated: RepeatedChoice | null = null;
  if (resolution.flags.includes('dst-fold')) {
    const selectedPass = chosenFold ?? (savedUtc ? resolution.fold : undefined);
    const { createRepeatedChoice } = await import('./RepeatedTime');
    repeated = createRepeatedChoice({
      locale,
      day,
      time,
      tz: city.tz,
      latitude: city.lat,
      longitude: city.lon,
      resolution,
      selected: selectedPass,
      engine,
      writtenJulianDate,
      reconstructedCalendar,
      resolveLocalToUtc,
      onChoose: (pass) => { if (pass !== selectedPass) onChooseFold(pass); },
    });
    if (!selectedPass) return { kind: 'choose-fold', repeated };
  }

  const chart: Chart = engine.computeChart({
    utc: resolution.utc,
    latitude: city.lat,
    longitude: city.lon,
    houseSystem: 'whole',
    timeKnown: true,
    flags: resolvedFlags,
  });
  const chartFlags = chart.flags ?? [];
  const notices = resolveNotices(locale, chartFlags, {
    convertedFromJulian: Boolean(writtenJulianDate),
    fromSavedChart: keepSavedCalendar,
  });
  const sun = chart.bodies.find((body) => body.body === 'Sun');
  const moon = chart.bodies.find((body) => body.body === 'Moon');
  if (!sun || !moon || !chart.angles) throw new Error('incomplete chart');

  const calendarUnknown = preservedSavedUnknown ?? resolution.flags.includes('calendar-unknown');
  const handoff: BigThreeHandoff = {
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
                ...(reconstructedCalendar ? { calendarUnverified: true as const } : {}),
              }
            : {}),
        }
      : {}),
  };

  return {
    kind: 'result',
    chart,
    sunLon: sun.lon,
    moonLon: moon.lon,
    ascLon: chart.angles.asc,
    notices,
    dstGap: chartFlags.includes('dst-gap'),
    repeated,
    handoff,
  };
}
