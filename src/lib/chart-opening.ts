/**
 * A chart that arrives from a saved chart or another tool keeps its place from
 * the first paint, so the page never shows the blank form and the sample wheel
 * first and then replaces both (ChartOpening.astro and chart-opening.css).
 *
 * The page is marked before the form is parsed. With account sync on, nothing
 * may read the saved charts that early, so the mark says only that the address
 * asks for a chart. The calculator takes the mark away in the same frame as it
 * shows the chart, or the form and the reason there is no chart.
 */

/**
 * How long a saved chart's place waits for the account's own check. That check
 * can outlast the twelve seconds a save gives it, and until it ends nothing
 * true can be said about the chart: one that comes in time opens in its place.
 *
 * When a request fails, the account library's seventh try comes 12.6 s after its
 * first and the eighth not before 25.4 s. Fifteen seconds give the answer to the
 * seventh two seconds to arrive; more would only keep the reader from the form.
 */
export const CHART_CHECK_WAIT_MS = 15_000;

/**
 * A page whose calculator never starts shows its form again after this long. On
 * a slow connection the calculator takes several seconds to start, and only
 * then begins to wait for the check: that answer has to come first.
 */
export const CHART_OPENING_LIMIT_MS = 30_000;

/**
 * Printed into the page by ChartOpening.astro, so it may use nothing from this
 * module. A session handoff can also carry a date without a place, and the
 * form is the right page for that one: the entry's first characters say which
 * it is (stash() in chart-handoff.ts writes the kind first).
 */
export function markChartOpening(limit: number): void {
  const root = document.documentElement;
  const hash = window.location.hash;
  let opening = /^#profileChartId=[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}(?:&practice=1)?$/i.test(hash);
  const key = /^#h=([0-9a-f]{32})(?:&|$)/.exec(hash);
  if (key) {
    try {
      opening = (sessionStorage.getItem('zodiacs.handoff.' + key[1]) || '').startsWith('{"k":"chart"');
    } catch { /* A tab that cannot read the entry cannot open its chart either. */ }
  }
  // The Chart tab has no fragment. Before hydration, look only at key
  // names. A first trip through the tab carries a handoff but no chart.
  // Navigation may already have consumed the handoff by this point.
  if (!hash && !window.location.search && window.location.pathname === '/birth-chart/') {
    try {
      const tab = Object.keys(sessionStorage);
      const resume = window.zodiacsVisit?.resume() ?? tab.some((name) => name.startsWith('zodiacs.visit-chart.v1.'));
      opening = resume && (tab.includes('zodiacs.visit-current.v1') || Object.keys(localStorage).includes('zodiacs.profile.v1'));
    } catch { /* Storage unavailable: leave the form in place. */ }
  }
  if (!opening) return;
  root.setAttribute('data-chart-opening', '');
  setTimeout(() => root.removeAttribute('data-chart-opening'), limit);
}

/** Whether the chart's place is still held, so the form is not on screen yet. */
export function chartIsOpening(): boolean {
  return document.documentElement.hasAttribute('data-chart-opening');
}

/** The place is given up: to the chart, or to the form. */
export function endChartOpening(): void {
  document.documentElement.removeAttribute('data-chart-opening');
}
