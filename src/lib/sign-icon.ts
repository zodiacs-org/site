/**
 * Sign pictures for a chart. Fetching only the signs a chart shows would give
 * our host its Sun, Moon and rising signs, so the first picture of a size a
 * page renders asks for all twelve pictures of that size, in zodiac order,
 * and keeps them for the page: the requests are then the same for every
 * chart, and the picture shown reuses the one already held. Only the WebP is
 * used; an AVIF <source> would be fetched for the shown sign alone.
 */
import { SIGNS } from './signs';

const held: { [size: number]: HTMLImageElement[] } = {};
const path = (size: number, slug: string) => `/assets/zodiac-icons/${size}/${slug}.webp`;

/** Start the whole set together so network requests reveal no placement. */
export function preloadSignIcons(size: 48 | 128): void {
  if (typeof Image !== 'undefined' && !held[size]) {
    held[size] = SIGNS.map((sign) => {
      const image = new Image();
      image.src = path(size, sign.slug);
      return image;
    });
  }
}

/** The picture of one sign from a chart; call it while rendering. */
export function signIcon(size: 48 | 128, slug: string): string {
  preloadSignIcons(size);
  return path(size, slug);
}

/** Reuse the full set for canvas exports. A failed decode must not produce a blank badge. */
export async function decodedSignIcon(size: 48 | 128, slug: string): Promise<HTMLImageElement> {
  preloadSignIcons(size);
  const image = held[size]?.[SIGNS.findIndex(sign => sign.slug === slug)];
  if (!image) throw new Error('Unknown sign');
  try {
    await image.decode();
  } catch (error) {
    // Allow a later share attempt to reload the complete set. An older
    // concurrent decode must never discard a set that has already retried.
    if (held[size]?.includes(image)) delete held[size];
    throw error;
  }
  return image;
}
