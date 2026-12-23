import { CUP_SIGNS } from '../../scripts/zodiac-cup-lib.mjs';

/** The pastel each sign wears across the site, in zodiac order. */
const HUES = [
  '#DE8E79', '#B9D4BE', '#B29DD0', '#B6D4E4', '#E0A9B4', '#B7D9B0',
  '#D3A9DE', '#B9DCE8', '#E0B080', '#C0DEA8', '#AE8FC9', '#A9D4C4',
];

export const SIGNS = Object.freeze(CUP_SIGNS.map((slug, i) => Object.freeze({
  i,
  slug,
  name: slug[0].toUpperCase() + slug.slice(1),
  hue: HUES[i],
})));

/** Where the Cup's films, trophies and thesis pictures live. A new render gets a new folder. */
export const MEDIA = '/assets/zodiac-cup/v1/';
