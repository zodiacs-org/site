/**
 * The almanac's language, handed down the island's tree. The island sets it
 * once from its `locale` (src/islands/Yearbook2027.tsx); every view under it
 * reads its words here. Without a provider the words are English, which is
 * what the English page and the tests render.
 */
import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { ALMANAC_WORDS, type AlmanacWords } from '../../lib/yearbook/copy';

export const AlmanacLanguage = createContext<AlmanacWords>(ALMANAC_WORDS);

export function useAlmanacWords(): AlmanacWords {
  return useContext(AlmanacLanguage);
}
