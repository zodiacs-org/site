/**
 * The 2027 almanac's island for the Brazilian Portuguese page: it registers the Brazilian Portuguese
 * words (the almanac's own and Your 2027 sky's) before the shared island
 * loads, so the page carries only its own language.
 */
import '../lib/year-sky/copy-pt';
import '../lib/yearbook/copy-pt';

export { default } from './Yearbook2027';
