import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { t, type CatalogLocale as Locale } from '../lib/i18n';
import type { EngineModule } from '../lib/hooks/useEngine';
import type { LocalTimeResolution } from '../lib/time/localToUtc';
import { signForLongitude, signName } from '../lib/signs';

type Pass = 'earlier' | 'later';
const copy = {
  en: ['First', 'Second', 'I’m not sure', 'Compare both times', 'Choose a time only if you know which one it was. You can also use the chart without a birth time.'],
  es: ['Primera', 'Segunda', 'No lo sé', 'Comparar las dos horas', 'Elige solo si sabes cuál fue. También puedes ver la carta sin hora de nacimiento.'],
  fr: ['Première', 'Seconde', 'Je ne sais pas', 'Comparer les deux heures', 'Choisis uniquement si tu connais la bonne heure. Tu peux aussi voir le thème sans heure de naissance.'],
  pt: ['Primeira', 'Segunda', 'Não sei', 'Comparar os dois horários', 'Escolha apenas se souber qual foi. Também pode ver o mapa sem a hora de nascimento.'],
  it: ['Prima', 'Seconda', 'Non lo so', 'Confronta i due orari', 'Scegli solo se sai qual era. Puoi anche vedere il tema senza ora di nascita.'],
  ru: ['Первый раз', 'Второй раз', 'Не знаю', 'Сравнить оба варианта', 'Выберите время, только если знаете, какой это был раз. Также можно построить карту без времени рождения.'],
} as const satisfies Record<Locale, readonly string[]>;

function offset(minutes: number) {
  const seconds = Math.round(Math.abs(minutes) * 60);
  const pad = (n: number) => String(n).padStart(2, '0');
  return 'UTC' + (minutes < 0 ? '-' : '+') + pad(Math.floor(seconds / 3600)) + ':' +
    pad(Math.floor(seconds / 60) % 60) + (seconds % 60 ? ':' + pad(seconds % 60) : '');
}

interface Props {
  locale: Locale;
  time: string;
  selected?: Pass;
  otherPerson?: boolean;
  times: Record<Pass, LocalTimeResolution>;
  engine: EngineModule;
  latitude: number;
  longitude: number;
  onChoose: (pass: Pass) => void;
  onUnknown?: () => void;
}

export type RepeatedChoice = { View: typeof RepeatedTime; props: Props };

export function createRepeatedChoice(args: {
  locale: Locale;
  day: string;
  time: string;
  tz: string;
  latitude: number;
  longitude: number;
  resolution: LocalTimeResolution;
  selected?: Pass;
  otherPerson?: boolean;
  engine: EngineModule;
  writtenJulianDate?: string;
  reconstructedCalendar?: boolean;
  resolveLocalToUtc: (
    date: string,
    time: string,
    tz: string,
    options?: {
      longitude?: number;
      fold?: Pass;
      writtenJulianDate?: string;
      reconstructedCalendar?: boolean;
    },
  ) => LocalTimeResolution;
  onChoose: (pass: Pass) => void;
  onUnknown?: () => void;
}): RepeatedChoice {
  const other = args.resolveLocalToUtc(args.day, args.time, args.tz, {
    longitude: args.longitude,
    fold: args.resolution.fold === 'later' ? 'earlier' : 'later',
    writtenJulianDate: args.writtenJulianDate,
    reconstructedCalendar: args.reconstructedCalendar,
  });
  const times = args.resolution.fold === 'later'
    ? { earlier: other, later: args.resolution }
    : { earlier: args.resolution, later: other };
  return {
    View: RepeatedTime,
    props: {
      locale: args.locale,
      time: args.time,
      selected: args.selected,
      otherPerson: args.otherPerson,
      times,
      engine: args.engine,
      latitude: args.latitude,
      longitude: args.longitude,
      onChoose: args.onChoose,
      onUnknown: args.onUnknown,
    },
  };
}

export async function findSynastryRepeatedChoice(args: {
  locale: Locale;
  sides: ReadonlyArray<{
    side: 'a' | 'b';
    label: string;
    date: string;
    time: string;
    city: { tz: string; lat: number; lon: number };
    onChoose: (pass: Pass) => void;
    onUnknown: () => void;
  }>;
  loadEngine: () => Promise<EngineModule>;
  prepareLocalTime: (date: string, tz: string) => Promise<void>;
  resolveLocalToUtc: (
    date: string,
    time: string,
    tz: string,
    options?: { longitude?: number; fold?: Pass },
  ) => LocalTimeResolution;
}): Promise<{ side: 'a' | 'b'; label: string; choice: RepeatedChoice } | null> {
  for (const item of args.sides) {
    await args.prepareLocalTime(item.date, item.city.tz);
    const resolution = args.resolveLocalToUtc(item.date, item.time, item.city.tz, { longitude: item.city.lon });
    if (resolution.flags.includes('dst-fold')) {
      const engine = await args.loadEngine();
      return {
        side: item.side,
        label: item.label,
        choice: createRepeatedChoice({
          locale: args.locale,
          day: item.date,
          time: item.time,
          tz: item.city.tz,
          latitude: item.city.lat,
          longitude: item.city.lon,
          resolution,
          otherPerson: item.side === 'b',
          engine,
          resolveLocalToUtc: args.resolveLocalToUtc,
          onChoose: item.onChoose,
          onUnknown: item.onUnknown,
        }),
      };
    }
  }
  return null;
}

/** Only the selected pass can own a result, a saved chart or a receipt.
 * The comparison stays in this form and uses the same engine as the chart. */
export default function RepeatedTime({ locale, time, selected, otherPerson, times, engine, latitude, longitude, onChoose, onUnknown }: Props) {
  const [compare, setCompare] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const [first, second, unsure, compareLabel, hint] = copy[locale];
  const theirs = otherPerson && locale === 'en';
  useLayoutEffect(() => {
    if ((selected && !compare) || !root.current) return;
    // The disclosure button goes away after opening. Keep focus on its
    // group, so the next Tab reaches the first choice.
    root.current.focus({ preventScroll: true });
    root.current.scrollIntoView({ block: compare ? 'nearest' : 'center', behavior: 'instant' });
  }, [selected, compare]);

  function describe(pass: Pass) {
    const { utc, offsetMinutes } = times[pass];
    const iso = utc.toISOString();
    return <>{pass === 'earlier' ? first : second} {time} <span class="clock-choice__offset">({offset(offsetMinutes)})</span> · <time dateTime={iso}>{iso.slice(11, utc.getUTCSeconds() ? 19 : 16)} UTC</time></>;
  }
  const readings = useMemo(() => {
    if (!compare) return null;
    const angles = (pass: Pass) => {
      const { utc, flags } = times[pass];
      return engine.computeChart({ utc, latitude, longitude, timeKnown: true, houseSystem: 'whole', flags }).angles;
    };
    return { earlier: angles('earlier'), later: angles('later') };
  }, [compare, times, latitude, longitude, engine]);
  function angles(pass: Pass) {
    const value = readings?.[pass];
    if (!value) return null;
    return <strong>{t(locale, 'rising')} · {signName(signForLongitude(value.asc), locale)} · MC · {signName(signForLongitude(value.mc), locale)}</strong>;
  }
  return (
    <div class="notice clock-choice" role="group" aria-label={t(locale, 'birthTime')} tabIndex={-1} ref={root} data-clock-choice>
      <p>{theirs ? 'The clocks went back at their birthplace. This time occurred twice.' : t(locale, 'dstFoldNotice')}</p>
      {selected && <strong data-clock-selected={selected}>{describe(selected)}</strong>}
      {!compare && <button class="btn btn--ghost" type="button" onClick={() => setCompare(true)}>
        {selected ? compareLabel : unsure}
      </button>}
      {compare && onUnknown && <p role="status">{theirs ? 'If they’re unsure, use the chart without a birth time.' : hint}</p>}
      {(!selected || compare) && (['earlier', 'later'] as const).map((pass) => (
        <button class="btn btn--glass" type="button" key={pass} data-clock-pass={pass}
          aria-pressed={selected === pass} onClick={() => {
            if (pass !== selected) return onChoose(pass);
            // Keeping the same instant must not clear an existing save.
            setCompare(false);
            requestAnimationFrame(() => root.current?.querySelector('button')?.focus({ preventScroll: true }));
          }}>
          {compare && angles(pass)}<span>{describe(pass)}</span>
        </button>
      ))}
      {compare && onUnknown && <button class="btn btn--ghost" type="button" onClick={onUnknown}>{theirs ? 'Use without a birth time' : t(locale, 'noBirthTime')}</button>}
    </div>
  );
}
