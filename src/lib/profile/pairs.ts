/**
 * localStorage-backed saved comparisons — pairs of charts for the
 * compatibility page. Sibling store to the profile: a side references a
 * saved chart by id where one exists (renames flow through), and inlines
 * the shareable birth input otherwise, so form-entered and link-received
 * sides survive a reload too. Every write dispatches `zodiacs:pairs` on
 * window (the `zodiacs:profile` convention). Device-local only — pairs
 * do not ride the cloud sync.
 *
 * The profile store never imports this module (it rides in every page
 * that touches saved charts; pairs are read only on /compatibility/).
 * Pairs orphaned by a chart deletion are pruned where they're read —
 * `prunePairs` runs when the compatibility island loads the profile.
 */
import type { ShareChartInput } from '../share';
import {
  decodePositionsLink,
  encodePositionsLink,
  type PositionsShareChart,
  type PositionsShareInput,
} from '../share-positions';
import { profileAccessAllowed } from '../account-v2/profile-access-reader';

export const PAIRS_KEY = 'zodiacs.pairs.v1';
export const MAX_PAIRS = 24;

export type SavedPairSide =
  | {
      kind: 'chart';
      chartId: string;
      label: string;
      /** Birth-input identity (`date|time|lat|lon`) so the same person
       *  saved once as a chart and once by value dedupes to one pair.
       *  Absent for charts without stored coordinates. */
      birthKey?: string;
    }
  | {
      kind: 'input';
      input: ShareChartInput;
      label: string;
      /** True when the input arrived in someone else's invite link — a
       *  received side is never offered for re-sharing on restore. */
      received?: boolean;
    }
  | {
      kind: 'positions';
      chart: PositionsShareChart;
      label: string;
      /** A positions-only side can be read again on this device, but it
       *  can never become the source of a fresh invitation. */
      received: true;
    };

export interface SavedPair {
  id: string;
  createdAt: string;
  a: SavedPairSide;
  b: SavedPairSide;
}

// Storage is user-writable — trust nothing (the decodeChartLink rule).
// One malformed element must not take the island's render down with it.
function isSide(value: unknown): value is SavedPairSide {
  if (!value || typeof value !== 'object') return false;
  const side = value as Record<string, unknown>;
  if (typeof side.label !== 'string') return false;
  if (side.kind === 'chart') return typeof side.chartId === 'string';
  if (side.kind === 'input') {
    return !!side.input && typeof side.input === 'object'
      && typeof (side.input as Record<string, unknown>).date === 'string';
  }
  if (side.kind === 'positions') {
    if (side.received !== true
      || !side.chart
      || typeof side.chart !== 'object'
      || Object.keys(side).length !== 4) return false;
    const token = encodePositionsLink(side.chart as PositionsShareInput);
    const canonical = token ? decodePositionsLink(token) : null;
    return canonical !== null
      && JSON.stringify(canonical) === JSON.stringify(side.chart);
  }
  return false;
}

function isPair(value: unknown): value is SavedPair {
  if (!value || typeof value !== 'object') return false;
  const pair = value as Record<string, unknown>;
  return typeof pair.id === 'string' && isSide(pair.a) && isSide(pair.b);
}

export function loadPairs(): SavedPair[] {
  if (!profileAccessAllowed()) return [];
  try {
    const raw = localStorage.getItem(PAIRS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isPair) : [];
  } catch {
    return [];
  }
}

function persist(pairs: SavedPair[]): boolean {
  if (!profileAccessAllowed()) return false;
  try {
    localStorage.setItem(PAIRS_KEY, JSON.stringify(pairs));
    window.dispatchEvent(new CustomEvent('zodiacs:pairs', { detail: pairs }));
    return true;
  } catch {
    return false; // storage full / private mode — callers surface a notice
  }
}

/** Earlier is also the only possible pass in comparisons saved before
 * the time choice was added. Keep their original identity. */
export function pairBirthKey(date: string, time: string | null, lat: number, lon: number, fold?: ShareChartInput['fold']) {
  return `${date}|${time ?? ''}|${lat}|${lon}${fold === 'later' ? '|later' : ''}`;
}

/** Identity of one side, for order-insensitive dedupe. A chart side with
 *  a birth key collides with an input side carrying the same birth data —
 *  one person, one identity, however they were entered. */
function sideKey(side: SavedPairSide): string {
  if (side.kind === 'chart') {
    return side.birthKey ? `input:${side.birthKey}` : `chart:${side.chartId}`;
  }
  if (side.kind === 'positions') {
    return `positions:${encodePositionsLink(side.chart) ?? ''}`;
  }
  const { date, time, lat, lon, fold } = side.input;
  return `input:${pairBirthKey(date, time, lat, lon, fold)}`;
}

function samePair(a: SavedPair, b: SavedPair): boolean {
  const keysA = [sideKey(a.a), sideKey(a.b)].sort();
  const keysB = [sideKey(b.a), sideKey(b.b)].sort();
  return keysA[0] === keysB[0] && keysA[1] === keysB[1];
}

/** Whether a comparison with these two sides is already stored. */
export function hasPair(pairs: SavedPair[], a: SavedPairSide, b: SavedPairSide): boolean {
  const probe: SavedPair = { id: '', createdAt: '', a, b };
  return pairs.some((existing) => samePair(existing, probe));
}

/** Display labels for a pair's two sides. Chart sides read the LIVE
 *  chart name (renames flow through), trimmed to its handle the way
 *  compact CTAs do ("Cancer Sun · 1990-02-01" → "Cancer Sun"). */
export function pairSideLabels(
  pair: SavedPair,
  charts: readonly { id: string; name: string }[],
): [string, string] {
  const handleOf = (name: string) => name.split('·')[0].trim() || name;
  const labelOf = (side: SavedPairSide) => (side.kind === 'chart'
    ? handleOf(charts.find((c) => c.id === side.chartId)?.name ?? side.label)
    : side.label);
  return [labelOf(pair.a), labelOf(pair.b)];
}

function sideDetail(
  side: SavedPairSide,
  charts: readonly { id: string; name: string; birth?: { date: string; time: string | null; timeKnown: boolean }; summary?: { flags?: readonly string[]; utcISO?: string } }[],
): string {
  if (side.kind === 'input') {
    const { date, time, timeKnown, fold } = side.input;
    const when = timeKnown && time ? `${date} ${time}${fold ? ` ${fold}` : ''}` : `${date} no time`;
    return when;
  }
  if (side.kind === 'chart') {
    const found = charts.find((c) => c.id === side.chartId);
    if (found?.birth) {
      const fold = found.summary?.flags?.includes('dst-fold') && found.summary.utcISO
        ? ` ${found.summary.utcISO.slice(11, 16)} UTC`
        : '';
      return found.birth.timeKnown && found.birth.time
        ? `${found.birth.date} ${found.birth.time}${fold}`
        : `${found.birth.date} no time`;
    }
    if (side.birthKey) {
      const [date, time, , , fold] = side.birthKey.split('|');
      return time ? `${date} ${time}${fold ? ` ${fold}` : ''}` : `${date} no time`;
    }
  }
  return 'shared';
}

/**
 * Unique display & accessible labels for a list of saved pairs.
 * Unique pairs keep their concise "A × B" name; only duplicate visible
 * names gain a compact birth-time differentiator so every button is distinct.
 */
export function pairDisambiguatedLabels(
  pairs: readonly SavedPair[],
  charts: readonly { id: string; name: string; birth?: { date: string; time: string | null; timeKnown: boolean }; summary?: { flags?: readonly string[]; utcISO?: string } }[],
): Map<string, { display: string; detail: string | null }> {
  const counts = new Map<string, number>();
  const bases = pairs.map((pair) => {
    const base = pairSideLabels(pair, charts).join(' × ');
    counts.set(base, (counts.get(base) ?? 0) + 1);
    return { pair, base };
  });
  const detailCounts = new Map<string, number>();
  const out = new Map<string, { display: string; detail: string | null }>();
  for (const { pair, base } of bases) {
    if ((counts.get(base) ?? 0) <= 1) {
      out.set(pair.id, { display: base, detail: null });
      continue;
    }
    const rawDetail = `${sideDetail(pair.a, charts)} / ${sideDetail(pair.b, charts)}`;
    const dupKey = `${base}|${rawDetail}`;
    const n = (detailCounts.get(dupKey) ?? 0) + 1;
    detailCounts.set(dupKey, n);
    const detail = n > 1 ? `${rawDetail} #${n}` : rawDetail;
    out.set(pair.id, { display: `${base} (${detail})`, detail });
  }
  return out;
}

/**
 * Build the only allowed local-storage representation for a received
 * positions-only side. Encoding and decoding strips any accidental extra
 * fields before the object reaches storage.
 */
export function positionsPairSide(
  chart: PositionsShareInput,
  label: string,
): Extract<SavedPairSide, { kind: 'positions' }> | null {
  const token = encodePositionsLink(chart);
  const canonical = token ? decodePositionsLink(token) : null;
  if (!canonical) return null;
  const cleanLabel = label
    .replace(/[\u0000-\u001f\u007f-\u009f]/gu, ' ')
    .replace(/\s+/gu, ' ')
    .trim()
    .slice(0, 40);
  return {
    kind: 'positions',
    chart: canonical,
    label: cleanLabel || 'Chart',
    received: true,
  };
}

export function savePair(pair: SavedPair): 'saved' | 'exists' | 'full' | 'error' {
  const pairs = loadPairs();
  if (pairs.some((existing) => samePair(existing, pair))) return 'exists';
  if (pairs.length >= MAX_PAIRS) return 'full';
  pairs.unshift(pair);
  return persist(pairs) ? 'saved' : 'error';
}

export function deletePair(id: string): boolean {
  const pairs = loadPairs();
  const next = pairs.filter((pair) => pair.id !== id);
  if (next.length === pairs.length) return true;
  return persist(next);
}

/** Drop pairs referencing charts that no longer exist (deleted here, or
 *  removed by a remote profile merge), so zombies don't eat the cap.
 *  Called with the live chart-id set once the profile has loaded. */
export function prunePairs(chartIds: Set<string>): void {
  const dangling = (side: SavedPairSide) => side.kind === 'chart' && !chartIds.has(side.chartId);
  const pairs = loadPairs();
  const next = pairs.filter((pair) => !dangling(pair.a) && !dangling(pair.b));
  if (next.length !== pairs.length) persist(next);
}
