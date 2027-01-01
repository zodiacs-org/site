/**
 * The timeline under the transit ring (TransitRing.tsx): which exact dates it
 * lists as next, and which marker says where a jump has landed.
 *
 * During a glide the instant on the ring moves every frame, but the list of
 * what is next is read from where the glide is going (`aim`), so it changes
 * once, when the glide starts, and never while the reader is about to tap it.
 */
import type { TransitContact } from '../../lib/engine/transit-scan';

export const DAY_MS = 86_400_000;
/** The most exact dates the timeline lists as next; their rows are reserved whatever the count. */
export const NEXT_UP_ROWS = 3;

/** The instant the "next" list is read from: the glide's target while one runs, else the ring's own instant. */
export function listedAt(nowMs: number, offset: number, aim: number | null): Date {
  return new Date(nowMs + (aim ?? offset) * DAY_MS);
}

/** Up to NEXT_UP_ROWS exact dates after `at`, in the scan's order. */
export function nextUpAt<T extends Pick<TransitContact, 'exactUtc'>>(events: readonly T[] | null, at: Date): T[] {
  return events?.filter((event) => Date.parse(event.exactUtc) > at.getTime()).slice(0, NEXT_UP_ROWS) ?? [];
}

/** One key for a contact's marker, its row and the arrival mark. */
export function contactKey(event: Pick<TransitContact, 'exactUtc' | 'transitBody' | 'aspect' | 'natalPoint'>): string {
  return `${event.exactUtc}-${event.transitBody}-${event.aspect}-${event.natalPoint}`;
}
