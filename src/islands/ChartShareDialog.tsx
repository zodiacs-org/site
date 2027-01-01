import { useEffect, useRef, useState } from 'preact/hooks';
import { storyCardText } from '../lib/story-card-copy';
import type { Chart } from '../lib/engine/types';
import { t, type CatalogLocale as Locale } from '../lib/i18n';
import { encodeSharedPositionsLink, type PositionsShareInput } from '../lib/share-positions';
import { loadTimedSharedPositions, loadUntimedSharedPositions } from '../lib/share-positions-untimed';
import {
  CHART_SHEET_TITLE_MAX,
  chartSheetTitle,
  prepareBigThreeCard,
  prepareChartCard,
  prepareChartSheet,
  preparePlacementCard,
  primaryShareCardVariant,
  savePreparedChartCard,
  untimedMoonSign,
  type ChartSheetBirthDetails,
  type PreparedChartCard,
} from '../lib/share-card';
import { downloadPreparedChartCard } from '../lib/share-card-save';
import { ensurePastelZodiacIconEmbedding } from '../lib/share-card-pastel-icons';
import { shareCardText } from '../lib/share-card-copy';
import { signBySlug, signForLongitude, signName } from '../lib/signs';
import { moonIsUncertain, moonLabel } from '../lib/moon-certainty';
import Wheel from '../lib/wheel/Wheel';
import { CopyLinkButton, type CopyLinkState } from './CopyLinkButton';
import { shareText } from './PositionsShareSurface';

type Mode = 'full' | 'moon' | 'rising';
type CardState = 'idle' | 'busy' | 'saved' | 'error';
type Choice = 'sheet' | 'signature' | 'big-three' | 'full' | 'placement';
type PreparedState = 'idle' | 'preparing' | 'ready' | 'busy' | 'saved' | 'error';
type StoryModule = typeof import('../lib/big-three-story-card');

interface Props {
  chart: Chart;
  locale: Locale;
  mode?: Mode;
  card: CardState;
  onCardStateChange: (state: CardState) => void;
  onClose: () => void;
  receiverPath?: string;
  birthDetails?: ChartSheetBirthDetails;
  preparedPrimary?: PreparedChartCard | null;
  moonAmbiguous?: boolean;
}

// No link here carries birth details (the 9 November 2026 audit, Decision A):
// the "Copy link with birth details" button was retired.
const LINK_COPY = {
  en: { copied: 'Link copied', sheet: 'Share chart sheet' },
  es: { copied: 'Enlace copiado', sheet: 'Compartir hoja de la carta' },
  pt: { copied: 'Link copiado', sheet: 'Compartilhar folha do mapa' },
  fr: { copied: 'Lien copié', sheet: 'Partager la feuille du thème' },
  it: { copied: 'Link copiato', sheet: 'Condividi il foglio del tema' },
  ru: { copied: 'Ссылка скопирована', sheet: 'Поделиться листом карты' },
} as const;

function trackShare(variant: 'positions_link' | 'big_three_card' | 'full_chart_card' | 'signature_card' | 'big_three_story'): void {
  const analytics = (window as Window & {
    zodiacsAnalytics?: { track?: (name: string, props: { variant: string }) => void };
  }).zodiacsAnalytics;
  analytics?.track?.('chart_share', { variant });
}

/** The note under the share buttons: what the image carries, the typed name included once there is one. */
export function privacyNoteKey(
  hidden: boolean,
  timeKnown: boolean,
  named: boolean,
): 'chartImagePrivacy' | 'chartImagePrivacyNoTime' | 'chartImagePrivacyDetails'
  | 'chartImagePrivacyNamed' | 'chartImagePrivacyNoTimeNamed' | 'chartImagePrivacyDetailsNamed' {
  if (!hidden) return named ? 'chartImagePrivacyDetailsNamed' : 'chartImagePrivacyDetails';
  if (timeKnown) return named ? 'chartImagePrivacyNamed' : 'chartImagePrivacy';
  return named ? 'chartImagePrivacyNoTimeNamed' : 'chartImagePrivacyNoTime';
}

export default function ChartShareDialog({
  chart,
  locale,
  mode = 'full',
  card,
  onCardStateChange,
  onClose,
  receiverPath = '/birth-chart/',
  birthDetails,
  preparedPrimary = null,
  moonAmbiguous = false,
}: Props) {
  const copy = LINK_COPY[locale];
  const dialogRef = useRef<HTMLDialogElement>(null);
  const hideRef = useRef(true);
  // The sheet's name or title lives only here: it is drawn on the image and goes nowhere else.
  // It holds the latest keystroke's cleaned title, which every sheet decision and drawing reads.
  const titleRef = useRef('');
  const titleTimerRef = useRef<number | null>(null);
  const generationRef = useRef<Record<Choice, number>>({
    sheet: 0, signature: 0, 'big-three': 0, full: 0, placement: 0,
  });
  const preparationRef = useRef(new Map<Choice, number>());
  const [hideBirthDetails, setHideBirthDetails] = useState(true);
  const [sheetTitle, setSheetTitle] = useState('');
  useEffect(() => () => {
    if (titleTimerRef.current !== null) window.clearTimeout(titleTimerRef.current);
  }, []);
  const [links, setLinks] = useState<{ positions: string } | null>(null);
  const [linkState, setLinkState] = useState<Record<'positions', CopyLinkState>>({
    positions: 'idle',
  });
  const [prepared, setPrepared] = useState<Partial<Record<Choice, PreparedChartCard>>>({});
  const [states, setStates] = useState<Record<Choice, PreparedState>>({
    sheet: 'idle', signature: 'idle', 'big-three': 'idle', full: 'idle', placement: 'idle',
  });

  // The story card is made only when asked for: it fetches the twelve large
  // sign discs, which nobody else in this dialog needs.
  const [story, setStory] = useState<{ state: PreparedState; card: PreparedChartCard | null; url: string | null; canShare: boolean }>({
    state: 'idle', card: null, url: null, canShare: false,
  });
  const storyUrlRef = useRef<string | null>(null);
  // False once the dialog has gone: a story card still being drawn then is
  // thrown away, so its picture is never held with nothing left to release it.
  const activeRef = useRef(true);
  useEffect(() => () => {
    activeRef.current = false;
    if (storyUrlRef.current) URL.revokeObjectURL(storyUrlRef.current);
    storyUrlRef.current = null;
  }, []);

  const primaryChoice: Choice = mode === 'full' ? 'sheet' : 'placement';
  const waitingForPrimary = mode === 'full' && card === 'busy' && !preparedPrimary;
  // Read by the title timer, which fires after the render that set it.
  const waitingRef = useRef(waitingForPrimary);
  waitingRef.current = waitingForPrimary;
  const primaryAlternative = primaryShareCardVariant(locale, Boolean(chart.angles));

  // The picture that Share will send, shown before the tap. Until it is
  // prepared the live wheel stands in its square; each object URL is
  // released when the picture changes or the dialog goes.
  const primaryBlob = prepared[primaryChoice]?.blob ?? null;
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!primaryBlob || typeof URL.createObjectURL !== 'function') { setPreviewUrl(null); return; }
    const url = URL.createObjectURL(primaryBlob);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [primaryBlob]);
  const primaryTitle = mode === 'full'
    ? copy.sheet
    : shareText(locale, mode === 'moon' ? 'moonCardTitle' : 'risingCardTitle');
  const placementLongitude = mode === 'moon'
    ? chart.bodies.find((body) => body.body === 'Moon')?.lon
    : mode === 'rising' ? chart.angles?.asc : undefined;
  const placementChart = moonAmbiguous && chart.moonSignCandidates === undefined
    ? { ...chart, moonSignCandidates: [] } : chart;
  const uncertainMoon = mode === 'moon' && moonIsUncertain(placementChart);
  const placementSign = uncertainMoon || placementLongitude == null ? null : signForLongitude(placementLongitude);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  const birthDate = birthDetails?.date;
  // Without a birth time the Moon card is drawn from the sky at 12:00 UTC, as
  // the link is, and names a sign only when the Moon held it all that date
  // everywhere (untimedMoonSign), whatever sign the page gives for the birthplace.
  const moonFromNoon = mode === 'moon' && !chart.angles;
  const [settledMoon, setSettledMoon] = useState<string | null>(null);
  useEffect(() => {
    setSettledMoon(null);
    if (!moonFromNoon) return undefined;
    let current = true;
    void untimedMoonSign(birthDate).then((sign) => { if (current) setSettledMoon(sign); }, () => {});
    return () => { current = false; };
  }, [chart, mode, birthDate]);
  const settledSign = moonFromNoon && settledMoon ? signBySlug(settledMoon) : null;
  const imageMoonUnknown = moonFromNoon ? !settledSign : uncertainMoon;
  useEffect(() => {
    let current = true;
    const base = { houseSystem: chart.houses?.system ?? 'whole', engineVersion: chart.engineVersion };
    // With a birth time the links carry the bodies at the whole minute, whose
    // seconds can no longer give the longitude before standard time. Without
    // one the chart is noon at the birthplace, an instant that gives the place
    // away; the links carry noon UTC on the date instead.
    const ready: Promise<PositionsShareInput | null> = chart.input.timeKnown
      ? loadTimedSharedPositions({
        ...base,
        bodies: chart.bodies,
        angles: chart.angles ? { asc: chart.angles.asc, mc: chart.angles.mc } : null,
      }, chart.input.utc)
      : birthDate ? loadUntimedSharedPositions(base, birthDate) : Promise.resolve(null);
    void ready.then((shared) => {
      if (!current || !shared) return;
      const token = encodeSharedPositionsLink(shared);
      if (!token) return;
      const positions = `${window.location.origin}${receiverPath}#p=${token}`;
      setLinks({ positions });
    }, (error) => console.error(error));
    return () => { current = false; };
  }, [chart, receiverPath, birthDate]);

  useEffect(() => {
    if (!preparedPrimary) return;
    // The calculator's sheet has no name.
    if (primaryChoice === 'sheet' && (!hideRef.current || titleRef.current)) return;
    setPrepared((current) => ({ ...current, [primaryChoice]: preparedPrimary }));
    setStates((current) => ({ ...current, [primaryChoice]: 'ready' }));
  }, [preparedPrimary, primaryChoice]);

  useEffect(() => {
    if (waitingForPrimary || prepared[primaryChoice]) return;
    if (preparedPrimary && (primaryChoice !== 'sheet' || (hideRef.current && !titleRef.current))) return;
    void prepareChoice(primaryChoice, hideRef.current);
  }, [preparedPrimary, primaryChoice, waitingForPrimary]);

  useEffect(() => {
    if (mode !== 'full' || waitingForPrimary || prepared[primaryAlternative]) return;
    void prepareChoice(primaryAlternative);
  }, [mode, primaryAlternative, waitingForPrimary]);

  async function buildChoice(choice: Choice, hidden: boolean): Promise<PreparedChartCard> {
    // Images with birth details hidden show what the links carry (share-card's imageChart).
    const timeOptions = { referenceTime: !chart.input.timeKnown, moonAmbiguous, birthDate };
    if (choice === 'sheet') {
      await ensurePastelZodiacIconEmbedding();
      return prepareChartSheet(chart, {
        locale, hideBirthDetails: hidden, birthDetails, moonAmbiguous, birthDate, title: titleRef.current,
      });
    }
    if (choice === 'placement') {
      return preparePlacementCard(chart, mode === 'rising' ? 'rising' : 'moon', locale, timeOptions);
    }
    if (choice === 'signature') return prepareChartCard(chart, { variant: 'signature', locale, ...timeOptions });
    if (choice === 'big-three') return prepareBigThreeCard(chart, locale, timeOptions);
    return prepareChartCard(chart, { variant: 'full', locale, ...timeOptions });
  }

  async function prepareChoice(choice: Choice, hidden = hideRef.current): Promise<void> {
    const generation = generationRef.current[choice];
    if (preparationRef.current.get(choice) === generation) return;
    preparationRef.current.set(choice, generation);
    setStates((current) => ({ ...current, [choice]: 'preparing' }));
    try {
      const result = await buildChoice(choice, hidden);
      if (generation !== generationRef.current[choice] || (choice === 'sheet' && hidden !== hideRef.current)) return;
      setPrepared((current) => ({ ...current, [choice]: result }));
      setStates((current) => ({ ...current, [choice]: 'ready' }));
    } catch (error) {
      console.error(error);
      if (generation === generationRef.current[choice]) setStates((current) => ({ ...current, [choice]: 'error' }));
    } finally {
      if (preparationRef.current.get(choice) === generation) preparationRef.current.delete(choice);
    }
  }

  async function makeStory(): Promise<void> {
    if (story.state === 'preparing') return;
    setStory((current) => ({ ...current, state: 'preparing' }));
    try {
      const renderer: StoryModule = await import('../lib/big-three-story-card');
      const card = await renderer.prepareBigThreeStoryCard(chart, locale, {
        referenceTime: !chart.input.timeKnown, moonAmbiguous, birthDate,
      });
      // Closed while the card was drawn: no picture is made for a dialog that is gone.
      if (!activeRef.current) return;
      const file = new File([card.blob], card.filename, { type: 'image/png' });
      let canShare = false;
      try { canShare = Boolean(navigator.canShare?.({ files: [file] })); } catch { canShare = false; }
      if (storyUrlRef.current) URL.revokeObjectURL(storyUrlRef.current);
      const url = URL.createObjectURL(card.blob);
      storyUrlRef.current = url;
      setStory({ state: 'ready', card, url, canShare });
    } catch (error) {
      console.error(error);
      if (activeRef.current) setStory((current) => ({ ...current, state: 'error' }));
    }
  }

  function shareStory(): void {
    const card = story.card;
    if (!card || story.state === 'busy') return;
    setStory((current) => ({ ...current, state: 'busy' }));
    // Prepared before this tap, so the share sheet opens within it (iOS).
    void savePreparedChartCard(card).then((outcome) => {
      if (outcome !== 'cancelled') trackShare('big_three_story');
      setStory((current) => ({ ...current, state: outcome === 'cancelled' ? 'ready' : 'saved' }));
    }, (error) => {
      console.error(error);
      setStory((current) => ({ ...current, state: 'error' }));
    });
  }

  function downloadStory(): void {
    const card = story.card;
    if (!card) return;
    try {
      downloadPreparedChartCard(card);
      trackShare('big_three_story');
      setStory((current) => ({ ...current, state: 'saved' }));
    } catch (error) {
      console.error(error);
      setStory((current) => ({ ...current, state: 'error' }));
    }
  }

  /** Drops the sheet made for the old choices and makes it again (or takes the calculator's, which has no title). */
  function remakeSheet(hidden: boolean): void {
    generationRef.current.sheet += 1;
    const usePrimary = Boolean(hidden && !titleRef.current && preparedPrimary);
    setPrepared((current) => {
      const next = { ...current };
      delete next.sheet;
      if (usePrimary) next.sheet = preparedPrimary!;
      return next;
    });
    setStates((current) => ({ ...current, sheet: usePrimary ? 'ready' : 'idle' }));
    if (!waitingRef.current && !usePrimary) void prepareChoice('sheet', hidden);
  }

  function changePrivacy(hidden: boolean): void {
    hideRef.current = hidden;
    setHideBirthDetails(hidden);
    remakeSheet(hidden);
  }

  function changeTitle(value: string): void {
    setSheetTitle(value);
    const title = chartSheetTitle(value) ?? '';
    if (title === titleRef.current) return;
    titleRef.current = title;
    // The image made for the old title is dropped at once, so a tap before
    // the redraw cannot share it; the share button waits for the new one.
    generationRef.current.sheet += 1;
    setPrepared((current) => {
      const next = { ...current };
      delete next.sheet;
      return next;
    });
    setStates((current) => ({ ...current, sheet: 'preparing' }));
    if (titleTimerRef.current !== null) window.clearTimeout(titleTimerRef.current);
    // Redrawn once typing pauses, so the image is ready before the share tap.
    titleTimerRef.current = window.setTimeout(() => {
      titleTimerRef.current = null;
      remakeSheet(hideRef.current);
    }, 350);
  }

  function shareChoice(choice: Choice): void {
    const artifact = prepared[choice];
    if (!artifact) {
      void prepareChoice(choice);
      return;
    }
    if (states[choice] === 'busy') return;
    setStates((current) => ({ ...current, [choice]: 'busy' }));
    onCardStateChange('busy');
    void savePreparedChartCard(artifact).then((outcome) => {
      if (outcome === 'cancelled') {
        setStates((current) => ({ ...current, [choice]: 'ready' }));
        onCardStateChange('idle');
        return;
      }
      const variant = choice === 'signature'
        ? 'signature_card'
        : choice === 'big-three' || choice === 'placement'
          ? 'big_three_card'
          : 'full_chart_card';
      trackShare(variant);
      (window as Window & { zodiacsAnalytics?: { track?: (name: string, props: { variant: string }) => void } })
        .zodiacsAnalytics?.track?.('share_card_downloaded', { variant });
      setStates((current) => ({ ...current, [choice]: 'saved' }));
      onCardStateChange('saved');
    }).catch((error) => {
      console.error(error);
      setStates((current) => ({ ...current, [choice]: 'error' }));
      onCardStateChange('error');
    });
  }

  const actionText = (choice: Choice): string => {
    if (waitingForPrimary || states[choice] === 'preparing') return shareText(locale, 'preparingImage');
    if (states[choice] === 'busy') return t(locale, 'rendering');
    if (choice === 'sheet') return copy.sheet;
    if (choice === 'signature') return shareCardText(locale, 'signatureAction');
    if (choice === 'placement') {
      // A Moon card that names no sign does not promise one.
      if (imageMoonUnknown) return shareText(locale, 'shareThisImage');
      return shareText(locale, mode === 'moon' ? 'moonCardAction' : 'risingCardAction');
    }
    if (choice === 'big-three') return shareCardText(locale, 'bigThreeAction');
    return shareCardText(locale, 'fullChartAction');
  };

  return (
    <dialog
      class="calc-share-dialog"
      ref={dialogRef}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) dialogRef.current?.close(); }}
      data-share-dialog
      data-share-mode={mode}
      aria-labelledby="chart-share-title"
    >
      <div class="calc-share-dialog__surface">
        <header class="calc-share-dialog__head">
          <h2 id="chart-share-title">{shareText(locale, 'shareOptionsTitle')}</h2>
          <button class="calc-share-dialog__close" type="button" aria-label={shareText(locale, 'closeShare')} onClick={() => dialogRef.current?.close()}>×</button>
        </header>

        {links && (
          <section class="calc-share-dialog__links" aria-label={shareText(locale, 'shareOptionsTitle')}>
            <p class="calc-share-dialog__note" id="positions-share-note" data-positions-share-note>
              {shareText(locale, chart.input.timeKnown ? 'positionsShareNote' : 'positionsShareNoteNoTime')}
            </p>
            <CopyLinkButton
              describedBy="positions-share-note"
              url={links.positions}
              state={linkState.positions}
              onStateChange={(state) => setLinkState((current) => ({ ...current, positions: state }))}
              idleLabel={shareText(locale, 'copyPositionsLink')}
              copiedLabel={copy.copied}
              ariaLabel={shareText(locale, 'copyPositionsLink')}
              buttonClass="btn btn--primary"
              dataHook="positions"
              onCopied={() => trackShare('positions_link')}
            />
          </section>
        )}

        <section class="calc-share-dialog__chart" aria-label={primaryTitle} data-share-primary={mode === 'full' ? 'sheet' : 'placement'}>
          {mode === 'full' && previewUrl ? (
            <div class="calc-share-dialog__chart-wheel calc-share-dialog__chart-wheel--image">
              <img class="calc-share-dialog__preview" src={previewUrl} alt={primaryTitle} decoding="async" data-share-sheet-preview />
            </div>
          ) : mode === 'full' ? (
            <div class="calc-share-dialog__chart-wheel" aria-hidden="true">
              <Wheel
                bodies={chart.bodies.filter((body) => body.body !== 'South Node')}
                asc={chart.angles?.asc ?? null}
                mc={chart.angles?.mc ?? null}
                cusps={chart.houses?.cusps ?? null}
                aspects={chart.aspects.filter((aspect) => aspect.orb < 6)}
              />
            </div>
          ) : imageMoonUnknown ? (
            <div class="calc-share-dialog__placement" data-share-placement-preview>
              <span>{moonLabel(moonFromNoon ? { ...placementChart, moonSignCandidates: [] } : placementChart, locale)}</span>
            </div>
          ) : settledSign ?? placementSign ? (
            <div class="calc-share-dialog__placement" style={`--sign:${(settledSign ?? placementSign)!.hue}`} data-share-placement-preview>
              <span class="calc-share-dialog__placement-glyph" aria-hidden="true">{(settledSign ?? placementSign)!.glyph}</span>
              <span>{signName((settledSign ?? placementSign)!, locale)}</span>
            </div>
          ) : null}
          <div class="calc-share-dialog__chart-copy"><h3>{primaryTitle}</h3></div>
        </section>

        {mode === 'full' && (
          <label class="calc-share-dialog__privacy">
            <input type="checkbox" checked={hideBirthDetails} onChange={(event) => changePrivacy(event.currentTarget.checked)} data-hide-birth-details />
            <span>{shareText(locale, 'hideBirthDetails')}</span>
          </label>
        )}
        {mode === 'full' && (
          <label class="calc-share-dialog__title">
            <span>{shareText(locale, 'sheetTitleLabel')}</span>
            <input
              type="text"
              value={sheetTitle}
              maxLength={CHART_SHEET_TITLE_MAX}
              autocomplete="off"
              onInput={(event) => changeTitle(event.currentTarget.value)}
              data-sheet-title
            />
            <small>{shareText(locale, 'sheetTitleHint')}</small>
          </label>
        )}

        <div class="calc-share-dialog__cards" role="group" aria-label={shareText(locale, 'moreWaysToShare')}>
          <button
            class="btn btn--primary calc-share-dialog__card"
            type="button"
            onClick={() => shareChoice(primaryChoice)}
            disabled={card === 'busy' || !prepared[primaryChoice] || states[primaryChoice] === 'preparing' || states[primaryChoice] === 'busy'}
            data-share-card-action={primaryChoice}
          >
            <span>{actionText(primaryChoice)}</span><span class="orb">{states[primaryChoice] === 'saved' ? '✓' : '↗'}</span>
          </button>
          {mode === 'full' && (
            <button
              class="btn btn--ghost calc-share-dialog__card"
              type="button"
              onClick={() => shareChoice(primaryAlternative)}
              disabled={card === 'busy' || !prepared[primaryAlternative] || states[primaryAlternative] === 'preparing' || states[primaryAlternative] === 'busy'}
              data-share-card-action={primaryAlternative}
            >
              <span>{actionText(primaryAlternative)}</span><span class="orb">{states[primaryAlternative] === 'saved' ? '✓' : states[primaryAlternative] === 'ready' ? '↗' : '+'}</span>
            </button>
          )}
        </div>
        {mode === 'full' && (
          <section class="calc-share-dialog__story" aria-labelledby="chart-share-story-title" data-share-story={story.state}>
            <div class="calc-share-dialog__story-preview">
              {story.url
                ? <img src={story.url} width={90} height={160} alt={storyCardText(locale, 'storyTitle')} data-share-story-preview />
                : <span class="calc-share-dialog__story-blank" aria-hidden="true" />}
            </div>
            <div class="calc-share-dialog__story-copy">
              <h3 id="chart-share-story-title">{storyCardText(locale, 'storyAction')}</h3>
              <p class="calc-share-dialog__note">
                {storyCardText(locale, 'storyNote')}
                {!chart.angles && <> {storyCardText(locale, 'risingNeedsTime')}.</>}
              </p>
              <div class="calc-share-dialog__story-actions">
                {!story.card ? (
                  <button
                    class="btn btn--ghost calc-share-dialog__card"
                    type="button"
                    onClick={() => void makeStory()}
                    disabled={story.state === 'preparing'}
                    data-share-story-make
                  >
                    <span>{story.state === 'preparing' ? shareText(locale, 'preparingImage') : storyCardText(locale, 'storyAction')}</span><span class="orb">+</span>
                  </button>
                ) : (
                  <>
                    {story.canShare && (
                      <button
                        class="btn btn--primary calc-share-dialog__card"
                        type="button"
                        onClick={shareStory}
                        disabled={story.state === 'busy'}
                        data-share-story-share
                      >
                        <span>{storyCardText(locale, 'storyShare')}</span><span class="orb">↗</span>
                      </button>
                    )}
                    <button
                      class={`btn ${story.canShare ? 'btn--ghost' : 'btn--primary'} calc-share-dialog__card`}
                      type="button"
                      onClick={downloadStory}
                      data-share-story-download
                    >
                      <span>{storyCardText(locale, 'storyDownload')}</span><span class="orb">{story.state === 'saved' ? '✓' : '↓'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </section>
        )}
        <p class="calc-share-dialog__note" data-chart-image-privacy>
          {shareText(locale, privacyNoteKey(hideBirthDetails, chart.input.timeKnown, mode === 'full' && chartSheetTitle(sheetTitle) !== null))}
        </p>
        {(card === 'error' || Object.values(states).includes('error') || story.state === 'error') && <p class="calc__error" role="alert">{t(locale, 'cardError')}</p>}
      </div>
    </dialog>
  );
}
