/**
 * "Reading confidence 40%": the label of a reading written for a Sun sign
 * alone, by the site's one rule (src/ai-tools/reading-confidence.ts), for the
 * English horoscope pages and Today. Pages print it with READING_CONFIDENCE_NOTE.
 */
import { readingConfidenceLabel } from '../ai-tools/reading-confidence';

export const SUN_SIGN_READING_CONFIDENCE_LABEL = readingConfidenceLabel('sign');

/** Said before the label: what the reading knows about the reader, before a number that can look like odds. */
export const SUN_SIGN_BASIS = 'Based on your Sun sign only.';
