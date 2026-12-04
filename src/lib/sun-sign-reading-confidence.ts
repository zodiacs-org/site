/**
 * "Reading confidence 40%": the label of a reading written for a Sun sign
 * alone, by the site's one rule (src/ai-tools/reading-confidence.ts), for the
 * English horoscope pages and Today. Pages print it with READING_CONFIDENCE_NOTE.
 */
import { readingConfidenceLabel } from '../ai-tools/reading-confidence';

export const SUN_SIGN_READING_CONFIDENCE_LABEL = readingConfidenceLabel('sign');
