/**
 * Apps installed before ZOD-465 shipped open on the homepage.
 *
 * Until then the manifest's start_url was '/'. The manifest now opens the app
 * on Today, and Chrome and Edge take that change as an update, but an iPhone
 * or iPad keeps the start address it was given when the app was added to the
 * Home Screen. So the homepage sends one load to Today: the launch of an
 * installed app. Everything else stays on the homepage:
 *
 * - an ordinary browser tab (the app is not installed, or not running as one);
 * - a load that came from a link inside the app, such as the logo (it has a
 *   referrer and history behind it);
 * - a reload, or a step back or forward;
 * - any address with a query or a fragment (the old homepage's hash links have
 *   their own redirect).
 *
 * The script stores nothing and reads nothing about the reader. It is written
 * for old Safari and runs in the homepage's head, before the page paints.
 */
export const INSTALLED_APP_TODAY_PATH = '/today/';

export const INSTALLED_LAUNCH_SCRIPT = `(function () {
  try {
    var installed = navigator.standalone === true
      || window.matchMedia('(display-mode: standalone)').matches;
    if (!installed || location.pathname !== '/' || location.search || location.hash) return;
    if (history.length !== 1 || document.referrer) return;
    var entry = performance.getEntriesByType ? performance.getEntriesByType('navigation')[0] : null;
    if (entry && entry.type !== 'navigate') return;
    location.replace('${INSTALLED_APP_TODAY_PATH}');
  } catch (error) {}
})();`;
