import { readingConfidenceLabel } from '../ai-tools/reading-confidence.js';

export const READING_CONFIDENCE_NOTE = 'Reading confidence says how much birth detail the reading used: 40% for a Sun sign alone, 55% for a date alone, 70% for a date, time and place. It is not the chance that anything happens.';
/** "Reading confidence 40%": a reading written for a Sun sign alone, as pages print it. */
export const SUN_SIGN_READING_CONFIDENCE_LABEL = readingConfidenceLabel('sign');
export const CONTACT_CONFIDENCE_NOTE = `${READING_CONFIDENCE_NOTE} A contact within one degree adds five.`;

export const READING_CONFIDENCE_FAQ = { q: 'What does reading confidence mean?', a: READING_CONFIDENCE_NOTE };
export const CONTACT_CONFIDENCE_FAQ = { ...READING_CONFIDENCE_FAQ, a: CONTACT_CONFIDENCE_NOTE };

// The committed daily edition in which these pages gained the confidence note.
export const READING_CONFIDENCE_UPDATED = '2026-11-23';
