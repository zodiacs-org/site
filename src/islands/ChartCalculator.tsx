import ActionArrow from '../components/ActionArrow';
import { CheckOurMath, ResultOpening } from './ChartTrust';
/**
 * The calculator island — birth data in, chart out, entirely on-device.
 * The ephemeris (engine/full) is lazy-loaded so the form is interactive
 * immediately; a prefetch warms it on first focus.
 *
 * mode:
 *   'full'   — the flagship: big three, wheel, placements, aspects
 *   'moon'   — moon-focused result view (same engine)
 *   'rising' — rising-focused result view (time required)
 */
import type { ComponentChildren } from 'preact';
import { settledSignIndex } from '../lib/profile/settled-signs';
import { sunNearSignChange } from '../lib/sun-reference';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { fitPlaceList } from '../lib/geo/fit-place-list';
import { BirthFields, birthDateForChart, calendarInPlay, loadBirthCalendar, type CalendarChoice } from './BirthFields';
import AstroTerm from './AstroTerm';
import PlanetGlyph from '../components/PlanetGlyph';
import { moonAspectsUnsettled, moonCandidates, moonDegreeUnsettled, moonIsUncertain, moonLabel, moonNoticeKey } from '../lib/moon-certainty';
import type { Engine2NoticeItem } from '../lib/chart-notices';
import { createModuleLoader } from '../lib/module-load';
import { countFunnel } from '../lib/funnel/count';
import { savedRecordsEnabled } from '../lib/profile/saved-record-flags';
import type { SavedRecordsCopy } from './saved-records-copy';
import type { ReadingPathProps, ReadingScrollBehavior } from './explorer/ReadingPath';
import {
  EMPTY_FIRST_READING,
  readFirstReadingProgress,
  writeFirstReadingProgress,
  type FirstReadingProgress,
  type FirstReadingStatus,
} from './explorer/tour/progress';
import {
  ALL_ASPECT_TYPES, entityId, parseEntityId,
  type ChartSceneModel, type EntityRef,
} from '../lib/scene/types';
import { formatLongitude, signBySlug, signForLongitude, signName, signPrepositional, type Sign } from '../lib/signs';
import { signInRu } from '../lib/sign-ru';
import { preloadSignIcons, signIcon } from '../lib/sign-icon';
import { prepareLocalTime, resolveLocalToUtc, warmTimeResolver } from '../lib/time/localToUtc';
import { gregorianToJulian } from '../lib/time/calendar';
import { CALENDAR_CHOICE_BEFORE } from '../lib/time/calendar-choice';
import { assessLocalDateReference, type LocalDateReferenceAssessment } from '../lib/time/local-date-reference';
import { localDateMoonSigns } from '../lib/moon-day-bounds';
import { houseOf } from '../lib/engine/houses';
import { moonPhaseNameFromAngle } from '../lib/engine/lite';
import { decodeChartLink, NAME_MAX } from '../lib/share';
import type { ShareChartInput } from '../lib/share';
import {
  dateHandoffFromHash,
  compatibilityHandoffPath,
  followWithHandoff,
  hasHandoffOrLegacyDetails,
  mineHandoffFromHash,
  savedChartArrival,
  profileChartHandoffFragment,
  profileHandoffOriginsFromHash,
  sessionHandoffAvailable,
  someoneElseHandoffPath,
  someoneElseProfileHandoffPath,
  stashChartHandoff,
  subjectModeFromHash,
  takeChartHandoff,
  type MineHandoff,
  type SubjectMode,
} from '../lib/chart-handoff';
import { birthDateRefusal, birthDateRefusalLang, birthDateRefusalText, birthDateUnder18 } from '../lib/birth-date-policy';
import type { PositionsShareChart } from '../lib/share-positions';
import type { TourVisual } from '../lib/scene/chapters';
import { ENGINE_VERSION } from '../lib/engine/types';
import type { Chart, HouseSystem } from '../lib/engine/types';
import type { City } from '../lib/geo/search';
import { CATALOG_LOCALES, RELEASED_LOCALES, localizePath, normalizeCatalogLocale, t, tp, type CatalogLocale as Locale, type ReleasedLocale } from '../lib/i18n';
import { aspectLabel, moonPhaseLabel, planetLabel } from '../lib/i18n/astrology';
import { russianRuntime } from '../lib/i18n/ru-runtime';
import { useEngine } from '../lib/hooks/useEngine';
import CalculationReload, { calculationError, calculationLoadMessage } from './CalculationReload';
import { useProfileAccessGeneration } from '../lib/hooks/useProfileAccessGeneration';
import { forgetVisit, loadVisit, rememberVisit, resumeChart, visitReading } from '../lib/profile/visit-chart';
import { CHART_CHECK_WAIT_MS, chartIsOpening, endChartOpening } from '../lib/chart-opening';
import { profileAccessAllowed } from '../lib/account-v2/profile-access-reader';
import type { ProfileWriteAccess } from '../lib/account-v2/profile-access-request';
import { learningInputIdentity } from '../lib/learning-input-identity';
import { useAccountSaveModule } from './account-save-loader';
import { ALMANAC_LINK } from '../lib/yearbook/link';
import type { AspectType } from '../lib/engine/types';
import {
  clearPostChartContext,
  publishPostChartContext,
} from '../lib/profile/post-chart-context';
import '../styles/evidence-disclosure.css';

type Mode = 'full' | 'moon' | 'rising';

interface Props {
  mode: Mode;
  locale?: Locale;
  levels?: ComponentChildren;
  toggleBelowTime?: boolean;
}

interface RunInput {
  fold?: 'earlier' | 'later';
  savedUtc?: string;
  date: string;
  time: string;
  timeKnown: boolean;
  city: City;
  houseSystem: HouseSystem;
  name?: string;
  subjectMode?: SubjectMode;
  mine?: MineHandoff | null;
  /** The entered Old Style date beside the Gregorian `date`, as one line for the result. */
  oldStyle?: string;
  /** The entered Old Style YYYY-MM-DD when `date` was converted from Julian. */
  writtenJulianDate?: string;
  /** True when reopened from a saved profile chart whose original calendar is not stored. */
  fromSavedChart?: boolean;
  /** Saved `calendar-unknown` provenance when reopened from an engine 2.0.0+ summary. */
  savedCalendarUnknown?: boolean;
  /** True when `savedCalendarUnknown` came from reconstructing a saved chart without `calendarChecked`. */
  calendarUnverified?: boolean;
}

interface FormFieldErrors {
  date?: 'required' | 'range';
  /** A date that does not exist in its calendar, or cannot be read as a date. */
  calendar?: string;
  time?: boolean;
  place?: boolean;
}

type ChartComputedSource = 'fresh' | 'shared_details' | 'shared_positions';
type ChartSignature = import('../lib/chart-signature').ChartSignature;

type ShareSurfaceModule = typeof import('./PositionsShareSurface');
type ShareDialogModule = typeof import('./ChartShareDialog');
type ChartActionDockModule = typeof import('./ChartActionDock');
const loadWheel = createModuleLoader(() => import('./ChartWheel'));
// The Sun card's lockup ring and the sign it turns to (ring-front.ts): small
// and optional, so a failed download only leaves the card without its ring.
const loadRingTurn = createModuleLoader(() => import('./RingTurn'));
// The English full result's opening line and its sky emblem: fetched beside the
// engine and waited for, like the readings, so it arrives with the result.
const loadChartMirror = createModuleLoader(() => import('./ChartMirror'));
// Fetch the phone placement controls with the engine so the reading and wheel arrive together.
const loadChartReveal = createModuleLoader(() => import('./ChartReveal'));
const loadChartControls = createModuleLoader(() => import('./ChartActionDock'));
// The exercise at the end of the full reading needs a saved chart, so only one fetches its code.
const loadPractice = createModuleLoader(() => import('./explorer/LearningPractice'));
const loadCalculatorReceipt = createModuleLoader(() => import('./calculator-receipt'));
const loadNotices = createModuleLoader(() => import('../lib/chart-notices'));
// The Big Three reading text only shows with a result, so it downloads with the calculation.
const loadInterpretations = createModuleLoader(() => import('../lib/interpretations'));
type BigThreeReader = typeof import('../lib/interpretations').bigThree;
interface ChartResultOwner {
  chart: Chart;
  runId: number;
  inputRevision: number;
  accessGeneration: number;
  requiresProfileAccess: boolean;
}
interface ChartReceiptExport extends ChartResultOwner {
  download: typeof import('./calculator-receipt').downloadCalculationReceipt;
  envelopeJson: string;
}
type SavedRecordAccess = typeof import('../lib/profile/saved-record-access');
type SavedRecordScope = import('../lib/profile/saved-record-access').SavedRecordScope;
type SavedRecordMode = import('../lib/profile/saved-record-access').SavedRecordMode;
/** Explicit keep-on-this-device outcome for the current result; never retried automatically. */
type RecordKeepStatus = 'opening' | 'idle' | 'busy' | 'kept' | 'uncertain' | 'changed' | 'failed' | 'full' | 'unavailable' | 'locked' | 'read-only' | 'pending' | 'stale';
type PreparedPrimaryShare = Awaited<ReturnType<ShareSurfaceModule['preparePrimaryShareArtifact']>>;
type PrimaryShareHandle = {
  artifact: PreparedPrimaryShare;
  share: ShareSurfaceModule['sharePrimaryArtifact'];
};
interface ShareRuntime {
  surface?: ShareSurfaceModule;
  dialog?: ShareDialogModule['default'];
  primary?: PrimaryShareHandle;
}
type TourModule = typeof import('./explorer/tour');
type LensModule = typeof import('./explorer/lens/ChartLens');
type DepthModule = typeof import('./chart3d/EclipticView');
type LensId = import('./explorer/lens/copy').LensId;
type LensRingRenderer = (geo: import('../lib/wheel/Wheel').WheelGeometry) => import('preact').ComponentChildren;

/** Rail labels stay host-local: they render before the lens module loads. */
const LENS_LABELS: Record<ReleasedLocale, Record<'rail' | 'natal' | LensId, string>> = {
  en: { rail: 'Chart through time', natal: 'Natal', sky: 'Sky now', progressed: 'Progressed', return: 'Solar return' },
  es: { rail: 'La carta en el tiempo', natal: 'Natal', sky: 'Cielo ahora', progressed: 'Progresada', return: 'Retorno solar' },
  pt: { rail: 'O mapa ao longo do tempo', natal: 'Natal', sky: 'Céu agora', progressed: 'Progredido', return: 'Retorno solar' },
  fr: { rail: 'Le thème au fil du temps', natal: 'Natal', sky: 'Ciel actuel', progressed: 'Progressé', return: 'Révolution solaire' },
  it: { rail: 'Il tema nel tempo', natal: 'Natale', sky: 'Cielo attuale', progressed: 'Progredito', return: 'Rivoluzione solare' },
};
const DETAIL_LABELS: Record<ReleasedLocale, { lead: string; placements: string; aspects: string }> = {
  en: { lead: 'See exact chart data: ', placements: ' placements · ', aspects: ' aspects' },
  es: { lead: 'Ver los datos exactos: ', placements: ' posiciones · ', aspects: ' aspectos' },
  pt: { lead: 'Ver os dados exatos: ', placements: ' posições · ', aspects: ' aspectos' },
  fr: { lead: 'Voir les données exactes\u00a0: ', placements: ' positions · ', aspects: ' aspects' },
  it: { lead: 'Vedi i dati esatti: ', placements: ' posizioni · ', aspects: ' aspetti' },
};
const DETAIL_STORAGE_KEY = 'zodiacs.detail.v1';
const CHART_BOOK_COPY = {
  en: { label: 'Whose chart is this?', save: 'Save', skip: 'Skip' },
  es: { label: '¿De quién es esta carta?', save: 'Guardar', skip: 'Omitir' },
  pt: { label: 'De quem é este mapa?', save: 'Salvar', skip: 'Pular' },
  fr: { label: 'À qui appartient ce thème\u202f?', save: 'Enregistrer', skip: 'Passer' },
  it: { label: 'Di chi è questo tema?', save: 'Salva', skip: 'Salta' },
} as const satisfies Record<ReleasedLocale, { label: string; save: string; skip: string }>;
const PERSON_CHART_COPY = {
  en: (name: string) => `${name}'s chart: "you" below means ${name}.`,
  es: (name: string) => `La carta de ${name}: el "tú" de abajo se refiere a ${name}.`,
  pt: (name: string) => `O mapa de ${name}: o "você" abaixo se refere a ${name}.`,
  fr: (name: string) => `Le thème de ${name}\u00a0: le «\u00a0tu\u00a0» ci-dessous désigne ${name}.`,
  it: (name: string) => `Il tema di ${name}: il «tu» qui sotto si riferisce a ${name}.`,
} satisfies Record<ReleasedLocale, (name: string) => string>;
const OTHER_SUBJECT_COPY = {
  en: {
    unnamed: 'You’re reading someone else’s chart. “You” below means the person whose birth details you entered.',
    named: (name: string) => `You’re reading ${name}’s chart. “You” below means ${name}.`,
    heading: (name: string | null) => name ? `${name}’s birth chart` : 'Someone else’s birth chart',
    submit: 'Update their chart',
    privacy: 'Private by default. Their birth details stay in this browser.',
  },
  es: {
    unnamed: 'Estás leyendo la carta de otra persona. El “tú” de abajo se refiere a la persona cuyos datos ingresaste.',
    named: (name: string) => `Estás leyendo la carta de ${name}. El “tú” de abajo se refiere a ${name}.`,
    heading: (name: string | null) => name ? `Carta natal de ${name}` : 'Carta natal de otra persona',
    submit: 'Actualizar su carta',
    privacy: 'Privado de forma predeterminada. Sus datos de nacimiento permanecen en este navegador.',
  },
  pt: {
    unnamed: 'Você está lendo o mapa de outra pessoa. O “você” abaixo se refere à pessoa cujos dados foram inseridos.',
    named: (name: string) => `Você está lendo o mapa de ${name}. O “você” abaixo se refere a ${name}.`,
    heading: (name: string | null) => name ? `Mapa astral de ${name}` : 'Mapa astral de outra pessoa',
    submit: 'Atualizar o mapa dela',
    privacy: 'Privado por padrão. Os dados de nascimento dessa pessoa permanecem neste navegador.',
  },
  fr: {
    unnamed: 'Tu lis le thème d’une autre personne. Le « tu » ci-dessous désigne la personne dont tu as saisi les données.',
    named: (name: string) => `Tu lis le thème de ${name}. Le « tu » ci-dessous désigne ${name}.`,
    heading: (name: string | null) => name ? `Thème astral de ${name}` : 'Thème astral d’une autre personne',
    submit: 'Mettre son thème à jour',
    privacy: 'Privé par défaut. Ses données de naissance restent dans ce navigateur.',
  },
  it: {
    unnamed: 'Stai leggendo il tema di un’altra persona. Il «tu» qui sotto indica la persona di cui hai inserito i dati.',
    named: (name: string) => `Stai leggendo il tema di ${name}. Il «tu» qui sotto indica ${name}.`,
    heading: (name: string | null) => name ? `Tema natale di ${name}` : 'Tema natale di un’altra persona',
    submit: 'Aggiorna il suo tema',
    privacy: 'Privato per impostazione predefinita. I suoi dati di nascita restano in questo browser.',
  },
} as const satisfies Record<ReleasedLocale, {
  unnamed: string;
  named: (name: string) => string;
  heading: (name: string | null) => string;
  submit: string;
  privacy: string;
}>;
const AUTO_NAME_SUN = {
  en: 'Sun',
  es: 'Sol',
  pt: 'Sol',
  fr: 'Soleil',
  it: 'Sole',
} as const satisfies Record<ReleasedLocale, string>;

// Recognition spans locales, while each browser page loads only its own catalog.
const AUTO_NAME_REFERENCE = {
  en: 'Reference', es: 'Referencia', pt: 'Referência',
  fr: 'Référence', it: 'Riferimento', ru: 'Ориентир',
} as const;

function russianNameTemplate(template: string, name: string): string {
  return template.replaceAll('{name}', name);
}
type SavePrefillSource = 'link' | 'match' | 'auto';
type CalendarSubscribeModule = typeof import('./CalendarSubscribe');
type CommunicationReadModule = typeof import('./CommunicationRead');
type ApproachReadModule = typeof import('./ApproachRead');
type A2hsHint = import('../lib/a2hs').A2hsHint;
type PushOptInModule = typeof import('./PushOptIn');
type PwaInstallModule = typeof import('./PwaInstallPrompt');

interface ChartSpotlight {
  id: string;
  run: number;
  phase: 'primed' | 'settled';
  motion: 'animated' | 'instant';
}

const WEB_PUSH_ENABLED = import.meta.env.PUBLIC_WEB_PUSH_ENABLED === '1';

/** Does the scene still contain the selected entity? (Recompute survival.) */
function sceneHas(scene: ChartSceneModel, ref: EntityRef): boolean {
  switch (ref.kind) {
    case 'body': return scene.bodies.some((b) => b.body === ref.body);
    case 'sign': return scene.signs.some((s) => s.slug === ref.sign);
    case 'house': return scene.houses != null && ref.house >= 1 && ref.house <= 12;
    case 'aspect': return scene.aspects.some((a) => a.a === ref.a && a.b === ref.b && a.type === ref.type);
    case 'angle': return scene.angles != null;
  }
}

/** Receipt fragment for the computed house system; EN gets the tap-to-explain term. */
function HouseSystemReceipt({ locale, system }: { locale: Locale; system: HouseSystem }) {
  const label = t(locale, system === 'whole' ? 'wholeSignHouses' : 'placidusHouses');
  if (locale !== 'en') return <>{` · ${label}`}</>;
  return (
    <>
      {' · '}
      <AstroTerm
        term={system === 'whole' ? 'whole-sign-houses' : 'placidus'}
        label={label}
        surface="chart-receipt"
      />
    </>
  );
}

/** Adopt server-form entries before hydration attaches controlled inputs. */
function initialField(selector: string): HTMLInputElement | HTMLSelectElement | null | undefined {
  return globalThis.document?.querySelector(selector) as HTMLInputElement | HTMLSelectElement | null | undefined;
}

export default function ChartCalculator({ mode, locale: rawLocale = 'en', levels, toggleBelowTime }: Props) {
  const locale = normalizeCatalogLocale(rawLocale);
  const russianCopy = locale === 'ru' ? russianRuntime() : null;
  const releasedLocale: ReleasedLocale | null = locale === 'ru' ? null : locale;
  const lensLabels = russianCopy?.chart.lens ?? LENS_LABELS[releasedLocale!];
  const detailLabels = russianCopy?.chart.detail ?? DETAIL_LABELS[releasedLocale!];
  const wheelActionCopy = russianCopy?.chart.wheelActions ?? {
    actions: t(locale, 'chartWheelActions'),
    guide: t(locale, 'chartWheelGuide'),
    replay: t(locale, 'chartWheelReplay'),
    another: t(locale, 'chartWheelAnother'),
    signatureSelf: t(locale, 'chartWheelSignatureSelf'),
    signatureOther: t(locale, 'chartWheelSignatureOther'),
    compareMine: t(locale, 'chartWheelCompareMine'),
    compareAdd: t(locale, 'chartWheelCompareAdd'),
    shareOther: t(locale, 'chartWheelShareOther'),
  };
  const chartBookCopy = russianCopy?.chart.chartBook ?? CHART_BOOK_COPY[releasedLocale!];
  const otherSubjectCopy = russianCopy
    ? {
        unnamed: russianCopy.chart.otherSubject.unnamed,
        named: (name: string) => russianNameTemplate(russianCopy.chart.otherSubject.namedTemplate, name),
        heading: (name: string | null) => name
          ? russianNameTemplate(russianCopy.chart.otherSubject.headingTemplate, name)
          : russianCopy.chart.otherSubject.headingUnnamed,
        submit: russianCopy.chart.otherSubject.submit,
        privacy: russianCopy.chart.otherSubject.privacy,
      }
    : OTHER_SUBJECT_COPY[releasedLocale!];
  const personChartCopy = (name: string) => russianCopy
    ? russianNameTemplate(russianCopy.chart.personChartTemplate, name)
    : PERSON_CHART_COPY[releasedLocale!](name);
  const showsEnglishInterpretation = locale === 'en';
  const loadEngine = useEngine();
  // The server form is visible before idle hydration. Adopt anything already
  // entered instead of replacing it with the empty server defaults.
  const [date, setDate] = useState(initialField('#birth-date')?.value ?? '');
  const [time, setTime] = useState(initialField('#birth-time')?.value ?? '');
  const [timeKnown, setTimeKnown] = useState(!(initialField('.calc__form [type=checkbox]') as HTMLInputElement | null)?.checked);
  const [city, setCity] = useState<City | null>(null);
  // The calendar the date was written in; a date filled in from a link or a
  // saved chart is Gregorian.
  const [calendar, setCalendar] = useState<CalendarChoice>('gregorian');
  // That date, which was already charted: it gets no calendar note, which
  // could send it through the Old Style conversion a second time.
  const [storedDate, setStoredDate] = useState('');
  const [savedCalendarContext, setSavedCalendarContext] = useState<{
    date: string;
    tz: string;
    calendar: CalendarChoice;
    fromSavedChart?: true;
    savedCalendarUnknown?: boolean;
    calendarUnverified?: true;
  } | null>(null);
  const [houseSystem, setHouseSystem] = useState<HouseSystem>(initialField('#house-system')?.value === 'placidus'
    ? 'placidus' : 'whole');
  const [repeated, setRepeated] = useState<import('./RepeatedTime').RepeatedChoice | null>(null);
  const [chart, setChart] = useState<Chart | null>(null);
  // A phone's first plain wheel owns the first paint. Hidden controls
  // and long readings follow it, with a fallback for a stalled download.
  const [waitingChart, setWaitingChart] = useState<Chart | null>(null);
  const [stageRequested, setStageRequested] = useState(true);
  const [readingRequested, setReadingRequested] = useState(true);
  useEffect(() => {
    if (!waitingChart) return;
    const timer = window.setTimeout(() => setWaitingChart(null), 1600);
    return () => clearTimeout(timer);
  }, [waitingChart]);
  // Only a confirmed addition to the current result has a comparison.
  const [timeUpdate, setTimeUpdate] = useState<{ moonWasUncertain: boolean } | null>(null);
  const [engine2Notices, setEngine2Notices] = useState<Engine2NoticeItem[]>([]);
  const [editingDetails, setEditingDetails] = useState(false);
  const [mobilePlacement, setMobilePlacement] = useState(0);
  const [resultCount, setResultCount] = useState(0);
  const firstResult = resultCount === 1;
  const [wheelViews, setWheel] = useState<Awaited<ReturnType<typeof loadWheel>> | null>(null);
  const { default: Wheel, LayerChips, BirthTimeWindowEntry, SignChip, AspectGlyph, buildSceneModel, emphasisFor } = wheelViews ?? {};
  const [RingTurn, setRingTurn] = useState<Awaited<ReturnType<typeof loadRingTurn>> | null>(null);
  const [mirror, setMirror] = useState<Awaited<ReturnType<typeof loadChartMirror>> | null>(null);
  // The way into the chart reader, on every width. On a phone it also brings the placement controls, which
  // drive the wheel; a wide window can become a narrow tab or split view with the same chart and wheel.
  const [reveal, setReveal] = useState<Awaited<ReturnType<typeof loadChartReveal>> | null>(null);
  const [Practice, setPractice] = useState<ReadingPathProps['Practice']>();
  const [phoneWidth, setPhoneWidth] = useState(() => globalThis.matchMedia?.('(width < 920px)').matches ?? false);
  useEffect(() => {
    if (!chart || mode !== 'full' || !showsEnglishInterpretation) return;
    const media = globalThis.matchMedia?.('(width < 920px)');
    if (!media) return;
    const load = () => {
      setPhoneWidth(media.matches);
      // A wide result that is already drawn without it stays as it is: the invitation would push the big three down.
      if (media.matches && !reveal) void loadChartReveal().then(setReveal, () => {});
    };
    load();
    media.addEventListener('change', load);
    return () => media.removeEventListener('change', load);
  }, [chart, reveal, mode, showsEnglishInterpretation]);
  // Read on the birthplace's own local mean time. Since engine rc.15 the
  // `lmt` flag says so too, whole minutes included; before, it marked only an
  // offset with seconds, which a whole-minute mean time lacked.
  const [onMeanTime, setOnMeanTime] = useState(false);
  const resultOwnerRef = useRef<ChartResultOwner | null>(null);
  const [receiptExport, setReceiptExport] = useState<ChartReceiptExport | null>(null);
  const receiptExportRef = useRef<ChartReceiptExport | null>(null);
  const [receiptDownloadError, setReceiptDownloadError] = useState(false);
  const [recordKeep, setRecordKeep] = useState<RecordKeepStatus>('idle');
  const [recordMode, setRecordMode] = useState<SavedRecordMode | null>(null);
  const [recordErasedNote, setRecordErasedNote] = useState(false);
  // Copy loads with the record module, keeping the route closure unchanged when nothing is kept.
  const [recordCopy, setRecordCopy] = useState<SavedRecordsCopy | null>(null);
  const recordScopeRef = useRef<SavedRecordScope | null>(null);
  const recordAccessRef = useRef<SavedRecordAccess | null>(null);
  /** Fences scope re-opens (any access or scope change) against each other. */
  const recordKeepRunRef = useRef(0);
  /** Fences a keep outcome to the result it was clicked for; only a new or cleared result advances it. */
  const recordResultRunRef = useRef(0);
  /** Re-opens the record scope after a refusal that a fresh inventory can explain (erased elsewhere). */
  const recordReopenRef = useRef<(() => void) | null>(null);
  /** The namespace this result was kept in; a re-open of the same admitted namespace keeps the confirmation. */
  /** The record this result was confirmed kept as, so a removal elsewhere can withdraw "Kept". */
  const recordKeptRef = useRef<{ ownerKey: string; id: string } | null>(null);
  const recordKeptNoteRef = useRef<HTMLParagraphElement | null>(null);
  const recordsEnabled = mode === 'full' && savedRecordsEnabled();
  const [signature, setSignature] = useState<ChartSignature | null>(null);
  const [moonAmbiguous, setMoonAmbiguous] = useState(false);
  const [busy, setBusy] = useState(false);
  // Fetched when a full chart starts calculating, beside the engine, so it is
  // usually in hand when the result appears; the page's first load carries none of it.
  useEffect(() => {
    if (mode !== 'full' || RingTurn || !(busy || chart)) return;
    let live = true;
    loadRingTurn().then((module) => { if (live) setRingTurn(() => module); }, () => {});
    return () => { live = false; };
  }, [mode, busy, chart, RingTurn]);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FormFieldErrors>({});
  // A birth date less than 13 years ago, or still to come, is refused as it is
  // entered, before the time or the birthplace is asked for, and compute()
  // refuses it first. An English page says so at the date; a translated page
  // says so in the form's message, marked as English. A date before 1924 is
  // checked once it is converted, on submit.
  const enteredRefusal = calendarInPlay(date, calendar) ? null : birthDateRefusal(date);
  const refusalText = enteredRefusal ? birthDateRefusalText(enteredRefusal) : '';
  const refusalAtDate = locale === 'en' && refusalText !== error ? refusalText : '';
  const formMessage = error || (locale === 'en' ? '' : refusalText);
  const [saved, setSaved] = useState<'idle' | 'saved' | 'full' | 'error' | 'unavailable'>('idle');
  const chartAccountSave = useAccountSaveModule(Boolean(chart) && mode === 'full' && locale === 'en');
  const [shareInput, setShareInput] = useState<ShareChartInput | null>(null);
  const [computedInput, setComputedInput] = useState<RunInput | null>(null);
  const [profileRevision, setProfileRevision] = useState(0);
  const [card, setCard] = useState<'idle' | 'busy' | 'saved' | 'error'>('idle');
  // The reader's own chart came back: the Chart tab reopened it, or Saved charts opened it.
  const [resumed, setResumed] = useState(false);
  // How a chart that nobody typed here arrived. Only an old #c= link holds the birth details
  // itself ('shared_details'), and only then does the result say that they came in the link.
  const [fromLink, setFromLink] = useState<ChartComputedSource | false>(false);
  // Why the form is empty although the link asked for a chart. One reason, said once.
  const [arrivalNote, setArrivalNote] = useState('');
  const arrivalSaidRef = useRef(false);
  // The link asked for one of the saved charts, by its id or through a tool that had opened it.
  const savedArrivalRef = useRef(false);
  const [linkName, setLinkName] = useState<string | null>(null);
  const [subjectMode, setSubjectMode] = useState<SubjectMode>('self');
  const [mineHandoff, setMineHandoff] = useState<MineHandoff | null>(null);
  const [matchedName, setMatchedName] = useState<string | null>(null);
  const [savePromptOpen, setSavePromptOpen] = useState(false);
  const savePromptGenerationRef = useRef(0);
  const [saveDraft, setSaveDraft] = useState('');
  const [saveInitial, setSaveInitial] = useState('');
  const [saveSource, setSaveSource] = useState<SavePrefillSource>('auto');
  const [positionsOnly, setPositionsOnly] = useState<PositionsShareChart | null>(null);
  const [depthMod, setDepthMod] = useState<DepthModule | null>(null);
  const [depthOpen, setDepthOpen] = useState(false);
  const [calendarSurface, setCalendarSurface] = useState<CalendarSubscribeModule | null>(null);
  const [chartActionDockModule, setChartActionDockModule] = useState<ChartActionDockModule | null>(null);
  const [readBigThree, setReadBigThree] = useState<BigThreeReader | null>(null);
  const [controlsError, setControlsError] = useState(false);
  const [communicationSurface, setCommunicationSurface] = useState<CommunicationReadModule | null>(null);
  const [approachSurface, setApproachSurface] = useState<ApproachReadModule | null>(null);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [a2hsHint, setA2hsHint] = useState<A2hsHint | null>(null);
  const [pushOptIn, setPushOptIn] = useState<PushOptInModule | null>(null);
  const [pwaInstallModule, setPwaInstallModule] = useState<PwaInstallModule | null>(null);
  const [pwaComputationCount, setPwaComputationCount] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const saveButtonRef = useRef<HTMLButtonElement>(null);
  const saveNameRef = useRef<HTMLInputElement>(null);
  const saveReturnRef = useRef<HTMLElement | null>(null);
  const saveOriginRef = useRef<'tour' | 'free'>('free');
  const saveAsOtherRef = useRef(false);
  const shareReturnRef = useRef<HTMLElement | null>(null);
  const shareIntentRef = useRef(0);
  const focusAfterComputeRef = useRef(false);
  const chartContextIdRef = useRef(0);
  const inputRevisionRef = useRef(0);
  const [inputRevision, setInputRevision] = useState(0);
  function clearReceiptExport(): void {
    receiptExportRef.current = null;
    setReceiptExport(null);
    setReceiptDownloadError(false);
  }
  function advanceInputRevision(): void {
    clearReceiptExport();
    inputRevisionRef.current += 1;
    setInputRevision(inputRevisionRef.current);
  }
  function resultIsCurrent(owner: ChartResultOwner | null): owner is ChartResultOwner {
    return owner !== null && owner === resultOwnerRef.current
      && owner.runId === runChartIdRef.current
      && owner.inputRevision === inputRevisionRef.current
      && (!owner.requiresProfileAccess || (
        owner.accessGeneration === profileAccessGeneration.current && profileAccessAllowed()
      ));
  }
  function currentResultOwner(): ChartResultOwner | null {
    const owner = resultOwnerRef.current;
    return resultIsCurrent(owner) && owner.chart === chart ? owner : null;
  }
  function clearResult(): void {
    savePromptGenerationRef.current += 1;
    saveAsOtherRef.current = false;
    resultOwnerRef.current = null;
    clearReceiptExport();
    chartContextIdRef.current += 1;
    clearPostChartContext();
    shareRuntimeRef.current.primary = undefined;
    setChart(null);
    setWaitingChart(null);
    setRepeated(null);
    setResumed(false);
    setTimeUpdate(null);
    setEditingDetails(false);
    setEngine2Notices([]);
    setOnMeanTime(false);
    setComputedInput(null);
    setShareInput(null);
    setSignature(null);

    setPositionsOnly(null);
    setMoonAmbiguous(false);
    setCard('idle');
    setSaved('idle');
    setMatchedName(null);
    saveAsOtherRef.current = false;
    setSavePromptOpen(false);
    setShareDialogOpen(false);
    setA2hsHint(null);
    resetLens();
    exitTour();
    cancelSpotlightArrival();
    setSelection(null);
    setSpotlight(null);
    setAnnounce('');
    setDepthOpen(false);
  }
  const primaryProfileOriginRef = useRef(false);
  const primaryProfileChartIdRef = useRef<string | null>(null);
  /** When a saved chart opened: the one chart marked as the reader's own, which Today reads, or null while two are marked so. */
  const selfChartIdRef = useRef<string | null>(null);
  const practiceArrivalRef = useRef(false);
  /** The reader came from the Learn page to practise with the saved chart on show. */
  function practising() {
    return practiceArrivalRef.current && primaryProfileChartIdRef.current !== null;
  }
  const mineProfileOriginRef = useRef(false);
  const runChartIdRef = useRef(0);
  useEffect(() => () => {
    inputRevisionRef.current += 1;
    runChartIdRef.current += 1;
    chartContextIdRef.current += 1;
    resultOwnerRef.current = null;
    receiptExportRef.current = null;
    shareRuntimeRef.current.primary = undefined;
    clearPostChartContext();
  }, []);

  // The record scope answers "can this result be kept, and for whom?" It is
  // opened lazily once a result exists and re-opened after every access or
  // scope change; a stale handle is closed, never reused.
  useEffect(() => {
    // A new or cleared result invalidates every keep outcome of the previous one.
    recordResultRunRef.current += 1;
    recordKeepRunRef.current += 1;
    recordKeptRef.current = null;
    setRecordErasedNote(false);
    if (!recordsEnabled || !receiptExport) { setRecordKeep('idle'); recordReopenRef.current = null; return; }
    setRecordKeep('opening');
    let live = true;
    let unsubscribe = () => {};
    const reopen = async () => {
      const run = ++recordKeepRunRef.current;
      recordScopeRef.current?.close();
      recordScopeRef.current = null;
      setRecordMode(null);
      // The button waits until the scope is known; a keep in flight and an
      // uncertain outcome for this result keep their own state.
      // A confirmed keep also stands while the scope re-opens: it is withdrawn
      // below only when its namespace changed or its record is gone, so a keep
      // in another tab cannot turn "Kept" back into a live button.
      setRecordKeep((current) => (current === 'busy' || current === 'uncertain'
        || (current === 'kept' && recordKeptRef.current !== null) ? current : 'opening'));
      try {
        const [api, copyModule] = await Promise.all([
          recordAccessRef.current ?? import('../lib/profile/saved-record-access'),
          import('./saved-records-copy'),
        ]);
        recordAccessRef.current = api;
        if (live) setRecordCopy(copyModule.SAVED_RECORDS_COPY[locale]);
        const opened = await api.openSavedRecordScope();
        if (!live || run !== recordKeepRunRef.current) { if (opened.status === 'ready') opened.scope.close(); return; }
        if (opened.status === 'stale') {
          // The evaluation moved during the open; the change that moved it
          // has scheduled its own re-open unless it landed before subscribing.
          setTimeout(() => { if (live && run === recordKeepRunRef.current) void reopen(); }, 0);
          return;
        }
        if (opened.status !== 'ready') {
          setRecordKeep((current) => (current === 'busy' || current === 'uncertain' || current === 'changed' ? current
            : opened.status === 'locked' ? 'locked' : opened.status === 'pending' ? 'pending' : 'unavailable'));
          return;
        }
        recordScopeRef.current = opened.scope;
        setRecordMode(opened.scope.mode);
        setRecordErasedNote(opened.scope.state === 'owner-erased' || opened.scope.state === 'device-erased');
        const next: RecordKeepStatus = !opened.scope.canSave ? 'read-only' : opened.scope.state === 'erasure-pending' ? 'pending' : 'idle';
        // A keep still in flight reports its own outcome, and an uncertain
        // outcome for this result stays stated until the visitor reconciles
        // it under Profile; a confirmed keep survives only while the same
        // namespace is still admitted. The fresh scope replaces the rest.
        const kept = recordKeptRef.current;
        const sameKeptNamespace = opened.scope.state === null && kept !== null && opened.scope.ownerKey === kept.ownerKey;
        setRecordKeep((current) => (current === 'busy' || current === 'uncertain' || current === 'changed'
          || (current === 'kept' && sameKeptNamespace) ? current : next));
        if (!sameKeptNamespace) return;
        // The namespace survived the change that re-opened it, but the kept
        // record itself may have been removed under Profile in another tab:
        // "Kept" is withdrawn only once its absence is read from the store.
        const found = await opened.scope.store.get(kept.id);
        if (!live || run !== recordKeepRunRef.current || recordKeptRef.current !== kept) return;
        if (found.ok && found.value === null) {
          recordKeptRef.current = null;
          setRecordKeep((current) => (current === 'kept' ? next : current));
        }
      } catch {
        if (live && run === recordKeepRunRef.current) setRecordKeep('unavailable');
      }
    };
    recordReopenRef.current = () => { if (live) void reopen(); };
    void reopen();
    void import('../lib/profile/saved-record-access').then((api) => {
      if (!live) return;
      recordAccessRef.current = api;
      unsubscribe = api.subscribeSavedRecordScope(() => {
        recordKeepRunRef.current += 1;
        setRecordKeep((current) => (current === 'busy' || current === 'uncertain' || current === 'changed'
          || (current === 'kept' && recordKeptRef.current !== null) ? current : 'stale'));
        setTimeout(() => { if (live) void reopen(); }, 0);
      });
    }).catch(() => {});
    return () => {
      live = false;
      unsubscribe();
      recordReopenRef.current = null;
      recordResultRunRef.current += 1;
      recordKeepRunRef.current += 1;
      recordScopeRef.current?.close();
      recordScopeRef.current = null;
    };
  }, [recordsEnabled, receiptExport]);
  const profileHandoffIdRef = useRef(0);
  const shareRuntimeRef = useRef<ShareRuntime>({});
  const profileAccessGeneration = useProfileAccessGeneration(() => {
    // Drop a profile-origin session handoff that is still waiting for a grant,
    // so a later sign-in cannot open the previous visitor's details.
    profileHandoffIdRef.current += 1;
    // A chart on its way from the saved charts will not come now. An unsaved one from another tool still does.
    if (chartIsOpening() && savedArrivalRef.current) sayNoChart();
    savePromptGenerationRef.current += 1;
    saveAsOtherRef.current = false;
    setMatchedName(null);
    setSaved('idle');
    setSavePromptOpen(false);
    setSaveDraft('');
    setSaveInitial('');
    setSaveSource('auto');
    if (mineProfileOriginRef.current) {
      mineProfileOriginRef.current = false;
      setMineHandoff(null);
    }
    if (!primaryProfileOriginRef.current) return;
    primaryProfileOriginRef.current = false;
    primaryProfileChartIdRef.current = null;
    runChartIdRef.current += 1;
    advanceInputRevision();
    clearResult();
    setDate('');
    setCalendar('gregorian');
    setStoredDate('');
    setSavedCalendarContext(null);
    setTime('');
    setTimeKnown(true);
    setCity(null);
    setHouseSystem('whole');
    setFromLink(false);
    setLinkName(null);
    setSubjectMode('self');
    setError('');
    setFieldErrors({});
    setBusy(false);
    focusAfterComputeRef.current = false;
    try {
      setFirstReading(readFirstReadingProgress(localStorage));
    } catch { /* blocked storage keeps the already-scrubbed in-memory state */ }
  });

  function invalidateProfileHandoff(): void {
    advanceInputRevision();
    profileHandoffIdRef.current += 1;
    primaryProfileChartIdRef.current = null;
    runChartIdRef.current += 1;
    clearResult();
    setBusy(false);
    focusAfterComputeRef.current = false;
  }

  function changeTimeKnown(value: boolean) {
    invalidateProfileHandoff();
    setTimeKnown(value);
    if (!value) setFieldErrors((current) => current.time ? { ...current, time: false } : current);
  }

  const timeDialog = useRef<HTMLDialogElement>(null);
  const timeTrigger = useRef<HTMLElement | null>(null);

  function addBirthTime(event: Pick<MouseEvent, 'currentTarget'>) {
    const dialog = timeDialog.current;
    if (!dialog || dialog.open || !currentResultOwner()) return;
    timeTrigger.current = event.currentTarget as HTMLElement;
    // Never suggest a previous or reference time as a supplied birth time.
    const field = dialog.querySelector('input')!;
    field.value = '';
    dialog.showModal();
    field.focus();
  }

  function confirmBirthTime(event: Event) {
    event.preventDefault();
    const dialog = timeDialog.current;
    const value = dialog?.querySelector('input')?.value;
    if (!dialog || !value || busy || !chart || !currentResultOwner() || !computedInput || computedInput.timeKnown) return;
    const comparison = { moonWasUncertain: moonIsUncertain(chart) };
    timeTrigger.current = null;
    dialog.close();
    // The result already owns the resolved date, including any calendar
    // conversion. Only change the time, and only on explicit confirmation.
    setTime(value);
    setTimeKnown(true);
    setFieldErrors({});
    runEditedChart({ ...computedInput, time: value, timeKnown: true }, comparison);
  }

  // ── Chart Explorer state (full mode) ──
  const [selection, setSelection] = useState<EntityRef | null>(null);
  const [aspectTypes, setAspectTypes] = useState<AspectType[]>(ALL_ASPECT_TYPES);
  const [showHouses, setShowHouses] = useState(true);
  // Reader levels (docs/LEVELS.md): on a page with the level switch, the
  // Beginner wheel keeps to signs and planets; houses and aspect lines come
  // back from Intermediate up. Pages without levels never see a change.
  // Moving back up restores what the reader had before, and a shared `?sel=`
  // link keeps the house or aspect it points at drawn.
  useEffect(() => {
    let previous: string | null = null;
    let kept: { houses: boolean; aspects: AspectType[] } | null = null;
    const linkedKind = parseEntityId(new URLSearchParams(window.location.search).get('sel') ?? '')?.kind;
    const linked = linkedKind === 'house' || linkedKind === 'aspect';
    // The island reads html[data-level] and the switch's change event
    // directly rather than importing src/lib/level.ts, so the shared level
    // code stays out of this page's first-load scripts. The switch sets the
    // attribute before it sends the event (src/lib/level-switch.ts).
    const sync = () => {
      const level = document.documentElement.getAttribute('data-level');
      if (!level || level === previous) return;
      const first = previous === null;
      previous = level;
      if (level === 'beginner') {
        if (first && linked) return;
        const saved = { houses: true, aspects: ALL_ASPECT_TYPES };
        setShowHouses((value) => { if (!first) saved.houses = value; return false; });
        setAspectTypes((value) => { if (!first) saved.aspects = value; return []; });
        kept = saved;
      } else if (kept) {
        setShowHouses(kept.houses);
        setAspectTypes(kept.aspects);
        kept = null;
      }
    };
    sync();
    window.addEventListener('zodiacs:level', sync);
    return () => window.removeEventListener('zodiacs:level', sync);
  }, []);
  const [detailOpen, setDetailOpen] = useState(true);
  const [announce, setAnnounce] = useState('');
  const [spotlight, setSpotlight] = useState<ChartSpotlight | null>(null);
  const selFromUrl = useRef(false);
  const wheelboxRef = useRef<HTMLDivElement>(null);
  const detailPreferenceRef = useRef<'open' | 'closed'>('open');
  const spotlightRunRef = useRef(0);
  const spotlightArrivalCleanupRef = useRef<(() => void) | null>(null);

  // ── Guided tour (lazy — the module never loads until asked for) ──
  const [tourMod, setTourMod] = useState<TourModule | null>(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [tourKind, setTourKind] = useState<'quick' | 'full' | null>(null);
  const [tourVisual, setTourVisual] = useState<TourVisual | null>(null);
  const [firstReading, setFirstReading] = useState<FirstReadingProgress>(EMPTY_FIRST_READING);
  const [firstReadingLoaded, setFirstReadingLoaded] = useState(false);
  const firstReadingImpressionRef = useRef('');

  // ── Time-Lens rail (lazy — same discipline as the tour) ──
  const [lensMod, setLensMod] = useState<LensModule | null>(null);
  const [lens, setLens] = useState<'natal' | LensId>('natal');
  const [lensRing, setLensRing] = useState<LensRingRenderer | null>(null);
  // Stable identity — the lens module's ring effect depends on it.
  const onLensRing = useCallback(
    (renderer: LensRingRenderer | null) => setLensRing(() => renderer),
    [],
  );

  const scene = useMemo(
    () => (chart && mode === 'full' && buildSceneModel ? buildSceneModel(chart) : null),
    [chart, mode, buildSceneModel],
  );
  const emphasis = useMemo(
    () => (scene && emphasisFor ? emphasisFor(scene, selection) : { highlight: new Set<string>(), soft: new Set<string>() }),
    [scene, selection, emphasisFor],
  );

  // What the wheel actually renders: the tour's render-only overrides win
  // while nothing is selected; a live selection always outranks the tour's
  // lighting, and the user's houses toggle outranks the morph preview.
  const viewScene = tourVisual?.scene ?? scene;
  const viewEmphasis = selection ? emphasis : (tourVisual?.emphasis ?? emphasis);
  const viewCusps = showHouses
    ? (tourVisual?.cusps ?? chart?.houses?.cusps ?? null)
    : null;

  useEffect(() => {
    return () => { spotlightArrivalCleanupRef.current?.(); };
  }, []);

  // Opt-in help for the interactive wheel from its own lazy chunk
  // (ChartWheel.ts, src/lib/wheel/wheel-assist.ts), applied after each render
  // so the shared Wheel keeps its markup for the share cards and Chart
  // Studio: the selected aspect's two bodies outlined, and a short still
  // touch resolved by geometry (body, then house, then chord).
  const wheelAssistRef = useRef<{
    selection: EntityRef | null;
    select: (ref: EntityRef | null) => void;
    model: () => import('../lib/wheel/wheel-assist').WheelTouchModel | null;
  }>({ selection: null, select: () => {}, model: () => null });
  const wheelTouchRef = useRef<{ svg: SVGSVGElement; detach: () => void } | null>(null);
  useEffect(() => {
    const svg = wheelboxRef.current?.querySelector<SVGSVGElement>('svg.wheel--interactive') ?? null;
    if (wheelTouchRef.current && wheelTouchRef.current.svg !== svg) {
      wheelTouchRef.current.detach();
      wheelTouchRef.current = null;
    }
    if (!svg || !wheelViews?.applyAspectPartners) return;
    const instant = Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      || wheelboxRef.current?.matches(':focus-visible'));
    wheelViews.applyAspectPartners(svg, wheelAssistRef.current.selection, { instant });
    if (!wheelTouchRef.current) {
      wheelTouchRef.current = {
        svg,
        detach: wheelViews.attachWheelTouch(svg, {
          model: () => wheelAssistRef.current.model(),
          onSelect: (ref) => {
            const { selection: current, select } = wheelAssistRef.current;
            select(current && entityId(current) === entityId(ref) ? null : ref);
          },
        }),
      };
    }
  });
  useEffect(() => () => { wheelTouchRef.current?.detach(); wheelTouchRef.current = null; }, []);

  useEffect(() => {
    const onProfile = () => setProfileRevision((revision) => revision + 1);
    window.addEventListener('zodiacs:profile', onProfile);
    return () => window.removeEventListener('zodiacs:profile', onProfile);
  }, []);

  function track(name: string, props: Record<string, string>) {
    (window as unknown as {
      zodiacsAnalytics?: { track?: (n: string, p: Record<string, string>) => void };
    }).zodiacsAnalytics?.track?.(name, props);
  }

  // The anonymous funnel counts (ZOD-428) come from the English birth chart
  // page only; src/lib/funnel/counter.ts also holds each word to its page and
  // to once a day. With PUBLIC_FUNNEL_COUNTERS_ENABLED off at build time,
  // countFunnel is empty: nothing is loaded or sent.
  const countsFunnel = mode === 'full' && locale === 'en';
  function countChartStart() {
    if (countsFunnel) countFunnel('chart_started');
  }
  // A result the form calculated is on screen. A shared link, a handoff or a
  // reopened saved chart (fromLink) is not a chart this visit started.
  useEffect(() => {
    if (countsFunnel && chart && !fromLink) countFunnel('chart_completed');
  }, [chart]);
  // Set only after saveChart kept the chart in this browser's storage.
  useEffect(() => {
    if (resumed && primaryProfileChartIdRef.current) return;
    if (countsFunnel && saved === 'saved') countFunnel('chart_saved_local');
  }, [saved]);

  function loadPushOptIn(): void {
    if (!WEB_PUSH_ENABLED || locale === 'ru') return;
    void import('./PushOptIn').then(setPushOptIn, () => {});
  }

  function keepWheelAboveTour() {
    requestAnimationFrame(() => {
      const box = wheelboxRef.current;
      if (!box || !matchMedia('(max-width: 959.5px)').matches) return;
      const rect = box.getBoundingClientRect();
      // The navigation stands down while the sheet is up (explorer.css), so
      // the wheel goes to the top of the screen, with no empty band over it.
      const visibleTop = 8;
      const sheetTop = resultRef.current?.querySelector('.tour')?.getBoundingClientRect().top ?? innerHeight;
      if (rect.top >= visibleTop && rect.bottom <= sheetTop - 6) return;
      window.scrollBy({ top: rect.top - visibleTop, behavior: 'instant' });
    });
  }

  function persistFirstReading(
    status: FirstReadingStatus,
    step: number,
  ) {
    let next: FirstReadingProgress = {
      version: 1,
      status,
      step: Math.max(0, Math.min(3, step)),
      updatedAt: new Date().toISOString(),
    };
    try {
      next = writeFirstReadingProgress(localStorage, { status, step });
    } catch { /* storage unavailable — in-memory progress still works */ }
    setFirstReading(next);
    return next;
  }

  async function startTour(kind: 'quick' | 'full' = 'full') {
    const owner = currentResultOwner();
    if (!owner || !chartActionDockModule) return;
    try {
      const mod = tourMod ?? await import('./explorer/tour');
      if (!resultIsCurrent(owner)) return;
      setTourMod(mod);
      resetLens(); // the tour teaches the natal wheel; a lens ring would contradict it
      if (selection) applySelect(null);
      setTourKind(kind);
      setTourOpen(true);
      if (kind === 'full') track('tour_start', { variant: 'v1' });
      keepWheelAboveTour();
    } catch {
      if (!resultIsCurrent(owner)) return;
      setTourKind(null);
      setError(t(locale, 'chartError'));
    }
  }
  function exitTour() {
    setTourOpen(false);
    setTourKind(null);
    setTourVisual(null);
  }

  function startFirstReading() {
    if (!chartActionDockModule) return;
    const resume = firstReading.status === 'in_progress';
    const next = resume ? firstReading : persistFirstReading('in_progress', 0);
    track('first_reading_prompt', { action: resume ? 'resume' : 'start' });
    track('next_action_clicked', { state: resume ? 'guide_in_progress' : 'new_chart', action: 'guide' });
    setFirstReading(next);
    void startTour('quick');
  }

  function dismissFirstReading() {
    persistFirstReading('dismissed', 0);
    track('first_reading_prompt', { action: 'explore' });
  }

  function completeFirstReading() {
    if (firstReading.status !== 'complete') {
      persistFirstReading('complete', 3);
      track('first_reading_completed', {});
    }
    exitTour();
  }

  function resetLens() {
    setLens('natal');
    setLensRing(null);
  }
  async function selectLens(next: 'natal' | LensId) {
    const owner = currentResultOwner();
    if (!owner) return;
    if (next === lens) return;
    if (next === 'natal') {
      // At Beginner the rail hides again on the natal wheel (docs/LEVELS.md),
      // taking the focused button with it. A hidden button keeps focus until
      // the browser restyles, so decide from where focus was, not from body.
      const rail = (document.activeElement as Element | null)?.closest('.calc__lens-rail') ?? null;
      resetLens();
      track('lens_change', { lens: 'natal' });
      if (rail) {
        requestAnimationFrame(() => {
          if (rail.isConnected && rail.getClientRects().length === 0) wheelboxRef.current?.focus();
        });
      }
      return;
    }
    try {
      const mod = lensMod ?? await import('./explorer/lens/ChartLens');
      if (!resultIsCurrent(owner)) return;
      setLensMod(mod);
      setLens(next);
      track('lens_change', { lens: next });
    } catch {
      if (resultIsCurrent(owner)) setError(t(locale, 'chartError'));
    }
  }

  /**
   * The third dimension is opt-in and lazily fetched: the flat wheel is the
   * default reading, and this chunk never reaches a reader who does not ask.
   */
  async function toggleDepth() {
    const owner = currentResultOwner();
    if (!owner) return;
    if (depthOpen) {
      setDepthOpen(false);
      return;
    }
    try {
      const mod = depthMod ?? await import('./chart3d/EclipticView');
      if (!resultIsCurrent(owner)) return;
      setDepthMod(mod);
      setDepthOpen(true);
    } catch {
      if (resultIsCurrent(owner)) setError(t(locale, 'chartError'));
    }
  }

  /** Spoken summary of a selection for the polite live region. */
  function describeSelection(ref: EntityRef): string {
    if (!scene) return '';
    switch (ref.kind) {
      case 'body': {
        const b = scene.bodies.find((x) => x.body === ref.body);
        if (!b) return '';
        return [
          planetLabel(locale, b.body),
          b.body === 'Moon' && chart && moonIsUncertain(chart)
            ? `${moonLabel(chart, locale)} · ${t(locale, 'needsBirthTime')}`
            // A Moon sign settled across the birth date, without a birth time, is the sign alone.
            : b.body === 'Moon' && chart && moonDegreeUnsettled(chart) ? moonLabel(chart, locale)
              : formatLongitude(b.lon, locale),
          b.house != null ? `${t(locale, 'house')} ${b.house}` : '',
          b.retrograde ? 'Rx' : '',
        ].filter(Boolean).join(', ');
      }
      case 'sign': return signName(signBySlug(ref.sign), locale);
      case 'house': return `${t(locale, 'house')} ${ref.house}`;
      case 'aspect': return `${planetLabel(locale, ref.a)} ${aspectLabel(locale, ref.type)} ${planetLabel(locale, ref.b)}`;
      case 'angle': return ref.angle.toUpperCase();
    }
  }

  /** The one selection entry point: state + URL + announcement + focus care. */
  function openDetailForSelection() {
    if (detailOpen) return;
    setDetailOpen(true);
  }

  function cancelSpotlightArrival() {
    spotlightArrivalCleanupRef.current?.();
    spotlightArrivalCleanupRef.current = null;
  }

  function applySelect(ref: EntityRef | null) {
    cancelSpotlightArrival();
    setSpotlight(null);
    // Selecting a house someone can't see makes no sense — re-light the layer.
    if (ref?.kind === 'house') setShowHouses(true);
    // The data rows now live inside a closed-by-default disclosure. Re-light
    // that layer before applying a body/aspect highlight from the Explorer.
    if (ref?.kind === 'body' || ref?.kind === 'aspect') openDetailForSelection();
    setSelection(ref);
    setAnnounce(ref ? describeSelection(ref) : t(locale, 'selectionCleared'));
    try {
      const url = new URL(window.location.href);
      if (ref) url.searchParams.set('sel', entityId(ref));
      else url.searchParams.delete('sel');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch { /* URL API unavailable — selection still works */ }
    if (!ref) {
      // Clearing may unmount the focused inspector (close button, Escape
      // inside the card) — focus falls to <body> without this hand-back.
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) wheelboxRef.current?.focus();
      });
    }
  }

  function showOnChartFromReading(ref: EntityRef, behavior: ReadingScrollBehavior): void {
    resetLens();
    if (ref.kind === 'aspect') {
      setAspectTypes((current) => current.includes(ref.type) ? current : [...current, ref.type]);
    }
    applySelect(ref);
    const id = entityId(ref);
    const run = ++spotlightRunRef.current;
    const motion: ChartSpotlight['motion'] = behavior === 'smooth' ? 'animated' : 'instant';
    setSpotlight({ id, run, phase: motion === 'animated' ? 'primed' : 'settled', motion });

    let outerFrame = 0;
    let watchFrame = 0;
    let fallback = 0;
    let cancelled = false;
    let scrollEndHandler: (() => void) | null = null;
    const detach = () => {
      if (outerFrame) cancelAnimationFrame(outerFrame);
      if (watchFrame) cancelAnimationFrame(watchFrame);
      if (fallback) window.clearTimeout(fallback);
      if (scrollEndHandler) window.removeEventListener('scrollend', scrollEndHandler);
    };
    const cleanup = () => {
      cancelled = true;
      detach();
    };
    spotlightArrivalCleanupRef.current = cleanup;

    outerFrame = requestAnimationFrame(() => {
      if (cancelled || spotlightRunRef.current !== run) return;
      const wheel = wheelboxRef.current;
      if (!wheel) {
        cleanup();
        return;
      }
      const target = Array.from(wheel.querySelectorAll<SVGElement>('[data-entity]'))
        .find((node) => node.getAttribute('data-entity') === id) ?? wheel;
      const mobile = matchMedia('(max-width: 959.5px)').matches;
      const destinationY = () => window.innerHeight * (mobile ? 0.34 : 0.5);
      const destinationTop = () => {
        const rect = target.getBoundingClientRect();
        return Math.max(0, window.scrollY + rect.top + rect.height / 2 - destinationY());
      };
      const arrived = () => {
        const rect = target.getBoundingClientRect();
        return Math.abs(rect.top + rect.height / 2 - destinationY()) <= 22;
      };
      const settle = (force = false) => {
        if (cancelled || spotlightRunRef.current !== run || (!force && !arrived())) return false;
        detach();
        setSpotlight((current) => current?.run === run
          ? { ...current, phase: 'settled' }
          : current);
        if (spotlightArrivalCleanupRef.current === cleanup) {
          spotlightArrivalCleanupRef.current = null;
        }
        return true;
      };

      if (motion === 'instant') {
        const root = document.documentElement;
        const previous = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        window.scrollTo({ top: destinationTop(), behavior: 'auto' });
        root.style.scrollBehavior = previous;
        wheel.focus({ preventScroll: true });
        detach();
        if (spotlightArrivalCleanupRef.current === cleanup) {
          spotlightArrivalCleanupRef.current = null;
        }
        return;
      }

      window.scrollTo({ top: destinationTop(), behavior: 'smooth' });
      wheel.focus({ preventScroll: true });
      scrollEndHandler = () => { settle(); };
      window.addEventListener('scrollend', scrollEndHandler, { passive: true });
      const watchPosition = () => {
        if (settle()) return;
        if (!cancelled && spotlightRunRef.current === run) {
          watchFrame = requestAnimationFrame(watchPosition);
        }
      };
      watchFrame = requestAnimationFrame(watchPosition);
      fallback = window.setTimeout(() => {
        if (cancelled || spotlightRunRef.current !== run) return;
        const root = document.documentElement;
        const previous = root.style.scrollBehavior;
        root.style.scrollBehavior = 'auto';
        window.scrollTo({ top: destinationTop(), behavior: 'auto' });
        root.style.scrollBehavior = previous;
        settle(true);
      }, 1400);
    });
  }

  // A `?sel=` deep link applies once, after the first computed scene.
  useEffect(() => {
    if (!scene || selFromUrl.current) return;
    selFromUrl.current = true;
    const id = new URLSearchParams(window.location.search).get('sel');
    const ref = id ? parseEntityId(id) : null;
    if (ref && sceneHas(scene, ref)) {
      if (ref.kind === 'body' || ref.kind === 'aspect') openDetailForSelection();
      setSelection(ref);
    }
  }, [scene]);

  // Expose placements with the result unless the visitor chose to collapse them.
  useEffect(() => {
    if (mode !== 'full') return;
    try {
      const stored = localStorage.getItem(DETAIL_STORAGE_KEY);
      if (stored === 'closed') {
        detailPreferenceRef.current = 'closed';
        setDetailOpen(false);
      }
    } catch { /* Storage unavailable. Keep placements open. */ }
  }, []);

  // The first-reading prompt is a device preference, just like exact-data
  // disclosure. Delay its first paint until the stored state is known so a
  // dismissed or completed prompt never flashes back during hydration.
  useEffect(() => {
    if (mode === 'full') {
      try {
        setFirstReading(readFirstReadingProgress(localStorage));
      } catch { /* blocked storage keeps the unopened default */ }
    }
    setFirstReadingLoaded(true);
  }, []);

  // An English result offers the chart reader (ChartReveal), so the short
  // guide to the wheel is neither offered beside it nor counted as seen.
  const readerOffered = Boolean(reveal && readBigThree);
  // Names what is in use on the full wheel, so a beginner's phone goes back to that wheel for each new thing (ChartReveal).
  const wheelInUse = selection || tourOpen || lens !== 'natal' || depthOpen
    ? [selection && entityId(selection), tourOpen && 'guide', lens, depthOpen && 'depth', spotlightRunRef.current].join(' ') : '';
  useEffect(() => {
    if (!chart || mode !== 'full' || !firstReadingLoaded || tourOpen || readerOffered) return;
    if (firstReading.status !== 'not_started' && firstReading.status !== 'in_progress') return;
    const key = `${chart.input.utc.toISOString()}:${firstReading.status}`;
    if (firstReadingImpressionRef.current === key) return;
    firstReadingImpressionRef.current = key;
    track('first_reading_prompt', {
      action: firstReading.status === 'in_progress' ? 'resume_view' : 'view',
    });
  }, [chart, mode, firstReadingLoaded, firstReading.status, tourOpen, readerOffered]);

  function onDetailToggle(e: Event) {
    const open = (e.currentTarget as HTMLDetailsElement).open;
    setDetailOpen(open);
    const preference = open ? 'open' : 'closed';
    // A delayed DOM event for the mount-restored value is not a new visitor
    // interaction. The validated preference was read exactly once on mount.
    if (detailPreferenceRef.current === preference) return;
    detailPreferenceRef.current = preference;
    try {
      localStorage.setItem(DETAIL_STORAGE_KEY, preference);
    } catch { /* device preference is best effort */ }
    track('detail_toggle', { to: open ? 'full' : 'plain' });
  }

  // Recompute: keep the selection when the entity survives, clear it when
  // it doesn't (e.g. houses gone on a no-time chart).
  useEffect(() => {
    if (!scene || !selection) return;
    if (!sceneHas(scene, selection)) applySelect(null);
  }, [scene]);

  // Hiding the house layer clears a house selection; filtering an aspect
  // type off clears a selected aspect of that type — never leave the wheel
  // dimmed around a mark that is no longer rendered.
  useEffect(() => {
    if (!showHouses && selection?.kind === 'house') applySelect(null);
  }, [showHouses]);
  useEffect(() => {
    if (selection?.kind === 'aspect' && !aspectTypes.includes(selection.type)) applySelect(null);
  }, [aspectTypes]);

  function onWheelKeyDown(e: KeyboardEvent) {
    if (!scene) return;
    // Only keys pressed on the wheelbox itself — buttons inside the stage
    // (layer chips) keep their native keyboard behavior.
    if (e.target !== e.currentTarget) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      // Cycle order: bodies by longitude, then the marked angles — so the
      // ASC/MC inspector notes are reachable without a pointer.
      const cycle: EntityRef[] = [
        ...[...scene.bodies].sort((a, b) => a.lon - b.lon)
          .map((b): EntityRef => ({ kind: 'body', body: b.body })),
        ...(scene.angles
          ? [{ kind: 'angle', angle: 'asc' } as EntityRef, { kind: 'angle', angle: 'mc' } as EntityRef]
          : []),
      ];
      const at = selection ? cycle.findIndex((c) => entityId(c) === entityId(selection)) : -1;
      const step = e.key === 'ArrowRight' ? 1 : -1;
      const next = at === -1
        ? (step === 1 ? cycle[0] : cycle[cycle.length - 1])
        : cycle[(at + step + cycle.length) % cycle.length];
      applySelect(next);
    } else if (e.key === 'Enter' && selection) {
      e.preventDefault();
      (document.querySelector('[data-inspector-heading]') as HTMLElement | null)?.focus();
    } else if (e.key === 'Escape') {
      // First Escape clears a selection; a second (or a bare one) ends the
      // tour. The tour card handles its own Escape and stops propagation.
      if (selection) applySelect(null);
      else if (tourOpen) exitTour();
    }
  }

  /**
   * No chart has come for this link: the form takes its place and says why it is empty, once.
   * `unchecked` when the check failed or has not ended, so that the chart may still come.
   */
  function sayNoChart(unchecked = false, stillTrue = () => true): void {
    const handoffId = profileHandoffIdRef.current;
    const say = (speak: () => void) => {
      if (arrivalSaidRef.current || handoffId !== profileHandoffIdRef.current || !stillTrue()) return;
      arrivalSaidRef.current = true;
      speak();
    };
    void import('./chart-arrival-copy').then(({ SAVED_CHART_UNAVAILABLE, SAVED_CHART_UNCHECKED }) => say(() => {
      const { why, next } = (unchecked ? SAVED_CHART_UNCHECKED : SAVED_CHART_UNAVAILABLE)[locale];
      // A line above a form that is already on screen would push it down, so a late one joins its errors.
      if (chartIsOpening()) setArrivalNote(`${why} ${next}`);
      else setError(why);
    }), () => say(() => setError(t(locale, 'chartError'))));
  }

  /** No event tells a page that its saved charts stay locked, so the decision is asked for. */
  function sayWhenLocked(isWaiting: () => boolean): void {
    const stillLocked = () => isWaiting() && !profileAccessAllowed();
    if (!stillLocked()) return;
    const say = (access: ProfileWriteAccess) => {
      if (stillLocked()) sayNoChart(access === 'unavailable', stillLocked);
    };
    void import('../lib/account-v2/profile-access-request')
      .then(({ ensureProfileWriteAccess }) => ensureProfileWriteAccess(CHART_CHECK_WAIT_MS))
      .then(say, () => say('unavailable'));
  }

  // A shared chart arrives in the fragment. A v1 #c token carries birth
  // input and computes as before; a v2 #p token is loaded into a deliberately
  // reduced, read-only view. Never choose between two conflicting formats.
  useEffect(() => {
    if (mode !== 'full') return;
    const visitLoaded = loadVisit();
    const hash = window.location.hash;
    const params = new URLSearchParams(hash.slice(1));
    const nextSubjectMode = subjectModeFromHash(hash);
    const nextMineHandoff = mineHandoffFromHash(hash);
    const handoffOrigins = profileHandoffOriginsFromHash(hash);
    const clearFragment = () => history.replaceState(null, '', window.location.pathname + window.location.search);
    // A session handoff key, or a link made before birth details left links
    // (#c=, #mine=, #date=), leaves the address bar before anything else.
    if (hasHandoffOrLegacyDetails(hash)) clearFragment();

    // A Moon lookup or a birthday page hands its date (and optional time)
    // here without a place; the next needed field takes focus.
    const openDate = (handoff: { date: string; time: string | null }) => {
      setSavedCalendarContext(null);
      setDate(handoff.date);
      setCalendar('gregorian');
      setTime(handoff.time ?? '');
      setTimeKnown(handoff.time !== null);
      // A refused date says so on arrival, not only after a birthplace is typed.
      const refusal = birthDateRefusal(handoff.date);
      if (refusal) {
        setError(birthDateRefusalText(refusal));
        return;
      }
      queueMicrotask(() => formRef.current?.querySelector<HTMLElement>('#place')?.focus());
    };

    // A chart by value: a legacy #c= link, or an unsaved chart handed over
    // through this tab's session storage.
    const openDetails = (
      decoded: ShareChartInput,
      mine: MineHandoff | null,
      source: ChartComputedSource,
      profileOrigin = false,
      isOldStyle = false,
      savedCalendar?: { fromSavedChart?: true; savedCalendarUnknown?: boolean; calendarUnverified?: true },
    ) => {
      const effectiveSavedCalendar = savedCalendar
        ?? (source === 'shared_details' ? { fromSavedChart: true as const } : undefined);
      const linkCity: City = {
        name: decoded.place ?? (russianCopy?.chart.sharedBirthplace ?? 'Shared birthplace'),
        admin1: '', country: '',
        lat: decoded.lat, lon: decoded.lon, tz: decoded.tz, pop: 0,
      };
      setDate(decoded.date);
      setCalendar('gregorian');
      setStoredDate(decoded.date);
      setSavedCalendarContext(effectiveSavedCalendar && (!isOldStyle || effectiveSavedCalendar.savedCalendarUnknown !== undefined)
        ? {
            date: decoded.date,
            tz: linkCity.tz,
            calendar: isOldStyle ? 'julian' : 'gregorian',
            ...(effectiveSavedCalendar.fromSavedChart && !isOldStyle ? { fromSavedChart: true as const } : {}),
            savedCalendarUnknown: effectiveSavedCalendar.savedCalendarUnknown,
            ...(effectiveSavedCalendar.calendarUnverified && !isOldStyle ? { calendarUnverified: true as const } : {}),
          }
        : null);
      setTime(decoded.time ?? '');
      setTimeKnown(decoded.timeKnown);
      setCity(linkCity);
      setHouseSystem(decoded.houseSystem);
      setFromLink(source);
      setLinkName(decoded.name ?? null);
      setSubjectMode(nextSubjectMode);
      setMineHandoff(mine);
      setPositionsOnly(null);
      primaryProfileOriginRef.current = profileOrigin;
      primaryProfileChartIdRef.current = null;
      mineProfileOriginRef.current = (handoffOrigins.mine || profileOrigin) && mine !== null;
      clearFragment();
      const baseRun: RunInput = {
        date: decoded.date, time: decoded.time ?? '', timeKnown: decoded.timeKnown,
        fold: decoded.fold,
        city: linkCity, houseSystem: decoded.houseSystem,
        name: decoded.name,
        subjectMode: nextSubjectMode,
        mine,
        ...(effectiveSavedCalendar?.fromSavedChart && !isOldStyle ? { fromSavedChart: true } : {}),
        ...(effectiveSavedCalendar?.savedCalendarUnknown !== undefined
          ? { savedCalendarUnknown: effectiveSavedCalendar.savedCalendarUnknown }
          : {}),
        ...(effectiveSavedCalendar?.calendarUnverified && !isOldStyle ? { calendarUnverified: true } : {}),
      };
      if (!isOldStyle) {
        runChart(baseRun, false, source);
        return;
      }
      const writtenJulianDate = gregorianToJulian(decoded.date);
      if (!writtenJulianDate || writtenJulianDate >= CALENDAR_CHOICE_BEFORE) {
        runChart(baseRun, false, source);
        return;
      }
      setDate(writtenJulianDate);
      setCalendar('julian');
      setStoredDate('');
      const revision = inputRevisionRef.current;
      const accessGeneration = profileAccessGeneration.current;
      void loadBirthCalendar().then((mod) => {
        if (revision !== inputRevisionRef.current) return;
        const oldStyle = mod.oldStyleLine(locale, writtenJulianDate, decoded.date);
        const keepMine = !handoffOrigins.mine
          || (accessGeneration === profileAccessGeneration.current && profileAccessAllowed());
        runChart({ ...baseRun, mine: keepMine ? baseRun.mine : null, writtenJulianDate, oldStyle }, false, source);
      }, () => {
        if (revision !== inputRevisionRef.current) return;
        setError(calculationLoadMessage(locale));
      });
    };

    // The entry is read once and deleted; a missing or spent key shows the
    // normal empty form.
    if (params.has('h')) {
      const taken = takeChartHandoff(hash);
      if (taken?.kind === 'date') openDate(taken);
      else if (taken?.kind === 'chart') {
        savedArrivalRef.current = taken.profileOrigin === true;
        const mine: MineHandoff | null = taken.mine ? { kind: 'input', input: taken.mine } : nextMineHandoff;
        const savedCalendar = taken.fromSavedChart || typeof taken.savedCalendarUnknown === 'boolean'
          ? {
              ...(taken.fromSavedChart ? { fromSavedChart: true as const } : {}),
              savedCalendarUnknown: taken.savedCalendarUnknown,
              ...(taken.calendarUnverified ? { calendarUnverified: true as const } : {}),
            }
          : undefined;
        const open = () => openDetails(
          taken.input,
          mine,
          'fresh',
          taken.profileOrigin === true,
          taken.oldStyle === true,
          savedCalendar,
        );
        // An ordinary unsaved handoff can open at once. A profile-origin one
        // waits for a current grant, as the saved-chart id path does, so
        // inherited details are not filled while access is locked.
        if (!taken.profileOrigin || profileAccessAllowed()) {
          open();
          return;
        }
        let active = true;
        let resolving = false;
        const handoffId = profileHandoffIdRef.current + 1;
        profileHandoffIdRef.current = handoffId;
        const handoffIsCurrent = () => active && handoffId === profileHandoffIdRef.current;
        const resolveProfileOriginHandoff = () => {
          if (!handoffIsCurrent() || resolving || !profileAccessAllowed()) return;
          resolving = true;
          const accessGeneration = profileAccessGeneration.current;
          queueMicrotask(() => {
            resolving = false;
            if (!handoffIsCurrent() || !profileAccessAllowed()) return;
            if (accessGeneration !== profileAccessGeneration.current) {
              queueMicrotask(resolveProfileOriginHandoff);
              return;
            }
            active = false;
            window.removeEventListener('zodiacs:profile-access', onProfileAccess);
            open();
          });
        };
        const onProfileAccess = () => { queueMicrotask(resolveProfileOriginHandoff); };
        window.addEventListener('zodiacs:profile-access', onProfileAccess);
        resolveProfileOriginHandoff();
        sayWhenLocked(handoffIsCurrent);
        return () => {
          active = false;
          window.removeEventListener('zodiacs:profile-access', onProfileAccess);
        };
      }
      endChartOpening();
      return;
    }

    if (params.has('date')) {
      const handoff = dateHandoffFromHash(hash);
      clearFragment();
      if (!handoff) return;
      openDate(handoff);
      return;
    }

    if (params.has('profileChartId')) {
      const arrival = savedChartArrival(hash);
      clearFragment();
      if (!arrival) {
        setError(t(locale, 'chartError'));
        return;
      }
      savedArrivalRef.current = true;
      practiceArrivalRef.current = arrival.practice;
      return openProfileChart(arrival.id);
    }

    // An explicit shared, saved or dated link always wins. Direct visits and
    // reloads still open a blank form. The Chart tab resumes only this
    // reader, and never over an edit made while the handoff was loading or
    // typed before this form woke up.
    if ((!hash || hash === '#edit-details') && !window.location.search) {
      if (hash === '#edit-details') clearFragment();
      const untouched = profileHandoffIdRef.current;
      const typedEarly = [...(formRef.current?.querySelectorAll<HTMLInputElement>('#birth-date, #birth-time, #place') ?? [])]
        .some((field) => field.value !== field.defaultValue);
      let close = () => {};
      let dispose = () => {};
      let live = true;
      const panel = document.querySelector?.<HTMLElement>('[data-chart-reload] .bc-return');
      if (panel && !typedEarly) {
        void import('../lib/profile/chart-reload').then(({ offerResume }) => {
          if (!live || untouched !== profileHandoffIdRef.current) return;
          dispose = offerResume(panel, (id) => {
            close();
            close = openProfileChart(id);
          });
        }).catch(() => {}); // The profile and blank-form links work offline.
      }
      void visitLoaded.then(() => {
        if (!live) return;
        if (untouched === profileHandoffIdRef.current && !typedEarly && resumeChart()) {
          savedArrivalRef.current = chartIsOpening();
          close = openProfileChart(null);
        } else if (chartIsOpening()) endChartOpening();
      });
      return () => { live = false; dispose(); close(); };
    }

    // Opens a saved chart by its id, or with none the reader's own: this
    // visit's chart first, then the saved one marked as theirs.
    function openProfileChart(selectedId: string | null) {
      const resumeSelf = selectedId === null;
      const handoffId = profileHandoffIdRef.current + 1;
      profileHandoffIdRef.current = handoffId;
      let active = true;
      let resolving = false;
      const handoffIsCurrent = () => active && handoffId === profileHandoffIdRef.current;
      const onProfileAccess = () => { queueMicrotask(resolveCurrentProfileChart); };
      const resolveCurrentProfileChart = () => {
        if (!handoffIsCurrent() || resolving || !profileAccessAllowed()) return;
        resolving = true;
        const accessGeneration = profileAccessGeneration.current;
        void import('../lib/profile/profile-chart-handoff').then(({ loadProfileChart, loadProfileChartRunInput, loadSelfChartId, visitRunInput, revealEditForm }) => {
          resolving = false;
          if (!handoffIsCurrent() || !profileAccessAllowed()) return;
          if (accessGeneration !== profileAccessGeneration.current) {
            queueMicrotask(resolveCurrentProfileChart);
            return;
          }
          const visit = resumeSelf ? visitReading() : null;
          const profileChartId = resumeSelf && !visit ? loadSelfChartId() : selectedId;
          const input: RunInput | null = resumeSelf && !resumeChart(profileChartId) ? null
            : visit ? visitRunInput(visit)
            : profileChartId ? loadProfileChartRunInput(profileChartId) : null;
          active = false;
          window.removeEventListener('zodiacs:profile-access', onProfileAccess);
          if (!input) {
            // The Chart tab asks for no chart in particular, so there is nothing to explain.
            if (selectedId === null) {
              if (chartIsOpening()) endChartOpening();
              return;
            }
            const kept = loadProfileChart(selectedId);
            if (!kept) return sayNoChart();
            // Saved without a birthplace, so it cannot be drawn yet. Its date and time are filled in,
            // and the chart that the reader completes stays the same person's.
            primaryProfileOriginRef.current = true;
            setSubjectMode(kept.relationship === 'self' ? 'self' : 'other');
            setLinkName(kept.name);
            setStoredDate(kept.birth.date);
            setArrivalNote('');
            setError('');
            endChartOpening();
            openDate({ date: kept.birth.date, time: kept.birth.timeKnown ? kept.birth.time : null });
            return;
          }
          const linkCity = input.city;
          primaryProfileOriginRef.current = true;
          primaryProfileChartIdRef.current = profileChartId;
          selfChartIdRef.current = loadSelfChartId();
          mineProfileOriginRef.current = false;
          if (input.writtenJulianDate) {
            setDate(input.writtenJulianDate);
            setCalendar('julian');
          } else {
            setDate(input.date);
            setCalendar('gregorian');
          }
          if (!visit) setStoredDate(input.date);
          setSavedCalendarContext(visit && !input.fromSavedChart ? null : {
            date: input.date,
            tz: linkCity.tz,
            calendar: input.writtenJulianDate ? 'julian' : 'gregorian',
            fromSavedChart: true,
            savedCalendarUnknown: input.savedCalendarUnknown,
            ...(input.calendarUnverified ? { calendarUnverified: true } : {}),
          });
          setTime(input.time);
          setTimeKnown(input.timeKnown);
          setCity(linkCity);
          setHouseSystem(input.houseSystem);
          setFromLink('fresh');
          setLinkName(input.name ?? null);
          setPositionsOnly(null);
          if (resumeSelf && hash === '#edit-details') {
            setEditingDetails(true);
            revealEditForm(formRef);
            return;
          }
          if (input.writtenJulianDate && !input.oldStyle) {
            const revision = inputRevisionRef.current;
            void loadBirthCalendar().then((mod) => {
              if (revision !== inputRevisionRef.current) return;
              const oldStyle = mod.oldStyleLine(locale, input.writtenJulianDate!, input.date);
              void runChart({ ...input, oldStyle }, false, 'fresh', null, resumeSelf);
            }, () => {
              if (revision !== inputRevisionRef.current) return;
              void runChart(input, false, 'fresh', null, resumeSelf);
            });
            return;
          }
          void runChart(input, false, 'fresh', null, resumeSelf);
        }).catch(() => {
          resolving = false;
          if (handoffIsCurrent() && accessGeneration === profileAccessGeneration.current) {
            setError(t(locale, 'chartError'));
          }
        });
      };
      window.addEventListener('zodiacs:profile-access', onProfileAccess);
      resolveCurrentProfileChart();
      if (!resumeSelf || chartIsOpening()) sayWhenLocked(handoffIsCurrent);
      return () => {
        active = false;
        window.removeEventListener('zodiacs:profile-access', onProfileAccess);
      };
    }

    let active = true;
    const revision = inputRevisionRef.current;
    const initialRun = runChartIdRef.current;
    const importAccessGeneration = profileAccessGeneration.current;
    const importIsCurrent = () => active && revision === inputRevisionRef.current
      && initialRun === runChartIdRef.current;

    if (params.has('c') && params.has('p')) {
      clearFragment();
      import('./PositionsShareSurface')
        .then((surface) => {
          if (importIsCurrent()) setError(surface.shareText(locale, 'shareLinkAmbiguous'));
        })
        .catch(() => {
          if (importIsCurrent()) setError(t(locale, 'chartError'));
        });
      return () => { active = false; };
    }

    if (params.has('p')) {
      const token = params.get('p') ?? '';
      import('./PositionsShareSurface')
        .then((surface) => {
          if (!importIsCurrent()) return;
          const decoded = surface.decodePositionsToken(token);
          if (!decoded) {
            setError(surface.shareText(locale, 'positionsLinkInvalid'));
            return;
          }
          const admittedMine = !handoffOrigins.mine || (profileAccessAllowed()
            && importAccessGeneration === profileAccessGeneration.current)
            ? nextMineHandoff : null;
          clearResult();
          shareRuntimeRef.current.surface = surface;
          setPositionsOnly(decoded);
          setSubjectMode(nextSubjectMode);
          setMineHandoff(admittedMine);
          primaryProfileOriginRef.current = false;
          primaryProfileChartIdRef.current = null;
          mineProfileOriginRef.current = handoffOrigins.mine && admittedMine !== null;
          track('chart_computed', { mode, source: 'shared_positions' });
          clearFragment();
        })
        .catch(() => {
          if (importIsCurrent()) setError(t(locale, 'chartError'));
        });
      return () => { active = false; };
    }

    const token = params.get('c');
    if (!token) return;
    const linked = decodeChartLink(token);
    if (!linked) return;
    openDetails(linked, nextMineHandoff, 'shared_details');
  }, []);

  // A reload can restore a scroll position from much further down a long
  // reading. Remember only the layout, never a chart, its ID or any input.
  function markResultLayout(grid: Element | null | undefined, visible: boolean) {
    if (!grid || location.pathname !== '/birth-chart/') return;
    try {
      const state = history.state;
      if (visible && state === null) {
        history.replaceState({ chartResultLayout: true }, '');
      } else if (!visible && state?.chartResultLayout === true) {
        if (document.documentElement.dataset.chartReload === 'reload') grid.setAttribute('data-result-reload', '');
        const { chartResultLayout: _, ...rest } = state;
        history.replaceState(Object.keys(rest).length ? rest : null, '');
      }
    } catch { /* With history blocked the recovery links still work. */ }
  }

  const formSummary = levels && chart ? computedInput : null;
  const hasResult = Boolean(chart || positionsOnly);
  useLayoutEffect(() => {
    const grid = formRef.current?.closest('.bc-grid');
    grid?.toggleAttribute('data-chart-result', hasResult);
    markResultLayout(grid, hasResult);
    // A discarded result returns through the loading screen. Put the wheel
    // in place before the first paint without that screen.
    if (hasResult && resumed && document.documentElement.dataset.chartReload === 'back_forward') {
      resultRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' });
    }
    return () => grid?.removeAttribute('data-chart-result');
  }, [hasResult, resumed]);
  // The form comes back as soon as it has something to say.
  useLayoutEffect(() => { if (error || arrivalNote) endChartOpening(); }, [error, arrivalNote]);

  useLayoutEffect(() => {
    if (busy || !focusAfterComputeRef.current) return;
    if (error) {
      errorRef.current?.focus();
      focusAfterComputeRef.current = false;
      return;
    }
    if (chart && waitingChart !== chart) {
      resultHeadingRef.current?.focus();
      focusAfterComputeRef.current = false;
    }
  }, [busy, error, chart]);

  async function runChart(
    input: RunInput,
    focusAfterCompute: boolean,
    source: ChartComputedSource = 'fresh',
    comparison: { moonWasUncertain: boolean } | null = null,
    resuming = false,
  ) {
    advanceInputRevision();
    clearResult();
    // A birth date less than 13 years ago, or one still to come, is refused
    // before anything is loaded or computed: a typed date, a handoff, a
    // legacy link and a saved chart alike. input.date is the Gregorian date.
    const refusal = birthDateRefusal(input.date);
    if (refusal) {
      runChartIdRef.current += 1;
      focusAfterComputeRef.current = focusAfterCompute;
      setBusy(false);
      setError(birthDateRefusalText(refusal));
      return;
    }
    const runInputRevision = inputRevisionRef.current;
    const localDateReferenceFailure = new Error('Could not establish a calculation time within the local date.');
    const accessGeneration = profileAccessGeneration.current;
    const requiresProfileAccess = primaryProfileOriginRef.current;
    const runId = runChartIdRef.current + 1;
    runChartIdRef.current = runId;
    const runIsCurrent = () => (
      runId === runChartIdRef.current
      && runInputRevision === inputRevisionRef.current
      && (!requiresProfileAccess || (
        accessGeneration === profileAccessGeneration.current
        && profileAccessAllowed()
      ))
    );
    focusAfterComputeRef.current = focusAfterCompute;
    setBusy(true);
    setError('');
    setSaved('idle');
    setMatchedName(null);
    saveAsOtherRef.current = false;
    setSavePromptOpen(false);
    setA2hsHint(null);
    setCard('busy');
    setSubjectMode(input.subjectMode ?? 'self');
    setMineHandoff(input.mine ?? null);
    try {
      const plainFirst = mode === 'full' && showsEnglishInterpretation && !practising()
        && document.documentElement?.dataset?.level === 'beginner' && matchMedia('(width < 920px)').matches;
      if (plainFirst) {
        // Let the form acknowledge the tap before the module loader starts
        // resolving the dependencies for the optional chart controls.
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (!runIsCurrent()) return;
      }
      const signatureModule = mode === 'full' && showsEnglishInterpretation
        ? import('../lib/chart-signature').catch(() => null)
        : null;
      if (mode === 'full' && !chartActionDockModule) requestChartControls();
      if (mode === 'full') {
        void import('./CalendarSubscribe').then(setCalendarSurface, () => {});
        if (showsEnglishInterpretation) {
          void import('./CommunicationRead').then(setCommunicationSurface, () => {});
          void import('./ApproachRead').then(setApproachSurface, () => {});
        }
      }
      // Early dates also download the local mean time table and the zone's
      // pinned history; the downloads run together. A rejection is observed
      // by the loader itself.
      // On a reopened historical chart the calendar choices above the
      // result can otherwise arrive after the scroll and move it a full row.
      const calendarReady = (input.writtenJulianDate ?? input.date) < CALENDAR_CHOICE_BEFORE
        ? loadBirthCalendar().catch(() => null) : null;
      const wheelReady = mode === 'full' ? loadWheel() : null;
      const receiptReady = mode === 'full' ? loadCalculatorReceipt().catch(() => null) : null;
      const noticesReady = loadNotices();
      const localTimeReady = prepareLocalTime(input.date, input.city.tz);
      // Optional: a failed download leaves the cards without their reading line.
      const readingsReady = showsEnglishInterpretation
        ? loadInterpretations().then((module) => module.bigThree, () => null)
        : null;
      // Optional too: a failed download leaves the result without its opening line.
      const mirrorReady = mode === 'full' && showsEnglishInterpretation
        ? loadChartMirror().catch(() => null)
        : null;
      // Optional too: a failed download leaves the result without the way into the chart reader.
      const revealReady = mode === 'full' && showsEnglishInterpretation
        ? loadChartReveal().catch(() => null)
        : null;
      // Another tool's chart may be saved here under a name. The line that says whose it is stands
      // above the result, so the name comes with it. Optional too.
      const savedNames = chartIsOpening() && !input.name ? import('../lib/profile/store').catch(() => null) : null;
      const practiceReady = showsEnglishInterpretation && primaryProfileChartIdRef.current
        ? loadPractice().then((module) => setPractice(() => module.default), () => setPractice(null))
        : null;
      const engine = await loadEngine();
      if (!runIsCurrent()) return;
      await localTimeReady;
      const wheel = await wheelReady;
      const noticesModule = await noticesReady;
      const names = await savedNames;
      if (calendarReady) {
        // A stalled optional control cannot hold the result indefinitely.
        await Promise.race([calendarReady, new Promise((resolve) => setTimeout(resolve, 8_000))]);
      }
      if (!runIsCurrent()) return;
      if (readingsReady) {
        const read = await readingsReady;
        if (!runIsCurrent()) return;
        if (read) setReadBigThree(() => read);
      }
      if (mirrorReady) {
        const module = await mirrorReady;
        if (!runIsCurrent()) return;
        if (module) setMirror(module);
      }
      if (revealReady) {
        const module = await revealReady;
        if (!runIsCurrent()) return;
        if (module) setReveal(module);
      }
      // Practice opens at its exercise, so its result waits for the reading that holds it and for
      // the parts that would move it or change under it: the opening line and the section below.
      // A file that never answers holds the chart back for 8 seconds at most.
      if (practising()) {
        await Promise.race([
          Promise.allSettled([loadChartControls(), practiceReady, signatureModule, import('./ApproachRead')]),
          new Promise((resolve) => { setTimeout(resolve, 8_000); }),
        ]);
        if (!runIsCurrent()) return;
        // An exercise still on its way by then is said not to have loaded; if it arrives, it takes that line's place.
        setPractice((current: ReadingPathProps['Practice']) => current ?? null);
      }
      // Only a failed optional download falls back. Calculation errors never retry.
      const receiptModule = receiptReady ? await receiptReady : null;
      if (!runIsCurrent()) return;
      if (plainFirst) {
        // Keep the zone rules separate from the module downloads.
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (!runIsCurrent()) return;
      }
      const effectiveTime = input.timeKnown ? input.time : '12:00';
      const reconstructedCalendar = Boolean(input.fromSavedChart && input.savedCalendarUnknown === undefined);
      const resolved = resolveLocalToUtc(input.date, effectiveTime, input.city.tz, {
        longitude: input.city.lon,
        writtenJulianDate: input.writtenJulianDate,
        reconstructedCalendar,
        fold: input.fold,
        savedUtc: input.savedUtc,
      });
      if (input.timeKnown && resolved.flags.includes('dst-fold')) {
        const { default: View } = await import('./RepeatedTime');
        if (!runIsCurrent()) return;
        const selected = input.fold ?? (input.savedUtc === resolved.utc.toISOString()
          ? resolved.fold ?? 'earlier' : undefined);
        const other = resolveLocalToUtc(input.date, effectiveTime, input.city.tz, {
          longitude: input.city.lon,
          writtenJulianDate: input.writtenJulianDate,
          reconstructedCalendar,
          fold: resolved.fold === 'later' ? 'earlier' : 'later',
        });
        const times = resolved.fold === 'later'
          ? { earlier: other, later: resolved } : { earlier: resolved, later: other };
        const chooseTime = (fold?: RunInput['fold']) => {
          if (!runIsCurrent() || (fold && fold === selected)) return;
          // The other occurrence and an unknown time are new inputs. Drop
          // the old saved ID, but keep the access guard for the whole page.
          const ownEdit = source === 'fresh' && input.subjectMode === 'self'
            && primaryProfileChartIdRef.current !== null;
          if (selected || primaryProfileChartIdRef.current) invalidateProfileHandoff();
          if (ownEdit) {
            setFromLink(false);
            setLinkName(null);
          }
          if (!fold) setTimeKnown(false);
          void runChart({
            ...input, fold, savedUtc: undefined,
            ...(ownEdit ? { name: undefined } : {}),
            ...(!fold ? { timeKnown: false, time: '' } : {}),
          }, true, source, fold ? comparison : null);
        };
        setRepeated({ View, props: {
          locale, selected, times, engine, time: input.time, latitude: input.city.lat, longitude: input.city.lon,
          otherPerson: input.subjectMode === 'other',
          onChoose: chooseTime,
          onUnknown: mode === 'rising' ? undefined : () => chooseTime(),
        } });
        if (!selected) {
          endChartOpening();
          setCard('idle');
          return;
        }
      }
      let referenceAssessment: LocalDateReferenceAssessment | null = null;
      if (!input.timeKnown) {
        try {
          referenceAssessment = assessLocalDateReference(input.date, resolved.utc, input.city.tz);
        } catch { throw localDateReferenceFailure; }
        if (referenceAssessment.referenceStatus !== 'member') throw localDateReferenceFailure;
      }
      const resolvedFlags = input.savedCalendarUnknown === undefined
        ? resolved.flags
        : input.savedCalendarUnknown && input.date >= '1582-10-05' && input.date <= '1918-02-26'
          ? [...resolved.flags.filter((flag) => flag !== 'calendar-unknown'), 'calendar-unknown' as const]
          : resolved.flags.filter((flag) => flag !== 'calendar-unknown');
      const calculationInput = {
        utc: resolved.utc,
        latitude: input.city.lat,
        longitude: input.city.lon,
        houseSystem: input.houseSystem,
        timeKnown: input.timeKnown,
        flags: resolvedFlags,
      };
      if (plainFirst) {
        // Zone resolution can compile a whole set of historical rules.
        // Yield before the independent ephemeris work on slower devices.
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (!runIsCurrent()) return;
      }
      const capture = plainFirst ? receiptModule?.computePhoneReceipt : receiptModule?.computeCalculatorReceipt;
      const portable = await capture?.(calculationInput, {
        date: input.date,
        time: effectiveTime,
        timeZone: input.city.tz,
        offsetMinutes: resolved.offsetMinutes,
        ...(resolved.fold ? { fold: resolved.fold } : {}),
        reference: input.timeKnown ? 'supplied-instant' : 'local-noon',
        ...(input.writtenJulianDate ? { calendar: 'julian' as const, writtenDate: input.writtenJulianDate } : {}),
      });
      if (!runIsCurrent()) return;
      const result = portable ? portable.chart : engine.computeChart(calculationInput);
      if (!runIsCurrent()) return;
      const nextEngine2Notices = noticesModule.resolveEngine2Notices(locale, result.flags, {
        convertedFromJulian: Boolean(input.oldStyle || input.writtenJulianDate),
        fromSavedChart: Boolean(input.fromSavedChart),
      });
      if (!runIsCurrent()) return;
      const computedSun = result.bodies.find((body) => body.body === 'Sun');
      const computedSunSlug = computedSun ? signForLongitude(computedSun.lon).slug : null;
      let nextMoonAmbiguous = false;

      if (!input.timeKnown) {
        // A reference instant does not verify the Moon's possible signs across
        // the birth date; the date's own limits can. One sign when the Moon
        // held it all day, both when it changed sign, and empty candidates
        // (the existing unresolved state) when those limits are not
        // established. The numerical chart and portable receipt remain the
        // reference result.
        result.moonSignCandidates = referenceAssessment ? await localDateMoonSigns({
          date: input.date, place: input.city, assessment: referenceAssessment, referenceFlags: resolvedFlags,
          moonLongitude: (utc) => engine.bodyLongitude('Moon', utc),
        }) : [];
        nextMoonAmbiguous = moonIsUncertain(result);
      }
      if (!runIsCurrent()) return;
      const owner: ChartResultOwner = {
        chart: result, runId, inputRevision: runInputRevision, accessGeneration, requiresProfileAccess,
      };
      if (plainFirst) {
        // Calculation and first render are independent tasks. An edit
        // during either one still cancels this result.
        await new Promise((resolve) => setTimeout(resolve, 0));
        if (!runIsCurrent()) return;
        // replaceState can force layout. Mark the confirmed result before
        // changing the DOM, so the first wheel needs only its normal layout.
        markResultLayout(formRef.current?.closest('.bc-grid'), true);
        setWaitingChart(result);
      }
      setStageRequested(!plainFirst);
      setReadingRequested(!plainFirst);
      resultOwnerRef.current = owner;
      if (wheel) setWheel(wheel);
      setTimeUpdate(comparison);
      setMobilePlacement(0);
      setResultCount((count) => count + 1);
      // Before the result is drawn, so nothing in it is ever measured while it is hidden.
      endChartOpening();
      setArrivalNote('');
      let matched: string | null = null;
      try {
        if (names) {
          matched = names.findMatchingChart({
            birth: { date: input.date, time: input.timeKnown ? input.time : null, timeKnown: input.timeKnown, place: input.city },
            summary: { houseSystem: result.houses?.system ?? input.houseSystem, ...(result.flags.includes('dst-fold') ? { utcISO: result.input.utc.toISOString(), flags: result.flags } : {}) },
          })?.name ?? null;
          setMatchedName(matched);
        }
      } catch { /* A damaged entry among the saved charts costs the name, not the chart. */ }
      setChart(result);
      setOnMeanTime(resolved.localMeanTime !== undefined);
      // The reader's own chart is saved already when the Chart tab reopens it,
      // and when Saved charts opens it unnamed, as long as it is the one chart
      // marked as theirs, which Today reads. Charts saved under a person's
      // name, other people's, and either of two charts marked as the reader's
      // keep their save button: saving one makes it the chart Today reads.
      const reopened = resuming || (Boolean(primaryProfileChartIdRef.current)
        && primaryProfileChartIdRef.current === selfChartIdRef.current && input.subjectMode === 'self'
        && (!input.name || automaticNames(computedSun ? signForLongitude(computedSun.lon) : null, input.date).includes(input.name)));
      setResumed(reopened);
      if (reopened && primaryProfileChartIdRef.current) setSaved('saved');
      // Only a successful, deliberate full calculation for oneself becomes
      // the visit reading. Shared receivers, imports and saved people cannot
      // replace it. Returning through the dock is not another calculation.
      const calendarChecked = !input.fromSavedChart
        || (input.savedCalendarUnknown !== undefined && !input.calendarUnverified);
      // A corrected profile chart can be a visit even if sync did not
      // preserve the original calendar check. Never promote that check.
      const profileEdit = requiresProfileAccess && input.fromSavedChart && !primaryProfileChartIdRef.current;
      if (mode === 'full' && focusAfterCompute && source === 'fresh'
        && input.subjectMode === 'self' && !input.name && (calendarChecked || profileEdit)) {
        const { name, admin1, country, lat, lon, tz } = input.city;
        const now = new Date().toISOString();
        rememberVisit({
          oldStyle: input.oldStyle, writtenJulianDate: input.writtenJulianDate,
          ...(input.timeKnown && resolved.flags.includes('dst-fold') ? { fold: resolved.fold ?? 'earlier' } : {}),
          chart: {
            id: 'visit', name: '', relationship: 'self', createdAt: now, updatedAt: now,
            birth: {
              date: input.date, time: input.timeKnown ? input.time : null, timeKnown: input.timeKnown,
              place: { name, admin1, country, lat, lon, tz },
            },
            summary: {
              engineVersion: ENGINE_VERSION, utcISO: result.input.utc.toISOString(),
              houseSystem: input.houseSystem,
              bodies: result.bodies.map(({ body, lon, retrograde }) => ({ body, lon, retrograde })),
              angles: result.angles && input.timeKnown ? { asc: result.angles.asc, mc: result.angles.mc } : null,
              flags: result.flags, ...(calendarChecked ? { calendarChecked: true as const } : {}),
            },
          },
        });
      }
      setEngine2Notices(nextEngine2Notices);
      if (portable && receiptModule) {
        const captured: ChartReceiptExport = {
          download: receiptModule.downloadCalculationReceipt,
          ...owner, envelopeJson: portable.envelopeJson,
        };
        receiptExportRef.current = captured;
        setReceiptExport(captured);
      }
      if (signatureModule) {
        void signatureModule.then((module) => {
          if (!runIsCurrent() || !module) return;
          const nextSignature = module.chartSignature(result, locale);
          if (runIsCurrent()) setSignature(nextSignature);
        }, () => {});
      }
      setMoonAmbiguous(nextMoonAmbiguous);

      setComputedInput({ ...input, city: { ...input.city } });
      setShareInput({
        date: input.date,
        time: input.timeKnown ? input.time : null,
        timeKnown: input.timeKnown,
        ...(input.timeKnown && resolved.flags.includes('dst-fold') ? { fold: resolved.fold ?? 'earlier' } : {}),
        lat: input.city.lat,
        lon: input.city.lon,
        tz: input.city.tz,
        place: input.city.name || undefined,
        houseSystem: input.houseSystem,
        ...(input.name ? { name: input.name } : {}),
      });
      void import('./PositionsShareSurface').then(async (surface) => {
        if (!runIsCurrent()) return;
        if (plainFirst) {
          // The options dialog works immediately. Prepare the one-tap
          // fallback once the result has painted, away from the first tap.
          await new Promise<void>((resolve) => setTimeout(resolve, 1400));
          if (!runIsCurrent()) return;
        }
        // Rasterizing the export can occupy a phone's main thread for several
        // frames. CSS owns the entrance; only the background export waits.
        const wheel = resultRef.current?.querySelector('.wheel--settle');
        if (wheel) {
          const lastCard = resultRef.current?.querySelector('.calc__three > :last-child');
          const entrance = [...wheel.getAnimations(), ...(lastCard?.getAnimations() ?? [])];
          await Promise.allSettled(entrance.map((animation) => animation.finished));
          if (!runIsCurrent()) return;
        }
        const prepared = await surface.preparePrimaryShareArtifact(result, mode, locale, nextMoonAmbiguous, input.date);
        if (!runIsCurrent()) return;
        shareRuntimeRef.current.primary = { artifact: prepared, share: surface.sharePrimaryArtifact };
        setCard('idle');
      }).catch((shareError) => {
        console.error(shareError);
        if (runIsCurrent()) setCard('error');
      });
      const contextId = chartContextIdRef.current + 1;
      chartContextIdRef.current = contextId;
      clearPostChartContext();
      if (!resuming) {
        track('result_rendered', { mode });
        track('chart_computed', { mode, source });
        if (locale !== 'ru') void import('./PwaInstallPrompt').then(setPwaInstallModule, () => {});
        setPwaComputationCount((count) => count + 1);
      }
      // Whose chart this is. Only the reader's own chart, calculated here or
      // reopened as theirs, may choose the daily email's sign for them; a
      // chart under a person's name, someone else's, or one opened from a
      // link leaves the sign for the reader to pick (capture-enhancement.js).
      const ownNames = automaticNames(computedSun ? signForLongitude(computedSun.lon) : null, input.date);
      const personNamed = [input.name, matched].some((name) => Boolean(name) && !ownNames.includes(name as string));
      const chartOwner: 'self' | 'other' | 'shared' = input.subjectMode === 'other' || personNamed
        ? 'other'
        : reopened || source === 'fresh' ? 'self' : 'shared';
      window.dispatchEvent(new CustomEvent('zodiacs:chart-computed', {
        detail: {
          mode,
          sunSign: input.timeKnown && computedSun ? signForLongitude(computedSun.lon).slug : undefined,
          owner: chartOwner,
          contextId,
        },
      }));
      requestAnimationFrame(() => {
        if (!runIsCurrent()) return;
        const exercise = practising() ? document.getElementById('learning-practice-title') : null;
        if (exercise) {
          exercise.focus({ preventScroll: true });
          exercise.scrollIntoView({ behavior: 'instant', block: 'start' });
          return;
        }
        if (plainFirst && focusAfterComputeRef.current) {
          // Share this frame's layout with scrolling. Focusing the clipped
          // title during render would first scroll it into view on its own.
          resultHeadingRef.current?.focus({ preventScroll: true });
          focusAfterComputeRef.current = false;
        }
        // Put the first wheel in view before its entrance. Smooth scrolling
        // during the reveal also makes the phone lay out intervening sections.
        const instant = (mode === 'full' && resultCount === 0)
          || matchMedia('(prefers-reduced-motion: reduce)').matches;
        resultRef.current?.scrollIntoView({ behavior: instant ? 'instant' : 'smooth', block: 'start' });
      });
    } catch (err) {
      if (!runIsCurrent()) return;
      runChartIdRef.current += 1;
      clearResult();
      setBusy(false);
      setError(err === localDateReferenceFailure ? t(locale, 'localDateReferenceError')
        : calculationError(err, locale, t(locale, 'chartError')));
      console.error(err);
    } finally {
      if (runId === runChartIdRef.current) setBusy(false);
    }
  }

  function receiptExportIsCurrent(captured: ChartReceiptExport | null): captured is ChartReceiptExport {
    return captured !== null && captured === receiptExportRef.current && captured.chart === chart
      && captured.runId === runChartIdRef.current
      && captured.inputRevision === inputRevisionRef.current
      && !(captured.requiresProfileAccess && (
        captured.accessGeneration !== profileAccessGeneration.current || !profileAccessAllowed()
      ));
  }

  /**
   * Explicit "keep on this device". The exact bytes and the scope are
   * captured before any await; the result is re-checked after each await and
   * a stale completion shows nothing. An uncertain outcome is stated, never
   * retried: the visitor reconciles under Profile.
   */
  async function keepRecord(): Promise<void> {
    const captured = receiptExportRef.current;
    const scope = recordScopeRef.current;
    const api = recordAccessRef.current;
    if (!receiptExportIsCurrent(captured) || recordKeep === 'busy') return;
    if (!scope || !api) {
      // The scope is being replaced (a change in another tab or in the
      // sign-in state landed between the click and the re-render that
      // disables the button): nothing was stored, and the visitor is told.
      setRecordKeep('changed');
      return;
    }
    // A click while the scope is being replaced (another tab changed the
    // records, or the sign-in state moved) stores nothing and says so; the
    // re-open already scheduled keeps this outcome until the next click.
    if (scope.epoch !== api.savedRecordEvaluation()) { setRecordKeep('changed'); return; }
    if (!scope.canSave) { setRecordKeep('read-only'); return; }
    // A scope change during the commit must not swallow the outcome: the
    // store reports it as uncertain and that is what the visitor is told.
    const run = recordResultRunRef.current;
    const envelopeJson = captured.envelopeJson;
    // The exact bytes are the record; the store re-serializes the parsed
    // envelope canonically and the confirmation below checks equality.
    const envelope = api.parseCalculationEnvelope(envelopeJson);
    if (!envelope) { setRecordKeep('failed'); return; }
    // The label is display-only metadata around the immutable bytes, derived
    // from the calculation itself (never copied from a legacy saved chart,
    // which can be renamed or deleted independently); keep it printable.
    const label = [...autoName.replace(/[\u0000-\u001f\u007f-\u009f]/gu, ' ').trim()].slice(0, 120).join('');
    const admit = scope.state === 'not-admitted' || scope.state === 'owner-erased' || scope.state === 'device-erased';
    setRecordKeep('busy');
    track('record_keep', { admit: String(admit) });
    const created = await scope.store.create(envelope, label || undefined, { admit });
    if (run !== recordResultRunRef.current || !receiptExportIsCurrent(captured)) return;
    if (created.ok) {
      // The stored bytes must be exactly the bytes offered for download.
      const exact = created.value.record.envelopeJson === envelopeJson;
      recordKeptRef.current = exact ? { ownerKey: scope.ownerKey, id: created.value.record.id } : null;
      // The button disables itself on the kept state, which drops the keyboard
      // to the top of the document; land on the confirmation instead, where
      // the Profile link is.
      const fromButton = document.activeElement instanceof HTMLElement
        && document.activeElement.hasAttribute('data-keep-calculation-record');
      setRecordKeep(exact ? 'kept' : 'uncertain');
      if (exact && fromButton) setTimeout(() => recordKeptNoteRef.current?.focus(), 0);
      setRecordErasedNote(false);
      // A kept record is a fact for every open tab (inventories re-open on it,
      // and a readmission changes what other tabs may do); this tab's handle
      // already observed the new rows.
      api.broadcastSavedRecordScopeChange();
      return;
    }
    // Records removed or admitted from another tab are only visible to a
    // fresh inventory: state that nothing was stored, re-open so the next
    // explicit keep observes the new rows, and retry nothing on the
    // visitor's behalf.
    const changedElsewhere = !created.mayHaveCommitted && (created.code === 'stale' || created.code === 'access-denied'
      || created.code === 'owner-erased' || created.code === 'device-erased' || created.code === 'not-admitted');
    setRecordKeep(created.mayHaveCommitted ? 'uncertain'
      : changedElsewhere ? 'changed'
        : created.code === 'full' ? 'full'
          : created.code === 'erasure-pending' ? 'pending'
            : created.code === 'unsupported-storage' ? 'unavailable' : 'failed');
    if (changedElsewhere) recordReopenRef.current?.();
  }

  function exportReceipt(): void {
    const captured = receiptExportRef.current;
    if (captured !== receiptExport || !receiptExportIsCurrent(captured)) return;
    setReceiptDownloadError(false);
    try {
      captured.download(captured.envelopeJson);
    } catch {
      setReceiptDownloadError(true);
    }
  }

  // Both edit paths start a new calculation. A saved self label must not
  // disqualify the corrected chart from this visit, and the old instant
  // cannot choose an occurrence for the new time. Keep the access guard.
  function runEditedChart(input: RunInput, comparison: typeof timeUpdate = null) {
    invalidateProfileHandoff();
    setFromLink(false);
    if (subjectMode === 'self') setLinkName(null);
    void runChart({
      ...input,
      subjectMode,
      mine: mineHandoff,
      name: subjectMode === 'other' ? linkName ?? undefined : undefined,
      fold: undefined,
      savedUtc: undefined,
    }, true, 'fresh', comparison);
  }

  function compute(e: Event) {
    e.preventDefault();
    if (busy) return;
    // A refused date is refused at once, with no time or birthplace asked for.
    if (!calendarInPlay(date, calendar) && birthDateRefusal(date)) {
      setFieldErrors({});
      void runChart({ date } as RunInput, true);
      return;
    }
    const dateInput = formRef.current?.querySelector<HTMLInputElement>('#birth-date');
    const nextFieldErrors: FormFieldErrors = {
      date: date === '' ? 'required' : dateInput?.validity.valid === false ? 'range' : undefined,
      time: timeKnown && time === '',
      place: city === null,
    };
    setFieldErrors(nextFieldErrors);
    setError('');
    const firstIncomplete = nextFieldErrors.date
      ? 'birth-date'
      : nextFieldErrors.time
        ? 'birth-time'
        : nextFieldErrors.place ? 'place' : null;
    if (firstIncomplete) {
      requestAnimationFrame(() => {
        formRef.current?.querySelector<HTMLElement>(`#${firstIncomplete}`)?.focus();
      });
      return;
    }
    if (!city) return;
    const start = (entry: { date: string; oldStyle?: string; writtenJulianDate?: string }) => {
      const samePlaceForSavedCal = Boolean(
        savedCalendarContext
        && city.tz.toLowerCase() === savedCalendarContext.tz.toLowerCase(),
      );
      const keepSavedCalendar = Boolean(
        savedCalendarContext
        && calendar === savedCalendarContext.calendar
        && entry.date === savedCalendarContext.date
        && (savedCalendarContext.fromSavedChart || samePlaceForSavedCal),
      );
      if (!keepSavedCalendar && savedCalendarContext) setSavedCalendarContext(null);
      runEditedChart({
        date: entry.date,
        oldStyle: entry.oldStyle,
        writtenJulianDate: entry.writtenJulianDate,
        ...(keepSavedCalendar
          ? {
              ...(savedCalendarContext!.fromSavedChart ? { fromSavedChart: true } : {}),
              savedCalendarUnknown: samePlaceForSavedCal
                ? savedCalendarContext!.savedCalendarUnknown
                : undefined,
              ...(samePlaceForSavedCal && savedCalendarContext!.calendarUnverified
                ? { calendarUnverified: true }
                : {}),
            }
          : {}),
        time,
        timeKnown,
        city,
        houseSystem,
      });
    };
    if (!calendarInPlay(date, calendar)) return start({ date });
    // A date before 1924 is read in its calendar first; an edit meanwhile wins.
    const revision = inputRevisionRef.current;
    void birthDateForChart(locale, date, calendar).then((entry) => {
      if (revision !== inputRevisionRef.current) return;
      if ('error' in entry) {
        setFieldErrors({ calendar: entry.error });
        formRef.current?.querySelector<HTMLElement>('#birth-date')?.focus();
      } else start(entry);
    }, () => setError(calculationLoadMessage(locale)));
  }

  function requestChartControls(returnFocus = false) {
    const owner = currentResultOwner();
    const runId = runChartIdRef.current;
    const revision = inputRevisionRef.current;
    const requestIsCurrent = () => runId === runChartIdRef.current
      && revision === inputRevisionRef.current;
    setControlsError(false);
    void loadChartControls().then((module) => {
      // The module remains useful across results; focus belongs to this retry.
      setChartActionDockModule(module);
      if (returnFocus && resultIsCurrent(owner)) requestAnimationFrame(() => {
        if (resultIsCurrent(owner)) resultRef.current?.querySelector<HTMLSelectElement>('[data-explorer-entity-picker]')?.focus();
      });
    }, () => {
      if (!requestIsCurrent()) return;
      setControlsError(true);
      if (returnFocus && resultIsCurrent(owner)) requestAnimationFrame(() => {
        if (resultIsCurrent(owner)) resultRef.current?.querySelector<HTMLButtonElement>('[data-chart-controls-retry]')?.focus();
      });
    });
  }

  async function openShareOptions(trigger?: HTMLElement) {
    const owner = currentResultOwner();
    if (!owner || !shareInput) return;
    const intent = ++shareIntentRef.current;
    // A tap in WebKit need not focus the button that opened the dialog.
    shareReturnRef.current = trigger ?? (document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null);
    try {
      const surface = await import('./ChartShareDialog');
      if (!resultIsCurrent(owner) || intent !== shareIntentRef.current) return;
      if (document.querySelector?.('dialog.chart-words[open]')) {
        setCard('idle');
        return;
      }
      shareRuntimeRef.current.dialog = surface.default;
      setShareDialogOpen(true);
    } catch (err) {
      console.error(err);
      if (resultIsCurrent(owner) && intent === shareIntentRef.current) setCard('error');
    }
  }

  function shareChartFromAction() {
    const owner = currentResultOwner();
    if (!owner) return;
    const primary = shareRuntimeRef.current.primary;
    if (!primary) {
      void openShareOptions();
      return;
    }
    if (card === 'busy') return;
    setCard('busy');
    // This call reaches navigator.share before yielding, preserving the
    // exact tap's activation on iOS. Rendering happened after computation.
    void primary.share(primary.artifact, mode).then((state) => {
      if (resultIsCurrent(owner)) setCard(state);
    }, () => {
      if (resultIsCurrent(owner)) setCard('error');
    });
  }

  function closeShareDialog(): void {
    const owner = currentResultOwner();
    if (!owner) return;
    setShareDialogOpen(false);
    requestAnimationFrame(() => {
      if (!resultIsCurrent(owner)) return;
      const returnTo = shareReturnRef.current;
      if (returnTo?.isConnected) returnTo.focus();
      else wheelboxRef.current?.focus();
    });
  }

  const placements = useMemo(() => {
    if (!chart) return [];
    return chart.bodies.map((b) => ({
      ...b,
      label: formatLongitude(b.lon, locale),
      house: chart.houses ? houseOf(b.lon, chart.houses.cusps) : null,
    }));
  }, [chart]);

  // Trigger copy comes from this page's catalog; the 3D view remains lazy.
  const depthToggleLabel = t(locale, depthOpen ? 'chartDepthClose' : 'chartDepthOpen');

  const sun = chart?.bodies.find((b) => b.body === 'Sun');
  const moon = chart?.bodies.find((b) => b.body === 'Moon');
  // Use the retained full positions; normalize their difference exactly once.
  const moonPhase = mode === 'moon' && sun && moon
    ? moonPhaseNameFromAngle((((moon.lon - sun.lon) % 360) + 360) % 360)
    : null;
  const asc = chart?.angles?.asc ?? null;
  const timeChanges = timeUpdate && chart?.input.timeKnown && mode === 'full' && locale === 'en'
    ? [
        asc !== null && `${signName(signForLongitude(asc), 'en')} rising.`,
        chart.houses?.cusps.length === 12 && 'The chart now shows all 12 houses.',
        timeUpdate.moonWasUncertain && !moonIsUncertain(chart)
          && !chart.flags.includes('dst-fold') && !chart.flags.includes('dst-gap')
          && `The birth time places the Moon in ${moonLabel(chart, 'en')}.`,
      ].filter(Boolean).join(' ')
    : '';
  const sunSign = sun ? signForLongitude(sun.lon) : null;
  // The lockup ring on the Sun card turns to the Sun sign only as far as the
  // chart settles it (ring-front.ts), the rule every image made for one
  // person follows; otherwise it keeps the brand's ring, Libra in front.
  const ringSign = chart && RingTurn ? RingTurn.ringFront(chart.bodies, chart.input.timeKnown) : null;
  const autoNameLocales = locale === 'ru' ? CATALOG_LOCALES : RELEASED_LOCALES;
  /** The names the page gives a chart by itself, from its Sun sign and birth date, in each language it may have been saved in. */
  function automaticNames(sun: Sign | null, birthDate: string): string[] {
    const autoNames = autoNameLocales.flatMap((candidate) => {
      if (!sun) return [''];
      if (candidate === 'ru') {
        // Russian names read «Солнце в Раке» («во Льве»); charts saved under the
        // earlier «Рак Солнце» and «в Льве» forms stay recognizable. Both exceed the share-link cap
        // for most signs, so their capped spellings count as automatic too.
        const forms = [
          `${signName(sun, 'ru')} ${russianCopy!.chart.autoNameSun} · ${birthDate}`,
          `${russianCopy!.chart.autoNameSunTemplate.replace('{sign}', signPrepositional(sun))} · ${birthDate}`,
          `${russianCopy!.chart.autoNameSunTemplate.replace('в {sign}', signInRu(sun))} · ${birthDate}`,
        ];
        return [...new Set(forms.flatMap(form => [form, form.slice(0, NAME_MAX).trim()]))];
      }
      return [`${signName(sun, candidate)} ${AUTO_NAME_SUN[candidate]} · ${birthDate}`];
    });
    // Keep legacy automatic names recognizable without rewriting stored names.
    autoNames.push(...autoNameLocales.map(candidate => `${AUTO_NAME_REFERENCE[candidate]} · ${birthDate}`));
    return autoNames;
  }
  const referenceName = `${t(locale, 'referenceChartName')} · ${computedInput?.date ?? date}`;
  const autoName = computedInput?.timeKnown === false ? referenceName : sunSign
    ? `${locale === 'ru' ? russianCopy!.chart.autoNameSunTemplate.replace('в {sign}', signInRu(sunSign)) : `${signName(sunSign, locale)} ${AUTO_NAME_SUN[locale]}`} · ${computedInput?.date ?? date}`
    : '';
  const isAutoName = (name: string | null) => name !== null && automaticNames(sunSign, computedInput?.date ?? date).includes(name);
  const personName = linkName && !isAutoName(linkName)
    ? linkName
    : matchedName && !isAutoName(matchedName) ? matchedName : null;
  const otherSubjectNotice = personName
    ? otherSubjectCopy.named(personName)
    : otherSubjectCopy.unnamed;
  // Handoff links point at the plain page. A plain click stashes the chart
  // in this tab's session storage and opens the page with only its key; a
  // saved chart goes by its opaque id. No href carries a birth detail.
  const savedMineId = mineHandoff?.kind === 'saved' ? mineHandoff.id : null;
  const compareWithMineHref = subjectMode === 'other' && shareInput
    && (savedMineId !== null || sessionHandoffAvailable())
    ? savedMineId !== null
      ? `/compatibility/?${new URLSearchParams({ a: savedMineId }).toString()}`
      : '/compatibility/'
    : undefined;
  const onCompareWithMineClick = compareWithMineHref && shareInput
    ? (event: MouseEvent) => followWithHandoff(event, () =>
        currentResultOwner() ? compatibilityHandoffPath(shareInput, mineHandoff) : null)
    : undefined;
  function matchesVisit() {
    const visit = visitReading()?.chart;
    return Boolean(visit && chart && computedInput?.subjectMode === 'self'
      && visit.summary.utcISO === chart.input.utc.toISOString()
      && visit.summary.houseSystem === computedInput.houseSystem
      && visit.birth.date === computedInput.date
      && visit.birth.timeKnown === computedInput.timeKnown
      && (!computedInput.timeKnown || visit.birth.time === computedInput.time)
      && visit.birth.place?.tz === computedInput.city.tz
      && visit.birth.place.lat === computedInput.city.lat
      && visit.birth.place.lon === computedInput.city.lon);
  }
  // A profile-derived edit stays in the guarded visit. The ordinary
  // link transfers it once and the receiver checks the same owner.
  const otherPage = '/birth-chart/someone-else/';
  const savedOrigin = primaryProfileOriginRef.current && subjectMode === 'self' && shareInput;
  const anotherChartHref = savedOrigin && primaryProfileChartIdRef.current
    ? someoneElseProfileHandoffPath(primaryProfileChartIdRef.current) ?? otherPage
    : savedOrigin && (matchesVisit() || (saved !== 'saved' && !visitReading()))
      ? otherPage + '#from-chart' : otherPage;
  const onAnotherChartClick = subjectMode === 'self' && shareInput && !primaryProfileOriginRef.current
    ? (event: MouseEvent) => followWithHandoff(event, () =>
        currentResultOwner() ? someoneElseHandoffPath(shareInput) : null)
    : undefined;

  useEffect(() => {
    const owner = currentResultOwner();
    if (!owner || !chart || !computedInput || mode !== 'full') return;
    let active = true;
    const contextId = chartContextIdRef.current;
    const accessGeneration = profileAccessGeneration.current;
    const identity = {
      birth: {
        date: computedInput.date,
        time: computedInput.timeKnown ? computedInput.time : null,
        timeKnown: computedInput.timeKnown,
        place: {
          name: computedInput.city.name,
          admin1: computedInput.city.admin1,
          country: computedInput.city.country,
          lat: computedInput.city.lat,
          lon: computedInput.city.lon,
          tz: computedInput.city.tz,
        },
      },
      summary: { houseSystem: chart.houses?.system ?? computedInput.houseSystem, ...(chart.flags.includes('dst-fold') ? { utcISO: chart.input.utc.toISOString(), flags: chart.flags } : {}) },
    };
    const card = document.querySelector?.<HTMLAnchorElement>('[data-chart-card-link]');
    void import('../lib/profile/store').then(({ findMatchingChart }) => {
      if (
        !active
        || !resultIsCurrent(owner)
        || contextId !== chartContextIdRef.current
        || accessGeneration !== profileAccessGeneration.current
      ) return;
      const match = findMatchingChart(identity);
      if (!resultIsCurrent(owner) || accessGeneration !== profileAccessGeneration.current) return;
      setMatchedName(match?.name ?? null);
      // Only the chart on screen may fill this link. A visit can still exist
      // in this tab while a different chart (e.g. an import) is being read.
      if (card) {
        // A recalculation may also match a saved chart. Back restores
        // the active visit, so this link must use the same source.
        const fragment = matchesVisit() ? 'from-chart' : match ? profileChartHandoffFragment(match.id) : null;
        card.setAttribute('href', fragment ? `/big-three/#${fragment}` : '/big-three/');
      }
      publishPostChartContext({
        mode: 'full',
        sunSign: computedInput.timeKnown ? sunSign?.slug ?? null : null,
        chartId: match?.id ?? null,
        contextId,
      });
    }).catch(() => {});
    return () => {
      active = false;
      card?.setAttribute('href', '/big-three/');
    };
  }, [chart, computedInput, mode, profileRevision, sunSign?.slug]);

  useEffect(() => {
    if (savePromptOpen && saveNameRef.current) {
      saveNameRef.current.focus({ preventScroll: true });
      saveNameRef.current.scrollIntoView({ block: 'center', behavior: 'instant' });
    }
  }, [savePromptOpen]);

  function chartIdentity() {
    if (!currentResultOwner() || !chart || !computedInput) return null;
    return {
      birth: {
        date: computedInput.date,
        time: computedInput.timeKnown ? computedInput.time : null,
        timeKnown: computedInput.timeKnown,
        place: {
          name: computedInput.city.name,
          admin1: computedInput.city.admin1,
          country: computedInput.city.country,
          lat: computedInput.city.lat,
          lon: computedInput.city.lon,
          tz: computedInput.city.tz,
        },
        ...(computedInput.writtenJulianDate ? { writtenJulianDate: computedInput.writtenJulianDate } : {}),
      },
      summary: { houseSystem: chart.houses?.system ?? computedInput.houseSystem, ...(chart.flags.includes('dst-fold') ? { utcISO: chart.input.utc.toISOString(), flags: chart.flags } : {}) },
    };
  }

  function isConnectedSaveControl(candidate: EventTarget | null | undefined): candidate is HTMLElement {
    return candidate instanceof HTMLElement
      && candidate.isConnected
      && (candidate.hasAttribute('data-save-chart')
        || candidate.hasAttribute('data-save-as-other')
        || (candidate.hasAttribute('data-chart-reveal-save') && candidate.getClientRects().length > 0));
  }

  function saveFocusFallback(): HTMLElement | null {
    const phoneSave = resultRef.current?.querySelector<HTMLElement>('.chart-glance__save [data-chart-reveal-save]');
    if (isConnectedSaveControl(phoneSave)) return phoneSave;
    if (isConnectedSaveControl(saveButtonRef.current)) return saveButtonRef.current;
    const dockSave = resultRef.current
      ?.querySelector<HTMLElement>('[data-chart-action-dock] [data-save-chart]') ?? null;
    return isConnectedSaveControl(dockSave) ? dockSave : null;
  }

  function closeSavePrompt() {
    saveAsOtherRef.current = false;
    const owner = currentResultOwner();
    if (!owner) return;
    const accessGeneration = profileAccessGeneration.current;
    const saveGeneration = savePromptGenerationRef.current;
    setSavePromptOpen(false);
    requestAnimationFrame(() => {
      if (!resultIsCurrent(owner) || accessGeneration !== profileAccessGeneration.current
        || saveGeneration !== savePromptGenerationRef.current) return;
      const returnTarget = isConnectedSaveControl(saveReturnRef.current)
        ? saveReturnRef.current
        : saveFocusFallback();
      saveReturnRef.current = null;
      // The confirmation and the daily action should both clear the mobile dock.
      const daily = Array.from(resultRef.current?.querySelectorAll<HTMLElement>('[data-saved-today]') ?? [])
        .find(link => link.getClientRects().length > 0);
      if (daily) {
        daily.focus({ preventScroll: true });
        daily.scrollIntoView({ block: daily.closest('.chart-glance') ? 'center' : 'nearest', behavior: 'instant' });
      } else if (returnTarget instanceof HTMLElement && returnTarget.hasAttribute('data-chart-reveal-save')) {
        returnTarget.focus({ preventScroll: true });
        returnTarget.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
      } else returnTarget?.focus();
    });
  }

  function openSavePrompt(
    origin: 'tour' | 'free' = 'free',
    trigger?: EventTarget | null,
  ) {
    if (saved === 'saved') return;
    saveAsOtherRef.current = false;
    saveOriginRef.current = origin;
    if (subjectMode === 'self') {
      saveReturnRef.current = isConnectedSaveControl(trigger) ? trigger : null;
      return void commitSave(undefined, 'skip');
    }
    if (!chartIdentity()) return;
    savePromptGenerationRef.current += 1;
    const source: SavePrefillSource = linkName ? 'link' : matchedName ? 'match' : 'auto';
    const prefill = (linkName ?? matchedName ?? autoName).slice(0, NAME_MAX);
    setSaveSource(source);
    setSaveInitial(prefill);
    setSaveDraft(prefill);
    saveReturnRef.current = isConnectedSaveControl(trigger)
      ? trigger
      : isConnectedSaveControl(document.activeElement) ? document.activeElement : null;
    setSavePromptOpen(true);
  }

  async function commitSave(explicitName: string | undefined, via: 'prompt' | 'link' | 'skip') {
    const owner = currentResultOwner();
    const identity = chartIdentity();
    if (!owner || !chart || !computedInput || !identity) return;
    const savingAsOther = saveAsOtherRef.current;
    const targetSubject: 'self' | 'other' = savingAsOther ? 'other' : subjectMode;
    track('chart_save', { source: saveOriginRef.current });
    const saveGeneration = savePromptGenerationRef.current;
    if (!profileAccessAllowed()) {
      // With account sync on, this page may not have loaded the access
      // bootstrap yet. Wait for its decision; the write below still runs
      // only if it grants this tab access, and the access generation is
      // captured after that decision, so a later change still cancels it.
      let access: 'allowed' | 'denied' | 'unavailable' = 'unavailable';
      try {
        const { ensureProfileWriteAccess } = await import('../lib/account-v2/profile-access-request');
        access = await ensureProfileWriteAccess();
      } catch {
        access = 'unavailable';
      }
      if (!resultIsCurrent(owner) || saveGeneration !== savePromptGenerationRef.current) return;
      if (access === 'unavailable') {
        setSaved('unavailable');
        closeSavePrompt();
        return;
      }
    }
    const now = new Date().toISOString();
    const accessGeneration = profileAccessGeneration.current;
    const saveUiIsCurrent = () => resultIsCurrent(owner)
      && accessGeneration === profileAccessGeneration.current
      && saveGeneration === savePromptGenerationRef.current;
    try {
      const { findMatchingChart, saveChart } = await import('../lib/profile/store');
      if (accessGeneration !== profileAccessGeneration.current) throw new Error();
      const replaceSelfId = targetSubject === 'self'
        && primaryProfileOriginRef.current
        && !primaryProfileChartIdRef.current
        && selfChartIdRef.current
        ? selfChartIdRef.current
        : undefined;
      const saveOptions = explicitName || replaceSelfId || savingAsOther
        ? {
            ...(explicitName ? { explicitName } : {}),
            ...(replaceSelfId ? { replaceChartId: replaceSelfId, replaceAutoName: true } : {}),
            ...(savingAsOther ? { skipSelfMatch: true } : {}),
          }
        : undefined;
      const status = saveChart({
        id: crypto.randomUUID(),
        name: explicitName ?? autoName,
        relationship: targetSubject,
        createdAt: now,
        updatedAt: now,
        birth: identity.birth,
        summary: {
          engineVersion: ENGINE_VERSION,
          utcISO: chart.input.utc.toISOString(),
          houseSystem: chart.houses?.system ?? computedInput.houseSystem,
          bodies: chart.bodies.map((b) => ({ body: b.body, lon: b.lon, retrograde: b.retrograde })),
          angles: chart.angles ? { asc: chart.angles.asc, mc: chart.angles.mc } : null,
          flags: chart.flags,
          ...(!computedInput.fromSavedChart || (computedInput.savedCalendarUnknown !== undefined && !computedInput.calendarUnverified)
            ? { calendarChecked: true as const }
            : {}),
        },
      }, saveOptions);
      // The requested write may already have completed. Only its UI belongs
      // to this result; an edit does not undo or retry persistence.
      if (!saveUiIsCurrent()) return;
      setSaved(status === 'updated' ? 'saved' : status);
      if (status === 'saved' || status === 'updated') {
        if (targetSubject === 'self') forgetVisit();
        else if (savingAsOther) setSubjectMode('other');
        track('chart_saved', { source: saveOriginRef.current });
        track('chart_name_set', { via });
        const match = findMatchingChart(identity);
        if (!saveUiIsCurrent()) return;
        setMatchedName(match?.name ?? explicitName ?? matchedName ?? autoName);
        publishPostChartContext({
          mode: 'full',
          sunSign: computedInput.timeKnown ? sunSign?.slug ?? null : null,
          chartId: match?.id ?? null,
          contextId: chartContextIdRef.current,
        });
        void import('../lib/a2hs').then(({ claimA2hsHint }) => {
          if (!saveUiIsCurrent()) return;
          const hint = claimA2hsHint(locale, navigator.userAgent, localStorage);
          const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
            || window.matchMedia('(display-mode: standalone)').matches;
          if (!saveUiIsCurrent()) return;
          if (hint && !standalone) setA2hsHint(hint);
          else loadPushOptIn();
        }).catch(() => {});
      }
    } catch { if (saveUiIsCurrent()) setSaved('error'); }
    if (saveUiIsCurrent()) closeSavePrompt();
  }

  function submitSaveName(e: Event) {
    e.preventDefault();
    const value = saveDraft.trim();
    const accepted = value || autoName;
    // Existing profile renames may predate the 24-character share-link cap.
    // If the displayed, capped match is accepted unchanged, keep this save
    // non-explicit so saveChart preserves the full stored name.
    const unchangedMatch = saveSource === 'match' && accepted === saveInitial.trim();
    const explicitName = isAutoName(accepted) || unchangedMatch ? undefined : accepted;
    // A saved-name match has no fourth analytics category: accepting that
    // non-auto value in the naming prompt is a prompt commit.
    const via = saveSource === 'link' && accepted === saveInitial.trim()
      ? 'link'
      : explicitName || (unchangedMatch && !isAutoName(accepted)) ? 'prompt' : 'skip';
    void commitSave(explicitName, via);
  }

  function renderSavePrompt() {
    return (
      <form class="calc__save-prompt" onSubmit={submitSaveName} data-save-prompt>
        <label class="field__label" for="chart-save-name">{chartBookCopy.label}</label>
        <input
          ref={saveNameRef}
          class="field__input calc__save-name"
          id="chart-save-name"
          value={saveDraft}
          maxLength={NAME_MAX}
          onInput={(e) => setSaveDraft((e.currentTarget as HTMLInputElement).value)}
          onKeyDown={(e) => {
            if (e.key !== 'Escape') return;
            e.preventDefault();
            closeSavePrompt();
          }}
        />
        <button class="btn btn--primary" type="submit">{chartBookCopy.save}</button>
        <button class="btn btn--ghost" type="button" onClick={() => void commitSave(undefined, 'skip')}>
          {chartBookCopy.skip}
        </button>
      </form>
    );
  }

  // The visual story uses planets only (nodes stay in exact data), plus the
  // strongest aspects and whole-chart balance derived once per result.
  const reading = useMemo(() => {
    if (!chart || mode !== 'full' || !chartActionDockModule) return null;
    const ps = placements
      .filter((p) => !p.body.includes('Node'))
      .map((p) => {
        const sign = signForLongitude(p.lon);
        return {
          body: p.body,
          lon: p.lon,
          house: p.house,
          retrograde: p.retrograde,
          signSlug: sign.slug,
        };
      });
    const settled = ps.filter((placement) => placement.body !== 'Moon' || !moonIsUncertain(chart));
    // A Moon sign settled across the birth date still leaves its aspects to the birth time.
    const moonAspectsOut = moonAspectsUnsettled(chart);
    return {
      ps,
      top: chartActionDockModule.topAspects(
        chart.aspects.filter((aspect) => !aspect.a.includes('Node') && !aspect.b.includes('Node')
          && (!moonAspectsOut || (aspect.a !== 'Moon' && aspect.b !== 'Moon'))),
        4,
      ),
      weather: chartActionDockModule.chartWeather(
        settled.map((p) => ({ body: p.body, lon: p.lon, retrograde: p.retrograde, sign: p.signSlug })),
        chart.houses ? (b) => ps.find((x) => x.body === b)?.house ?? null : undefined,
      ),
    };
  }, [chart, placements, mode, chartActionDockModule]);

  const heroCards = useMemo(() => {
    if (!chart || !sun || !moon) return [];
    const cards: { kind: 'sun' | 'moon' | 'rising'; title: string; lon: number | null }[] =
      mode === 'moon'
        ? [{ kind: 'moon', title: t(locale, 'yourMoonSign'), lon: moon.lon }]
        : mode === 'rising'
          ? [{ kind: 'rising', title: t(locale, 'yourRisingSign'), lon: asc }]
          : [
            { kind: 'sun', title: t(locale, 'sun'),
              lon: settledSignIndex('Sun', sun.lon, chart.input.timeKnown) === null ? null : sun.lon },
            { kind: 'moon', title: t(locale, 'moon'), lon: moon.lon },
            { kind: 'rising', title: t(locale, 'rising'), lon: asc },
          ];
    return cards;
  }, [chart, mode, sun, moon, asc, locale]);

  const PositionsOnlyView = shareRuntimeRef.current.surface?.PositionsOnlyResult;
  const editingOwnSavedSelf = subjectMode === 'self'
    && Boolean(selfChartIdRef.current)
    && primaryProfileOriginRef.current
    && !primaryProfileChartIdRef.current
    && saved !== 'saved';

  function openSaveAsOther(trigger?: EventTarget | null) {
    if (saved === 'saved' || !chartIdentity()) return;
    saveAsOtherRef.current = true;
    saveOriginRef.current = 'free';
    savePromptGenerationRef.current += 1;
    const prefill = (linkName ?? matchedName ?? autoName).slice(0, NAME_MAX);
    setSaveSource(linkName ? 'link' : matchedName ? 'match' : 'auto');
    setSaveInitial(prefill);
    setSaveDraft(prefill);
    saveReturnRef.current = isConnectedSaveControl(trigger)
      ? trigger
      : isConnectedSaveControl(document.activeElement) ? document.activeElement : null;
    setSavePromptOpen(true);
  }
  const ShareDialog = shareRuntimeRef.current.dialog;
  const displayedResultOwner = currentResultOwner();
  const ChartActionDock = chartActionDockModule?.default;
  const EntityPicker = chartActionDockModule?.EntityPicker;
  const ReadingPath = chartActionDockModule?.ReadingPath;
  const Inspector = chartActionDockModule?.Inspector;
  const ChartContext = chartActionDockModule?.ChartContext;
  const AspectPatternFeature = chartActionDockModule?.AspectPatternFeature;
  const saveError = saved === 'full'
    ? t(locale, 'chartSaveFull')
    : saved === 'error' ? t(locale, 'chartSaveError')
      : saved === 'unavailable' ? t(locale, 'profileSaveUnavailable') : null;
  const CalendarSubscribe = calendarSurface?.default;
  const ApproachRead = approachSurface?.default;
  const CommunicationRead = communicationSurface?.default;
  const PushOptIn = pushOptIn?.default;
  const PwaInstallPrompt = pwaInstallModule?.default;
  // Whose chart the result reads as: the reader's own, or someone else's.
  const resultSubject = subjectMode === 'other' || personName ? 'other' : 'self';
  // Under 18 nothing in the chart's readings is framed as romance, attraction or a career (birth-date-policy.ts).
  const resultYoung = computedInput ? birthDateUnder18(computedInput.date) : false;
  // The aspect lines the wheel draws. The inspector's hint names them only
  // when there are some, as it names houses only when the wheel draws them.
  const wheelAspects = mode === 'full' && chart && lens === 'natal'
    ? chart.aspects.filter((a) => (
        a.orb < 6
        && aspectTypes.includes(a.type)
        && (!tourVisual || (!moonAmbiguous && !moonAspectsUnsettled(chart)) || (a.a !== 'Moon' && a.b !== 'Moon'))
      ))
    : [];
  {
    const shownScene = viewScene ?? scene;
    const housesShown = Boolean(viewCusps);
    const touchModel = wheelViews?.wheelTouchModel;
    wheelAssistRef.current = {
      selection,
      select: applySelect,
      model: () => (shownScene && touchModel ? touchModel(shownScene, wheelAspects, { housesShown }) : null),
    };
  }
  // The opening line, the math receipt and the birth-time window. They follow
  // the answer (the big three and, in full mode, the wheel), not precede it.
  const resultContext = chart && (
    <>
      <ResultOpening locale={locale} kind={resultSubject} />
      <CheckOurMath locale={locale} utc={chart.input.utc} basis={chart.input.timeKnown ? 'birth' : 'reference'} />
      {locale === 'en' && mode === 'full' && chart.input.timeKnown
        && !chart.flags.includes('no-time') && computedInput && BirthTimeWindowEntry && (
        <BirthTimeWindowEntry key={String(chartContextIdRef.current)}
          utc={chart.input.utc} latitude={computedInput.city.lat} longitude={computedInput.city.lon}
          houseSystem={chart.input.houseSystem} />
      )}
    </>
  );
  const firstReadingPromptVisible = mode === 'full'
    && firstReadingLoaded
    && !readerOffered
    && !tourOpen
    && (firstReading.status === 'not_started' || firstReading.status === 'in_progress');
  // The share options work while the first full-size image is being prepared.
  const preparingChartImage = mode === 'full' && card === 'busy' && !shareRuntimeRef.current.primary;
  // Prepare the two reading images after the first chart image so their canvas
  // work also stays outside the entrance. The readings render immediately.
  const prepareReadingImages = !preparingChartImage;
  // Both sections are hidden in the introductory phone view. Mount them on
  // demand, retaining them thereafter (selection, scroll and export state).
  const stageVisible = stageRequested || !phoneWidth || !readerOffered || !!wheelInUse;
  const mountReading = readingRequested || !phoneWidth || !readerOffered;
  const shareLabel = subjectMode === 'other' ? wheelActionCopy.shareOther : t(locale, 'shareChart');
  const shareActionLabel = preparingChartImage
    ? `${shareLabel} · ${t(locale, 'chartActionsMore')}`
    : shareLabel;
  const shareActionDisabled = card === 'busy' && !preparingChartImage;
  const shareActionStatusLabel = shareActionDisabled
    ? t(locale, 'rendering')
    : card === 'saved'
      ? t(locale, 'cardSaved')
      : shareActionLabel;
  return (
    <div class="calc" data-subject-mode={subjectMode}>
      {arrivalNote && <p class="notice" role="alert">{arrivalNote}</p>}
      <form
        ref={formRef}
        class="calc__form shell"
        autoComplete={mode === 'full' ? 'off' : undefined}
        onFocusCapture={() => {
          void loadEngine();
          if (mode === 'full' && locale === 'en' && window.matchMedia('(width < 920px)').matches) {
            // Fetch the code while the visitor is filling the form. Sign
            // paintings still wait until the reader is actually opened.
            warmTimeResolver();
            void loadChartReveal().then((view) => view.warmPlainWheel(), () => {});
            void Promise.allSettled([loadWheel(), loadInterpretations(), loadCalculatorReceipt().then((module) => {
              if (document.documentElement.dataset.level === 'beginner') module.warmPhoneCalculator();
            })]);
            preloadSignIcons(128);
            preloadSignIcons(48);
          }
        }}
        onInput={countChartStart}
        onSubmitCapture={countChartStart}
        onSubmit={compute}
        aria-busy={busy} noValidate
      >
        {formSummary && (
          <button type="button" class="bc-edit" aria-controls="bc-birth-details" aria-expanded={editingDetails}
            onClick={() => setEditingDetails(!editingDetails)}>
            <span>Birth details · {formSummary.writtenJulianDate ?? formSummary.date} · {formSummary.timeKnown ? formSummary.time : 'Time unknown'} · {[formSummary.city.name, formSummary.city.admin1, formSummary.city.country].filter(Boolean).join(', ')}</span>
            <strong>{editingDetails ? 'Close' : 'Edit'}</strong>
          </button>
        )}
        <div class="core calc__core" id={levels ? 'bc-birth-details' : undefined}
          data-collapsed={formSummary && !editingDetails ? '' : undefined}>
          <div class="calc__fields">
            <BirthFields
              locale={locale}
              dateId="birth-date"
              timeId="birth-time"
              placeId="place"
              date={date}
              time={time}
              timeKnown={timeKnown}
              city={city}
              onDateChange={(value) => {
                invalidateProfileHandoff();
                setSavedCalendarContext(null);
                setDate(value);
                setFieldErrors((current) => current.date || current.calendar ? { ...current, date: undefined, calendar: undefined } : current);
              }}
              calendar={calendar}
              onCalendarChange={(value) => {
                invalidateProfileHandoff();
                setSavedCalendarContext(null);
                setCalendar(value);
                setFieldErrors((current) => current.calendar ? { ...current, calendar: undefined } : current);
              }}
              charted={date === storedDate}
              onTimeChange={(value) => {
                invalidateProfileHandoff();
                setTime(value);
                setFieldErrors((current) => current.time ? { ...current, time: false } : current);
              }}
              onTimeKnownChange={changeTimeKnown}
              onCityChange={(value) => {
                invalidateProfileHandoff();
                setCity(value);
                setFieldErrors((current) => current.place ? { ...current, place: false } : current);
              }}
              showUnknownTime={mode !== 'rising'}
              toggleBelowTime={toggleBelowTime}
              requireKnownTime
              timeHelp={mode === 'rising' ? locale === 'en' ? (
                <>
                  <b>Your time matters here.</b> The rising sign changes about every two hours, so even 15 minutes can change the answer.{' '}
                  <small>Your birth certificate is the best source.</small>
                </>
              ) : t(locale, 'risingTimeHelp') : !timeKnown
                ? mode === 'moon' && locale === 'en'
                  ? 'Without a birth time, we show a reference position. Your Moon sign may be uncertain.'
                  : t(locale, 'chartTimeHelp')
                : undefined}
              placeHelp={locale === 'en' ? 'Enter the city or town where you were born.' : t(locale, 'searchGeo')}
              fitPlaceList={fitPlaceList}
              dateError={fieldErrors.calendar ?? (refusalAtDate || (fieldErrors.date === 'range'
                ? t(locale, 'birthDateRange')
                : fieldErrors.date ? t(locale, 'birthDateRequired') : undefined))}
              timeError={fieldErrors.time ? t(locale, 'birthTimeRequired') : undefined}
              placeError={fieldErrors.place ? t(locale, 'placePickHint') : undefined}
            />
          </div>

          {repeated && !chart ? <repeated.View {...repeated.props} /> : (
          <button class="btn btn--primary calc__submit" type="submit" disabled={busy}>
            <span>
              {busy ? t(locale, 'computing')
                : mode === 'moon' ? t(locale, 'findMoonSign')
                : mode === 'rising' ? t(locale, 'findRisingSign')
                : subjectMode === 'other'
                  ? otherSubjectCopy.submit
                  : t(locale, 'getBirthChart')}
            </span>
            <ActionArrow />
          </button>
          )}
          <p class="calc__privacy">
            {subjectMode === 'other' ? otherSubjectCopy.privacy : t(locale, 'privacyDevice')}
          </p>
          {/* The place index's attribution, kept whole but out of the reader's way. */}
          {locale === 'en' && <p class="calc__credit">Place names: GeoNames (CC BY 4.0).</p>}
          {/* The birth chart pages draw the options after the button and the privacy line,
              so they follow them in the document too: a panel parsed before those rows
              would move down when they arrive, after the page has already been painted. */}
          {mode === 'full' && (
            <details class="calc__options">
              <summary>{locale === 'en' ? 'Chart options' : t(locale, 'houseSystem')} <span>· {locale === 'en' ? (houseSystem === 'whole' ? 'Usual setting' : 'Placidus houses') : houseSystem === 'whole' ? t(locale, 'wholeSignDefault') : t(locale, 'placidus')}</span></summary>
              <div class="field">
                <label class="field__label" for="house-system">{t(locale, 'houseSystem')}</label>
                <select
                  id="house-system" class="field__input"
                  value={houseSystem}
                  onChange={(e) => {
                    invalidateProfileHandoff();
                    setHouseSystem((e.target as HTMLSelectElement).value as HouseSystem);
                  }}
                >
                  <option value="whole">{t(locale, 'wholeSignDefault')}</option>
                  <option value="placidus">{t(locale, 'placidus')}</option>
                </select>
                {locale === 'en' ? (
                  <>
                    {/* Keep this sentence aligned with the houseSystemHelp catalog entry. */}
                    <p class="field__help">
                      You can keep the default. Change this only if you prefer another house system.
                    </p>
                    <p class="field__help">
                      How the chart divides into twelve areas of life.{' '}
                      <AstroTerm term="whole-sign-houses" label="Whole sign" surface="birth-chart-form" /> gives
                      each sign one house; <AstroTerm term="placidus" label="Placidus" surface="birth-chart-form" />{' '}
                      varies house sizes by exact birth time and place. Planets stay put. Only house
                      boundaries move.
                    </p>
                    <p class="field__help">
                      Many sites start with Placidus, so a planet can land in a different house there.
                      To compare, choose Placidus here too.
                    </p>
                    <p class="field__help calc__context-cue">{t(locale, 'contextHelpCue')}</p>
                  </>
                ) : (
                  <p class="field__help">{t(locale, 'houseSystemHelp')}</p>
                )}
              </div>
            </details>
          )}
          {locale === 'en' && <p class="calc__guide">Need a hand? <a href="/ask/" data-assistant-open>Ask the Astrology Guide</a></p>}
          {formMessage && <p class="calc__error" role="alert" tabIndex={-1} ref={errorRef} lang={birthDateRefusalLang(formMessage)}>{formMessage}</p>}
          <CalculationReload error={error} locale={locale} />
        </div>
      </form>
      {levels}

      {positionsOnly && PositionsOnlyView && (
        <>
          {subjectMode === 'other' && (
            <p class="notice" role="status" data-chart-subject>{otherSubjectNotice}</p>
          )}
          <PositionsOnlyView chart={positionsOnly} locale={locale} />
        </>
      )}

      {chart && sun && moon && (
        <div class="calc__result" ref={resultRef} data-wheel-reveal={mode === 'full' ? (firstResult ? 'first' : 'repeat') : undefined}>
          <h2 class="sr-only" tabIndex={-1} ref={resultHeadingRef}
            aria-describedby={timeChanges ? 'chart-time-changes' : undefined}>
            {subjectMode === 'other'
              ? otherSubjectCopy.heading(personName)
              : mode === 'moon'
              ? t(locale, 'yourMoonSign')
              : mode === 'rising'
                ? t(locale, 'yourRisingSign')
                : t(locale, 'birthChart')}
          </h2>
          {/* Notices */}
          {computedInput?.oldStyle && (
            <p class="notice" role="status" data-old-style-date>
              {t(locale, 'birthDate')}{locale === 'fr' ? '\u202f:' : ':'} {computedInput.oldStyle}
            </p>
          )}
          {chart.flags.includes('dst-gap') && (
            <p class="notice" role="status">{t(locale, 'dstGapNotice')}</p>
          )}
          {repeated && <repeated.View {...repeated.props} />}
          {(chart.flags.includes('lmt') || onMeanTime) && (
            <p class="notice" role="status">{t(locale, 'lmtNotice')} <a href={localizePath(locale, '/methodology/')}>{t(locale, 'howWeCompute')}</a>.</p>
          )}
          {chart.flags.includes('polar-fallback') && (
            <p class="notice" role="status">{t(locale, 'polarNotice')}</p>
          )}
          {engine2Notices.map((notice) => (
            <p
              key={notice.key}
              class="notice"
              role="status"
              data-polar-angles-notice={notice.key === 'polar-angles' ? '' : undefined}
              data-calendar-unknown-notice={notice.key.startsWith('calendar-unknown') ? '' : undefined}
              data-host-zone-differs-notice={notice.key.startsWith('host-zone-data-differs') ? '' : undefined}
            >
              {notice.text}
            </p>
          ))}
          {chart.flags.includes('no-time') && (
            <p class="notice" role="status">
              {t(locale, 'noTimeNotice')}
              {/* Only a Sun a day's motion could carry into the next sign is worth a word;
                  mid-sign, the Sun sign holds whatever the hour (settled-signs.ts). */}
              {sunNearSignChange(chart) && ` ${t(locale, 'unknownTimeSunReference')}`}
              {/* Both signs of a date the Moon changed sign on were verified; only which held at birth is not. */}
              {moonAmbiguous && ` ${t(locale, moonNoticeKey(chart) ?? 'moonUnverifiedNotice')}`}
            </p>
          )}
          {fromLink === 'shared_details' && (
            <p class="notice" role="status">
              {t(locale, 'fromLinkNotice')}
            </p>
          )}
          {subjectMode === 'other' ? (
            <p class="notice" role="status" data-chart-subject>
              {otherSubjectNotice}
            </p>
          ) : personName && (
            <p class="notice" data-chart-person>
              {personChartCopy(personName)}
            </p>
          )}

          {timeChanges && (
            <p class="notice calc-time-changes" id="chart-time-changes">
              <strong>What changed?</strong> {timeChanges}
            </p>
          )}

          {/* On phones the placement controls drive the same wheel as the explorer. */}
          {mode === 'full' && showsEnglishInterpretation && reveal && readBigThree && (
            <reveal.default key={resultCount} wheelSelection={reveal.wheelReading(selection, describeSelection)}
              onPlacement={index => { if (selection) applySelect(null); setMobilePlacement(index); }} chart={chart} read={readBigThree}
              subject={saved === 'saved' ? subjectMode : resultSubject}
              fullReading={practising()} wheelInUse={wheelInUse}
              onRequestStage={() => { setWaitingChart(null); setStageRequested(true); }}
              onRequestReading={() => { setWaitingChart(null); setReadingRequested(true); }}
              onWheelReady={() => {
                if (waitingChart !== chart) return;
                // Keep the table and secondary tools out of the initial
                // paint and tap. A request for them above always wins.
                requestAnimationFrame(() => setTimeout(() => {
                  // If the user tapped a symbol straight away, let the
                  // card open first. The fallback above will finish the page.
                  if (!document.querySelector('dialog.chart-words[open]')) {
                    setWaitingChart((pending) => pending === chart ? null : pending);
                  }
                }, 240));
              }}
              birthDate={computedInput?.date} saveError={saveError} saved={saved === 'saved'} onSave={(trigger) => openSavePrompt('free', trigger)}
              shareLabel={preparingChartImage ? shareLabel : shareActionStatusLabel} shareDisabled={shareActionDisabled}
              onShare={shareChartFromAction} onPreviewCard={openShareOptions} onAddTime={addBirthTime}
              onReader={(step) => {
                if (step === 'opened') {
                  shareIntentRef.current += 1;
                  track('first_reading_prompt', { action: 'start' });
                } else {
                  track('first_reading_completed', {});
                }
              }} />
          )}

          {waitingChart === chart && !wheelInUse && readerOffered && phoneWidth && !savePromptOpen
            ? <div style={{ height: '100svh', order: 2 }} aria-hidden="true" />
            : <>
          {(!phoneWidth || !readerOffered) && mode === 'full' && locale === 'en' && mirror && <mirror.default chart={chart} subject={resultSubject} />}

          {/* Big three / hero cards */}
          <div class={`calc__three calc__three--${heroCards.length}`}>
            {mountReading && heroCards.map(({ kind, title, lon }) => {
              const cue = mode === 'full' && locale === 'en' && mirror && lon !== null
                ? <span class="three-card__mirror">{mirror.mirrorCue(kind, resultSubject)}</span>
                : null;
              if (kind === 'moon' && moonIsUncertain(chart)) {
                return (
                  <div class="three-card shell" key={kind} data-moon-uncertain>
                    <div class="core three-card__core">
                      <span class="mono--label">{title}</span>
                      {cue}
                      <span class="three-card__sign">{moonLabel(chart, locale)}</span>
                      <p class="three-card__read">{t(locale, 'needsBirthTime')}</p>
                      {moonCandidates(chart).map((slug) => (
                        <a class="three-card__more" key={slug} href={localizePath(locale, `/${slug}/`)}>
                          {t(locale, 'read')} {signName(signBySlug(slug), locale)} →
                        </a>
                      ))}
                    </div>
                  </div>
                );
              }
              if (kind === 'rising' && lon === null && !chart.input.timeKnown && mode === 'full' && locale === 'en') {
                return (
                  <div class="three-card three-card--time" key={kind}>
                    <span>Rising needs a birth time.</span>
                    <button type="button" onClick={addBirthTime}>Add birth time</button>
                  </div>
                );
              }
              if (lon === null) {
                return (
                  <div class="three-card shell" key={kind}>
                    <div class="core three-card__core">
                      <span class="mono--label">{title}</span>
                      {cue}
                      <p class="three-card__missing">{t(locale, 'needsBirthTime')}</p>
                    </div>
                  </div>
                );
              }
              const s = signForLongitude(lon);
              // A Moon sign settled across the birth date, without a birth time, is the sign alone: the noon
              // reference's degree stays with the other reference positions in the table.
              const signOnly = kind === 'moon' && moonDegreeUnsettled(chart);
              return (
                <div class="three-card shell tinted" style={`--sign:${s.hue}`} key={kind} data-moon-sign-only={signOnly || undefined}>
                  {/* The Sun card holds the lockup ring at its foot, out of the flow (RingTurn). */}
                  <div class="core tinted three-card__core" style={kind === 'sun' && mode === 'full' ? 'position:relative' : undefined}>
                    <span class="mono--label">{title}</span>
                    {cue}
                    <span class="three-card__sign">
                      <picture class="three-card__icon">
                        <img src={signIcon(128, s.slug)} width="44" height="44" alt="" decoding="async" />
                      </picture>
                      {signName(s, locale)}
                    </span>
                    {!signOnly && <span class="mono three-card__deg">{formatLongitude(lon, locale)}</span>}
                    {showsEnglishInterpretation && readBigThree && <p class="three-card__read">{readBigThree(kind, s.slug)}</p>}
                    <a class="three-card__more" href={localizePath(locale, `/${s.slug}/`)}>{t(locale, 'read')} {signName(s, locale)} →</a>
                    {kind === 'sun' && mode === 'full' && RingTurn && (
                      <RingTurn.default key={resultCount} front={ringSign} width={42} class="three-card__ring" after=".calc__result" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Moon-mode extra: phase at the calculated moment */}
          {mode === 'moon' && moonPhase && (
            <p class="calc__phase mono">{t(locale, chart.input.timeKnown ? 'moonPhaseAtBirth' : 'moonPhaseAtReference')}: {moonPhaseLabel(locale, moonPhase)}</p>
          )}

          {/* Rising-mode extra: chart ruler */}
          {mode === 'rising' && asc !== null && (() => {
            const rising = signForLongitude(asc);
            const rulerName = rising.ruler === 'Pluto' || rising.ruler === 'Uranus' || rising.ruler === 'Neptune'
              ? (rising.classicRuler ?? rising.ruler)
              : rising.ruler;
            const ruler = chart.bodies.find((b) => b.body === rulerName);
            return ruler ? (
              <p class="calc__phase mono">
                {t(locale, 'chartRuler')}{locale === 'fr' ? '\u202f:' : ':'} {planetLabel(locale, rulerName)} <PlanetGlyph body={rulerName} size={13} class="calc__pg" /> {locale === 'ru' ? `${t(locale, 'readIn').replace(/(^| )в$/u, '')} ${signInRu(signForLongitude(ruler.lon))}`.trimStart() : `${t(locale, 'readIn')} ${signName(signForLongitude(ruler.lon), locale)}`} {locale === 'ru' ? '—' : '-'} {t(locale, 'planetSteering')}
              </p>
            ) : null;
          })()}

          {/* The answer comes first: the opening line, the math receipt and
              the birth-time window follow the big three (and, in full mode,
              the wheel and the first-reading prompt). */}
          {(mode !== 'full' || !scene) && resultContext}

          {/* Wheel + inspector + placements (full mode) — the Chart Explorer */}
          {mode !== 'full' && chart && (
            <details class="evidence-disclosure evidence-disclosure--quiet" data-evidence-disclosure data-evidence-variant="quiet">
              <summary>
                <span class="evidence-disclosure__summary">
                  <strong>{detailLabels.lead.replace(/\s*[—:]\s*$/, '')}</strong>
                </span>
              </summary>
              <div class="evidence-disclosure__body">
                <p class="calc__receipt mono" data-chart-receipt>
                  {chart.input.utc.toISOString().replace('T', ' · ').slice(0, 21)} UTC
                  {city ? ` · ${city.lat.toFixed(2)}°, ${city.lon.toFixed(2)}°` : ''}
                  {chart.houses ? <HouseSystemReceipt locale={locale} system={chart.houses.system} /> : ''}
                  {' · '}{t(locale, 'engine')}{chart.engineVersion}
                </p>
              </div>
            </details>
          )}

          {mode === 'full' && scene && Wheel && LayerChips && buildSceneModel && (
            <>
              <div class={`calc__wheel shell${tourOpen ? ' calc__wheel--tour' : ''}`}>
                <div class="core calc__wheel-core">
                  <div class="xplr">
                    {stageVisible && <div class="xplr__stage">
                      {/* role=group implies no interaction model, so the
                          arrow-key affordance must be spoken: a hidden hint
                          reaches AT via aria-describedby. */}
                      <p class="sr-only" id="xplr-wheel-keys">{t(locale, 'explorerKeyHint')}</p>
                      <div
                        class="xplr__wheelbox"
                        ref={wheelboxRef}
                        tabIndex={0}
                        role="group"
                        aria-label={t(locale, 'explorerLabel')}
                        aria-describedby="xplr-wheel-keys"
                        onKeyDown={onWheelKeyDown}
                        data-spotlight-id={spotlight?.id}
                        data-spotlight-run={spotlight?.run}
                        data-spotlight-motion={spotlight?.motion}
                        data-spotlight-phase={spotlight?.phase}
                      >
                        <Wheel
                          bodies={chart.bodies.filter((b) => b.body !== 'South Node')}
                          asc={asc}
                          mc={chart.angles?.mc ?? null}
                          cusps={viewCusps}
                          aspects={wheelAspects}
                          renderOverlay={lensRing ?? undefined}
                          animate={firstResult || 'fade'}
                          interactive={{
                            scene: viewScene ?? scene,
                            selection,
                            emphasis: viewEmphasis,
                            onSelect: applySelect,
                            label: t(locale, 'explorerLabel'),
                            spotlight,
                          }}
                        />
                        {locale === 'en' && subjectMode === 'self' && chart.input.timeKnown
                          && lens === 'natal' && !selection && !tourOpen && !depthOpen && chartActionDockModule && (
                            <chartActionDockModule.WheelTools scene={scene} placement={phoneWidth && readerOffered ? mobilePlacement : undefined} />
                          )}
                        {spotlight && selection && entityId(selection) === spotlight.id && (
                          <div
                            key={spotlight.run}
                            class="xplr__spotlight-cue"
                            data-motion={spotlight.motion}
                            data-phase={spotlight.phase}
                            aria-hidden="true"
                          >
                            <span>{russianCopy?.chart.wheelActions.spotlight ?? 'Highlighted on this chart'}</span>
                            <strong>{describeSelection(selection)}</strong>
                          </div>
                        )}
                      </div>
                      {!tourOpen && (
                        <div class="calc__lens-rail" role="group" aria-label={lensLabels.rail} data-depth={lens === 'natal' ? 'intermediate' : undefined}>
                          {(['natal', 'sky', 'progressed', 'return'] as const).map((id) => (
                            <button
                              key={id}
                              type="button"
                              class={`calc__lens-btn${lens === id ? ' is-active' : ''}`}
                              aria-pressed={lens === id}
                              onClick={() => void selectLens(id)}
                              data-lens-btn={id}
                            >
                              {lensLabels[id]}
                            </button>
                          ))}
                        </div>
                      )}
                      <div data-depth="intermediate">
                      <LayerChips
                        aspectTypes={aspectTypes}
                        onAspectTypes={setAspectTypes}
                        showHouses={showHouses}
                        onShowHouses={setShowHouses}
                        hasHouses={chart.houses != null}
                        locale={locale}
                      />
                      </div>
                      {!EntityPicker && controlsError && (
                        <div class="xplr-entity-picker" data-chart-controls-state="error">
                          <p class="field__help" role="alert">
                            {t(locale, 'explorerControlsError')}
                          </p>
                          <button class="btn btn--glass" type="button" data-chart-controls-retry onClick={() => requestChartControls(true)}>{t(locale, 'calculationRetry')}</button>
                          <CalculationReload error={calculationLoadMessage(locale)} locale={locale} />
                        </div>
                      )}
                      <div data-depth="intermediate">
                      {EntityPicker ? <EntityPicker
                        scene={viewScene ?? scene}
                        selection={selection}
                        locale={locale}
                        onSelect={(ref) => {
                          if (ref?.kind === 'aspect') {
                            resetLens();
                            setAspectTypes((current) => current.includes(ref.type) ? current : [...current, ref.type]);
                          }
                          applySelect(ref);
                        }}
                      /> : !controlsError ? (
                        <div class="xplr-entity-picker" data-chart-controls-state="loading">
                          <p class="field__help" role="status">
                            {t(locale, 'explorerControlsLoading')}
                          </p>
                        </div>
                      ) : null}
                      </div>
                      <div class="calc__depth" data-depth="advanced">
                        <button
                          type="button"
                          class="calc__depth-btn"
                          aria-expanded={depthOpen}
                          onClick={() => void toggleDepth()}
                        >
                          {depthToggleLabel}
                        </button>
                        {depthOpen && depthMod && (
                          <depthMod.default
                            bodies={chart.bodies}
                            aspects={chart.aspects.filter((a) => (
                              a.orb < 6
                              && (!tourVisual || (!moonAmbiguous && !moonAspectsUnsettled(chart)) || (a.a !== 'Moon' && a.b !== 'Moon'))
                            ))}
                            cusps={viewCusps}
                            asc={asc}
                            mc={chart.angles?.mc ?? null}
                            dsc={chart.angles?.dsc ?? null}
                            ic={chart.angles?.ic ?? null}
                            latitude={chart.input.latitude ?? null}
                            longitude={chart.input.longitude ?? null}
                            utcMs={chart.input.utc.getTime()}
                            houseSystem={chart.input.houseSystem}
                            polarFallback={chart.flags.includes('polar-fallback')}
                            birthClock={computedInput?.timeKnown ? computedInput.time : null}
                            locale={locale}
                            selection={selection}
                            onSelect={applySelect}
                            size={440}
                          />
                        )}
                      </div>
                      {lens !== 'natal' && lensMod && (
                        <lensMod.default
                          lens={lens}
                          chart={chart}
                          locale={locale}
                          loadEngine={loadEngine}
                          track={track}
                          onRing={onLensRing}
                        />
                      )}
                    </div>}
                    <div class="xplr__aside">
                      {tourOpen && tourMod && chartActionDockModule && Inspector ? (
                        <tourMod.ChartTour
                        scene={scene}
                        chart={chart}
                        locale={locale}
                        variant={tourKind ?? 'full'}
                        initialStep={tourKind === 'quick' ? firstReading.step : 0}
                        moonAmbiguous={moonAmbiguous}
                        subject={saved === 'saved' ? subjectMode : resultSubject}
                        young={resultYoung}
                        selection={selection}
                        loadEngine={loadEngine}
                        buildScene={buildSceneModel}
                        topAspects={chartActionDockModule.topAspects}
                        readAspect={chartActionDockModule.aspectLine}
                        readHouse={chartActionDockModule.houseLine}
                        renderInspector={(inspScene, banner) => (
                          <Inspector
                            scene={inspScene}
                            selection={selection}
                            onSelect={applySelect}
                            locale={locale}
                            banner={banner}
                            housesVisible={viewCusps !== null}
                            aspectsVisible={wheelAspects.length > 0}
                            young={resultYoung}
                          />
                        )}
                        onSelect={applySelect}
                        onAnnounce={setAnnounce}
                        onVisual={setTourVisual}
                        onEnsure={({ houses, allAspects }) => {
                          if (houses) setShowHouses(true);
                          if (allAspects) setAspectTypes(ALL_ASPECT_TYPES);
                        }}
                        onTrack={track}
                        onProgress={(step) => {
                          if (tourKind !== 'quick') return;
                          persistFirstReading('in_progress', step);
                          track('first_reading_step', { step: String(step + 1) });
                          keepWheelAboveTour();
                        }}
                        onComplete={completeFirstReading}
                        onOpenForecast={() => {
                          track('next_action_clicked', { state: 'guide_complete', action: 'year_ahead' });
                          void selectLens('return');
                        }}
                        onSave={() => {
                          if (tourKind === 'quick') {
                            track('next_action_clicked', { state: 'guide_complete', action: 'save' });
                          }
                          exitTour();
                          openSavePrompt('tour');
                        }}
                        saved={saved === 'saved'}
                        shareLabel={shareActionLabel}
                        shareStatusLabel={shareActionStatusLabel}
                        shareDisabled={shareActionDisabled}
                        onShare={shareChartFromAction}
                        onExit={exitTour}
                        returnFocus={() => wheelboxRef.current?.focus()}
                      />
                      ) : Inspector && (
                        <Inspector
                          scene={scene}
                          selection={selection}
                          onSelect={applySelect}
                          locale={locale}
                          housesVisible={viewCusps !== null}
                          aspectsVisible={wheelAspects.length > 0}
                          young={resultYoung}
                        />
                      )}
                      {shareInput && ChartActionDock && (
                        <>
                          <ChartActionDock
                            tourOpen={tourOpen}
                            shareOnly={firstReadingPromptVisible}
                            actionLabel={wheelActionCopy.actions}
                            signature={showsEnglishInterpretation && signature ? {
                              headline: signature.title,
                              evidence: signature.kind === 'aspect' ? signature.detail ?? signature.summary : signature.summary,
                            } : null}
                            signatureLabel={subjectMode === 'other'
                              ? wheelActionCopy.signatureOther
                              : wheelActionCopy.signatureSelf}
                            guideLabel={firstReading.status === 'complete'
                              ? wheelActionCopy.replay
                              : wheelActionCopy.guide}
                            shareLabel={shareActionLabel}
                            shareStatusLabel={shareActionStatusLabel}
                            compareLabel={subjectMode === 'other'
                              ? mineHandoff
                                ? wheelActionCopy.compareMine
                                : wheelActionCopy.compareAdd
                              : undefined}
                            compareHref={compareWithMineHref}
                            onCompareClick={onCompareWithMineClick}
                            saveLabel={saved === 'saved'
                              ? t(locale, 'chartSavedDevice')
                              : locale === 'en' && subjectMode === 'self'
                                ? (editingOwnSavedSelf ? 'Update my chart' : 'Save my chart for Today')
                                : t(locale, 'saveThisChart')}
                            onSave={saved === 'saved' ? undefined : (trigger) => {
                              track('next_action_clicked', {
                                state: firstReading.status === 'complete' ? 'guide_complete' : 'chart_result',
                                action: 'save',
                              });
                              openSavePrompt('free', trigger);
                            }}
                            savedAction={saved === 'saved' && subjectMode === 'self' && (
                              <a class="btn btn--primary" href="/today/" data-saved-today
                                title={russianCopy?.chart.englishOnlyTitle}
                                onClick={() => track('next_action_clicked', { state: 'saved', action: 'today' })}>
                                <span>{t(locale, 'seeTodaySky')}{russianCopy?.chart.englishOnlySuffix ?? ''}</span>
                                <ActionArrow />
                              </a>
                            )}
                            anotherLabel={wheelActionCopy.another}
                            anotherHref={anotherChartHref}
                            onAnotherClick={onAnotherChartClick}
                            onGuide={() => {
                              track('next_action_clicked', {
                                state: firstReading.status === 'complete' ? 'guide_complete' : 'chart_result',
                                action: firstReading.status === 'complete' ? 'replay_guide' : 'full_tour',
                              });
                              void startTour('full');
                            }}
                            onShare={shareChartFromAction}
                            shareDisabled={shareActionDisabled}
                          />
                          {editingOwnSavedSelf && !savePromptOpen && !tourOpen && locale === 'en' && (
                            <button
                              class="btn btn--ghost"
                              type="button"
                              data-save-as-other
                              onClick={(event) => openSaveAsOther(event.currentTarget)}
                            >
                              Save as another person
                            </button>
                          )}
                          {savePromptOpen && (
                            <div class="chart-action-dock calc__actions">
                              {renderSavePrompt()}
                            </div>
                          )}
                          {saveError && <p class="calc__error" role="alert">{saveError}</p>}
                        </>
                      )}
                    </div>
                  </div>
                  <p class="sr-only" role="status">{announce}</p>
                </div>
              </div>

              {firstReadingPromptVisible && (
                <aside class="calc__first-reading shell" aria-labelledby="first-reading-title" data-first-reading-prompt>
                  <div class="core calc__first-reading-core">
                    <div class="calc__first-reading-copy">
                      <span class="mono--label">{t(locale, 'firstReadingLabel')}</span>
                      <h2 id="first-reading-title">
                        {firstReading.status === 'in_progress'
                          ? t(locale, 'firstReadingResumeTitle')
                          : t(locale, 'firstReadingTitle')}
                      </h2>
                      <p>
                        {firstReading.status === 'in_progress'
                          ? t(locale, 'firstReadingResumeBody')
                          : t(locale, 'firstReadingBody')}
                      </p>
                      {firstReading.status === 'in_progress' && (
                        <span class="mono calc__first-reading-progress">
                          {t(locale, 'firstReadingStep')} {firstReading.step + 1} / 4
                        </span>
                      )}
                    </div>
                    <div class="calc__first-reading-actions">
                      <button class="btn btn--primary" type="button" onClick={startFirstReading} disabled={!chartActionDockModule} data-first-reading-start>
                        <span>{firstReading.status === 'in_progress'
                          ? t(locale, 'firstReadingResume')
                          : t(locale, 'firstReadingStart')}</span>
                        <span class="orb">→</span>
                      </button>
                      <button class="btn btn--ghost" type="button" onClick={dismissFirstReading} data-first-reading-dismiss>
                        {t(locale, 'firstReadingExplore')}
                      </button>
                    </div>
                  </div>
                </aside>
              )}

              {resultContext}

              {mode === 'full' && locale === 'en' && AspectPatternFeature && (
                <div data-depth="intermediate">
                <AspectPatternFeature context="natal" points={chart.bodies} aspects={chart.aspects}
                  imageOf={{ chart, birthDate: computedInput?.date }}
                  timeKnown={chart.input.timeKnown && !chart.flags.includes('no-time')}
                  sourceKey={String(chartContextIdRef.current)}
                  onSelectBody={(body) => showOnChartFromReading({ kind: 'body', body }, 'instant')} />
                </div>
              )}

              {/* A visual story leads; exact data remains available below. */}
              {mountReading && showsEnglishInterpretation && reading && ReadingPath && (
                <ReadingPath
                  Practice={Practice}
                  practiceSource={primaryProfileChartIdRef.current && computedInput ? {
                    id: primaryProfileChartIdRef.current,
                    identity: learningInputIdentity({ ...computedInput, subjectMode: computedInput.subjectMode ?? 'self' }),
                    run: chartContextIdRef.current, inputRevision,
                    isCurrent: (run, revision) => run === chartContextIdRef.current && revision === inputRevisionRef.current
                      && primaryProfileChartIdRef.current !== null && profileAccessAllowed(),
                  } : null}
                  timeKnown={chart.input.timeKnown && !chart.flags.includes('no-time')}
                  effectiveHouseSystem={chart.houses?.system ?? null}
                  polarFallback={chart.flags.includes('polar-fallback')}
                  placements={reading.ps}
                  topAspects={reading.top}
                  weather={reading.weather}
                  risingLon={asc}
                  housesKnown={chart.houses != null}
                  moonSignCandidates={moonCandidates(chart)}
                  selection={selection}
                  young={resultYoung}
                  onShowOnChart={showOnChartFromReading}
                />
              )}

              {mode === 'full' && ChartContext && (
                <div data-depth="intermediate">
                <ChartContext input={{ bodies: chart.bodies, timeKnown: chart.input.timeKnown,
                  moonSignCandidates: chart.moonSignCandidates, angles: chart.angles, houses: chart.houses }}
                  imageOf={{ chart, birthDate: computedInput?.date }}
                  locale={locale} inputRevision={inputRevision}
                  isInputCurrent={(revision) => inputRevisionRef.current === revision}
                  selection={selection} onShowOnChart={showOnChartFromReading} />
                </div>
              )}

              {mountReading && mode === 'full' && showsEnglishInterpretation && ApproachRead && (
                <ApproachRead prepareImage={prepareReadingImages} chart={chart} locale={locale} moonAmbiguous={moonAmbiguous} birthDate={computedInput?.date} />
              )}

              {mountReading && mode === 'full' && showsEnglishInterpretation && CommunicationRead && (
                <CommunicationRead prepareImage={prepareReadingImages} chart={chart} locale={locale} birthDate={computedInput?.date} />
              )}
            </>
          )}

          {/* One primary action, derived from the visitor's current state. */}
          <div class="calc__actions">
            {savePromptOpen && !(mode === 'full' && shareInput) ? (
              renderSavePrompt()
            ) : mode === 'full' ? (
              saved === 'saved' ? (
                <a
                  class="btn btn--primary"
                  href={subjectMode === 'other' ? localizePath(locale, '/profile/') : '/today/'}
                  title={subjectMode === 'other' ? undefined : russianCopy?.chart.englishOnlyTitle}
                  onClick={() => track('next_action_clicked', { state: 'saved', action: subjectMode === 'other' ? 'saved_charts' : 'today' })}
                  data-primary-action={subjectMode === 'other' ? 'saved_charts' : 'today'}
                >
                  <span>{subjectMode === 'other' ? t(locale, 'navSavedCharts') : t(locale, 'seeTodaySky')}{subjectMode === 'other' ? '' : russianCopy?.chart.englishOnlySuffix ?? ''}</span>
                  <span class="orb">→</span>
                </a>
              ) : null
            ) : (
              <>
                <button
                  ref={saveButtonRef}
                  class="btn btn--primary"
                  type="button"
                  onClick={saved === 'saved'
                    ? undefined
                    : (event) => openSavePrompt('free', event.currentTarget)}
                  aria-disabled={saved === 'saved'}
                  data-save-chart
                >
                  <span aria-live="polite">{saved === 'saved' ? t(locale, 'chartSavedDevice') : t(locale, 'saveThisChart')}</span>
                  <span class="orb">{saved === 'saved' ? '✓' : '+'}</span>
                </button>
                <button
                  class="btn btn--ghost"
                  type="button"
                  onClick={shareChartFromAction}
                  disabled={shareActionDisabled}
                  data-share-placement
                >
                  <span>{shareActionStatusLabel}</span>
                  <ActionArrow />
                </button>
                <a
                  class="btn btn--ghost"
                  href={localizePath(locale, '/birth-chart/')}
                  onClick={shareInput ? (event) => followWithHandoff(event, () => {
                    const fragment = stashChartHandoff(shareInput, {
                      subjectMode,
                      ...(computedInput?.writtenJulianDate ? { oldStyle: true } : {}),
                      ...(computedInput?.fromSavedChart
                        ? {
                            fromSavedChart: true,
                            savedCalendarUnknown: computedInput.savedCalendarUnknown,
                            ...(computedInput.calendarUnverified ? { calendarUnverified: true } : {}),
                          }
                        : {}),
                    });
                    return fragment ? `${localizePath(locale, '/birth-chart/')}#${fragment}` : null;
                  }) : undefined}
                  data-birth-chart-handoff
                ><span>{t(locale, 'getBirthChart')}</span><ActionArrow /></a>
              </>
            )}
          </div>
          {mode !== 'full' && shareInput && (
            <button
              class="calc__share-options-link"
              type="button"
              onClick={(event) => void openShareOptions(event.currentTarget)}
              data-share-options
            >
              {t(locale, 'shareChart')} · {t(locale, 'chartActionsMore')}
            </button>
          )}
          {mode === 'full'
            && saved !== 'saved'
            && ((readerOffered && !phoneWidth && resultSubject === 'self') || (firstReading.status !== 'not_started' && firstReading.status !== 'in_progress'))
            && <p class="calc__saved">{t(locale, 'saveYearAheadNote')}</p>}
          {mode !== 'full' && saveError && <p class="calc__error" role="alert">{saveError}</p>}
          {saved === 'saved' && (subjectMode === 'self' && locale === 'en'
            ? <p class="calc__saved" data-your-page-ready>Saved as your chart on this device. Use it with Today, or <a href="/profile/">open your saved charts</a>. Account sync is a separate choice.</p>
            : <p class="calc__saved">{t(locale, 'chartSavedBeforeLink')} <a href={localizePath(locale, '/profile/')}>{t(locale, 'chartSavedLink')}</a> {t(locale, 'chartSavedAfterLink')}</p>)}
          {chartAccountSave && mode === 'full' && locale === 'en' && <chartAccountSave.default kind="chart" />}
          {/* A next step for the reader's own chart: the almanac is English only and reads the chart saved on this device. */}
          {mode === 'full' && locale === 'en' && subjectMode === 'self' && (
            <p class="calc__saved calc__almanac" data-almanac-link><a href={ALMANAC_LINK.href}>{ALMANAC_LINK.label}</a>{ALMANAC_LINK.rest}</p>
          )}
          {mode === 'full' && shareInput && (
            <details class="calc__more" data-chart-more>
              <summary class="calc__more-summary">
                <span>{t(locale, 'chartActionsMore')}</span>
                <span class="orb" aria-hidden="true">+</span>
              </summary>
              <div class="calc__more-body">
                <button
                  class="btn btn--glass"
                  type="button"
                  onClick={(event) => void openShareOptions(event.currentTarget)}
                  data-share-options
                >
                  <span>{t(locale, 'shareChart')} · {t(locale, 'chartActionsMore')}</span>
                  <ActionArrow />
                </button>
                <div class="calc__more-copy" data-calculation-receipt-export>
                    <button
                      class="btn btn--glass"
                      type="button"
                      onClick={exportReceipt}
                      disabled={!receiptExport || receiptExport.chart !== chart}
                      aria-describedby="calculation-receipt-privacy"
                      data-download-calculation-receipt
                    >
                      <span>{t(locale, 'chartReceiptDownload')}</span>
                      <span class="orb" aria-hidden="true">↓</span>
                    </button>
                    <p class="field__help" id="calculation-receipt-privacy">{t(locale,
                      receiptExport && receiptExport.chart === chart ? 'chartReceiptPrivacy' : 'chartReceiptUnavailable')}</p>
                    {receiptDownloadError && <p class="calc__error" role="alert">{t(locale, 'chartReceiptError')}</p>}
                    {recordsEnabled && recordCopy && receiptExport && receiptExport.chart === chart && (
                      <div class="calc__record-keep" data-record-keep data-record-keep-state={recordKeep}>
                        <button
                          class="btn btn--glass"
                          type="button"
                          onClick={() => void keepRecord()}
                          disabled={recordKeep === 'opening' || recordKeep === 'busy' || recordKeep === 'kept' || recordKeep === 'read-only'
                            || recordKeep === 'locked' || recordKeep === 'unavailable' || recordKeep === 'pending'}
                          aria-describedby="calculation-record-scope"
                          data-keep-calculation-record
                        >
                          <span>{recordKeep === 'busy' ? recordCopy.keeping
                            : recordKeep === 'kept' ? recordCopy.keptButton
                              : recordKeep === 'uncertain' || recordKeep === 'changed' || recordKeep === 'failed' ? recordCopy.keepAgain
                                : recordCopy.keep}</span>
                          <span class="orb" aria-hidden="true">{recordKeep === 'kept' ? '✓' : '+'}</span>
                        </button>
                        <p class="field__help" id="calculation-record-scope">
                          {recordMode === null ? ''
                            : recordMode.kind === 'account' ? recordCopy.accountScope
                              : recordMode.kind === 'retained' ? recordCopy.retainedScope
                                : recordCopy.guestScope}
                          {recordMode !== null && recordErasedNote && recordKeep === 'idle' ? ` ${recordCopy.keepErasedNote}` : ''}
                        </p>
                        {recordKeep === 'kept' && (
                          <p class="calc__saved" role="status" tabIndex={-1} ref={recordKeptNoteRef} data-record-kept>
                            {recordCopy.kept}{' '}
                            <a href={`${localizePath(locale, '/profile/')}#calculation-records`}>{recordCopy.keptLink}</a>
                          </p>
                        )}
                        {recordKeep !== 'opening' && recordKeep !== 'idle' && recordKeep !== 'busy' && recordKeep !== 'kept' && (
                          <p class="calc__error" role="alert" data-record-keep-message>
                            {recordKeep === 'uncertain' ? recordCopy.keepUncertain
                              : recordKeep === 'changed' ? recordCopy.keepChanged
                              : recordKeep === 'failed' ? recordCopy.keepFailed
                                : recordKeep === 'full' ? recordCopy.keepFull
                                  : recordKeep === 'unavailable' ? recordCopy.keepUnavailable
                                    : recordKeep === 'locked' ? recordCopy.keepLocked
                                      : recordKeep === 'read-only' ? recordCopy.keepReadOnly
                                        : recordKeep === 'pending' ? recordCopy.keepPending
                                          : recordCopy.staleRefresh}
                          </p>
                        )}
                      </div>
                    )}
                </div>
                {card === 'saved' && (
                  <p class="sr-only" role="status">{t(locale, 'chartCardSaved')}</p>
                )}
                {(saved === 'saved' || firstReading.status === 'complete') && CalendarSubscribe && (
                  <CalendarSubscribe
                    locale={locale}
                    positions={{
                      bodies: chart.bodies,
                      angles: chart.angles ? { asc: chart.angles.asc, mc: chart.angles.mc } : null,
                      houseSystem: chart.houses?.system ?? houseSystem,
                      engineVersion: chart.engineVersion,
                      utc: chart.input.utc,
                    }}
                    birthDate={chart.input.timeKnown ? undefined : computedInput?.date ?? ''}
                  />
                )}
                {card === 'error' && <p class="calc__error" role="alert">{t(locale, 'cardError')}</p>}
              </div>
            </details>
          )}
          {a2hsHint && (
            <div class="notice calc__a2hs" role="status">
              <span>{a2hsHint.message}</span>
              <button
                type="button"
                class="place__clear"
                aria-label={a2hsHint.dismissLabel}
                onClick={() => {
                  setA2hsHint(null);
                  if (a2hsHint.platform !== 'ios') loadPushOptIn();
                }}
              >×</button>
            </div>
          )}
          {PushOptIn && locale !== 'ru' && <PushOptIn locale={locale} />}

          {mode === 'full' && scene && SignChip && AspectGlyph && (
            <details
              class="calc__detail"
              data-detail
              data-evidence-disclosure
              open={detailOpen}
              onToggle={onDetailToggle}
            >
              <summary class="calc__detail-summary">
                {detailLabels.lead}<span class="mono">{placements.length}</span>{detailLabels.placements}
                {locale === 'ru'
                  ? tp('ru', 'aspects', chart.aspects.length, russianCopy!.plurals)
                  : <><span class="mono">{chart.aspects.length}</span>{detailLabels.aspects}</>}
              </summary>
              <div class="calc__detail-body">
                <p class="calc__receipt mono" data-chart-receipt>
                  {chart.input.utc.toISOString().replace('T', ' · ').slice(0, 21)} UTC
                  {city ? ` · ${city.lat.toFixed(2)}°, ${city.lon.toFixed(2)}°` : ''}
                  {chart.houses ? <HouseSystemReceipt locale={locale} system={chart.houses.system} /> : ''}
                  {' · '}{t(locale, 'engine')}{chart.engineVersion}
                </p>
                <div class="calc__table-wrap">
                  <table class="calc__table">
                    <thead>
                      <tr><th>{t(locale, 'body')}</th><th>{t(locale, 'position')}</th><th>{t(locale, 'sign')}</th>{chart.houses && <th>{t(locale, 'house')}</th>}<th><span class="sr-only">{t(locale, 'motion')}</span></th></tr>
                    </thead>
                    <tbody>
                      {placements.map((p) => {
                        const inScene = scene.bodies.some((b) => b.body === p.body);
                        const isSel = selection?.kind === 'body' && selection.body === p.body;
                        const hue = signForLongitude(p.lon).hue;
                        return (
                          <tr key={p.body} data-selected={isSel ? 'true' : undefined} style={isSel ? `--sign:${hue}` : undefined}>
                            <td>
                              {inScene ? (
                                <button
                                  class="calc__rowbtn"
                                  type="button"
                                  aria-pressed={isSel}
                                  onClick={() => applySelect(isSel ? null : { kind: 'body', body: p.body })}
                                >
                                  <span class="calc__glyph"><PlanetGlyph body={p.body} size={15} /></span> {planetLabel(locale, p.body)}
                                </button>
                              ) : (
                                <><span class="calc__glyph"><PlanetGlyph body={p.body} size={15} /></span> {planetLabel(locale, p.body)}</>
                              )}
                            </td>
                            <td class="mono">{p.label.split(' ')[0]}</td>
                            <td>{p.body === 'Moon' && moonIsUncertain(chart)
                              ? <><SignChip lon={p.lon} locale={locale} /> · {t(locale, 'needsBirthTime')}</>
                              : <SignChip lon={p.lon} locale={locale} />}</td>
                            {chart.houses && <td class="mono">{p.house}</td>}
                            <td class="mono calc__retro">{p.retrograde && <abbr title={t(locale, 'retrogrades')}>Rx</abbr>}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {placements.some((p) => p.retrograde) && (
                  <p class="calc__legend"><span class="mono">Rx</span> · {t(locale, 'retrogrades')}</p>
                )}
                {chart.aspects.length > 0 && (
                  <section class="calc__aspects" aria-labelledby="calc-aspects-title">
                    <h3 id="calc-aspects-title">{t(locale, 'aspectsFound')} {locale === 'ru' ? '—' : '-'} {locale === 'ru'
                      ? tp('ru', 'aspects', chart.aspects.length, russianCopy!.plurals)
                      : <>{chart.aspects.length} {t(locale, 'found')}</>}</h3>
                    <ul>
                      {chart.aspects.map((a) => {
                        const ref: EntityRef = { kind: 'aspect', a: a.a, b: a.b, type: a.type };
                        const inScene = aspectTypes.includes(a.type)
                          && (viewScene ?? scene).aspects.some((x) => x.a === a.a && x.b === a.b && x.type === a.type);
                        const isSel = selection?.kind === 'aspect'
                          && selection.a === a.a && selection.b === a.b && selection.type === a.type;
                        const line = (
                          <>
                            <PlanetGlyph body={a.a} size={13} class="calc__pg" /> {planetLabel(locale, a.a)} <AspectGlyph type={a.type} size={13} class="calc__pg" /> {aspectLabel(locale, a.type)} <PlanetGlyph body={a.b} size={13} class="calc__pg" /> {planetLabel(locale, a.b)} · {t(locale, 'orb')} {a.orb.toFixed(1)}° · {t(locale, a.applying ? 'applying' : 'separating')}
                          </>
                        );
                        return (
                          <li key={`${a.a}${a.b}${a.type}`} class="mono" data-selected={isSel ? 'true' : undefined}>
                            {inScene ? (
                              <button class="calc__rowbtn" type="button" aria-pressed={isSel} onClick={() => applySelect(isSel ? null : ref)}>
                                {line}
                              </button>
                            ) : line}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                )}
              </div>
            </details>
          )}
            </>}
        </div>
      )}

      {mode === 'full' && locale === 'en' && chart && computedInput && !computedInput.timeKnown && (
        <dialog
          key={resultCount}
          ref={timeDialog}
          class="calc-time-dialog"
          aria-labelledby="add-time-title"
          aria-describedby="add-time-note"
          onClose={() => {
            timeTrigger.current?.focus({ preventScroll: true });
            timeTrigger.current = null;
          }}
        >
          <form onSubmit={confirmBirthTime}>
            <h2 id="add-time-title">Add birth time</h2>
            <p id="add-time-note">Your chart stays as it is until you update it.</p>
            <label>Local birth time
              <input class="field__input" type="time" required autoComplete="off" />
            </label>
            <div>
              <button type="button" class="btn btn--ghost" onClick={() => timeDialog.current?.close()}>Cancel</button>
              <button type="submit" class="btn btn--primary" disabled={busy}>Update chart</button>
            </div>
          </form>
        </dialog>
      )}

      {chart && shareInput && shareDialogOpen && ShareDialog && (
        <ShareDialog
          chart={chart}
          locale={locale}
          mode={mode}
          card={card}
          onCardStateChange={(state) => {
            if (resultIsCurrent(displayedResultOwner)) setCard(state);
          }}
          onClose={() => {
            if (resultIsCurrent(displayedResultOwner)) closeShareDialog();
          }}
          receiverPath={localizePath(locale, '/birth-chart/')}
          birthDetails={computedInput ? {
            date: computedInput.date,
            time: computedInput.time,
            timeKnown: computedInput.timeKnown,
            fold: shareInput.fold,
            city: computedInput.city.name,
            admin1: computedInput.city.admin1,
            country: computedInput.city.country,
            timezone: computedInput.city.tz,
          } : undefined}
          preparedPrimary={shareRuntimeRef.current.primary?.artifact}
          moonAmbiguous={moonAmbiguous}
        />
      )}

      {PwaInstallPrompt && locale !== 'ru' && (
        <PwaInstallPrompt locale={locale} computationCount={pwaComputationCount} />
      )}
    </div>
  );
}
