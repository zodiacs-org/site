/**
 * A month's crest: its season's disc and its name, and on a month's page a
 * hairline in the season's hue running from the name to the season named at
 * the right. The disc wears a fine ring; nothing is drawn behind the name, so
 * the heading reads clean on any width. The month wears the hue of the sign
 * the Sun holds for most of it (MONTH_SEASON_SIGNS), as on every instrument
 * of the almanac.
 *
 * Two sizes: the month's page in the almanac (the island), where the name is
 * the page's heading, and the compact crest of each of the page's twelve
 * chapters, rendered once at build time. A fixed height, so nothing moves
 * around it. The hairline draws on once when a month's page arrives
 * (src/styles/yearbook-plate.css), never under reduced motion or in print.
 */
import { MONTH_SEASON_SIGNS } from '../../lib/yearbook/edition';

interface Props {
  /** The month, 0 to 11. */
  index: number;
  title: string;
  /** The heading's id on a month's page; without one the name is not a heading. */
  titleId?: string;
  /** The season named at the right of a month's page, in the page's language; a compact crest names none. */
  season?: string;
  compact?: boolean;
}

export default function ChapterCrest({ index, title, titleId, season, compact = false }: Props) {
  const sign = MONTH_SEASON_SIGNS[index];
  return (
    <div class={compact ? 'yb-crest yb-crest--compact' : 'yb-crest'} style={`--crest:var(--sign-${sign})`}>
      <span class="yb-crest__disc" aria-hidden="true" />
      {titleId
        ? <h2 id={titleId} class="display yb-crest__name yb-month__title">{title}</h2>
        : <span class="yb-crest__name">{title}</span>}
      {!compact && <span class="yb-crest__line" aria-hidden="true" />}
      {!compact && <span class="yb-crest__season">{season}</span>}
    </div>
  );
}
