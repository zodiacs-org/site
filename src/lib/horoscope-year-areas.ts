/**
 * The short name the yearly readings give each house, as the stored quarter
 * headings print them. A copy of the yearly renderer's own table; the test
 * beside this file holds it to every stored heading.
 */
export const YEAR_HOUSE_AREA: Readonly<Record<number, string>> = {
  1: 'identity and first moves',
  2: 'money and self-worth',
  3: 'messages and learning',
  4: 'home and family',
  5: 'creativity, pleasure, and romance',
  6: 'routines and workload',
  7: 'partnerships and agreements',
  8: 'shared commitments and intimacy',
  9: 'study and wider horizons',
  10: 'career and visibility',
  11: 'friends and future plans',
  12: 'rest and closure',
};

/** Shorter names for the same houses, for the one-line summaries on the 2027 hub. */
export const YEAR_HOUSE_SHORT: Readonly<Record<number, string>> = {
  1: 'self and identity',
  2: 'money and values',
  3: 'messages and learning',
  4: 'home and family',
  5: 'romance and creativity',
  6: 'work and health',
  7: 'partners and agreements',
  8: 'shared resources and trust',
  9: 'travel and study',
  10: 'career and reputation',
  11: 'friends and community',
  12: 'rest and privacy',
};
