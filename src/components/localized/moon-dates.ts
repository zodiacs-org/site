/**
 * The dated new and full Moon pages one language publishes, oldest first, for
 * the list on that language's Moon phase page (LocalizedMoonDates.astro,
 * ZOD-493). A page is listed once the publication record
 * (src/data/locale-expansion-publication.json) releases it in that language:
 * localizePath gives the translated path only then. So the list follows the
 * record and names no date of its own.
 */
import { localizePath } from '../../lib/i18n';
import { lunations, type LunationEntry } from '../../lib/locale-expansion/lunation/catalog';
import type { ExpansionLocale } from '../../lib/locale-expansion/horoscope/types';
import type { LunationKind } from '../../lib/locale-expansion/lunation/types';

export interface ReleasedMoonDate {
  kind: LunationKind;
  entry: LunationEntry;
  /** The translated page, /{locale}/{full|new}-moon/{date}/. */
  path: string;
}

export function releasedMoonDates(locale: ExpansionLocale): ReleasedMoonDate[] {
  return (['new', 'full'] as const)
    .flatMap((kind) => lunations(kind).map((entry) => {
      const english = `/${kind}-moon/${entry.date}/`;
      return { kind, entry, english, path: localizePath(locale, english) };
    }))
    .filter(({ english, path }) => path !== english)
    .map(({ kind, entry, path }) => ({ kind, entry, path }))
    .sort((left, right) => left.entry.facts.at.localeCompare(right.entry.facts.at));
}
