/**
 * The dialog that holds the chart reader (reader.ts). ChartReveal imports
 * this file when "Read it in plain words" is tapped, so a page pays nothing
 * for it before that, and the paintings are asked for only once it is open.
 *
 * A modal dialog in the top layer: nothing on the page moves when it opens,
 * and Escape steps back first to the whole chart and then to the page. So
 * does Android's back gesture, where the browser gives it to the dialog;
 * Safari's leaves the page, as it does from the site's other dialogs.
 * Closing keeps the reading, so "Keep reading" goes on where the reader left
 * off; a new chart starts a new one.
 */
import type { Chart } from '../engine/types';
import { CHART_WORDS_CSS } from './css';
import { chartWordsModel, type Subject } from './model';
import { mountReader, type ReaderProgress } from './reader';

export type { ReaderProgress } from './reader';

export interface ChartWordsOptions {
  chart: Chart;
  subject: Subject;
  /** Nothing is read as romance for someone under 18 (birth-date-policy.ts). */
  young: boolean;
  onProgress: (progress: ReaderProgress) => void;
  /** Called after the reader has closed. */
  onAddTime?: () => void;
}

export interface ChartWords {
  open(trigger: HTMLElement | null): void;
  destroy(): void;
}

const STYLE_ID = 'chart-words-css';

export function createChartWords({ chart, subject, young, onProgress, onAddTime }: ChartWordsOptions): ChartWords {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CHART_WORDS_CSS;
    document.head.append(style);
  }
  const dialog = document.createElement('dialog');
  dialog.className = 'chart-words';
  dialog.setAttribute('aria-labelledby', 'chart-words-title');
  dialog.dataset.chartWords = '';
  const stage = document.createElement('div');
  dialog.append(stage);
  document.body.append(dialog);

  let trigger: HTMLElement | null = null;
  const model = chartWordsModel(chart, { subject, young });
  const reader = mountReader(stage, model, {
    onProgress,
    onClose: () => dialog.close(),
    ...(onAddTime && model.missing.includes('Rising') ? {
      onAddTime: () => {
        trigger = null; // The birth-time dialog opens next and keeps the focus.
        dialog.close();
        onAddTime();
      },
    } : {}),
  });
  dialog.addEventListener('cancel', (event) => { if (reader.back()) event.preventDefault(); });
  // The browser hands the focus back as the dialog closes. Safari gives a
  // tapped button none to hand back and leaves it in the closed dialog, so
  // there it goes to the button here. In a window that has been narrowed or
  // widened meanwhile the way in is the page's other button.
  dialog.addEventListener('close', () => {
    const focused = document.activeElement;
    if (focused && focused !== document.body && !dialog.contains(focused)) return;
    const ways = trigger?.closest('[data-chart-reveal]')?.querySelectorAll<HTMLElement>('[aria-haspopup="dialog"]') ?? [];
    [trigger, ...ways].find((button) => button?.getClientRects().length)?.focus({ preventScroll: true });
  });
  const watch = new ResizeObserver(() => { if (dialog.open) reader.resized(); });
  watch.observe(dialog);

  return {
    open(from) {
      if (dialog.open) return;
      trigger = from;
      dialog.showModal();
      if (!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
      }
      reader.opened();
    },
    destroy() {
      trigger = null;
      watch.disconnect();
      reader.destroy();
      dialog.remove();
    },
  };
}
