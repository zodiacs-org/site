/**
 * The almanac's cover: a centred plate inside a double hairline rule, the
 * reader's own plate at its head (the horizon leaning with the year, each
 * month's ray grown with its pace, all twelve in either edition, the year's
 * eclipses and Mercury's retrogrades in place), the edition, "Your 2027", the
 * signs line, the cover line the reader writes, and at its foot the year
 * score, its tier and the almanac's own summary of the tier with the score's
 * scale (ALMANAC_WORDS.coverTier, true of either edition). The reading's
 * confidence sits in the basis line under them, beside what the reading is
 * read from, never beside the score or the tier (docs/positioning/site.md).
 * Its words are its edition's language (almanacWords); the note under the basis
 * is the site's own (src/lib/reading-confidence-note.ts) in English.
 *
 * It arrives as the almanac's own arrival, "locking your 2027 sky", in five
 * beats inside 700 ms while it is new (data-settle): the inner rule draws
 * round, the horizon leans to the year, the rays settle month by month, the
 * words arrive, and a band of light crosses the rule once as the closing
 * beat (src/styles/yearbook-plate.css). Transform, opacity and
 * stroke-dashoffset only; drawn finished under reduced motion and in print.
 */
import { signIcon } from '../../lib/sign-icon';
import type { AlmanacEdition } from '../../lib/yearbook/compose';
import { almanacWords } from '../../lib/yearbook/copy';
import AlmanacEmblemPrint, { type EmblemMarks } from './AlmanacEmblemPrint';

interface Props {
  edition: AlmanacEdition;
  /** Each month's pace, January to December (null only for a month the score lacks). */
  paces: readonly (number | null)[];
  dedication: string;
  marks: EmblemMarks;
}

export default function CoverPlate({ edition, paces, dedication, marks }: Props) {
  const W = almanacWords(edition.locale);
  const signs = W.coverSigns(edition.signs);
  const placements = [[W.coverPlacements.sun, edition.signs.sun], [W.coverPlacements.moon, edition.signs.moon], [W.coverPlacements.rising, edition.signs.rising]] as const;
  const line = dedication.trim();
  return (
    <header class="yb-cover" data-settle>
      <svg class="yb-cover__rule" aria-hidden="true" focusable="false">
        <rect x="0" y="0" width="100%" height="100%" rx="15" pathLength={1} />
      </svg>
      <span class="yb-sheen" aria-hidden="true" />
      <AlmanacEmblemPrint class="yb-cover__emblem" paces={paces} year={edition.score} marks={marks} size={168} settle />
      <p class="kicker yb-cover__kicker yb-cover__t" style="--k:0">{edition.unlocked ? W.fullLabel : W.januaryLabel}</p>
      <h2 id="yb-cover-title" class="display yb-cover__title yb-cover__t" style="--k:1">{W.coverTitle}</h2>
      {signs && <p class="yb-cover__signs yb-cover__t" style="--k:2">
        <span class="yb-cover__line">{signs}</span>
        {placements.map(([label, slug]) => slug && (
          <span key={label} class="yb-cover__sign" aria-hidden="true">
            <img src={signIcon(128, slug)} alt="" width="40" height="40" />
            <span><small>{label}</small>{W.signName(slug)}</span>
          </span>
        ))}
      </p>}
      {line && <p class="yb-cover__dedication yb-cover__t" style="--k:2">{line}</p>}
      <p class="yb-cover__score yb-cover__t" style="--k:3"><span class="yb-cover__label">{W.yearScoreLabel}</span> <span class="yb-cover__number">{W.decimal(edition.score.toFixed(1))}</span> <span class="yb-cover__outof">{W.outOfTen}</span></p>
      <p class="yb-cover__tier yb-cover__t" style="--k:4">{edition.tier.label}</p>
      <p class="yb-cover__summary yb-cover__t" style="--k:4">{W.coverTier[edition.tier.key]} {W.yearScoreNote}</p>
      <p class="yb-cover__basis yb-cover__t" style="--k:5">{W.coverBasis(edition.confidence, edition.timeKnown)} <small>{W.confidenceNote}</small></p>
      {!edition.timeKnown && <p class="notice yb-cover__notice">{W.unknownTime}</p>}
    </header>
  );
}
