/**
 * The opening of a full chart result on the English /birth-chart/ (ZOD-423):
 * the Sun, Moon and rising sign in one line, the Moon's phase at birth when
 * the birth time settles it, and the PersonalSkyEmblem beside them.
 *
 * Only what the chart settles is named. Without a birth time there is no
 * rising sign or phase. A possible solar ingress or ambiguous Moon sign
 * leaves that sign out of the line (its card below says why).
 *
 * ChartCalculator downloads this beside the engine and waits for it before it
 * shows the result, as it does for the readings, so the line and its emblem
 * arrive with the result and never move it; a failed download leaves the
 * result without them. The page styles the `bc-mirror-*` classes
 * (src/pages/birth-chart/index.astro).
 */
import type { Chart } from '../lib/engine/types';
import { moonPhaseNameFromAngle } from '../lib/engine/lite';
import { moonDegreeUnsettled, moonIsUncertain } from '../lib/moon-certainty';
import { settledSignIndex } from '../lib/profile/settled-signs';
import { SIGNS, signForLongitude } from '../lib/signs';
import PersonalSkyEmblem, { type PersonalSkyEmblemProps } from './PersonalSkyEmblem';

/** Whose chart it is: the reader's own, or someone else's (ResultOpening's rule). */
export type MirrorSubject = 'self' | 'other';
type MirrorChart = Pick<Chart, 'bodies' | 'angles' | 'input' | 'flags' | 'moonSignCandidates'>;

const CUES = {
  self: { sun: 'Who you are', moon: 'How you feel', rising: 'How people first meet you' },
  other: { sun: 'Who they are', moon: 'How they feel', rising: 'How people first meet them' },
} as const;

/** The plain line under each big three card's label. */
export function mirrorCue(kind: 'sun' | 'moon' | 'rising', subject: MirrorSubject): string {
  return CUES[subject][kind];
}

export interface ChartMirrorCopy {
  kicker: string;
  title: string;
  sub: string;
  emblem: PersonalSkyEmblemProps;
}

export function chartMirror(chart: MirrorChart, subject: MirrorSubject): ChartMirrorCopy | null {
  const sun = chart.bodies.find((body) => body.body === 'Sun');
  const moon = chart.bodies.find((body) => body.body === 'Moon');
  if (!sun || !moon) return null;
  const sunIndex = settledSignIndex('Sun', sun.lon, chart.input.timeKnown);
  const sunSign = sunIndex === null ? null : SIGNS[sunIndex];
  const moonSign = moonIsUncertain(chart) ? null : signForLongitude(moon.lon);
  // The Moon's degree, and with it the phase, needs the birth time.
  const moonExact = moonSign !== null && !moonDegreeUnsettled(chart);
  const asc = chart.input.timeKnown ? chart.angles?.asc ?? null : null;
  const risingSign = asc === null ? null : signForLongitude(asc);
  // A no-break space keeps each dot at the end of a line, never at the start.
  const title = [
    sunSign && `${sunSign.name} Sun`,
    moonSign && `${moonSign.name} Moon`,
    risingSign && `${risingSign.name} rising`,
  ].filter(Boolean).join(' · ');
  const phase = moonExact ? moonPhaseNameFromAngle((((moon.lon - sun.lon) % 360) + 360) % 360).toLowerCase() : null;
  const born = phase ? `Born under a ${phase.endsWith('moon') ? phase : `${phase} moon`}. ` : '';
  const start = sunSign && moonSign && risingSign ? 'Start with the big three below'
    : 'Start with the signs below';
  return {
    kicker: subject === 'other' ? 'Their sky at birth' : 'Your sky at birth',
    title: title || 'Birth time needed to settle the signs',
    sub: !title ? 'Tap any planet on the wheel below.' : `${born}${start}, then tap any planet on the wheel.`,
    emblem: {
      sunLon: sun.lon,
      moonLon: moonExact ? moon.lon : null,
      ascLon: asc,
      sunHue: sunSign?.hue ?? null,
      moonHue: moonExact ? moonSign.hue : null,
      risingHue: risingSign?.hue ?? null,
    },
  };
}

export default function ChartMirror({ chart, subject }: { chart: MirrorChart; subject: MirrorSubject }) {
  const mirror = chartMirror(chart, subject);
  if (!mirror) return null;
  return (
    <div class="bc-mirror-head" data-mirror-header>
      <div class="bc-mirror-emblem">
        <PersonalSkyEmblem {...mirror.emblem} />
      </div>
      <div class="bc-mirror-copy">
        <p class="kicker bc-mirror-kicker">{mirror.kicker}</p>
        <p class="bc-mirror-title">{mirror.title}</p>
        <p class="bc-mirror-sub">{mirror.sub}</p>
      </div>
    </div>
  );
}
