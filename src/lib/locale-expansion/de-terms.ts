/**
 * German terms for the locale expansion (R1, ZOD-538): the signs in every case
 * the horoscope, Moon and zodiac-dates writers need, the planets, aspects,
 * Moon phases and house themes. The wording is the staged glossary's
 * (docs/i18n/staging/de/glossary.json); de-terms.test.ts holds every entry to
 * it, so a change there fails here.
 *
 * Self-contained on purpose: src/lib/signs.ts is part of the daily
 * publication's generator digest and answers the published locales only, and
 * the shared German labels for the rest of the site belong to the birth chart
 * pilot (ZOD-519). Nothing outside src/lib/locale-expansion/ and the
 * expansion's page components reads this file.
 */
import { signBySlug, type Element, type Modality, type Sign } from '../signs';

type BySign = Readonly<Record<string, string>>;

export const SIGN_NAME_DE: BySign = {
  aries: 'Widder', taurus: 'Stier', gemini: 'Zwillinge', cancer: 'Krebs', leo: 'Löwe', virgo: 'Jungfrau',
  libra: 'Waage', scorpio: 'Skorpion', sagittarius: 'Schütze', capricorn: 'Steinbock', aquarius: 'Wassermann', pisces: 'Fische',
};

/**
 * Krebs, Jungfrau and Waage are everyday words (the illness and the crab, a
 * virgin, a weighing scale). The copy deck asks for "Sternzeichen" in front of
 * them in every title, heading, meta description, link text and first mention
 * on a page; this module's sentences say it every time, so no page has to
 * track which mention is the first.
 */
export const EVERYDAY_WORD_SIGNS: ReadonlySet<string> = new Set(['cancer', 'virgo', 'libra']);

/** Where a body stands (dative): "im Löwen", "in den Zwillingen", "im Sternzeichen Krebs". */
export const IN_SIGN_DE: BySign = {
  aries: 'im Widder', taurus: 'im Stier', gemini: 'in den Zwillingen', cancer: 'im Sternzeichen Krebs',
  leo: 'im Löwen', virgo: 'im Sternzeichen Jungfrau', libra: 'im Sternzeichen Waage', scorpio: 'im Skorpion',
  sagittarius: 'im Schützen', capricorn: 'im Steinbock', aquarius: 'im Wassermann', pisces: 'in den Fischen',
};

/** Where a body moves to (accusative): "in den Löwen", "in die Zwillinge", "ins Sternzeichen Krebs". */
export const INTO_SIGN_DE: BySign = {
  aries: 'in den Widder', taurus: 'in den Stier', gemini: 'in die Zwillinge', cancer: 'ins Sternzeichen Krebs',
  leo: 'in den Löwen', virgo: 'ins Sternzeichen Jungfrau', libra: 'ins Sternzeichen Waage', scorpio: 'in den Skorpion',
  sagittarius: 'in den Schützen', capricorn: 'in den Steinbock', aquarius: 'in den Wassermann', pisces: 'in die Fische',
};

/** The sign after "für", "durch" or "über" (accusative with its article). */
export const FOR_SIGN_DE: BySign = {
  aries: 'den Widder', taurus: 'den Stier', gemini: 'die Zwillinge', cancer: 'das Sternzeichen Krebs',
  leo: 'den Löwen', virgo: 'das Sternzeichen Jungfrau', libra: 'das Sternzeichen Waage', scorpio: 'den Skorpion',
  sagittarius: 'den Schützen', capricorn: 'den Steinbock', aquarius: 'den Wassermann', pisces: 'die Fische',
};

/** The sign in the genitive: "des Löwen", "der Fische", "des Sternzeichens Krebs". */
export const OF_SIGN_DE: BySign = {
  aries: 'des Widders', taurus: 'des Stiers', gemini: 'der Zwillinge', cancer: 'des Sternzeichens Krebs',
  leo: 'des Löwen', virgo: 'des Sternzeichens Jungfrau', libra: 'des Sternzeichens Waage', scorpio: 'des Skorpions',
  sagittarius: 'des Schützen', capricorn: 'des Steinbocks', aquarius: 'des Wassermanns', pisces: 'der Fische',
};

/** The sign in the dative with its article, after "mit", "von" or "aus": "dem Löwen", "den Zwillingen", "dem Sternzeichen Krebs". */
export const DATIVE_SIGN_DE: BySign = {
  aries: 'dem Widder', taurus: 'dem Stier', gemini: 'den Zwillingen', cancer: 'dem Sternzeichen Krebs',
  leo: 'dem Löwen', virgo: 'dem Sternzeichen Jungfrau', libra: 'dem Sternzeichen Waage', scorpio: 'dem Skorpion',
  sagittarius: 'dem Schützen', capricorn: 'dem Steinbock', aquarius: 'dem Wassermann', pisces: 'den Fischen',
};

/** "vom Löwen", "von den Zwillingen": where a count or a view starts. */
export const fromSignDe = (slug: string): string => `von ${DATIVE_SIGN_DE[slug]}`.replace(/^von dem /u, 'vom ');

/** "aus dem Löwen", "aus den Fischen": the sign a body leaves. */
export const outOfSignDe = (slug: string): string => `aus ${DATIVE_SIGN_DE[slug]}`;

const slugOf = (sign: Sign | string) => (typeof sign === 'string' ? signBySlug(sign) : sign).slug;

/** "Widder", "Fische": the bare name, for a table cell or a sentence that already says "Sternzeichen". */
export const signNameDe = (sign: Sign | string): string => SIGN_NAME_DE[slugOf(sign)];

/** "Sternzeichen Krebs" for a name that is an everyday word, and the name alone for the other nine. */
export const withSternzeichenWhereRequired = (name: string): string => (
  [...EVERYDAY_WORD_SIGNS].some((slug) => SIGN_NAME_DE[slug] === name) ? `Sternzeichen ${name}` : name
);

/** The sign as a heading, a breadcrumb or a link names it: "Widder", "Sternzeichen Krebs". */
export const signLabelDe = (sign: Sign | string): string => withSternzeichenWhereRequired(signNameDe(sign));

/** "Sternzeichen Widder" for every sign, as a page title and a search say it; never twice. */
export const withSternzeichen = (name: string): string => (name.startsWith('Sternzeichen ') ? name : `Sternzeichen ${name}`);

const MONTH_DE = ['', 'Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];

/** "21. März bis 19. April", from the sign table's own first and last day. */
export const signDatesDe = (sign: Sign | string): string => {
  const { start, end } = typeof sign === 'string' ? signBySlug(sign) : sign;
  return `${start[1]}. ${MONTH_DE[start[0]]} bis ${end[1]}. ${MONTH_DE[end[0]]}`;
};

const SLUG_BY_NAME_DE: ReadonlyMap<string, string> = new Map(Object.entries(SIGN_NAME_DE).map(([slug, name]) => [name, slug]));

/**
 * The sign a German name stands for, with or without "Sternzeichen" in front,
 * or undefined for any other text. The page components hand copy functions a
 * sign's name; the German copy needs the sign itself to decline it.
 */
export const slugFromNameDe = (name: string): string | undefined => SLUG_BY_NAME_DE.get(String(name).replace(/^Sternzeichen /u, ''));

/** What each sign's painting shows, for its alt text (src/lib/sign-art.ts has the published locales). */
export const SIGN_ART_ALT_DE: BySign = {
  aries: 'Widder mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  taurus: 'Stier im Profil mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  gemini: 'Zwillingspaar mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  cancer: 'Krabbe mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  leo: 'Liegender Löwe mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  virgo: 'Junge Frau mit Ähren und pastellfarbenem Tierkreissymbol vor einem Fresko',
  libra: 'Balkenwaage mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  scorpio: 'Skorpion mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  sagittarius: 'Zentaur mit gespanntem Bogen und pastellfarbenem Tierkreissymbol vor einem Fresko',
  capricorn: 'Ziegenfisch mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  aquarius: 'Wasserträger, der Wasser aus einem Krug gießt, mit pastellfarbenem Tierkreissymbol vor einem Fresko',
  pisces: 'Zwei Fische mit pastellfarbenem Tierkreissymbol vor einem Fresko',
};

/** Each sign in one line, in the site's voice: plain, warm, no woo. */
export const SIGN_ESSENCE_DE: BySign = {
  aries: 'Direkt, schnell und ohne Scheu vor dem ersten Schritt.',
  taurus: 'Ruhige Hand, guter Geschmack und ein langes Gedächtnis für alles, was guttut.',
  gemini: 'Wach, neugierig und fürs Gespräch gemacht.',
  cancer: 'Erst das Gefühl, dann alles andere: ein gutes Gedächtnis und Schutz für das, was am Herzen liegt.',
  leo: 'Warmherzig, ausdrucksstark und gern im Mittelpunkt.',
  virgo: 'Genau, hilfsbereit und im Hintergrund die Kraft, die alles am Laufen hält.',
  libra: 'Auf Ausgleich bedacht, gewinnend und empfindlich gegen alles Ungerechte.',
  scorpio: 'Intensiv, verschwiegen und ganz oder gar nicht.',
  sagittarius: 'Rastlos, ehrlich und mit dem Blick auf den Horizont.',
  capricorn: 'Geduldig, ehrgeizig und dabei, etwas Dauerhaftes aufzubauen.',
  aquarius: 'Unabhängig, erfinderisch und der Zukunft verbunden.',
  pisces: 'Durchlässig, fantasievoll und mit einem Ohr für das Ungesagte.',
};

export const ELEMENT_DE: Readonly<Record<Element, string>> = { fire: 'Feuer', earth: 'Erde', air: 'Luft', water: 'Wasser' };
/** As a label in a table or a chip; in a sentence the three are lower case ("ein kardinales Zeichen"). */
export const MODALITY_DE: Readonly<Record<Modality, string>> = { cardinal: 'Kardinal', fixed: 'Fix', mutable: 'Veränderlich' };

export const PLANET_DE: Readonly<Record<string, string>> = {
  Sun: 'Sonne', Moon: 'Mond', Mercury: 'Merkur', Venus: 'Venus', Mars: 'Mars', Jupiter: 'Jupiter', Saturn: 'Saturn',
  Uranus: 'Uranus', Neptune: 'Neptun', Pluto: 'Pluto', 'North Node': 'Aufsteigender Mondknoten', 'South Node': 'Absteigender Mondknoten',
};

/** A body as the subject of a sentence: "die Sonne", "der Mond", and the planets without an article. */
export const bodySubjectDe = (body: string): string => (body === 'Sun' ? 'die Sonne' : body === 'Moon' ? 'der Mond'
  : body === 'North Node' ? 'der aufsteigende Mondknoten' : body === 'South Node' ? 'der absteigende Mondknoten' : PLANET_DE[body] ?? body);

/** A body after "zu" (an aspect's second body): "zur Sonne", "zum Mond", "zu Saturn". */
export const toBodyDe = (body: string): string => (body === 'Sun' ? 'zur Sonne' : body === 'Moon' ? 'zum Mond'
  : body === 'North Node' ? 'zum aufsteigenden Mondknoten' : body === 'South Node' ? 'zum absteigenden Mondknoten' : `zu ${PLANET_DE[body] ?? body}`);

/** A body in the genitive: "der Sonne", "des Mondes", "des Mars", "des Neptuns". */
export const OF_BODY_DE: Readonly<Record<string, string>> = {
  Sun: 'der Sonne', Moon: 'des Mondes', Mercury: 'des Merkurs', Venus: 'der Venus', Mars: 'des Mars', Jupiter: 'des Jupiters',
  Saturn: 'des Saturns', Uranus: 'des Uranus', Neptune: 'des Neptuns', Pluto: 'des Plutos',
  'North Node': 'des aufsteigenden Mondknotens', 'South Node': 'des absteigenden Mondknotens',
};

export const ASPECT_DE: Readonly<Record<string, string>> = {
  conjunction: 'Konjunktion', sextile: 'Sextil', square: 'Quadrat', trine: 'Trigon', opposition: 'Opposition',
};

/**
 * An exact aspect with the verb first, for a sentence that opens with its
 * date: "steht Saturn im Quadrat zum Mond", "bildet Venus ein Trigon zu Jupiter".
 */
export function aspectClauseDe(a: string, type: string, b: string): string {
  const first = bodySubjectDe(a);
  const second = toBodyDe(b);
  switch (type) {
    case 'sextile': return `bildet ${first} ein Sextil ${second}`;
    case 'trine': return `bildet ${first} ein Trigon ${second}`;
    case 'square': return `steht ${first} im Quadrat ${second}`;
    case 'opposition': return `steht ${first} in Opposition ${second}`;
    default: return `steht ${first} in Konjunktion ${second}`;
  }
}

/** The same aspect with the body first: "Saturn steht im Quadrat zum Mond". */
export function aspectStatementDe(a: string, type: string, b: string): string {
  const first = bodySubjectDe(a);
  const second = toBodyDe(b);
  switch (type) {
    case 'sextile': return `${first} bildet ein Sextil ${second}`;
    case 'trine': return `${first} bildet ein Trigon ${second}`;
    case 'square': return `${first} steht im Quadrat ${second}`;
    case 'opposition': return `${first} steht in Opposition ${second}`;
    default: return `${first} steht in Konjunktion ${second}`;
  }
}

/** Table shorthand: "Saturn Quadrat Mond". */
export const aspectShorthandDe = (a: string, type: string, b: string): string => (
  `${PLANET_DE[a] ?? a} ${ASPECT_DE[type] ?? type} ${PLANET_DE[b] ?? b}`
);

export const MOON_PHASE_DE: Readonly<Record<string, string>> = {
  'New Moon': 'Neumond', 'Waxing Crescent': 'Zunehmende Sichel', 'First Quarter': 'Erstes Viertel',
  'Waxing Gibbous': 'Zunehmender Dreiviertelmond', 'Full Moon': 'Vollmond', 'Waning Gibbous': 'Abnehmender Dreiviertelmond',
  'Last Quarter': 'Letztes Viertel', 'Waning Crescent': 'Abnehmende Sichel',
};

/**
 * What each solar house is about, in the glossary's words. A list without
 * articles, so it reads the same as a subject and after "um", "für" or "auf".
 * Five of the twelve end on a relative clause ("die Art, wie du wirkst"), so a
 * theme always ends its sentence, and no writer puts one in the dative.
 */
export const HOUSE_THEME_DE: Readonly<Record<number, string>> = {
  1: 'Auftreten, Neuanfänge und die Art, wie du wirkst',
  2: 'Werte, Besitz und das, was dir Sicherheit gibt',
  3: 'Austausch, Nachrichten und dein nahes Umfeld',
  4: 'Zuhause, Familie und Wurzeln',
  5: 'Freude, Liebe und das, was du aus Lust erschaffst',
  6: 'Alltag, Arbeit und Routinen',
  7: 'Partnerschaft und Vereinbarungen auf Augenhöhe',
  8: 'gemeinsames Geld, Schulden und tiefes Vertrauen',
  9: 'Reisen, Studium und Überzeugungen',
  10: 'Beruf, Ansehen und das, was andere von dir sehen',
  11: 'Freundschaften, Gruppen und Zukunftspläne',
  12: 'Rückzug, Ruhe und das, was im Stillen wirkt',
};

/**
 * The same house in a word or two, for "im Bereich …", "beim Thema …" and
 * "mit Blick auf …", where the noun stands uninflected after its head word.
 */
export const HOUSE_AREA_DE: Readonly<Record<number, string>> = {
  1: 'Auftreten und Wirkung',
  2: 'Werte und Besitz',
  3: 'Austausch und Umfeld',
  4: 'Zuhause und Familie',
  5: 'Freude und Kreativität',
  6: 'Alltag und Arbeit',
  7: 'Partnerschaft und Absprachen',
  8: 'Vertrauen und gemeinsames Geld',
  9: 'Reisen und Studium',
  10: 'Beruf und Ansehen',
  11: 'Freundschaften und Gruppen',
  12: 'Rückzug und Ruhe',
};

/** "in deinem dritten Haus": the ordinal in the dative. */
export const HOUSE_ORDINAL_DATIVE_DE = [
  '', 'ersten', 'zweiten', 'dritten', 'vierten', 'fünften', 'sechsten', 'siebten', 'achten', 'neunten', 'zehnten', 'elften', 'zwölften',
];

/** "dein drittes Haus": the house ordinal after "dein" in the nominative and accusative. */
export const HOUSE_ORDINAL_NEUTER_DE = [
  '', 'erstes', 'zweites', 'drittes', 'viertes', 'fünftes', 'sechstes',
  'siebtes', 'achtes', 'neuntes', 'zehntes', 'elftes', 'zwölftes',
] as const;

/** "15° 32′": German sets the minutes off with a space and none before the degree sign. */
export function degreeMinutesDe(degree: number): string {
  const d = Math.floor(degree);
  const m = Math.floor((degree - d) * 60);
  return `${d}° ${String(m).padStart(2, '0')}′`;
}

/** "07:02 Uhr UTC": the 24-hour clock with "Uhr". */
export const clockDe = (at: string): string => `${at.slice(11, 16)} Uhr UTC`;

