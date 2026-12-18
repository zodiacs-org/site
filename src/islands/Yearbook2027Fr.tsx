/**
 * The 2027 almanac's island for the French page: it registers the French
 * words (the almanac's own and Your 2027 sky's) before the shared island
 * loads, so the page carries only its own language.
 */
import '../lib/year-sky/copy-fr';
import '../lib/yearbook/copy-fr';

export { default } from './Yearbook2027';
