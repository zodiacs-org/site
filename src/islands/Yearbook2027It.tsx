/**
 * The 2027 almanac's island for the Italian page: it registers the Italian
 * words (the almanac's own and Your 2027 sky's) before the shared island
 * loads, so the page carries only its own language.
 */
import '../lib/year-sky/copy-it';
import '../lib/yearbook/copy-it';

export { default } from './Yearbook2027';
