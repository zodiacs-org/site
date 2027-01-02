/**
 * The tour controller — owns every piece of tour state and hands the
 * calculator nothing but render-only overrides. It never mutates the
 * chart, the form, or the selection:
 *
 *   - chapter lighting  → onVisual({ scene, cusps?, emphasis })
 *   - layer needs       → onEnsure({ houses, allAspects })  (expand-only,
 *                         so the calculator's auto-clear effects never fire)
 *   - the house morph   → recomputes the ALTERNATE house system through the
 *                         cached engine loader and previews it; runChart and
 *                         setHouseSystem are never called
 *   - announcements     → the calculator's one existing live region
 *
 * Mid-tour selection renders the normal Inspector with a "Back to the
 * tour" banner; the chapter index is preserved because this component
 * stays mounted for the whole tour.
 */
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import TourCard from './TourCard';
import { TOUR_PHONE_QUERY, bindTourLayer, createButtonGuard, type TourSource } from './tour-layer';
import { tourFormat, tourText, type TourKey } from './copy';
import {
  deriveChapters, deriveFirstReading, emphasisForChapter, flattenStops, interpolateCusps,
  lerpAngle, previewHouses, stepId,
  type ChapterDef, type TourVisual,
} from '../../../lib/scene/chapters';
import type { ChartSceneModel, EntityRef, SceneEmphasis } from '../../../lib/scene/types';
import type { Aspect, AspectType, Chart } from '../../../lib/engine/types';
import { formatLongitude, signForLongitude, signName } from '../../../lib/signs';
import { moonAspectsUnsettled, moonCandidates, moonDegreeUnsettled, moonIsUncertain, moonLabel } from '../../../lib/moon-certainty';
import { settledSignIndex } from '../../../lib/profile/settled-signs';
import { bigThree } from '../../../lib/interpretations';
import { aspectLabel, planetLabel } from '../../../lib/i18n/astrology';
import { englishOnlyCue, localizePath, t, type CatalogLocale as Locale } from '../../../lib/i18n';
import PlanetGlyph from '../../../components/PlanetGlyph';
import AspectGlyph from '../../../components/AspectGlyph';
import AstroTerm from '../../AstroTerm';
import { chartPortrait } from '../../../lib/chart-words/portrait';
import {
  BEGINNER_ASPECTS, HOW_FEATURES, HOW_KEYS, HOW_THIS_WORKS, aspectMeaning, chapterWhy, personalThread, plainAspect,
} from './personal';

type EngineLoader = () => Promise<typeof import('../../../lib/engine/full')>;
export type TourVariant = 'quick' | 'full';

export interface ChartTourProps {
  scene: ChartSceneModel;
  chart: Chart;
  locale: Locale;
  variant: TourVariant;
  initialStep?: number;
  moonAmbiguous?: boolean;
  /** Whose chart the tour walks: the reader's own, or somebody else's (/birth-chart/someone-else/). */
  subject?: 'self' | 'other';
  /** The birth date is under 18 (birth-date-policy.ts): nothing is read as a career. */
  young?: boolean;
  selection: EntityRef | null;
  loadEngine: EngineLoader;
  /**
   * Scene assembly, injected by the calculator. The tour chunk must not
   * import scene/build statically — that edge splits the module out of the
   * calculator's chunk and inflates the /birth-chart/ initial closure.
   */
  buildScene: (chart: Chart) => ChartSceneModel;
  /**
   * The standard Inspector, injected for the same bundling reason as
   * buildScene: the calculator renders it with the given scene (the house
   * preview may swap in the alternate scene) and banner content.
   */
  renderInspector: (scene: ChartSceneModel, banner: ComponentChildren) => ComponentChildren;
  /** natal.ts's loudest-aspect ranking, injected for the same bundling reason. */
  topAspects: (aspects: Aspect[], n?: number) => Aspect[];
  /** English authored reading, injected to keep natal.ts in the host chunk. */
  readAspect: (a: string, type: string, b: string, young?: boolean) => string;
  /** English authored house reading, injected for the same bundling reason. */
  readHouse: (body: string, house: number, young?: boolean) => string;
  onSelect: (e: EntityRef | null) => void;
  onAnnounce: (msg: string) => void;
  onVisual: (v: TourVisual | null) => void;
  onEnsure: (needs: { houses?: boolean; allAspects?: boolean }) => void;
  onTrack: (name: string, props: Record<string, string>) => void;
  onProgress?: (step: number, total: number) => void;
  onComplete?: () => void;
  onOpenForecast?: () => void;
  onSave: () => void;
  /** The chart is already kept on this device: the finale says so instead of offering to save. */
  saved?: boolean;
  shareLabel: string;
  shareStatusLabel: string;
  shareDisabled: boolean;
  onShare: () => void;
  onExit: () => void;
  returnFocus: () => void;
}

const reducedMotion = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const easeInOutCubic = (k: number) =>
  (k < 0.5 ? 4 * k * k * k : 1 - ((-2 * k + 2) ** 3) / 2);

export default function ChartTour({
  scene, chart, locale, variant, initialStep = 0, moonAmbiguous = false, subject = 'self', young = false, selection,
  loadEngine, buildScene, renderInspector, topAspects, readAspect, readHouse,
  onSelect, onAnnounce, onVisual, onEnsure, onTrack, onProgress, onComplete,
  onOpenForecast, onSave, saved = false, shareLabel, shareStatusLabel, shareDisabled, onShare, onExit, returnFocus,
}: ChartTourProps) {
  const uncertainMoon = moonAmbiguous || moonIsUncertain(chart);
  // A Moon sign settled across the birth date still leaves its aspects to the birth time.
  const moonAspectsOut = uncertainMoon || moonAspectsUnsettled(chart);
  const tourScene = useMemo(
    () => (moonAspectsOut
      ? { ...scene, aspects: scene.aspects.filter((aspect) => aspect.a !== 'Moon' && aspect.b !== 'Moon') }
      : scene),
    [scene, moonAspectsOut],
  );
  const chapters = useMemo(
    () => (variant === 'quick' ? deriveFirstReading(tourScene) : deriveChapters(tourScene)),
    [tourScene, variant],
  );
  const stops = useMemo(() => flattenStops(chapters), [chapters]);

  const [at, setAt] = useState(Math.max(0, Math.min(stops.length - 1, initialStep)));
  const [ariesAnchor, setAriesAnchor] = useState(false);
  const [housePreview, setHousePreview] = useState(false);
  const [altScene, setAltScene] = useState<ChartSceneModel | null>(null);
  const [aspectFocus, setAspectFocus] = useState<AspectType | null>(null);
  /** A beginner's "How this works": closed until opened, then as the reader leaves it. */
  const [howOpen, setHowOpen] = useState(false);

  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const rafRef = useRef<number | null>(null);
  /** O2: one press of Back or Next turns one page, however fast the second tap comes. */
  const buttonGuard = useRef(createButtonGuard()).current;
  const completedRef = useRef(false);
  const hasBirthTime = chart.input.timeKnown !== false && !chart.flags.includes('no-time');
  // The first screen's rule (chart-reveal.ts): without a birth time the Sun is
  // given a sign only when it stays in that sign all the birth date. A Sun
  // near a sign boundary is given neither a sign nor a degree here either.
  const sunLon = chart.bodies.find((body) => body.body === 'Sun')?.lon;
  const sunSettled = sunLon !== undefined && settledSignIndex('Sun', sunLon, chart.input.timeKnown) !== null;
  // "I'm new to it" (docs/LEVELS.md): plain words first, the technical stamps left to the deeper levels.
  const readLevel = () => typeof document !== 'undefined' && document.documentElement.dataset.level === 'beginner';
  const [beginner, setBeginner] = useState(readLevel);
  useEffect(() => {
    const sync = () => setBeginner(readLevel());
    window.addEventListener('zodiacs:level', sync);
    return () => window.removeEventListener('zodiacs:level', sync);
  }, []);
  const english = locale === 'en';

  const stop = stops[Math.min(at, stops.length - 1)];
  const chapterDef: ChapterDef = chapters[stop.chapter];

  const cancelTween = () => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  };

  /** Compose the resting visual for the current tour state. */
  function restingVisual(state: {
    aries: boolean; preview: boolean; alt: ChartSceneModel | null;
    chapterIndex: number; sub: number; focus: AspectType | null;
  }): TourVisual {
    const c = chapters[state.chapterIndex];
    const emphasis: SceneEmphasis = emphasisForChapter(tourScene, c, state.sub, { aspectFocus: state.focus });
    const altFiltered = state.alt && moonAspectsOut
      ? { ...state.alt, aspects: state.alt.aspects.filter((aspect) => aspect.a !== 'Moon' && aspect.b !== 'Moon') }
      : state.alt;
    const base = state.preview && altFiltered ? altFiltered : tourScene;
    const anchored: ChartSceneModel = state.aries
      ? { ...base, anchor: { lon: 0, mode: 'aries' } }
      : { ...base, anchor: scene.anchor };
    return {
      scene: anchored,
      cusps: state.preview && state.alt && state.alt.houses
        ? state.alt.houses.map((h) => h.cuspLon)
        : undefined,
      emphasis,
    };
  }

  /** Animate one scalar 0→1 and emit a frame per step. */
  function tween(durationMs: number, frame: (k: number) => void, done: () => void) {
    cancelTween();
    if (reducedMotion()) { frame(1); done(); return; }
    const start = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - start) / durationMs);
      frame(easeInOutCubic(k));
      if (k < 1) rafRef.current = requestAnimationFrame(step);
      else { rafRef.current = null; done(); }
    };
    rafRef.current = requestAnimationFrame(step);
  }

  /** The one navigation entry point. */
  function go(next: number, source: TourSource) {
    if (!buttonGuard(source)) return;
    const clamped = Math.max(0, Math.min(stops.length - 1, next));
    const target = stops[clamped];
    const targetChapter = chapters[target.chapter];
    const leavingChapter = stop.chapter !== target.chapter;

    cancelTween();
    // Per-chapter states revert on leave — chapters are value objects.
    const aries = leavingChapter ? false : ariesAnchor;
    const preview = leavingChapter ? false : housePreview;
    const focus = leavingChapter ? null : aspectFocus;
    if (leavingChapter) {
      setAriesAnchor(false);
      setHousePreview(false);
      setAspectFocus(null);
    }
    setAt(clamped);
    onEnsure(targetChapter.needs);
    onVisual(restingVisual({
      aries, preview, alt: altScene, chapterIndex: target.chapter, sub: target.sub, focus,
    }));

    const title = tourText(locale, targetChapter.titleKey as TourKey);
    const kicker = tourFormat(locale, variant === 'quick' ? 'quickKicker' : 'kicker', {
      n: target.chapter + 1,
      total: chapters.length,
    });
    onAnnounce(`${title}. ${kicker}`);
    if (variant === 'quick') {
      onProgress?.(clamped, stops.length);
    } else {
      onTrack('tour_step', { step: stepId(chapters, target) });
    }
    if (variant === 'full' && target.chapter === chapters.length - 1 && !completedRef.current) {
      completedRef.current = true;
      onTrack('tour_complete', { variant: 'v1' });
    }
    // Every new chapter is announced from its heading, without moving the page.
    requestAnimationFrame(() => headingRef.current?.focus({ preventScroll: true }));
  }

  // The tour is the page's top layer while it is open (tour-layer.ts): Escape
  // ends it from any focus, or steps back to it from a selection; on a phone
  // the page behind it holds still and only the explorer stays live.
  const escapeRef = useRef<() => void>(() => {});
  escapeRef.current = () => {
    if (selection) { onSelect(null); return; }
    exitTour();
  };
  const resetRef = useRef<() => void>(() => {});
  resetRef.current = () => {
    cancelTween();
    onVisual(null);
    onExit();
  };
  // Before the first paint, so no frame shows the wheel (lifted above the
  // sheet's veil) still low on the page, over the sheet's Back and Next.
  useLayoutEffect(() => {
    const card = headingRef.current?.closest<HTMLElement>('[data-tour-card]')
      ?? document.querySelector<HTMLElement>('[data-tour-card], [data-explorer-inspector]');
    if (!card) return undefined;
    const phone = Boolean(globalThis.matchMedia?.(TOUR_PHONE_QUERY).matches);
    const explorer = card.closest('.xplr');
    const wheelbox = explorer?.querySelector<HTMLElement>('.xplr__wheelbox') ?? null;
    const close = bindTourLayer({
      card,
      opener: wheelbox,
      onEscape: () => escapeRef.current(),
      onReset: () => resetRef.current(),
    });
    // Once, on open: the wheel at the top of the screen above the sheet, with
    // no empty band over it. At once, never a smooth scroll.
    if (phone) wheelbox?.scrollIntoView({ block: 'start', behavior: 'instant' as ScrollBehavior });
    return close;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function exitTour() {
    cancelTween();
    onVisual(null);
    onAnnounce(tourText(locale, 'ended'));
    onExit();
    returnFocus();
  }

  // Mount: enter the first stop. Unmount: clean up every override.
  useEffect(() => {
    go(Math.max(0, Math.min(stops.length - 1, initialStep)), 'init');
    return () => {
      cancelTween();
      onVisual(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The chart was recomputed mid-tour: drop previews, clamp the stop into
  // the re-derived chapter list, re-emit the visual.
  const sceneRef = useRef(scene);
  useEffect(() => {
    if (sceneRef.current === scene) return;
    sceneRef.current = scene;
    cancelTween();
    setAriesAnchor(false);
    setHousePreview(false);
    setAltScene(null);
    setAspectFocus(null);
    const clamped = Math.min(at, stops.length - 1);
    setAt(clamped);
    const target = stops[clamped];
    onVisual(restingVisual({
      aries: false, preview: false, alt: null,
      chapterIndex: target.chapter, sub: target.sub, focus: null,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  /** Chapter 2 (zodiac): rotate the wheel's reading anchor. */
  function toggleAnchor() {
    const toAries = !ariesAnchor;
    setAriesAnchor(toAries);
    const fromLon = toAries ? scene.anchor.lon : 0;
    const toLon = toAries ? 0 : scene.anchor.lon;
    const emphasis = emphasisForChapter(scene, chapterDef, stop.sub, { aspectFocus });
    tween(600, (k) => {
      onVisual({
        scene: { ...scene, anchor: { lon: lerpAngle(fromLon, toLon, k), mode: toAries ? 'aries' : 'asc' } },
        emphasis,
      });
    }, () => {
      onVisual(restingVisual({
        aries: toAries, preview: housePreview, alt: altScene,
        chapterIndex: stop.chapter, sub: stop.sub, focus: aspectFocus,
      }));
    });
  }

  /** Chapter houses: preview the other house system without touching state. */
  async function toggleHousePreview() {
    const toPreview = !housePreview;
    let alt = altScene;
    if (toPreview && !alt) {
      try {
        const engine = await loadEngine();
        const other = chart.houses?.system === 'whole' ? 'placidus' : 'whole';
        const recomputed = engine.computeChart({ ...chart.input, houseSystem: other });
        alt = buildScene(recomputed);
        setAltScene(alt);
      } catch {
        return; // engine unavailable — leave the preview untouched
      }
    }
    if (!scene.houses || !alt?.houses) return;
    setHousePreview(toPreview);
    const fromCusps = (toPreview ? scene : alt).houses!.map((h) => h.cuspLon);
    const toCusps = (toPreview ? alt : scene).houses!.map((h) => h.cuspLon);
    const emphasis = emphasisForChapter(scene, chapterDef, stop.sub, { aspectFocus });
    tween(450, (k) => {
      const cusps = interpolateCusps(fromCusps, toCusps, k);
      onVisual({
        scene: { ...scene, houses: previewHouses(cusps) },
        cusps,
        emphasis,
      });
    }, () => {
      onVisual(restingVisual({
        aries: ariesAnchor, preview: toPreview, alt,
        chapterIndex: stop.chapter, sub: stop.sub, focus: aspectFocus,
      }));
    });
  }

  function focusAspects(type: AspectType | null) {
    setAspectFocus(type);
    onVisual(restingVisual({
      aries: ariesAnchor, preview: housePreview, alt: altScene,
      chapterIndex: stop.chapter, sub: stop.sub, focus: type,
    }));
  }

  // ── Mid-tour selection: the normal inspector, plus the way back. ──
  if (selection) {
    const inspectorScene = housePreview && altScene ? altScene : scene;
    return (
      <>
        {renderInspector(
          inspectorScene,
          <button class="insp__return" type="button" onClick={() => onSelect(null)} data-tour-back>
            {tourText(locale, 'backToTour')}
          </button>,
        )}
      </>
    );
  }

  // ── Feature blocks ──
  let feature: ComponentChildren = null;
  switch (chapterDef.feature) {
    case 'receipt': {
      // A beginner meets the person first; the instant and the engine wait for the deeper levels.
      if (beginner) break;
      feature = (
        <p class="mono tour__receipt">
          {chart.input.utc.toISOString().replace('T', ' · ').slice(0, 21)} UTC
          {' · '}{t(locale, 'engine')}{chart.engineVersion}
        </p>
      );
      break;
    }
    case 'anchor-rotate': {
      feature = (
        <div class="tour__feature">
          <p class="insp__read tour__note">{tourText(locale, 'zodiacRotateNote')}</p>
          <button class="btn btn--glass tour__btn" type="button" onClick={toggleAnchor} data-tour-rotate aria-pressed={ariesAnchor}>
            <span>{tourText(locale, ariesAnchor ? 'rotateToAsc' : 'rotateToAries')}</span>
          </button>
        </div>
      );
      break;
    }
    case 'house-morph': {
      const diff: { body: string; from: number; to: number }[] = [];
      if (altScene) {
        for (const b of scene.bodies) {
          const other = altScene.bodies.find((x) => x.body === b.body);
          if (other && b.house != null && other.house != null && other.house !== b.house) {
            diff.push({ body: b.body, from: b.house, to: other.house });
          }
        }
      }
      const currentSystem = tourText(locale, chart.houses?.system === 'whole' ? 'wholeSign' : 'placidus');
      feature = (
        <div class="tour__feature">
          <button class="btn btn--glass tour__btn" type="button" onClick={toggleHousePreview} data-house-preview aria-pressed={housePreview}>
            <span>{tourText(locale, housePreview
              ? (chart.houses?.system === 'whole' ? 'morphToWhole' : 'morphToPlacidus')
              : (chart.houses?.system === 'whole' ? 'morphToPlacidus' : 'morphToWhole'))}</span>
          </button>
          {altScene && (
            <div class="tour__diff" data-tour-diff>
              <span class="mono--label">
                {diff.length === 0
                  ? tourText(locale, 'diffNone')
                  : diff.length === 1
                    ? tourText(locale, 'diffOne')
                    : tourFormat(locale, 'diffCount', { n: diff.length })}
              </span>
              {diff.map((d) => (
                <span class="mono tour__diff-row" key={d.body}>
                  <PlanetGlyph body={d.body} size={12} class="insp__pg" /> {planetLabel(locale, d.body)} · {d.from} → {d.to}
                </span>
              ))}
            </div>
          )}
          <p class="insp__read tour__note">
            {tourFormat(locale, 'previewNote', { system: currentSystem })}
          </p>
        </div>
      );
      break;
    }
    case 'aspect-focus': {
      const present = [...new Set(tourScene.aspects.map((a) => a.type))];
      const loudest = topAspects(
        tourScene.aspects.map((a) => ({ a: a.a, b: a.b, type: a.type, orb: a.orb, applying: a.applying })),
        4,
      );
      feature = (
        <div class="tour__feature">
          <div class="tour__chips" role="group" aria-label={tourText(locale, 'aspectTypesLabel')}>
            <button class="xplr-chip" type="button" aria-pressed={aspectFocus === null} onClick={() => focusAspects(null)}>
              {tourText(locale, 'allTypes')}
            </button>
            {present.map((type) => (
              <button key={type} class="xplr-chip" type="button" aria-pressed={aspectFocus === type} onClick={() => focusAspects(type)}>
                <AspectGlyph type={type} size={11} class="xplr-chip__glyph" /> {english && beginner && BEGINNER_ASPECTS[type] ? BEGINNER_ASPECTS[type].chip : aspectLabel(locale, type)}
              </button>
            ))}
          </div>
          <span class="mono--label">{tourText(locale, 'loudest')}</span>
          <ul class="tour__loudest">
            {loudest.map((a) => (
              <li key={`${a.a}${a.b}${a.type}`}>
                <button
                  class={english && beginner ? 'insp__chip tour__plain-aspect' : 'insp__chip'}
                  type="button"
                  onClick={() => onSelect({ kind: 'aspect', a: a.a, b: a.b, type: a.type })}
                >
                  {english && beginner ? (
                    <>
                      <span>{plainAspect(a.a, a.type, a.b)}</span>
                      <small class="mono">{a.a} <AspectGlyph type={a.type} size={11} class="insp__pg" /> {a.b} · {a.orb.toFixed(1)}°</small>
                    </>
                  ) : (
                    <>{planetLabel(locale, a.a)} <AspectGlyph type={a.type} size={12} class="insp__pg" /> {planetLabel(locale, a.b)} · {a.orb.toFixed(1)}°</>
                  )}
                </button>
              </li>
            ))}
          </ul>
        </div>
      );
      break;
    }
    case 'first-big-three': {
      const sun = scene.bodies.find((body) => body.body === 'Sun');
      const moon = scene.bodies.find((body) => body.body === 'Moon');
      const entries = [
        sun ? {
          role: tourText(locale, 'quickRoleDrive'),
          label: planetLabel(locale, 'Sun'),
          value: sunSettled ? signName(signForLongitude(sun.lon), locale) : t(locale, 'needsBirthTime'),
        } : null,
        moon ? {
          role: tourText(locale, 'quickRoleNeed'),
          label: planetLabel(locale, 'Moon'),
          value: uncertainMoon ? moonLabel(chart, locale) : signName(signForLongitude(moon.lon), locale),
        } : null,
        scene.angles ? {
          role: tourText(locale, 'quickRoleImpression'),
          label: t(locale, 'rising'),
          value: signName(signForLongitude(scene.angles.asc), locale),
        } : null,
      ];
      feature = (
        <div class="tour__feature">
          <ul class="tour__first-list">
            {entries.map((entry, index) => (
              <li key={index}>
                {entry ? (
                  <>
                    <span class="tour__first-role">{entry.role}</span>
                    <span class="tour__first-value">
                      <strong>{entry.value}</strong>
                      <small>{entry.label}</small>
                    </span>
                  </>
                ) : (
                  <>
                    <span class="tour__first-role">{tourText(locale, 'quickRoleImpression')}</span>
                    <span class="tour__first-value">
                      <strong>{t(locale, 'needsBirthTime')}</strong>
                      <small>{t(locale, 'rising')}</small>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
          {!sunSettled && <p class="tour__note" data-tour-sun-unsettled>{tourText(locale, 'sunUnsettled')}</p>}
          {uncertainMoon && <p class="tour__note">{moonCandidates(chart).length === 2
            ? t(locale, 'moonAmbiguousNotice') : `${t(locale, 'moon')} · ${t(locale, 'needsBirthTime')}`}</p>}
          <div class="tour__why">
            <span>{tourText(locale, 'quickWhyLabel')}</span>
            <p>{tourText(locale, 'quickBigThreeWhy')}</p>
          </div>
        </div>
      );
      break;
    }
    case 'first-sun': {
      const sun = scene.bodies.find((body) => body.body === 'Sun');
      if (!sun) break;
      if (!sunSettled) {
        // No Sun sign, reading or degree for a Sun the birth date does not settle.
        feature = (
          <div class="tour__feature">
            <p class="insp__read tour__personal-reading" data-tour-sun-unsettled>{tourText(locale, 'sunUnsettled')}</p>
            <p class="mono tour__first-receipt">{planetLabel(locale, 'Sun')} · {t(locale, 'needsBirthTime')}</p>
            <div class="tour__why">
              <span>{tourText(locale, 'quickWhyLabel')}</span>
              <p>{tourText(locale, 'quickSunWhy')}</p>
            </div>
          </div>
        );
        break;
      }
      const sign = signForLongitude(sun.lon);
      feature = (
        <div class="tour__feature">
          <p class="insp__read tour__personal-reading">
            {locale === 'en'
              ? bigThree('sun', sign.slug)
              : tourFormat(locale, 'quickSunPersonal', { sign: signName(sign, locale) })}
          </p>
          <p class="insp__read tour__life-area">
            {sun.house != null && locale === 'en'
              ? readHouse('Sun', sun.house, young)
              : sun.house != null
                ? tourFormat(locale, 'quickSunHouse', { n: sun.house })
                : tourText(locale, 'quickSunNoHouse')}
          </p>
          <p class="mono tour__first-receipt">
            {planetLabel(locale, 'Sun')} · {formatLongitude(sun.lon, locale)}
            {sun.house != null ? (
              <> · {locale === 'en'
                ? <AstroTerm term="house" label={`${t(locale, 'house')} ${sun.house}`} surface="first-reading" />
                : `${t(locale, 'house')} ${sun.house}`}</>
            ) : ''}
          </p>
          <div class="tour__why">
            <span>{tourText(locale, 'quickWhyLabel')}</span>
            <p>{tourText(locale, 'quickSunWhy')}</p>
          </div>
        </div>
      );
      break;
    }
    case 'first-aspect': {
      const ref = chapterDef.subs[0]?.entity;
      const aspect = ref?.kind === 'aspect'
        ? tourScene.aspects.find((candidate) => (
          candidate.a === ref.a && candidate.b === ref.b && candidate.type === ref.type
        ))
        : null;
      feature = aspect && ref?.kind === 'aspect' ? (
        <div class="tour__feature">
          <p class="insp__read tour__personal-reading">
            {locale === 'en'
              ? readAspect(ref.a, ref.type, ref.b, young)
              : tourFormat(locale, 'quickAspectPersonal', {
                a: planetLabel(locale, ref.a),
                b: planetLabel(locale, ref.b),
              })}
          </p>
          <p class="mono tour__first-receipt">
            {planetLabel(locale, ref.a)} <AspectGlyph type={ref.type} size={12} class="insp__pg" />{' '}
            {locale === 'en' ? (
              <AstroTerm
                term={ref.type}
                label={aspectLabel(locale, ref.type)}
                surface="first-reading"
              />
            ) : aspectLabel(locale, ref.type)}{' '}
            {planetLabel(locale, ref.b)} · {aspect.orb.toFixed(1)}°
          </p>
          <div class="tour__why">
            <span>{tourText(locale, 'quickWhyLabel')}</span>
            <p>{tourText(locale, 'quickAspectWhy')}</p>
          </div>
        </div>
      ) : (
        <div class="tour__feature">
          <div class="tour__why">
            <span>{tourText(locale, 'quickWhyLabel')}</span>
            <p>{tourText(locale, moonAspectsOut ? 'quickAspectEmptyNoTime' : 'quickAspectEmpty')}</p>
          </div>
        </div>
      );
      break;
    }
    case 'first-next': {
      const sun = scene.bodies.find((body) => body.body === 'Sun');
      // A Sun the birth date does not settle leads to the horoscopes, not to one sign's.
      const sunSign = sun && sunSettled ? signForLongitude(sun.lon) : null;
      // The tour promises a monthly forecast; those editions are still English-only.
      const horoscopePath = sunSign ? `/horoscopes/${sunSign.slug}/monthly/` : '/horoscopes/';
      const horoscopeHref = localizePath(locale, horoscopePath);
      const englishOnly = horoscopeHref === horoscopePath ? englishOnlyCue(locale) : undefined;
      feature = (
        <div class="tour__feature">
          <div class="tour__future-grid">
            <button
              class="tour__future-card tour__future-card--personal tour__future-card--link"
              type="button"
              onClick={() => { onComplete?.(); onOpenForecast?.(); }}
            >
              <span>{tourText(locale, 'quickPersonalTimingLabel')}</span>
              <strong>{tourText(locale, hasBirthTime
                ? 'quickPersonalTimingTitle'
                : 'quickPersonalTimingNoTimeTitle')}</strong>
              <p>{tourText(locale, hasBirthTime
                ? 'quickPersonalTimingBody'
                : 'quickPersonalTimingNoTimeBody')}</p>
              <em>{tourText(locale, hasBirthTime ? 'quickFinish' : 'quickFinishNoTime')} →</em>
            </button>
            <a
              class="tour__future-card tour__future-card--link"
              href={horoscopeHref}
              hreflang={englishOnly ? 'en' : undefined}
              title={englishOnly?.aria}
              onClick={() => onComplete?.()}
            >
              <span>{tourText(locale, 'quickHoroscopeLabel')}</span>
              <strong>{sunSign ? signName(sunSign, locale) : tourText(locale, 'quickHoroscopeLabel')}</strong>
              <p>{tourText(locale, 'quickHoroscopeBody')}</p>
              <em>{sunSign
                ? tourFormat(locale, 'quickHoroscopeAction', { sign: signName(sunSign, locale) })
                : tourText(locale, 'quickHoroscopeLabel')} →</em>
              {englishOnly && <small>{tourText(locale, 'quickHoroscopeEnglishNote')}</small>}
            </a>
          </div>
          <div class="tour__why">
            <span>{tourText(locale, 'quickWhyLabel')}</span>
            <p>{tourText(locale, 'quickFutureWhy')}</p>
          </div>
        </div>
      );
      break;
    }
    case 'save-share': {
      // Saving is the finale's first step, below.
      feature = null;
      break;
    }
  }

  // The chapter's own lines. A beginner finds the ones on how the wheel is
  // drawn under "How this works", below; the deeper levels read them here.
  const personal = english && variant === 'full';
  const folded = personal && beginner;
  const paragraphs: ComponentChildren[] = [];
  const method: ComponentChildren[] = [];
  for (const key of chapterDef.bodyKeys) {
    const line = tourText(locale, (key === 'skyBody1' && !hasBirthTime ? 'skyBody1NoTime'
      // Without a birth time the chapter has two placements, not three.
      : key === 'big-threeBody1' && !scene.angles ? 'big-threeBody1NoTime' : key) as TourKey);
    (folded && HOW_KEYS.has(key) ? method : paragraphs).push(line);
  }
  // The person first: every chapter opens on one true thing about this chart
  // (the first on its portrait), then says in one plain sentence why the
  // chapter matters (personal.ts). The big three open on the placements.
  if (personal && chapterDef.id !== 'big-three') {
    const loudest = chapterDef.id === 'aspects'
      ? topAspects(tourScene.aspects.map((a) => ({ a: a.a, b: a.b, type: a.type, orb: a.orb, applying: a.applying })), 1)[0] ?? null
      : null;
    const portrait = chapterDef.id === 'sky' ? chartPortrait(chart, subject) : null;
    const thread = portrait ? null : personalThread(chapterDef.id, {
      bodies: scene.bodies,
      asc: scene.angles?.asc ?? null,
      loudest,
      uncertainMoon,
      uncertainSun: !sunSettled,
      timeKnown: hasBirthTime,
      subject,
      young,
    });
    const why = chapterWhy(chapterDef.id, subject);
    const opening: ComponentChildren[] = [];
    if (portrait) opening.push(<strong class="tour__portrait" data-tour-portrait>{portrait}</strong>);
    if (thread) opening.push(<span class="tour__thread" data-tour-thread>{thread}</span>);
    // What the loudest aspect means, in the chart's own aspect reading, told
    // whether the birth date is under 18 (young-readings.ts).
    if (loudest) {
      opening.push(
        <span class="tour__thread" data-tour-meaning>
          {aspectMeaning(readAspect(loudest.a, loudest.type, loudest.b, young), subject)}
        </span>,
      );
    }
    if (why) opening.push(<span data-tour-why>{why}</span>);
    paragraphs.unshift(...opening);
  }
  if (chapterDef.id === 'big-three') {
    const sub = chapterDef.subs[stop.sub];
    if (sub) {
      const lon = sub.entity.kind === 'body'
        ? scene.bodies.find((b) => sub.entity.kind === 'body' && b.body === sub.entity.body)?.lon ?? null
        : scene.angles?.asc ?? null;
      if (lon != null) {
        const sign = signForLongitude(lon);
        const kind = sub.id === 'asc' ? 'rising' : (sub.id as 'sun' | 'moon');
        const label = sub.entity.kind === 'body' ? planetLabel(locale, sub.entity.body) : 'ASC';
        const uncertain = kind === 'moon' && uncertainMoon;
        // The Sun near a sign boundary on a date without a birth time: no sign, no degree, no reading.
        const sunOpen = kind === 'sun' && !sunSettled;
        // A Moon sign settled across the birth date, without a birth time, is the sign alone: the noon
        // reference's degree is not the Moon's degree at birth.
        const signOnly = kind === 'moon' && !uncertain && moonDegreeUnsettled(chart);
        const placement = (
          <>
            <span class="mono tour__sub-receipt">
              {label} · {uncertain
                ? `${moonLabel(chart, locale)} · ${t(locale, 'needsBirthTime')}`
                : sunOpen ? t(locale, 'needsBirthTime')
                  // formatLongitude already ends with the sign's name.
                  : signOnly ? signName(sign, locale) : formatLongitude(lon, locale)}
            </span>
            {sunOpen ? <>{' '}<span data-tour-sun-unsettled>{tourText(locale, 'sunUnsettled')}</span></> : null}
            {/* The reading sentence exists in English only (interpretations.ts
                has no ES tables — master-plan P10). The receipt above is fully
                localized; better no sentence than an English one mid-Spanish. */}
            {locale === 'en' && !uncertain && !sunOpen ? <>{' '}{bigThree(kind, sign.slug)}</> : null}
          </>
        );
        // The person first: in English the placement leads, and the chapter's
        // own line follows it as the reason the three matter.
        if (personal) paragraphs.unshift(placement);
        else paragraphs.push(placement);
      }
      feature = (
        <p class="mono--label tour__sub-progress">
          {chapterDef.subs.map((s, i) => (
            <span key={s.id} class={i === stop.sub ? 'tour__sub-on' : undefined}>
              {s.id === 'asc' ? t(locale, 'rising') : planetLabel(locale, s.id === 'sun' ? 'Sun' : 'Moon')}
              {i < chapterDef.subs.length - 1 ? ' · ' : ''}
            </span>
          ))}
        </p>
      );
    }
  }

  // "How this works": the beginner's way into the method and the wheel's two
  // demonstrations. It is drawn with the chapter, closed until the reader
  // opens it, so nothing on the card moves as a chapter opens.
  const foldsFeature = folded && HOW_FEATURES.has(chapterDef.feature ?? '');
  if (method.length > 0 || foldsFeature) {
    const shown = feature;
    feature = (
      <>
        {foldsFeature ? null : shown}
        <details
          class="insp__exact tour__how"
          open={howOpen}
          onToggle={(event) => setHowOpen((event.currentTarget as HTMLDetailsElement).open)}
          data-tour-how
        >
          <summary>{HOW_THIS_WORKS}</summary>
          <div class="insp__exact-body">
            {method.map((line, i) => <p class="insp__read" key={i}>{line}</p>)}
            {foldsFeature ? shown : null}
          </div>
        </details>
      </>
    );
  }

  // O7: the last chapter ends on three calm next steps. The links carry no
  // birth details, no query and no fragment: the visit's own chart goes with
  // the reader in this tab, never in the address.
  const finale = (
    <div class="tour__next-steps" role="group" aria-label={tourText(locale, 'finaleLabel')}>
      {saved
        ? <p class="tour__step-saved" role="status" data-tour-finale-saved>{tourText(locale, 'finaleSaved')}</p>
        : <button class="btn btn--primary tour__step" type="button" onClick={onSave} data-tour-finale-save>{tourText(locale, 'finaleSave')}</button>}
      <a class="btn btn--ghost tour__step" href={localizePath(locale, '/today/')} data-tour-finale-today>{tourText(locale, 'finaleToday')}</a>
      <a class="btn btn--ghost tour__step" href={localizePath(locale, '/compatibility/')} data-tour-finale-compare>{tourText(locale, 'finaleCompare')}</a>
    </div>
  );

  return (
    <TourCard
      stop={at}
      finale={finale}
      locale={locale}
      variant={variant}
      kicker={tourFormat(locale, variant === 'quick' ? 'quickKicker' : 'kicker', {
        n: stop.chapter + 1,
        total: chapters.length,
      })}
      title={tourText(locale, chapterDef.titleKey as TourKey)}
      dotsLabel={tourText(locale, variant === 'quick' ? 'quickDotsLabel' : 'dotsLabel')}
      exitLabel={tourText(locale, variant === 'quick' ? 'quickExitAria' : 'exitAria')}
      finishLabel={tourText(locale, variant === 'quick'
        ? 'quickSave'
        : 'finish')}
      nextLabel={variant === 'quick'
        ? tourText(locale, chapterDef.id === 'first-big-three'
          ? 'quickNextBigThree'
          : chapterDef.id === 'first-sun'
            ? 'quickNextSun'
            : 'quickNextAspect')
        : tourText(locale, 'next')}
      paragraphs={paragraphs}
      feature={feature}
      dots={chapters.map((c, i) => ({
        label: tourText(locale, c.titleKey as TourKey),
        active: i === stop.chapter,
        complete: i < stop.chapter,
      }))}
      onDot={(chapterIndex) => go(stops.findIndex((s) => s.chapter === chapterIndex && s.sub === 0), 'dot')}
      onPrev={(source) => go(at - 1, source ?? 'button')}
      onNext={(source) => go(at + 1, source ?? 'button')}
      onFinish={() => {
        cancelTween();
        onVisual(null);
        if (variant === 'quick') {
          onComplete?.();
          onSave();
        }
        else {
          onAnnounce(tourText(locale, 'ended'));
          onExit();
        }
        returnFocus();
      }}
      prevDisabled={at === 0}
      isLast={at === stops.length - 1}
      shareLabel={shareLabel}
      shareStatusLabel={shareStatusLabel}
      shareDisabled={shareDisabled}
      onShare={onShare}
      onExit={exitTour}
      headingRef={headingRef}
    />
  );
}
