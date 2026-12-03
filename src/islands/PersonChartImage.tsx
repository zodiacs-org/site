import { useEffect, useRef, useState } from 'preact/hooks';
import { trackAnalytics } from '../lib/analytics';
import type { Chart } from '../lib/engine/types';
import type { CardOutcome, PreparedChartCard, ShareCardOptions } from '../lib/share-card';

type ImageState = 'preparing' | 'idle' | 'busy' | 'saved' | 'error';

interface Props {
  /** The page's own record as a chart (`personSheetChart`), built at build time. */
  chart: Chart;
  /** The sheet's options (`personSheetOptions`): the name, the public birth date and place, the open signs. */
  options: ShareCardOptions;
  /** The page's slug, which names the saved file. */
  slug: string;
}

/**
 * The People page's chart image (ZOD-399). The sheet is drawn once the island
 * is on screen, so the tap reaches the share sheet or the download straight
 * away, as on the birth chart result. The button keeps one size in every
 * state, so nothing on the page moves.
 */
export default function PersonChartImage({ chart, options, slug }: Props) {
  const [state, setState] = useState<ImageState>('preparing');
  const [prepared, setPrepared] = useState<PreparedChartCard | null>(null);
  // Kept from the preparing step so a tap reaches the share sheet with no
  // import in between: iOS keeps the tap's activation only for a call made
  // straight away.
  const save = useRef<((card: PreparedChartCard) => Promise<CardOutcome>) | null>(null);

  useEffect(() => {
    let current = true;
    void import('../lib/share-card').then(({ prepareChartCard, savePreparedChartCard }) => {
      save.current = savePreparedChartCard;
      return prepareChartCard(chart, options);
    })
      .then((card) => {
        if (!current) return;
        setPrepared({ ...card, filename: `zodiacs-${slug}-chart.png` });
        setState('idle');
      })
      .catch((error) => {
        console.error(error);
        if (current) setState('error');
      });
    return () => { current = false; };
  }, [chart, options, slug]);

  function saveImage(): void {
    if (!prepared || !save.current || state === 'preparing' || state === 'busy') return;
    setState('busy');
    // The image is already drawn and the save function already loaded, so the
    // share sheet opens within this tap.
    void save.current(prepared)
      .then((outcome) => {
        if (outcome === 'cancelled') {
          setState('idle');
          return;
        }
        trackAnalytics('share_card_downloaded', { variant: 'person_sheet' });
        setState('saved');
      })
      .catch((error) => {
        console.error(error);
        setState('error');
      });
  }

  const label = state === 'preparing'
    ? 'Preparing the image…'
    : state === 'busy' ? 'Opening…'
      : state === 'saved' ? 'Image saved'
        : state === 'error' && !prepared ? 'Image unavailable'
          : 'Save the chart as an image';

  return (
    <div class="person-image" data-person-chart-image>
      <button
        class="btn btn--ghost person-image__button"
        type="button"
        onClick={saveImage}
        aria-disabled={!prepared || state === 'busy'}
        aria-busy={state === 'preparing' || state === 'busy'}
        data-card-state={state}
      >
        <span>{label}</span>
        <span class="orb" aria-hidden="true">{state === 'saved' ? '✓' : '↓'}</span>
      </button>
    </div>
  );
}
