/**
 * The 2027 almanac's island for the Spanish page: it registers the Spanish
 * words (the almanac's own and Your 2027 sky's) before the shared island
 * loads, so the page carries only its own language.
 */
import '../lib/year-sky/copy-es';
import '../lib/yearbook/copy-es';

export { default } from './Yearbook2027';
