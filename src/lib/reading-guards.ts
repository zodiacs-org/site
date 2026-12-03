/**
 * Shared limits for browser calculators and hosted assistant tools:
 * re-exported from src/ai-tools/features/reading-guards.ts so both surfaces
 * always enforce the single shared implementation without changing the pinned
 * horoscope panel's source bytes.
 */
export {
  isUnderAge,
  isUnder18,
  isUnder13,
  softenHealth,
  softenMinor,
} from '../ai-tools/features/reading-guards';
export {
  SERVER_MINOR_NOTE as MINOR_NOTE,
  SERVER_MINOR_LOVE_NOTE as MINOR_LOVE_NOTE,
} from '../ai-tools/server-tone';
