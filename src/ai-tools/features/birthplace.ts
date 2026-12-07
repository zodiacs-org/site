/**
 * find_birthplace: a town or city name to coordinates and an IANA time zone,
 * from the GeoNames cities15000 index the site already ships
 * (public/data/cities/, CC BY 4.0). The search reads that index in process.
 * The name is not sent anywhere, and nothing is stored or logged.
 *
 * A text with a house number that matches no town is refused as a street
 * address. Town names are searched first, so St. Louis and Temple Terrace stay
 * places, and "St", "St." and "Saint" find the same places.
 *
 * Coordinates are already stored to 0.01 degree and are rounded to two
 * decimals again on the way out. With a date, the UTC
 * offset is the one tzdb gives for noon that day in the place's zone,
 * including historical daylight saving. Without a date, the offset is for
 * today (UTC).
 */
import { z } from 'zod';
import type { LocalTimeModule } from '../../lib/compute-api/local-time';
import { fold, foldedQuery, queryRows, rankCities, shardKey, type City, type CityIndex, type Row } from '../../lib/geo/rank';
import { roundCoordinate } from '../plain-text';

const DATE = /^(?:18|19|20|21)\d{2}-\d{2}-\d{2}$/;
const LIMIT = 5;
const RANK_LIMIT = 40;
/**
 * A house number, such as 221B or 10: an address, not a town. Read only when no
 * town matches, so a town with a number in its name still resolves, and a small
 * town such as Lane Cove gets the index's own answer rather than a refusal.
 */
const HOUSE_NUMBER = /(?:^|[\s,])\d+[a-z]?(?=[\s,]|$)/iu;

const COUNTRY_ALIAS: Record<string, string> = {
  uk: 'united kingdom',
  britain: 'united kingdom',
  'great britain': 'united kingdom',
  england: 'united kingdom',
  scotland: 'united kingdom',
  wales: 'united kingdom',
  us: 'united states',
  usa: 'united states',
  america: 'united states',
  uae: 'united arab emirates',
};

export const birthplaceInput = z.strictObject({
  place: z.string().trim().min(2).max(80).describe('A town or city name, such as London or Almaty. Not a street address. Nothing is stored.'),
  country: z.string().trim().min(2).max(60).optional().describe('Optional country when several places share the name, such as United Kingdom or Kazakhstan.'),
  date: z.string().regex(DATE).optional().describe('Optional date, such as 1994-05-14 (years 1800 to 2199), for the UTC offset in force that day. Without it, the offset is for today.'),
});
export type BirthplaceInput = z.infer<typeof birthplaceInput>;

const placeRow = z.object({
  name: z.string(),
  region: z.string(),
  country: z.string(),
  latitude: z.number(),
  longitude: z.number(),
  timeZone: z.string(),
  /** The UTC offset at noon on the date, such as +01:00. */
  offset: z.string(),
  offsetMinutes: z.number().int(),
});

export const birthplaceData = z.object({
  place: z.string(),
  country: z.string().nullable(),
  date: z.string(),
  places: z.array(placeRow).max(LIMIT),
  message: z.string().nullable(),
  source: z.object({
    name: z.literal('GeoNames cities15000'),
    licence: z.literal('CC BY 4.0'),
    note: z.string(),
  }),
});
export type BirthplaceData = z.infer<typeof birthplaceData>;

export type BirthplaceClock = Pick<LocalTimeModule, 'prepareLocalTime' | 'resolveLocalToUtc'>;

/** The place index, supplied by the host so the shared runtime does not inline it. */
export interface PlaceTable {
  index: CityIndex;
  shards: Readonly<Record<string, readonly Row[]>>;
}

/**
 * English names, and older ones, for places the index writes another way ("Seville" is Sevilla, "Bombay" is Mumbai),
 * each with its country, so the name finds that place and not another of the same spelling.
 */
const PLACE_ALIASES: Readonly<Record<string, { name: string; country: string }>> = {
  seville: { name: 'sevilla', country: 'Spain' },
  cologne: { name: 'koln', country: 'Germany' },
  ulaanbaatar: { name: 'ulan bator', country: 'Mongolia' },
  'ulan baatar': { name: 'ulan bator', country: 'Mongolia' },
  cracow: { name: 'krakow', country: 'Poland' },
  ghent: { name: 'gent', country: 'Belgium' },
  bruges: { name: 'brugge', country: 'Belgium' },
  kiev: { name: 'kyiv', country: 'Ukraine' },
  lucerne: { name: 'luzern', country: 'Switzerland' },
  peking: { name: 'beijing', country: 'China' },
  bombay: { name: 'mumbai', country: 'India' },
  madras: { name: 'chennai', country: 'India' },
  calcutta: { name: 'kolkata', country: 'India' },
  bangalore: { name: 'bengaluru', country: 'India' },
  benares: { name: 'varanasi', country: 'India' },
  saigon: { name: 'ho chi minh city', country: 'Vietnam' },
  rangoon: { name: 'yangon', country: 'Myanmar' },
  marrakech: { name: 'marrakesh', country: 'Morocco' },
  mecca: { name: 'makkah', country: 'Saudi Arabia' },
  lyons: { name: 'lyon', country: 'France' },
  marseilles: { name: 'marseille', country: 'France' },
  saragossa: { name: 'zaragoza', country: 'Spain' },
  corunna: { name: 'a coruna', country: 'Spain' },
  leghorn: { name: 'livorno', country: 'Italy' },
  danzig: { name: 'gdansk', country: 'Poland' },
  breslau: { name: 'wroclaw', country: 'Poland' },
  constantinople: { name: 'istanbul', country: 'Turkey' },
  oporto: { name: 'porto', country: 'Portugal' },
  pusan: { name: 'busan', country: 'South Korea' },
  'quebec city': { name: 'quebec', country: 'Canada' },
  'nur sultan': { name: 'astana', country: 'Kazakhstan' },
};

/** Two-letter abbreviations people write after a United States town ("Springfield, IL"), and D.C. */
const US_STATES: Readonly<Record<string, string>> = {
  al: 'alabama', ak: 'alaska', az: 'arizona', ar: 'arkansas', ca: 'california', co: 'colorado', ct: 'connecticut', de: 'delaware',
  fl: 'florida', ga: 'georgia', hi: 'hawaii', id: 'idaho', il: 'illinois', in: 'indiana', ia: 'iowa', ks: 'kansas', ky: 'kentucky',
  la: 'louisiana', me: 'maine', md: 'maryland', ma: 'massachusetts', mi: 'michigan', mn: 'minnesota', ms: 'mississippi', mo: 'missouri',
  mt: 'montana', ne: 'nebraska', nv: 'nevada', nh: 'new hampshire', nj: 'new jersey', nm: 'new mexico', ny: 'new york',
  nc: 'north carolina', nd: 'north dakota', oh: 'ohio', ok: 'oklahoma', or: 'oregon', pa: 'pennsylvania', ri: 'rhode island',
  sc: 'south carolina', sd: 'south dakota', tn: 'tennessee', tx: 'texas', ut: 'utah', vt: 'vermont', va: 'virginia', wa: 'washington',
  wv: 'west virginia', wi: 'wisconsin', wy: 'wyoming', dc: 'district of columbia',
};

/** A region as typed, folded to the index's words: "IL" and "Illinois" read alike, "D.C." is the District of Columbia. */
const regionWords = (text: string) => {
  const words = fold(text).replace(/[^a-z0-9]+/gu, ' ').trim();
  return US_STATES[words.replace(/ /gu, '')] ?? words;
};

/** A hint after a comma names the place's region by its whole name (Illinois, not "Ill"), or its country. */
function hintMatches(city: City, hint: string, last: boolean): boolean {
  const wanted = regionWords(hint);
  if (wanted && regionWords(city.admin1) === wanted) return true;
  return last && countryMatches(city.country, hint);
}

/**
 * "Springfield, Illinois", "Paris, France" or "London, Ontario, Canada": the town, then its region or country, or a
 * region and then the country. Null when the text has no comma, or a part too short to be a name.
 */
function splitPlace(text: string): { name: string; hints: string[] } | null {
  const parts = text.split(',').map((part) => part.trim());
  if (parts.length < 2 || parts.some((part) => part.length < 2)) return null;
  const [name, ...hints] = parts;
  return { name, hints };
}

/**
 * Sections of a city the index lists on their own (Paris 15 Vaugirard, Paris 20 Ménilmontant) are left out when the
 * city itself is listed, so they never crowd out another town of the name (Paris, Texas).
 */
function withoutDistricts(cities: readonly City[]): City[] {
  const near = (a: City, b: City) => Math.abs(a.lat - b.lat) < 0.3 && Math.abs(a.lon - b.lon) < 0.4;
  // "Paris 15 Vaugirard" is a numbered section of Paris: the city's name, a space, then a number.
  const sectionOf = (city: City, parent: City) => {
    const name = fold(city.name);
    const stem = `${fold(parent.name)} `;
    return name.startsWith(stem) && /^\d/u.test(name.slice(stem.length));
  };
  return cities.filter((city) => !cities.some((parent) => parent !== city && parent.country === city.country && sectionOf(city, parent) && near(parent, city)));
}

function countryFold(hint: string): string {
  const folded = fold(hint.trim());
  return COUNTRY_ALIAS[folded] ?? folded;
}

/** The hint is the country's name, or whole words of it: Korea finds South Korea, and Oman never finds Romania. */
function countryMatches(country: string, hint: string): boolean {
  const words = (text: string) => ` ${text.replace(/[^a-z0-9]+/gu, ' ').trim()} `;
  const wanted = countryFold(hint);
  const name = fold(country);
  if (!words(wanted).trim()) return name === wanted;
  return words(name).includes(words(wanted)) || words(wanted).includes(words(name));
}

/** "St Louis", "St. Louis" and "Saint Louis" are one name to a person; the index writes each place one way. */
export function queryVariants(place: string): string[] {
  const query = foldedQuery(place);
  if (!query) return [];
  const rest = /^(?:st\.?|saint)\s+(.+)$/u.exec(query)?.[1];
  return rest ? [...new Set([query, `st. ${rest}`, `st ${rest}`, `saint ${rest}`])] : [query];
}

/** Places for one spelling, as the site's own search ranks them; for several, the names that start with one first, each by population. */
function rankPlaces(table: PlaceTable, variants: readonly string[]): City[] {
  const rank = (query: string) => {
    const key = shardKey(query);
    return rankCities(table.index, queryRows(table.index, table.shards[key] ?? [], key), query, RANK_LIMIT);
  };
  if (variants.length <= 1) return variants.length ? rank(variants[0]) : [];
  const found = new Map<string, City>();
  for (const query of variants) for (const city of rank(query)) found.set(`${city.name}|${city.lat}|${city.lon}`, city);
  const starts = (city: City) => variants.some((query) => fold(city.name).startsWith(query));
  return [...found.values()].sort((a, b) => Number(starts(b)) - Number(starts(a)) || b.pop - a.pop).slice(0, RANK_LIMIT);
}

function offsetText(minutes: number): string {
  const rounded = Math.round(minutes);
  const sign = rounded < 0 ? '-' : '+';
  const abs = Math.abs(rounded);
  return `${sign}${String(Math.floor(abs / 60)).padStart(2, '0')}:${String(abs % 60).padStart(2, '0')}`;
}

function todayUtc(now: Date): string {
  return now.toISOString().slice(0, 10);
}

export async function findBirthplace(
  args: BirthplaceInput,
  now: Date,
  clock: BirthplaceClock,
  table: PlaceTable,
): Promise<{ data: BirthplaceData; links: { title: string; url: string }[] }> {
  const date = args.date ?? todayUtc(now);
  if (Number.isNaN(Date.parse(`${date}T00:00:00Z`)) || new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) !== date) {
    throw new RangeError('date must be a real date from 1800 to 2199, such as 1994-05-14.');
  }
  const year = Number(date.slice(0, 4));
  if (year < 1800 || year > 2199) throw new RangeError('date must be a real date from 1800 to 2199, such as 1994-05-14.');
  // The name as typed; else an English or older name the index writes another way; else the name before a comma,
  // with its region or country after it. A place whose whole name is the one asked for comes first.
  const search = (name: string) => {
    const alias = PLACE_ALIASES[fold(name.trim()).replace(/[^a-z0-9]+/gu, ' ').trim()];
    const ranked = rankPlaces(table, queryVariants(alias?.name ?? name));
    return alias ? ranked.filter((city) => countryMatches(city.country, alias.country)) : ranked;
  };
  let ranked = search(args.place);
  const split = ranked.length ? null : splitPlace(args.place);
  if (split) ranked = search(split.name).filter((city) => split.hints.every((hint, index) => hintMatches(city, hint, index === split.hints.length - 1)));
  const wanted = fold((split?.name ?? args.place).trim());
  const whole = (city: City) => (fold(city.name) === wanted || fold(PLACE_ALIASES[wanted]?.name ?? '') === fold(city.name) ? 0 : 1);
  const ordered = withoutDistricts(ranked).map((city, order) => ({ city, order })).sort((a, b) => whole(a.city) - whole(b.city) || a.order - b.order).map((entry) => entry.city);
  const matched = args.country ? ordered.filter((city) => countryMatches(city.country, args.country!)) : ordered;
  if (!matched.length && HOUSE_NUMBER.test(args.place)) throw new RangeError('Give a town or city name, not a street address.');
  const chosen = matched.slice(0, LIMIT);
  const places = [];
  for (const city of chosen) {
    await clock.prepareLocalTime(date, city.tz);
    const resolved = clock.resolveLocalToUtc(date, '12:00', city.tz);
    places.push({
      name: city.name,
      region: city.admin1,
      country: city.country,
      latitude: roundCoordinate(city.lat),
      longitude: roundCoordinate(city.lon),
      timeZone: city.tz,
      offset: offsetText(resolved.offsetMinutes),
      offsetMinutes: Math.round(resolved.offsetMinutes),
    });
  }
  const message = places.length
    ? null
    : args.country
      ? 'No town or city in that country matches. Try the name on its own, or another spelling. The index lists places of 15,000 people or more.'
      : 'No town or city matches. Try another spelling. The index lists places of 15,000 people or more.';
  const data: BirthplaceData = {
    place: args.place,
    country: args.country ?? null,
    date,
    places,
    message,
    source: {
      name: 'GeoNames cities15000',
      licence: 'CC BY 4.0',
      note: "Matched locally from Zodiacs' built-in city index. The name is not sent anywhere, and nothing is stored.",
    },
  };
  return {
    data,
    links: [{ title: 'Birth chart on Zodiacs', url: 'https://zodiacs.org/birth-chart/' }],
  };
}
