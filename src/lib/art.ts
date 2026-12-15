/**
 * Current art for consumer pages. Keep retired illustrations out of this
 * catalog and use the same source dimensions in both language templates.
 */
export const ART_WIDTHS = [720, 1200] as const;

export const ART = {
  'birth-chart-closing-wheel': { width: 1200, height: 675 },
  'birthday-form-candles': { width: 1200, height: 525 },
  'half-moon': { width: 1200, height: 750 },
  'learn-cover-anatomy': { width: 1200, height: 1000 },
  'profile-invitation-wheels': { width: 1200, height: 600 },
  'rising-star': { width: 1200, height: 675 },
  'today-sunrise': { width: 1200, height: 675 },
  'tools-armillary': { width: 1200, height: 750 },
} as const;

export type ArtName = keyof typeof ART;

export function artSrc(name: ArtName, width: (typeof ART_WIDTHS)[number] = 720, format: 'webp' | 'avif' = 'webp'): string {
  return `/assets/art/${name}-${width}.${format}`;
}

export function artSrcset(name: ArtName, format: 'webp' | 'avif' = 'webp'): string {
  return ART_WIDTHS.map((width) => `${artSrc(name, width, format)} ${width}w`).join(', ');
}
