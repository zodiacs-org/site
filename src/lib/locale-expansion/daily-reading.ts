/**
 * The localized daily reading for every language the daily pages render:
 * Spanish and Portuguese from src/lib/i18n/daily-reading.ts, French and
 * Italian from ./daily-fr-it.ts, Russian from ./daily-ru.ts and German (held)
 * from ./daily-de.ts (the frozen
 * i18n module is left as it is, so the live Spanish and Portuguese pages
 * keep their words). Every renderer attaches the same receipts as the
 * English reading.
 */
import type { Daily, DailyReading } from '../daily';
import { dailyReadingForLocale } from '../i18n/daily-reading';
import { dailyReadingFr, dailyReadingIt } from './daily-fr-it';
import { dailyReadingDe } from './daily-de';
import { dailyReadingRu } from './daily-ru';

export type DailyLocale = 'es' | 'pt' | 'fr' | 'it' | 'ru' | 'de';

export function dailyReadingFor(sunSign: string, daily: Daily, locale: DailyLocale): DailyReading {
  if (locale === 'ru') return dailyReadingRu(sunSign, daily);
  if (locale === 'de') return dailyReadingDe(sunSign, daily);
  if (locale === 'fr') return dailyReadingFr(sunSign, daily);
  if (locale === 'it') return dailyReadingIt(sunSign, daily);
  return dailyReadingForLocale(sunSign, daily, locale);
}
