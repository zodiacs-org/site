/**
 * Small wording helpers every card shares. `plain` reads text the cards show
 * but do not own (published people copy, sign table ranges) with plain
 * punctuation: a dash between two values becomes "to", a dash between
 * clauses a comma, and a middle dot between list items a comma. The source
 * data keeps its own bytes.
 */
export function plain(text: string): string {
  return text
    .replace(/(\d°?′?)\s*[–—]\s*(\d)/gu, '$1 to $2')
    .replace(/([A-Z][a-z]{2} \d{1,2})\s+[–—]\s+([A-Z][a-z]{2} \d{1,2})/gu, '$1 to $2')
    .replace(/\s+[–—]\s+/gu, ', ')
    .replace(/(\S)—(\S)/gu, '$1, $2')
    .replace(/\s+·\s+/gu, ', ');
}

/**
 * A degree within a sign (0 up to 30) to `digits` decimals, never shown as 30: 29.95 to one decimal is 29.9, as the
 * occasion card's sky shows it, because 30.0 would be the next sign's 0. Everything below rounds as usual.
 */
export function signDegree(degree: number, digits = 1): string {
  const step = 10 ** -digits;
  const shown = Math.round(degree / step) * step;
  return (shown >= 30 ? 30 - step : shown).toFixed(digits);
}

/** "a", "a and b", "a, b and c". */
export function list(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export const signName = (slug: string) => slug.charAt(0).toUpperCase() + slug.slice(1);
export const capital = (text: string) => text.replace(/^./u, (c) => c.toUpperCase());

const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const FULL = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const SHORT = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const civil = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00Z`);

/** "Saturday, 18 September 2027", from parts so every runtime puts the comma in the same place. */
export function longDate(date: string): string {
  const parts = Object.fromEntries(LONG.formatToParts(civil(date)).map((part) => [part.type, part.value]));
  return `${parts.weekday}, ${parts.day} ${parts.month} ${parts.year}`;
}
/** "15 March 1997" for a civil date. */
export const fullDate = (date: string) => FULL.format(civil(date));
/** "23 Apr 2026" for an instant, read in UTC as the tools give it. */
export const shortDate = (iso: string) => SHORT.format(new Date(iso));

/** "from 1 to 30 June 2027", "from 28 May to 3 June 2027", "from 20 December 2026 to 5 January 2027". */
export function dateRange(from: string, to: string): string {
  const [a, b] = [fullDate(from).split(' '), fullDate(to).split(' ')];
  if (a[2] !== b[2]) return `from ${a.join(' ')} to ${b.join(' ')}`;
  if (a[1] !== b[1]) return `from ${a[0]} ${a[1]} to ${b.join(' ')}`;
  return `from ${a[0]} to ${b.join(' ')}`;
}

/**
 * The first sentence of a text, for a card's one-line summary (0.7.4); the whole text goes into the fold. A full stop
 * inside a number (1.9°) or before a lower-case word does not end it.
 */
export function firstSentence(text: string): string {
  const trimmed = text.trim();
  const match = /^(.+?[.!?])(?=\s+[A-Z“"(‘'0-9])/u.exec(trimmed);
  return match ? match[1] : trimmed;
}

/**
 * A sentence and its "Reading confidence NN%" label apart, for display only (0.7.4): a card shows the label in its
 * meta line, never inside a verdict. The data keeps the joined form. Text with no label comes back whole.
 */
export function splitConfidence(text: string): [string, string | null] {
  const match = /^(.*?)\.\s*(Reading confidence \d+%)\.?$/u.exec(text.trim());
  return match ? [`${match[1]}.`, match[2]] : [text, null];
}

const UTC_ZONE_RE = /^(?:etc\/)?(?:utc|uct|gmt|gmt0|gmt[+-]0|greenwich|universal|zulu)$/iu;
const ETC_GMT_RE = /^etc\/gmt([+-])(\d{1,2})$/iu;
const NON_CITY_ZONE_RE = /^(?:US|Canada|Brazil|Mexico|Chile|Etc)\//u;
const ZONE_ALIAS_LABELS: Record<string, string> = {
  EST5EDT: 'Eastern Time',
  CST6CDT: 'Central Time',
  MST7MDT: 'Mountain Time',
  PST8PDT: 'Pacific Time',
  EST: 'Eastern Standard Time',
  MST: 'Mountain Standard Time',
  HST: 'Hawaii Standard Time',
  CET: 'Central European Time',
  EET: 'Eastern European Time',
  MET: 'Central European Time',
  WET: 'Western European Time',
};

/**
 * Turns a tzdb zone name into plain card copy without raw zone IDs: UTC aliases become "UTC", POSIX-inverted
 * Etc/GMT±N zones show their actual UTC offset (Etc/GMT+5 -> "UTC-05:00"), legacy/POSIX aliases (EST5EDT,
 * PST8PDT, US/Eastern, Australia/NSW) resolve to readable names, and city zones show "<City> time".
 */
export function clockLabelFor(zone: string): string {
  if (UTC_ZONE_RE.test(zone)) return 'UTC';
  const etcGmt = ETC_GMT_RE.exec(zone);
  if (etcGmt) {
    const hours = Number(etcGmt[2]);
    if (hours === 0) return 'UTC';
    const sign = etcGmt[1] === '+' ? '-' : '+';
    return `UTC${sign}${String(hours).padStart(2, '0')}:00`;
  }
  const alias = ZONE_ALIAS_LABELS[zone.toUpperCase()];
  const tail = zone.split('/').pop() ?? '';
  const isAliasOrRegion = !zone.includes('/') || NON_CITY_ZONE_RE.test(zone) || /^[A-Z0-9-]+$/u.test(tail);
  if (isAliasOrRegion) {
    try {
      const generic = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longGeneric' })
        .formatToParts(new Date('2026-01-15T12:00:00Z'))
        .find((part) => part.type === 'timeZoneName')?.value;
      if (generic) {
        if (/^GMT([+-]\d{2}:\d{2})?$/u.test(generic)) return alias ?? (generic === 'GMT' || generic === 'GMT+00:00' ? 'UTC' : generic.replace(/^GMT/u, 'UTC'));
        return generic;
      }
    } catch { /* fall back to explicit alias map or generic local time */ }
    return alias ?? 'local time';
  }
  const city = tail.replace(/_/gu, ' ');
  return city ? `${city} time` : 'local time';
}
