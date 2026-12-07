/**
 * What the hosted tools say about a birth time the birthplace clock skipped, the hour lost when clocks go forward.
 *
 * The local-time resolver reads a skipped wall time at the same moment on the clock after the jump (02:30 on a night
 * the clocks went from 02:00 to 03:00 is read as 03:30) and flags it "dst-gap". Every hosted tool that takes a birth
 * time reads it that way and says so, in this one sentence, as get_natal_chart always has; get_astrocartography says
 * it in the /astrocartography/ page's own sentence, which that page's tests pin. So a skipped hour is neither refused
 * by one tool nor moved without a word by another (get_life_milestones, whose tolerance of a day covers it, has no
 * field to say it in; get_birthday says it in its solar return's note). The sentence names no birth date, time or
 * place, only how far the reading moved. A date the clock skipped whole (Samoa, 30 December 2011) is read 24 hours
 * later with the same sentence by some tools, get_natal_chart and get_birthday among them, while get_personal_day,
 * get_retrograde_for_me, get_vedic_signs, get_astrocartography, get_solar_return and get_year_score check the date
 * first and refuse it, as they did before. Server-only: the site's pages keep their own rule. Pure, nothing is stored
 * or logged.
 */

/** A resolved wall time: the instant it was read at and the clock's offset there, in minutes east of UTC. */
export interface ResolvedWall { utc: Date; offsetMinutes: number }

/** The wall time Zodiacs read a skipped time as, and how many minutes later that is. */
export function skippedTimeShift(date: string, time: string, resolved: ResolvedWall): { date: string; time: string; minutes: number } {
  const local = new Date(resolved.utc.getTime() + Math.round(resolved.offsetMinutes * 60_000));
  const [year, month, day] = date.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  return {
    date: local.toISOString().slice(0, 10),
    time: local.toISOString().slice(11, 16),
    minutes: Math.round((local.getTime() - Date.UTC(year, month - 1, day, hour, minute)) / 60_000),
  };
}

/** 60 minutes as "an hour", 1440 as "24 hours", 30 as "30 minutes"; a local mean time gap of seconds as under a minute. */
function duration(minutes: number): string {
  if (minutes < 1) return 'less than a minute';
  if (minutes % 60 === 0) return minutes === 60 ? 'an hour' : `${minutes / 60} hours`;
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}

/**
 * "The birth time given did not exist on the birthplace clock, because the clocks jumped forward past it that day.
 * Zodiacs reads it as the same moment on the new clock, an hour later. Check the birth time if it matters."
 */
export function skippedTimeNote(date: string, time: string, resolved: ResolvedWall): string {
  const shift = skippedTimeShift(date, time, resolved);
  const later = `${duration(shift.minutes)} later${shift.date === date ? '' : ', on the next day'}`;
  return `The birth time given did not exist on the birthplace clock, because the clocks jumped forward past it that day. Zodiacs reads it as the same moment on the new clock, ${later}. Check the birth time if it matters.`;
}

/** A resolved birth time's note: the skipped-time sentence for a "dst-gap" wall time, else null. */
export function skippedTimeNoteFor(date: string, time: string | null | undefined, resolved: ResolvedWall & { flags: readonly string[] }): string | null {
  return time && resolved.flags.includes('dst-gap') ? skippedTimeNote(date, time, resolved) : null;
}
