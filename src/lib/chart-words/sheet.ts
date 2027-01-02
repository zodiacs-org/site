/**
 * The dialog that holds the chart reader (reader.ts). ChartReveal imports
 * this file when "Open your reading cards" is tapped, so a page pays nothing
 * for it before that, and the paintings are asked for only once it is open.
 *
 * A modal dialog in the top layer: nothing on the page moves when it opens,
 * and Escape steps back first to the whole chart and then to the page. So
 * does Android's back gesture, where the browser gives it to the dialog;
 * Safari's leaves the page, as it does from the site's other dialogs.
 * Closing keeps the reading, so "Keep reading" goes on where the reader left
 * off; a new chart starts a new one.
 *
 * Where a page gives the chart a place of its own (`page`), the whole chart
 * stands there in plain words from the start. It is the same wheel: it goes
 * into the dialog when a symbol is tapped and comes back when that closes,
 * with what was read still lit.
 */
import type { Chart } from '../engine/types';
import { CHART_WORDS_CSS } from './css';
import { chartWordsModel, type Subject } from './model';
import { mountReader, symbolPicker, type ReaderProgress, type ReaderRecap } from './reader';

export type { ReaderProgress } from './reader';

export interface ChartWordsOptions {
  chart: Chart;
  subject: Subject;
  /** Nothing is read as romance for someone under 18 (birth-date-policy.ts). */
  young: boolean;
  onProgress: (progress: ReaderProgress) => void;
  /** Called after the reader has closed. */
  onAddTime?: () => void;
  /** Each time the reader opens, from a button or from the chart on the page. */
  onOpen?: () => void;
  /** A famous person's name, and the way from their chart to the reader's own. */
  name?: string;
  onOwn?: () => void;
  /** The reader's own chart: what its recap offers once every card is read (reader.ts). */
  recap?: ReaderRecap;
}

export interface ChartWords {
  open(trigger: HTMLElement | null, placement?: string): void;
  /** Show the whole chart here, in the page, whenever the reader is closed. */
  page(place: HTMLElement): void;
  /** Something the recap offers has changed, such as the chart being saved. */
  refresh(): void;
  destroy(): void;
}

const STYLE_ID = 'chart-words-css';

export function installChartWordsStyle() {
  if (!document.getElementById(STYLE_ID)) {
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CHART_WORDS_CSS;
    document.head.append(style);
  }
}

export function createChartWords({ chart, subject, young, onProgress, onAddTime, onOpen, name, onOwn, recap }: ChartWordsOptions): ChartWords {
  installChartWordsStyle();
  const dialog = document.createElement('dialog');
  dialog.className = 'chart-words';
  dialog.setAttribute('aria-labelledby', 'chart-words-title');
  dialog.dataset.chartWords = '';
  const stage = document.createElement('div');
  dialog.append(stage);

  let trigger: HTMLElement | null = null;
  let place: HTMLElement | null = null;
  const model = chartWordsModel(chart, { subject, young });
  const reader = mountReader(stage, model, {
    onProgress,
    onClose: leave,
    onEnter: (n, from) => {
      trigger = from;
      show(n);
      onOpen?.();
    },
    ...(name ? { name } : {}),
    ...(onOwn ? { onOwn } : {}),
    // The card opens in its own dialog, so the reader closes first: two dialogs are never open at once.
    ...(recap ? { recap: { ...recap, preview: () => { leave(); recap.preview(); } } } : {}),
    ...(onAddTime && model.missing.includes('Rising') ? {
      onAddTime: () => {
        trigger = null; // The birth-time dialog opens next and keeps the focus.
        leave();
        onAddTime();
      },
    } : {}),
  });
  function show(n?: number) {
    // A placement can be tapped before page() has attached the wheel.
    if (place || n !== undefined) {
      if (place) dialog.append(stage);
      reader.enter(n, reveal);
    } else {
      reveal();
      reader.opened();
    }
  }
  function reveal() {
    dialog.showModal();
    if (!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      dialog.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
    }
  }
  /** The chart is back in the page in the frame that closes the dialog. */
  function leave() {
    dialog.close();
    rest();
  }
  function rest() {
    if (!place?.isConnected) return;
    // Its square already has its final width. Read once before moving
    // the SVGs, then attach the complete, scaled chart in one operation.
    fitted = place.clientWidth;
    reader.inPage(fitted);
    place.append(stage);
  }
  /** The width of the page's place that the chart was last fitted to; none while that place is not shown. */
  let fitted = 0;
  const fit = () => {
    if (dialog.open || !place || stage.parentElement !== place) return;
    fitted = place.clientWidth;
    reader.resized();
  };
  dialog.addEventListener('cancel', (event) => {
    if (reader.back()) event.preventDefault();
    else leave(); // Now, not in the close event that comes a moment later, or the page would show an empty place.
  });
  // The browser hands the focus back as the dialog closes. Safari gives a
  // tapped button none to hand back and leaves it in the closed dialog, so
  // there it goes to the button here. In a window that has been narrowed or
  // widened meanwhile the way in is the page's other button.
  dialog.addEventListener('close', () => {
    rest();
    const focused = document.activeElement;
    if (focused && focused !== document.body && !dialog.contains(focused)) return;
    const ways = trigger?.closest('[data-chart-reveal]')?.querySelectorAll<HTMLElement>('[aria-haspopup="dialog"]') ?? [];
    const target = [trigger, ...ways].find((button) => button?.getClientRects().length);
    if (!target) return;
    target.focus({ preventScroll: true });
    // A phone turned while the reader was open can leave the way in off
    // screen: bring it back into view at once, without a smooth scroll.
    const box = target.getBoundingClientRect();
    if (box.bottom < 0 || box.top > globalThis.innerHeight) target.scrollIntoView({ block: 'nearest' });
  });
  // In the page a new size waits for the next frame: a chart fitted while sizes are still being reported makes Safari log an
  // error about it. One that has never had a size (out of view, or attached before its place was laid out) is fitted at
  // once, so that it is never seen at a wrong size.
  const watch = new ResizeObserver((entries) => {
    if (dialog.open) { reader.resized(); return; }
    if (!place) return;
    const entry = entries.find((item) => item.target === place);
    const inline = entry?.contentBoxSize?.[0]?.inlineSize ?? place.clientWidth;
    if (inline > 0 && (!fitted || stage.hasAttribute('data-unfitted'))) fit();
    else if (fitted && place.clientWidth !== fitted) requestAnimationFrame(fit);
  });
  document.body.append(dialog);
  watch.observe(dialog);

  return {
    open(from, placement) {
      if (dialog.open) return;
      trigger = from;
      const n = placement ? model.symbols.find((item) => item.id === placement)?.n : undefined;
      show(n);
      onOpen?.();
    },
    page(at) {
      if (place && place !== at) watch.unobserve(place);
      place = at;
      const menu = at.parentElement?.querySelector('[data-symbol-picker]');
      menu?.replaceChildren(symbolPicker(model.symbols, (n, from) => {
        if (dialog.open) return;
        trigger = from;
        show(n);
        onOpen?.();
      }, model.subject));
      watch.observe(at);
      if (!dialog.open) rest();
    },
    refresh() {
      reader.refresh();
    },
    destroy() {
      trigger = null;
      watch.disconnect();
      reader.destroy();
      stage.remove();
      dialog.remove();
    },
  };
}
