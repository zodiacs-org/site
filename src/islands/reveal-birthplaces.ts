import type { PlaceRecovery } from './PlaceSearch';

/** Keep the full chart's returned choices visible without moving a form
 * the reader has left. Other calculators keep their own scroll behavior. */
export const revealBirthplaces: PlaceRecovery = (field, list) => {
  const first = list.firstElementChild;
  const second = first?.nextElementSibling;
  if (!first) return;
  const header = document.querySelector('[data-nav]')?.getBoundingClientRect().height ?? 0;
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0;
  // Showing both choices when they fit also keeps the submit button
  // clear of the mobile dock when the reader dismisses the list.
  const showPair = second
    && second.getBoundingClientRect().bottom - field.getBoundingClientRect().top < innerHeight - padding - header;
  (showPair ? second : first).scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });

  // A keyboard can arrive after a cached list. Leave zooming and manual
  // scrolling alone. Follow the active choice only while the view shrinks.
  const view = window.visualViewport;
  if (!view) return;
  let height = view.height;
  const fit = () => {
    const previous = height;
    height = view.height;
    if (height >= previous || view.scale !== 1 || document.activeElement !== field) return;
    const row = list.querySelector('[aria-selected="true"]')?.parentElement;
    if (!row) return;
    const box = field.getBoundingClientRect();
    const pair = row === first && second?.getBoundingClientRect();
    const target = pair && pair.bottom - box.top < height - header ? pair : row.getBoundingClientRect();
    const below = target.bottom - view.offsetTop - height + 12;
    if (below > 0 && box.bottom > view.offsetTop) window.scrollBy({ top: Math.ceil(below), behavior: 'instant' });
  };
  view.addEventListener('resize', fit);
  return () => view.removeEventListener('resize', fit);
};
