import { useEffect, useState } from 'preact/hooks';
import { trackAnalytics } from '../lib/analytics';
import type { Chart } from '../lib/engine/types';
import type { PreparedChartCard, ShareCardOptions } from '../lib/share-card';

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

  useEffect(() => {
    let current = true;
    void import('../lib/share-card').then(({ prepareChartCard }) => prepareChartCard(chart, options))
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

  function save(): void {
    if (!prepared || state === 'preparing' || state === 'busy') return;
    setState('busy');
    // The image is already drawn, so the share sheet opens within this tap.
    void import('../lib/share-card').then(({ savePreparedChartCard }) => savePreparedChartCard(prepared))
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
    ? 'Preparing the chart image…'
    : state === 'busy' ? 'Opening…'
      : state === 'saved' ? 'Chart image saved'
        : state === 'error' && !prepared ? 'Chart image unavailable'
          : 'Save the chart as an image';

  return (
    <div class="person-image" data-person-chart-image>
      <button
        class="btn btn--ghost person-image__button"
        type="button"
        onClick={save}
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
