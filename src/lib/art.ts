/**
 * The painted pieces made for one place each on the consumer pages (the
 * birth chart's closing panel, the Learn cover, the orrery on Today and so
 * on), in the hero film's enamel-and-brass style. Each is a WebP at two
 * widths under public/assets/art/, cropped for the frame it fills. None of
 * them is ever a page's largest first-screen picture except the Learn
 * cover, which also ships as AVIF for that reason.
 *
 * The two profile pieces (the keepsake case for an empty set of saved charts
 * and the pocket orreries for an empty list of invitations) are 3:2 and sit
 * inside their panels behind a soft mask, so no edge of the picture shows on
 * any background.
 *
 * Since 2026-11-28 (owner-chosen) the profile's empty saved-charts panel
 * and the Living Chart's empty timeline draw code-made figures instead
 * (src/components/art/): the keepsake case is no longer placed on any page,
 * and the sundial stays only on the birthday chart form. Both files stay
 * published, and their entries stay here.
 *
 * Since 2026-11-29 (owner-approved) five photographs stand where five of
 * the paintings stood, each cut for the same frame from the full-size
 * original of a share card's picture (scripts/build-page-art.mjs): the Sun
 * over the Earth on Today (today-sunrise for today-orrery), a star over the
 * sea on the rising sign page (rising-star for rising-horizon), the half-lit
 * Moon in the birth chart's "No birth time?" section and on the rising sign
 * page's moon sign card (half-moon for pocket-orrery), the armillary sphere
 * on the tools page (tools-armillary for tools-lens) and twelve candles on
 * the birthday chart form (birthday-form-candles for birthday-sundial). The
 * paintings' files stay published and their entries stay here.
 *
 * Since 2026-11-29 (owner-approved) two of the site's own chart wheels
 * stand where two more paintings stood, both drawn by
 * scripts/build-wheel-art.ts from the birth chart card's wheel: the whole
 * wheel, dimmed, behind the birth chart page's closing panel
 * (birth-chart-closing-wheel for birth-chart-astrolabe), and the Learn
 * cover's labelled wheel, redrawn for the cover's 6:5 frame, in AVIF and
 * WebP because it is that page's largest first-screen picture
 * (learn-cover-anatomy for learn-atlas). The paintings' files stay
 * published and their entries stay here.
 *
 * Since 2026-12-01 (owner-approved) the last three paintings left the pages:
 * the profile's Today panel shows today-sunrise, as the Today page does; the
 * profile's empty invitations list shows the compatibility page's two chart
 * wheels (profile-invitation-wheels, scripts/build-wheel-art.ts); and the
 * compatibility pair pages draw each element's mark in code
 * (src/components/ElementMark.astro). today-orrery, profile-invitation and
 * the four element medallions (round WebPs at 128 and 256 pixels) stay
 * published; the medallions' helpers stay here for their addresses.
 */
import type { Element } from './signs';

export const ART_WIDTHS = [720, 1200] as const;

export const ART = {
  'birth-chart-astrolabe': { width: 1200, height: 675 },
  'birth-chart-closing-wheel': { width: 1200, height: 675 },
  'birthday-form-candles': { width: 1200, height: 525 },
  'birthday-sundial': { width: 1200, height: 525 },
  'half-moon': { width: 1200, height: 750 },
  'learn-atlas': { width: 1200, height: 900 },
  'learn-cover-anatomy': { width: 1200, height: 1000 },
  'pocket-orrery': { width: 1200, height: 750 },
  'profile-invitation': { width: 1200, height: 800 },
  'profile-invitation-wheels': { width: 1200, height: 600 },
  'profile-keepsake': { width: 1200, height: 800 },
  'rising-horizon': { width: 1200, height: 675 },
  'rising-star': { width: 1200, height: 675 },
  'today-orrery': { width: 1200, height: 675 },
  'today-sunrise': { width: 1200, height: 675 },
  'tools-armillary': { width: 1200, height: 750 },
  'tools-lens': { width: 1200, height: 750 },
} as const;

export type ArtName = keyof typeof ART;

export function artSrc(name: ArtName, width: (typeof ART_WIDTHS)[number] = 720, format: 'webp' | 'avif' = 'webp'): string {
  return `/assets/art/${name}-${width}.${format}`;
}

export function artSrcset(name: ArtName, format: 'webp' | 'avif' = 'webp'): string {
  return ART_WIDTHS.map((width) => `${artSrc(name, width, format)} ${width}w`).join(', ');
}

export const ELEMENT_MEDALLION_WIDTHS = [128, 256] as const;

export function elementMedallionSrc(element: Element, width: (typeof ELEMENT_MEDALLION_WIDTHS)[number] = 128): string {
  return `/assets/art/element-${element}-${width}.webp`;
}

export function elementMedallionSrcset(element: Element): string {
  return ELEMENT_MEDALLION_WIDTHS.map((width) => `${elementMedallionSrc(element, width)} ${width}w`).join(', ');
}
