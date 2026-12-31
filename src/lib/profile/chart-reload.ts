import { profileAccessAllowed } from '../account-v2/profile-access-reader';
import { signForLongitude, signName } from '../signs';
import { explicitSelfChart, loadProfile } from './read-store';

/** An ordinary reload loses the visit by design. Reopen only on a tap, and
 * only while the same, unambiguous chart is readable on this device. */
export function offerResume(panel: HTMLElement, resume: (id: string) => void) {
  const label = panel.querySelector<HTMLElement>('[data-resume-label]')!;
  const button = panel.querySelector<HTMLButtonElement>('[data-resume-chart]')!;
  const library = panel.querySelector<HTMLElement>('[data-saved-charts]')!;
  const start = panel.querySelector<HTMLElement>('[data-start-chart]')!;
  const initial = label.textContent;
  let offered: string | null = null;

  function current() {
    return profileAccessAllowed() ? explicitSelfChart(loadProfile().charts) : null;
  }
  function refresh() {
    const saved = current();
    offered = saved?.birth.place ? saved.id : null;
    const sun = saved?.summary.bodies.find(p => p.body === 'Sun');
    label.textContent = offered && sun && Number.isFinite(sun.lon)
      ? `Saved on this device · ${signName(signForLongitude(sun.lon))} Sun`
      : initial;
    button.hidden = !offered;
    library.hidden = !!offered;
  }
  function open() {
    if (!offered || current()?.id !== offered) return refresh();
    resume(offered);
  }
  function fresh(event: MouseEvent) {
    event.preventDefault();
    panel.hidden = true;
    const field = document.getElementById('birth-date');
    field?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: 'center', behavior: 'instant' });
  }
  const events = ['zodiacs:profile-access', 'zodiacs:profile', 'storage', 'pageshow'];
  // Back without a usable return entry, or reloading a long result, can
  // leave the recovery actions several screens above the reader. Leave
  // ordinary article reloads and anyone already using the form alone.
  function showOptions() {
    if (document.documentElement.dataset.chartReload !== 'back_forward' && !panel.closest('[data-result-reload]')) return;
    requestAnimationFrame(() => {
      if (panel.offsetHeight && panel.getBoundingClientRect().top < 56 && document.activeElement === document.body) {
        panel.scrollIntoView({ behavior: 'instant', block: 'center' });
      }
    });
  }
  if (document.readyState === 'complete') showOptions();
  else window.addEventListener('pageshow', showOptions, { once: true });
  events.forEach(event => window.addEventListener(event, refresh));
  button.addEventListener('click', open);
  start.addEventListener('click', fresh);
  refresh();
  return () => {
    events.forEach(event => window.removeEventListener(event, refresh));
    window.removeEventListener('pageshow', showOptions);
    button.removeEventListener('click', open);
    start.removeEventListener('click', fresh);
  };
}
