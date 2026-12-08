/**
 * A month's crest: its season's disc and its name, and on a month's page an
 * engraved halo behind the name, the ecliptic's tilt (23.44°) seen at a low
 * angle, in the season's hue, with the season named at the right. The month
 * wears the hue of the sign the Sun holds for most of it (MONTH_SEASON_SIGNS),
 * as on every instrument of the almanac.
 *
 * Two sizes: the month's page in the almanac (the island), where the name is
 * the page's heading, and the compact crest of each of the page's twelve
 * chapters, rendered once at build time. A fixed height, so nothing moves
 * around it. The halo draws on once when a month's page arrives
 * (src/styles/yearbook-plate.css), never under reduced motion or in print.
 */
import { ALMANAC_WORDS as W } from '../../lib/yearbook/copy';
import { MONTH_SEASON_SIGNS } from '../../lib/yearbook/edition';

interface Props {
  /** The month, 0 to 11. */
  index: number;
  title: string;
  /** The heading's id on a month's page; without one the name is not a heading. */
  titleId?: string;
  compact?: boolean;
}

/** A low-angle view of a circle tilted by the obliquity: turned 23.44°, then seen squashed to 42% of its height. */
const HALO = 'translate(150 44) scale(1 0.42) rotate(-23.44) translate(-150 -44)';

export default function ChapterCrest({ index, title, titleId, compact = false }: Props) {
  const sign = MONTH_SEASON_SIGNS[index];
  return (
    <div class={compact ? 'yb-crest yb-crest--compact' : 'yb-crest'} style={`--crest:var(--sign-${sign})`}>
      {!compact && (
        <svg class="yb-crest__halo" viewBox="0 0 420 88" aria-hidden="true" focusable="false">
          <ellipse class="yb-crest__glow" cx={150} cy={44} rx={140} ry={60} transform={HALO} />
          <ellipse class="yb-crest__ring" cx={150} cy={44} rx={140} ry={60} transform={HALO} pathLength={1} />
        </svg>
      )}
      <span class="yb-crest__disc" aria-hidden="true" />
      {titleId
        ? <h2 id={titleId} class="display yb-crest__name yb-month__title">{title}</h2>
        : <span class="yb-crest__name">{title}</span>}
      {!compact && <span class="yb-crest__season">{W.season(sign)}</span>}
    </div>
  );
}
