/**
 * "Dein Almanach 2027": the German words of the 2027 almanac, STAGED. There
 * is no German page and no /de/ route; nothing on the site imports this
 * module, and only the unit tests read it (./edition.ts,
 * ALMANAC_STAGED_LOCALES). Importing it registers the words
 * (defineAlmanacWords). It fills the shape English sets (./copy.ts,
 * AlmanacWords) key for key; nothing here is a word-for-word rendering.
 *
 * German has no Your 2027 sky copy yet, so this module says the sign names,
 * the planet names, the reading confidence label and its note, the forecast
 * line and the line about a missing birth time itself, and the shared sky's
 * and the turning points' titles still arrive in English (`sharedTitle`
 * passes them through, `minorRulesAlsoEnglish` softens them by the English
 * rule as well).
 *
 * It follows the German copy deck and glossary (docs/i18n/staging/de/, which
 * arrives with the German foundation and is not on main yet): "du" throughout; a chart is a Horoskop, a
 * birth chart a Geburtshoroskop, a reading a Deutung; rückläufig and
 * direktläufig; signs declined in prose with the weak nouns kept (im Löwen,
 * im Schützen) and "Sternzeichen Krebs", "Sternzeichen Jungfrau" and
 * "Sternzeichen Waage" where a sign is first named in a title line; times
 * with "Uhr"; a decimal comma; "70 %" with a no-break space; quotes „…“.
 *
 * "Deutungssicherheit NN %" is a proposal: the label is claim wording and
 * waits for the owner's yes before any German page shows it.
 *
 * House rules, as in ./copy.ts: plain, warm and dry; no em or en dashes; no
 * health, betting or guarantees, in denials too; nothing in the collector
 * wing's register. No price, payment or locked month: the checkout speaks
 * English only (./edition.ts, ALMANAC_OFFER_LOCALES).
 */
import type { ScorePoint, SlowPlanet } from '../year-score/core';
import type { DriverTone } from '../year-score/reading';
import type { ScoreTier } from '../year-score/tier';
import { defineAlmanacWords, type AlmanacLead, type AlmanacWords, type MonthCharacter } from './copy';
import { dayLanguage, type DayAspect, type DayClock, type DayEclipse, type DayTemplates, type MoonCourse, type MoonWhen } from './day-words';

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const decimal = (value: string) => value.replace('.', ',');
/** "a, b und c", as Intl.ListFormat writes a German list: no comma before "und". */
const list = (items: readonly string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} und ${items[items.length - 1]}`);
/** "70 %": a no-break space before the sign (DIN 5008). */
const percent = (value: number) => `${value} %`;

/** Month and weekday names as Intl's de-DE writes them, written out so a build's ICU version cannot change them; Sunday first, as getUTCDay counts. */
const MONTHS = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];
const MONTHS_SHORT = ['Jan.', 'Feb.', 'März', 'Apr.', 'Mai', 'Juni', 'Juli', 'Aug.', 'Sept.', 'Okt.', 'Nov.', 'Dez.'];
const NUMBERS = ['null', 'eine', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn', 'elf', 'zwölf'];
const number = (count: number) => NUMBERS[count] ?? String(count);

const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];
const dayOf = (date: string) => Number(date.slice(8, 10));

/** "12. Januar" for 2027-01-12. */
const dayName = (date: string) => `${dayOf(date)}. ${monthOf(date)}`;
/** "Dienstag, 12. Januar". */
const weekdayName = (date: string) => `${WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()]}, ${dayName(date)}`;
/** "6., 12. und 25. Januar": days of one month, in order. */
function dayList(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  if (!sorted.length) return '';
  return `${list(sorted.map((date) => `${dayOf(date)}.`))} ${monthOf(sorted[0])}`;
}
/** "der 6., der 12. und der 25. Januar" as a subject; "den 3. und den 18. Januar" as an object. */
function daysPhrase(dates: readonly string[], article: 'der' | 'den'): string {
  const sorted = [...dates].sort();
  return `${list(sorted.map((date) => `${article} ${dayOf(date)}.`))} ${monthOf(sorted[0])}`;
}

// ── Signs and planets ────────────────────────────────────────────────────

/** Each sign's name and how a planet stands in it. Löwe and Schütze are weak nouns: "im Löwen", "im Schützen". */
const SIGNS: Readonly<Record<string, readonly [name: string, inSign: string]>> = {
  aries: ['Widder', 'im Widder'],
  taurus: ['Stier', 'im Stier'],
  gemini: ['Zwillinge', 'in den Zwillingen'],
  cancer: ['Krebs', 'im Krebs'],
  leo: ['Löwe', 'im Löwen'],
  virgo: ['Jungfrau', 'in der Jungfrau'],
  libra: ['Waage', 'in der Waage'],
  scorpio: ['Skorpion', 'im Skorpion'],
  sagittarius: ['Schütze', 'im Schützen'],
  capricorn: ['Steinbock', 'im Steinbock'],
  aquarius: ['Wassermann', 'im Wassermann'],
  pisces: ['Fische', 'in den Fischen'],
};
/** Everyday words as well as signs (the illness and the animal, the virgin, the scales): "Sternzeichen" goes first where one is first named. */
const STERNZEICHEN_FIRST = new Set(['cancer', 'virgo', 'libra']);
const slug = (sign: string) => sign.toLowerCase();
/** "Löwe". */
const S = (sign: string) => SIGNS[slug(sign)]?.[0] ?? cap(sign);
/** "im Löwen", in running prose. */
const inSign = (sign: string) => SIGNS[slug(sign)]?.[1] ?? `im Zeichen ${cap(sign)}`;
/** "im Löwen", and "im Sternzeichen Krebs" for the three: a title line, where the sign is first named. */
const inSignTitle = (sign: string) => (STERNZEICHEN_FIRST.has(slug(sign)) ? `im Sternzeichen ${S(sign)}` : inSign(sign));

const PLANETS: Readonly<Record<string, string>> = {
  Sun: 'Sonne', Moon: 'Mond', Mercury: 'Merkur', Venus: 'Venus', Mars: 'Mars',
  Jupiter: 'Jupiter', Saturn: 'Saturn', Uranus: 'Uranus', Neptune: 'Neptun', Pluto: 'Pluto',
};
/** "Merkur", "Neptun". */
const P = (body: string) => PLANETS[body] ?? body;
/** As a subject: the Sun and the Moon take their article, the planets none. */
const subject = (body: string) => (body === 'Sun' ? 'die Sonne' : body === 'Moon' ? 'der Mond' : P(body));
/** A point of your own chart after "zu": "deiner Sonne", "deinem Mond". */
const YOUR_POINT: Readonly<Record<string, string>> = {
  Sun: 'deiner Sonne', Moon: 'deinem Mond', Mercury: 'deinem Merkur', Venus: 'deiner Venus', Mars: 'deinem Mars',
};
const yourPoint = (point: string) => YOUR_POINT[point] ?? `deinem Punkt ${P(point)}`;

const POINT_WORDS: Record<ScorePoint, string> = {
  Sun: 'dein Gespür für die eigene Richtung',
  Moon: 'dein Leben zu Hause und deine Stimmungen',
  Mercury: 'deine Pläne und Gespräche',
  Venus: 'deine Nähe zu anderen und das, was dir wichtig ist',
  Mars: 'deine Energie und deinen Antrieb',
};

/** Every verb takes the accusative, so the point's words stand as they are. */
const LEAD_VERB: Record<DriverTone, Record<string, string>> = {
  support: { conjunction: 'trifft auf', sextile: 'stützt', trine: 'stützt', square: 'trifft auf', opposition: 'trifft auf' },
  mixed: { conjunction: 'fordert', sextile: 'fordert', trine: 'fordert', square: 'fordert', opposition: 'fordert' },
  pressure: { conjunction: 'drückt auf', sextile: 'drückt auf', trine: 'drückt auf', square: 'drückt auf', opposition: 'stemmt sich gegen' },
};

const LEAD_PHRASE: Record<SlowPlanet, Record<DriverTone, string>> = {
  Jupiter: { support: 'Raum zum Wachsen und Hilfe, die leicht kommt', mixed: 'Wachstum, das Zurückhaltung verlangt', pressure: 'Wachstum, das Zurückhaltung verlangt' },
  Saturn: { support: 'stetige Arbeit, die trägt', mixed: 'stetige Arbeit, die trägt', pressure: 'eine Phase, die Geduld und Durchhalten belohnt' },
  Uranus: { support: 'offene Türen für Veränderungen, die du selbst wählst', mixed: 'Veränderung, die Pläne beweglich hält', pressure: 'Veränderung, die von dir verlangt, Pläne beweglich zu halten' },
  Neptune: { support: 'eine weichere, fantasievollere Phase', mixed: 'Details, die einen zweiten Blick brauchen', pressure: 'Details, die einen zweiten Blick brauchen, bevor du dich festlegst' },
  Pluto: { support: 'stetiger Wandel von Grund auf', mixed: 'tiefer Wandel, der sich Zeit nimmt', pressure: 'eine Zeit, um loszulassen, was nicht mehr passt' },
};

const REFLECTION: Record<ScorePoint | 'none', Record<DriverTone, string>> = {
  Sun: {
    support: 'Worunter würdest du in diesem Monat deinen Namen setzen, wenn du dem Zeitpunkt vertraust?',
    mixed: 'Wo würde dir ein kleinerer Schritt mehr nützen als ein großer?',
    pressure: 'Welche eine Zusage verdient deinen stetigen Einsatz, und was kann warten?',
  },
  Moon: {
    support: 'Was macht es dir zu Hause gerade leicht, und wie kannst du mehr davon behalten?',
    mixed: 'Wie sieht in diesem Monat ein guter Abend zu Hause aus?',
    pressure: 'Wo brauchst du mehr Ruhe, und was würde Platz dafür schaffen?',
  },
  Mercury: {
    support: 'Welches Gespräch oder welcher Plan ist bereit, in Bewegung zu kommen?',
    mixed: 'Welcher Plan braucht noch ein Gespräch, bevor er in Bewegung kommt?',
    pressure: 'Was solltest du ein zweites Mal lesen, bevor du es abschickst?',
  },
  Venus: {
    support: 'Wem oder was möchtest du mehr von deiner Zeit geben?',
    mixed: 'Was machst du gern und schiebst es schon länger auf?',
    pressure: 'Was ist dir wichtig genug, um es zu schützen, wenn die Zeit knapp ist?',
  },
  Mars: {
    support: 'Wo richtet deine Energie in diesem Monat am meisten aus?',
    mixed: 'Wo ist ein gleichmäßiges Tempo besser als ein Sprint?',
    pressure: 'Wo kannst du dir deine Kraft einteilen, statt mit Druck voranzugehen?',
  },
  none: {
    support: 'Welche kleine Gewohnheit würde diesem Monat Halt geben?',
    mixed: 'Was verdient in diesem Monat einen Anfang, und was einen Abschluss?',
    pressure: 'Was könntest du in diesem Monat ablegen, um Platz zu schaffen?',
  },
};

const CHARACTER_TONE: Record<MonthCharacter, DriverTone> = { focus: 'support', balanced: 'mixed', reset: 'pressure' };

/** A contact's name, in the glossary's shorthand with the point made yours: "Saturn im Quadrat zu deiner Sonne". */
const ASPECT_TITLE: Record<string, string> = {
  conjunction: 'in Konjunktion zu',
  sextile: 'im Sextil zu',
  square: 'im Quadrat zu',
  trine: 'im Trigon zu',
  opposition: 'in Opposition zu',
};

// ── The good day finder's sentences (./day-words.ts) ─────────────────────

/** The glossary's phrase for each aspect, as its verb and the rest: the time of day goes between the two. */
const ASPECT_VERB: Record<DayAspect, readonly [verb: string, rest: string]> = {
  conjunction: ['steht', 'in Konjunktion zu'],
  sextile: ['bildet', 'ein Sextil zu'],
  square: ['steht', 'im Quadrat zu'],
  trine: ['bildet', 'ein Trigon zu'],
  opposition: ['steht', 'in Opposition zu'],
};
/** "ein Trigon zur Sonne", "im Quadrat zu Jupiter". */
const toBody = (rest: string, body: string) => (body === 'Sun' ? `${rest}r Sonne` : body === 'Moon' ? `${rest}m Mond` : `${rest} ${P(body)}`);
/** "14:10 Uhr", "Montag, 11. Januar, 22:05 Uhr". */
const clock = (at: DayClock) => (at.day ? `${WEEKDAYS[at.day.weekday]}, ${at.day.date}. ${MONTHS[at.day.month]}, ${at.time} Uhr` : `${at.time} Uhr`);
/** "um 14:10 Uhr", "am Montag, 11. Januar, um 22:05 Uhr". */
const atClock = (at: DayClock) => (at.day ? `am ${WEEKDAYS[at.day.weekday]}, ${at.day.date}. ${MONTHS[at.day.month]}, um ${at.time} Uhr` : `um ${at.time} Uhr`);
const span = (from: DayClock, to: DayClock) => `von ${clock(from)} bis ${clock(to)}`;
/** "bis 14:10 Uhr im Löwen, danach in der Jungfrau". */
const course = (parts: MoonCourse) => parts.map((part) => (part.until ? `bis ${clock(part.until)} ${inSign(part.sign)}` : inSign(part.sign))).join(', danach ');
/** "ab 12:18 Uhr im Wassermann", "von 06:00 Uhr bis 18:00 Uhr in den Fischen", "in den Fischen". */
function moonWhen(moon: MoonWhen): string {
  const when = moon.from && moon.until ? span(moon.from, moon.until) : moon.from ? `ab ${clock(moon.from)}` : moon.until ? `bis ${clock(moon.until)}` : '';
  return [when, inSign(moon.sign)].filter(Boolean).join(' ');
}
const longDay = (date: string) => `${dayOf(date)}. ${monthOf(date)} ${date.slice(0, 4)}`;

const ECLIPSE_NOUN = { solar: 'Sonnenfinsternis', lunar: 'Mondfinsternis' } as const;
const ECLIPSE_KIND: Readonly<Record<string, string>> = { total: 'totale', annular: 'ringförmige', partial: 'partielle', hybrid: 'hybride' };
/** "ringförmige Sonnenfinsternis", "Halbschatten-Mondfinsternis". */
function eclipseName(found: Pick<DayEclipse, 'kind' | 'type'>): string {
  const noun = ECLIPSE_NOUN[found.type];
  if (found.kind === 'penumbral') return `Halbschatten-${noun}`;
  const kind = ECLIPSE_KIND[found.kind];
  return kind ? `${kind} ${noun}` : noun;
}
/** "eine ringförmige Sonnenfinsternis im Wassermann". */
const eclipse = (found: DayEclipse) => `eine ${eclipseName(found)} ${inSign(found.sign)}`;
const days = (gap: number) => (gap === 1 ? 'Einen Tag' : `${gap} Tage`);

/** Why tradition likes or avoids the Moon's sign for a start: beside a sign's name, and after "im Löwen" (dative). */
const WHY = {
  good: { name: 'ein Zeichen, das der Tradition für einen Anfang als mutig und beständig gilt', after: 'einem Zeichen, das der Tradition für einen Anfang als mutig und beständig gilt' },
  poor: { name: 'ein Zeichen, das die Tradition für einen Start meidet', after: 'einem Zeichen, das die Tradition für einen Start meidet' },
} as const;
const why = (good: boolean) => (good ? WHY.good : WHY.poor);
/** After "Aber": a leading article or adverb loses its capital; a noun, a planet's name included, keeps it. */
const afterBut = (text: string) => (/^(?:Der|Die|Das|Ein|Eine|Einen|Heute|In|Vor|Noch|Nichts|Kein|Keine|Jeder|Alle)\s/u.test(text) ? lower(text) : text);

const DAYS: DayTemplates = {
  quietest: 'Keine starken Kontakte in die eine oder andere Richtung; der ruhigste Tag in diesem Zeitraum.',
  supports: (clauses) => (clauses.length === 1 ? `${cap(clauses[0])}.` : `${cap(clauses[0])}, und ${clauses[1]}.`),
  but: (caution) => `Aber ${afterBut(caution)}`,
  waxing: (lit) => `der Mond nimmt zu (${percent(lit)} beleuchtet)`,
  moonIn: (parts) => `der Mond steht ${course(parts)}`,
  direct: (planet) => `${P(planet)} ist direktläufig`,
  moonAspect: (aspect, body, at) => `der Mond ${ASPECT_VERB[aspect][0]} ${atClock(at)} ${toBody(ASPECT_VERB[aspect][1], body)}`,
  inStep: (moon, sun) => (moon
    ? `der Mond steht ${moonWhen(moon)}, im Einklang mit deiner Sonne ${inSign(sun)}`
    : `der Mond steht im Einklang mit deiner Sonne ${inSign(sun)}`),
  natal: (planet, aspect, point) => `${subject(planet)} ${ASPECT_VERB[aspect][0]} ${ASPECT_VERB[aspect][1]} ${yourPoint(point)} im Geburtshoroskop`,
  dark: 'Der Mond ist dunkel, rund um den Neumond: Die Tradition wartet auf die erste Sichel, bevor etwas beginnt.',
  waning: (lit) => `Der Mond nimmt ab (${percent(lit)} beleuchtet): Die Tradition hebt diese Phase fürs Abschließen auf, nicht fürs Anfangen.`,
  moonSigns: (parts, rated, tail) => {
    const words = tail ? `, ${why(rated[0].good).after}` : `: ${rated.map((entry) => `${S(entry.sign)}, ${why(entry.good).name}`).join(', und ')}`;
    return `Der Mond steht ${course(parts)}${words}.`;
  },
  eclipseToday: (found) => `Heute findet ${eclipse(found)} statt: Die Tradition hält wichtige Anfänge von Finsternissen fern.`,
  eclipseNear: (found, gap, away) => (away
    ? `${days(gap)} später folgt ${eclipse(found)}: Die Tradition hält wichtige Anfänge von den Tagen rund um eine Finsternis fern.`
    : `${days(gap)} zuvor gab es ${eclipse(found)}: Die Tradition hält wichtige Anfänge von den Tagen rund um eine Finsternis fern.`),
  station: (planet, turns) => `${P(planet)} steht heute still und wird ${turns === 'retrograde' ? 'rückläufig' : 'direktläufig'}: Die Tradition hält wichtige Anfänge von einem Tag des Stillstands fern.`,
  retrograde: {
    Mercury: 'Merkur ist rückläufig, was die Tradition als Verzögerungen und Bedenken bei Plänen, Nachrichten und Papierkram deutet.',
    Venus: 'Venus ist rückläufig, für die Astrologie traditionell ein Grund, mit neuen Bindungen des Herzens zu warten.',
    Mars: 'Mars ist rückläufig, was die Tradition als Zeit deutet, sich mit entscheidenden Schritten zurückzuhalten.',
  },
  voidMost: (from, to) => `Der Mond ist fast den ganzen Tag im Leerlauf (${span(from, to)}), eine Zeit, in der Neuanfänge nach der Tradition im Sande verlaufen.`,
  voidPart: (from, to) => `Der Mond ist ${span(from, to)} im Leerlauf; die Tradition würde außerhalb dieser Stunden beginnen.`,
  moonHard: (aspect, body, at) => `Der Mond ${ASPECT_VERB[aspect][0]} ${atClock(at)} ${toBody(ASPECT_VERB[aspect][1], body)}, ein Kontakt, den die Tradition als Reibung deutet.`,
  outOfStep: (moon, sun) => `Der Mond steht ${moonWhen(moon)}, dem Zeichen nach im Quadrat oder in Opposition zu deiner Sonne ${inSign(sun)}: ein Tag, der nach der Tradition nicht ganz in deinem Takt läuft.`,
  natalPressure: (planet, aspect, point, exact) => `${subject(planet)} ${ASPECT_VERB[aspect][0]} heute ${ASPECT_VERB[aspect][1]} ${yourPoint(point)} im Geburtshoroskop${exact ? ` (exakt um ${exact} Uhr)` : ''}, ein Kontakt, den die Tradition als Druck im eigenen Horoskop deutet.`,
  nothing: 'Nichts Besonderes spricht für diesen Tag.',
  retrogradePeriod: (planet, from, before, to, after) => `${P(planet)} ist vom ${longDay(from)}${before ? ' (Beginn schon vor diesem Zeitraum)' : ''} bis zum ${longDay(to)}${after ? ' (Ende erst nach diesem Zeitraum)' : ''} rückläufig.`,
  eclipsePeriod: (found, date) => `${cap(eclipseName(found))} ${inSign(found.sign)} am ${longDay(date)}: Die Tradition hält den Tag selbst, den Tag davor und den Tag danach von Anfängen frei.`,
  messages: {
    'no-time': 'Es wurde keine Geburtszeit angegeben, deshalb lässt die persönliche Deutung den Mond aus dem Geburtshoroskop weg.',
    'sun-changed': 'Die Sonne hat am Tag der Geburt das Zeichen gewechselt, deshalb lässt die persönliche Deutung ohne Geburtszeit dein Sonnenzeichen aus.',
    'untimed-dropped': 'Es wurde keine Geburtszeit angegeben, deshalb zählen Kontakte von Venus, Mars, Jupiter und Saturn nur an den seltenen Tagen, an denen ein Geburtsdatum allein genügt, um sie zu datieren; die meisten, oft alle, bleiben außen vor.',
    'none-clear': 'Kein Tag in diesem Zeitraum ist dafür eindeutig günstig; das hier sind die besten, die er bietet. Ein größerer Zeitraum kann bessere Tage enthalten.',
    'all-avoid': 'Jeder Tag in diesem Zeitraum fällt auf einen Tag, den die Tradition meiden würde. Ein größerer Zeitraum kann bessere Tage enthalten.',
    'others-avoid': 'Alle übrigen Tage in diesem Zeitraum fallen auf Tage, die die Tradition meiden würde.',
    utc: 'Tage und Uhrzeiten sind in UTC angegeben, weil keine Zeitzone genannt wurde.',
  },
  fallback: {
    focus: 'Ein Tag, den die Tradition als frei für einen Anfang deutet.',
    reset: 'Ein Tag, den die Tradition von Neuanfängen freihält.',
  },
};

// ── The reading's own sentences ──────────────────────────────────────────

/** The label: a proposal that waits for the owner's yes (see the note at the top). */
const confidence = (value: number) => `Deutungssicherheit ${percent(value)}`;

const UNKNOWN_TIME = 'Ohne Geburtszeit wird das Horoskop auf 12 Uhr mittags am Geburtsdatum gestellt. Termine können deshalb um einen Tag abweichen, und Mond, Aszendent und Häuser bleiben außen vor.';

function characterSentence(month: string, character: MonthCharacter, quiet = false): string {
  if (quiet) return `Der ${month} ist bei den langsamen Planeten ruhig: Keiner von ihnen berührt deine Sonne, deinen Mond, Merkur, Venus oder Mars.`;
  if (character === 'focus') return `Der ${month} neigt sich zu deinen Gunsten: Das Klima der langsamen Planeten hilft mehr, als es drückt.`;
  if (character === 'reset') return `Der ${month} verlangt ein langsameres Tempo: Das Klima der langsamen Planeten drückt mehr, als es hilft.`;
  return `Der ${month} ist ein ausgeglichener Monat: Die langsamen Planeten helfen nicht lange und drücken nicht lange.`;
}

function leadSentence(lead: AlmanacLead | null): string {
  if (!lead) return '';
  const verb = LEAD_VERB[lead.tone][lead.aspect] ?? 'trifft auf';
  return `${P(lead.planet)} ${verb} ${POINT_WORDS[lead.point]}: ${LEAD_PHRASE[lead.planet][lead.tone]}.`;
}

function daysSentence(focus: readonly string[], reset: readonly string[]): string {
  if (!focus.length) return reset.length ? `Halte dir ${daysPhrase(reset, 'den')} zum Prüfen und Ausruhen frei.` : '';
  const clear = focus.length === 1
    ? `Dein klarster Tag, um etwas zu beginnen, ist ${daysPhrase(focus, 'der')}`
    : `Deine klarsten Tage, um etwas zu beginnen, sind ${daysPhrase(focus, 'der')}`;
  return reset.length ? `${clear}; halte dir ${daysPhrase(reset, 'den')} zum Prüfen und Ausruhen frei.` : `${clear}.`;
}

function reflection(lead: { point: ScorePoint; tone: DriverTone } | null, character: MonthCharacter): string {
  return lead ? REFLECTION[lead.point][lead.tone] : REFLECTION.none[CHARACTER_TONE[character]];
}

/** "vier Finsternisse", "eine Finsternis". */
const eclipsesOf = (count: number) => (count === 1 ? 'eine Finsternis' : `${number(count)} Finsternisse`);
/** "drei Rückläufigkeiten Merkurs". */
const loopsOf = (count: number) => (count === 1 ? 'eine Rückläufigkeit Merkurs' : `${number(count)} Rückläufigkeiten Merkurs`);

const FORECAST_FAQ = {
  q: 'Ist das eine Vorhersage von Ereignissen?',
  a: 'Nein. Der Almanach liest das Jahr so, wie die Astrologie Zeitpunkte liest: welche Tage der Tradition als gut gelten, um etwas zu beginnen, und welche Wochen eher zum Langsamermachen einladen. Er kündigt nie ein einzelnes Ereignis an, und das Praktische steht an erster Stelle.',
};

const WORDS: AlmanacWords = {
  pageTitle: 'Dein Almanach 2027: günstige Tage und persönlicher Kalender',
  pageDescription: 'Dein Almanach 2027, aus deinem Geburtshoroskop: die Fokustage, Wendepunkte und Pausentage im Januar, mit Kalenderdatei und Druckausgabe, berechnet in deinem Browser.',
  kicker: 'Der Almanach 2027',
  heroTitle: 'Dein Almanach 2027',
  heroLede: 'Ein persönlicher Kalender für den Januar 2027: deine Tage, um etwas zu beginnen, deine Tage zum Ausruhen und die Wendepunkte dazwischen. Gelesen aus deinem Geburtshoroskop und in deinem Browser berechnet.',
  heroCta: 'Öffne deinen kostenlosen Januar 2027',
  noscript: 'Der Almanach wird auf der Seite berechnet und braucht JavaScript. Die zwölf Kapitel unten funktionieren auch ohne.',

  // ── Whose year ───────────────────────────────────────────────────────
  chooserTitle: 'Wessen Jahr öffnen wir?',
  chooserSaved: 'Gespeichertes Horoskop',
  savedLede: (name) => (name ? `Aus deinem gespeicherten Horoskop, ${name}.` : 'Wähle eines deiner gespeicherten Horoskope.'),
  enterOther: 'Andere Geburtsdaten eingeben',
  useSaved: 'Gespeichertes Horoskop verwenden',
  enterLede: 'Du brauchst ein Geburtsdatum und einen Geburtsort. Gib auch die Geburtszeit an, wenn du sie kennst.',
  enterButton: 'Geburtsdaten eingeben',
  open: 'Januar öffnen',
  openFull: 'Mein 2027 öffnen',
  working: 'Das Jahr wird berechnet…',
  cancel: 'Abbrechen',
  error: 'Der Almanach konnte nicht berechnet werden. Prüfe die Angaben und versuche es noch einmal.',
  savedRemoved: 'Dieses gespeicherte Horoskop hat sich geändert, während das Jahr gelesen wurde. Versuche es noch einmal.',
  saveHint: 'Wenn du ein Horoskop speicherst, kannst du wiederkommen, ohne alles neu einzugeben.',
  saveChart: 'Horoskop speichern',
  privacy: 'Dein Almanach wird auf diesem Gerät berechnet. Deine Geburtsdaten werden nicht gesendet, nicht gespeichert und stehen in keinem Link.',

  // ── The cover ────────────────────────────────────────────────────────
  coverTitle: 'Dein 2027',
  coverSigns: (signs) => [
    signs.sun ? `Sonne ${inSignTitle(signs.sun)}` : '',
    signs.moon ? `Mond ${inSignTitle(signs.moon)}` : '',
    signs.rising ? `Aszendent ${inSignTitle(signs.rising)}` : '',
  ].filter(Boolean).join(' · '),
  coverPlacements: { sun: 'Sonne', moon: 'Mond', rising: 'Aszendent' },
  coverEclipses: 'Finsternisse',
  yearScoreLabel: 'Jahreswert',
  outOfTen: 'von 10',
  coverTier: {
    open: 'Die langsamen Planeten helfen deinem Horoskop fast das ganze Jahr 2027 über. Die Tradition deutet ein solches Jahr als gutes Zeitfenster, um Dinge zu beginnen und aufzubauen.',
    supportive: 'Im Jahr 2027 hilft das Klima der langsamen Planeten deinem Horoskop mehr, als es drückt. Ein gutes Jahr, um auf dem aufzubauen, was schon funktioniert.',
    balanced: 'Unterstützung und Druck kommen 2027 etwa zu gleichen Teilen, und jedes prägt seine eigenen Monate.',
    pressure: 'Die langsamen Planeten verlangen deinem Horoskop 2027 mehr ab, als sie ihm geben. Die Astrologie deutet das als ein Jahr für Geduld und Durchhalten: stetige Arbeit, einfache Pläne und Ruhe, die du ernst nimmst.',
    'heavy-pressure': 'Die langsamen Planeten drücken 2027 stark auf dein Horoskop. Die Tradition deutet das als ein forderndes Jahr: Halte deine Zusagen klar und lass geduldige Arbeit den Aufbau übernehmen.',
  } as Record<ScoreTier['key'], string>,
  yearScoreNote: 'Bewertet von 0 bis 10, wobei 5 ein gewöhnliches Jahr ist.',
  coverBasis: (value, timeKnown) => `Gelesen aus den Kontakten der langsamen Planeten zu deiner Sonne, ${timeKnown ? 'deinem Mond, ' : ''}Merkur, Venus und Mars im Lauf des Jahres 2027. ${confidence(value)}.`,
  unknownTime: UNKNOWN_TIME,
  briefTitle: 'Das Jahr im Überblick',
  allYearTitle: 'Das ganze Jahr über',
  paceTitle: 'Tempo nach Monaten',
  paceLede: 'Jeder Monat von 0 bis 10. Über 6,5 hilft der Himmel mehr, als er drückt; unter 3,5 drückt er mehr, als er hilft.',
  paceLedeJanuary: 'Jeder Monat von 0 bis 10, wobei 5 ein gewöhnlicher Monat ist, mit den Finsternissen und Merkurs Rückläufigkeiten im Jahr 2027. Die Januar-Seite steht unten; wähle einen anderen Monat für die Termine, die dann alle teilen.',
  ribbonLabel: 'Das Tempo nach Monaten im Jahr 2027, mit den Finsternissen des Jahres und Merkurs Rückläufigkeiten',
  ribbonMonths: 'Die Monate des Jahres 2027',
  ribbonMonth: (name, score, character) => `${name}: Tempo ${score} von 10, ${character}`,
  ribbonShared: (name) => `${name}: die Termine, die alle teilen`,
  ribbonKey: {
    focus: 'Fokusmonat',
    even: 'Ausgeglichener Monat',
    reset: 'Pausenmonat',
    solar: 'Sonnenfinsternis',
    lunar: 'Mondfinsternis',
    mercury: 'Merkur rückläufig',
  },
  season: (sign) => `${S(sign)}-Saison`,
  dedicationToggle: 'Widmung für das gedruckte Titelblatt hinzufügen (optional)',
  dedicationLabel: 'Eine Zeile für das gedruckte Titelblatt',
  dedicationHelp: 'Optional, für ein gedrucktes Geschenk. Die Zeile steht nur auf dem Titelblatt.',
  dedicationPlaceholder: 'Für Sam',
  januaryLabel: 'Januar-Ausgabe',
  fullLabel: 'Vollständige Ausgabe',
  jumpLabel: 'Schnellzugriff',
  jumpCalendar: 'Zum Kalender hinzufügen',
  jumpPrint: 'Drucken / PDF',
  jumpShare: 'Titelblatt teilen',

  // ── Calendar and print ───────────────────────────────────────────────
  toolsTitle: 'Kalender und Druck',
  calendarButton: (full) => (full ? '2027 zu meinem Kalender hinzufügen' : 'Januar zu meinem Kalender hinzufügen'),
  printButton: 'Drucken oder als PDF speichern',
  calendarNote: (filename) => `Die Datei heißt ${filename}. Die meisten Kalender-Apps importieren die Datei mit einem Doppeltipp oder über das Importmenü. Fokustage, Pausentage und Wendepunkte haben jeweils eine Erinnerung am Vortag.`,
  calendarDone: 'Kalenderdatei gespeichert. Öffne die Datei, um die Termine in deine Kalender-App zu übernehmen.',
  toolsWaiting: (full) => (full
    ? 'Die Kalenderdatei und die Druckausgabe sind bereit, sobald die Tage aller Monate berechnet sind.'
    : 'Die Kalenderdatei und die Druckausgabe sind bereit, sobald die Tage im Januar berechnet sind.'),
  printNote: (full) => (full
    ? 'Die Druckausgabe ist für weißes Papier gesetzt: das Titelblatt, dann jeder Monat auf einer eigenen Seite.'
    : 'Die Druckausgabe ist für weißes Papier gesetzt: das Titelblatt, dann der Januar auf einer eigenen Seite, dann die gemeinsamen Termine für den Rest des Jahres.'),
  fileNote: 'Weder die Kalenderdatei noch die Druckausgabe enthält Geburtsdatum, Geburtszeit oder Geburtsort, und die Widmung wird nur gedruckt, wenn du eine schreibst.',

  // ── The cover card to share ──────────────────────────────────────────
  shareTitle: 'Dein Titelblatt 2027 teilen',
  shareLede: 'Eine Titelkarte mit deinem Jahreswert 2027, deinem Himmelsemblem und deinen Sternzeichen, fertig zum Posten oder Verschicken. Die Karte zeigt weder Namen noch Widmung noch Geburtsdaten.',
  shareText: (score, tier) => `Mein Almanach 2027: ${score} von 10, ${tier}`,
  shareImageKicker: 'Almanach 2027',
  shareImageTitle: 'Mein 2027',
  shareBasis: (label) => `Langsame Planeten im Jahr 2027 · ${label}`,

  // ── A month ──────────────────────────────────────────────────────────
  monthTitle: (name) => `${name} 2027`,
  character: { focus: 'Ein Fokusmonat', balanced: 'Ein ausgeglichener Monat', reset: 'Ein Pausenmonat' } as Record<MonthCharacter, string>,
  pace: (score) => `Tempo ${score} von 10`,
  turnsTitle: 'Wendepunkte',
  stripKey: { focus: 'Fokustag', reset: 'Pausentag', turn: 'Wendepunkt' },
  turnsEmpty: 'Nichts Großes berührt dein Horoskop in diesem Monat. Der gemeinsame Himmel gilt trotzdem.',
  sharedTag: 'Gemeinsamer Himmel',
  focusTitle: 'Fokustage',
  focusLede: 'Die klarsten Tage, um etwas zu beginnen oder voranzubringen, nach den traditionellen Regeln für die Wahl eines Tages.',
  focusEmpty: 'Kein Tag in diesem Monat ist eindeutig günstig für einen Anfang; die Tradition würde auf ein besseres Zeitfenster warten.',
  resetTitle: 'Pausentage',
  resetLede: 'Tage, die die Tradition von Neuanfängen freihält. Gut zum Prüfen, Ausruhen und Abschließen.',
  resetEmpty: 'Kein Tag in diesem Monat sticht als einer hervor, den du freihalten solltest.',
  daysPending: 'Die Tage dieses Monats werden berechnet…',
  fillingMonth: (name, done) => `${name} wird berechnet: ${done} von 12 Monaten fertig.`,
  daysFailed: 'Die Fokus- und Pausentage dieses Monats konnten nicht berechnet werden. Der Rest des Monats bleibt gültig.',
  reflectionTitle: 'Eine Frage für den Monat',
  mechanicsTitle: (name) => `Der Himmel hinter dem ${name}`,
  underWay: 'Schon im Gang, wenn das Jahr beginnt',
  sharedTitle: (body, label) => `${body} ${label}`,
  runningHead: 'Dein Almanach 2027',

  // ── The Meridian Plate ───────────────────────────────────────────────
  plateMonths: 'Die zwölf Monate des Jahres 2027',
  plateRest: (eclipses, loops) => `Der Himmel 2027: ${eclipsesOf(eclipses)} und ${loopsOf(loops)}. Wähle einen Monat, um seine Termine zu sehen.`,

  // ── The example January in the hero ──────────────────────────────────
  specimenChip: 'Ein Beispiel',
  specimenLabel: 'Ein Beispiel-Januar 2027 aus dem Almanach',
  specimenFocus: 'Gut für einen neuen Anfang.',
  specimenReset: 'Gut zum Ausruhen und Prüfen.',
  specimenTurn: 'Wendepunkt',
  specimenBasis: (signs, value) => `${signs}. ${confidence(value)}.`,

  // ── The rest of the year ─────────────────────────────────────────────
  appendixTitle: 'Das übrige Jahr 2027',
  appendixLede: 'Die Termine, die alle teilen, von Februar bis Dezember, nach deiner eigenen Uhr.',
  chaptersLede: 'Die Termine, die 2027 alle teilen, Monat für Monat und nach UTC-Tag. In deinem Almanach wechseln sie auf deine eigene Uhr.',
  chapterJanuary: 'In deinem Almanach enthält der Januar außerdem dein Tempo, deine Fokus- und Pausentage, die Wendepunkte, die dein Horoskop berühren, und eine Frage für den Monat.',
  chapterOpen: 'Öffne deinen Januar',
  chapterQuiet: 'Ein ruhiger Monat am gemeinsamen Himmel.',

  // ── The page's questions ─────────────────────────────────────────────
  faq: [
    {
      q: 'Was steckt in deinem Januar 2027?',
      a: 'Dein ganzer Januar: das Tempo des Monats, die Wendepunkte, die dein Horoskop berühren, drei Fokustage, die Pausentage, eine Frage für den Monat, eine Kalenderdatei und eine Druckausgabe.',
    },
    {
      q: 'Verlassen meine Geburtsdaten dieses Gerät?',
      a: 'Nein. Dein Almanach wird auf diesem Gerät berechnet, aus einem in diesem Browser gespeicherten Horoskop oder aus den Angaben, die du eingibst. Deine Geburtsdaten werden nicht gesendet, nicht gespeichert und stehen in keinem Link.',
    },
    { q: 'Was, wenn ich meine Geburtszeit nicht kenne?', a: `Lass die Uhrzeit weg: Ein Geburtsdatum und ein Geburtsort genügen. ${UNKNOWN_TIME}` },
    {
      q: 'Kann ich den Almanach drucken oder in meinen Kalender übernehmen?',
      a: 'Ja. Drucke den Almanach oder speichere ihn aus deinem Browser als PDF, gesetzt für weißes Papier: das Titelblatt, dann der Januar auf einer eigenen Seite, dann die gemeinsamen Termine für den Rest des Jahres. Die Kalenderdatei bringt das Tempo im Januar, seine Fokustage, Pausentage und Wendepunkte in deine Kalender-App. Keines von beiden enthält Geburtsdatum, Geburtszeit oder Geburtsort.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Dein Januar 2027',
    text: 'liest deinen Januar 2027 mit diesem Wert und ergänzt die Wendepunkte, die dein Horoskop berühren, deine Fokus- und Pausentage, eine Kalenderdatei und eine Druckausgabe, berechnet in deinem Browser.',
  },

  // ── The calendar file ────────────────────────────────────────────────
  calendarName: 'Zodiacs.org · Mein Almanach 2027',
  monthEvent: (name, score) => `${name}: Tempo ${score} von 10`,
  focusEvent: 'Fokustag',
  resetEvent: 'Pausentag',
  calendarForecast: 'Die Termine sind berechnet; was sie bedeuten, ist die Vorhersage der Astrologie, kein Versprechen.',
  calendarMore: (url) => `Mehr: ${url}`,

  // ── The sky behind the month ─────────────────────────────────────────
  mechanicsPace: (score, support, pressure) => `Tempo ${score} von 10, aus den täglichen Kontakten der langsamen Planeten zu deiner Sonne, deinem Mond, Merkur, Venus und Mars: durchschnittliche Unterstützung ${decimal(support)}, durchschnittlicher Druck ${decimal(pressure)}. Ein gewöhnlicher Monat liegt bei etwa 5.`,
  mechanicsLead: (title, range) => (range
    ? `Stärkster Kontakt: ${title}, im Orbis vom ${range.from} bis zum ${range.to} und am engsten am ${range.peak}.`
    : `Stärkster Kontakt: ${title}.`),
  mechanicsNoLead: 'In diesem Monat kommt kein langsamer Planet in Orbis zu deiner Sonne, deinem Mond, Merkur, Venus oder Mars.',
  mechanicsPersonal: 'Dein Horoskop ergänzt das Zeichen des Mondes im Verhältnis zu deinem Sonnenzeichen und die exakten Kontakte von Venus, Mars, Jupiter und Saturn zu deiner Sonne und deiner Venus, und zu deinem Mond, wenn die Geburtszeit bekannt ist.',
  mechanicsZone: (zone) => `Die Tage zählen nach deiner eigenen Uhr, in der Zeitzone ${zone}.`,
  mechanicsTurns: 'Langsame Planeten bleiben wochenlang vor und nach einem exakten Datum in der Nähe. Lies jeden Wendepunkt deshalb als eine Phase mit einem Höhepunkt.',

  // ── The language itself ──────────────────────────────────────────────
  locale: 'de',
  monthNames: MONTHS,
  monthShort: MONTHS_SHORT,
  monthInitials: MONTHS.map((month) => month.charAt(0)),
  dayName,
  weekdayName,
  dayList,
  list,
  shortDay: (date) => `${dayOf(date)}. ${MONTHS_SHORT[Number(date.slice(5, 7)) - 1]}`,
  cursorPattern: '{day}. {month}',
  decimal,
  signName: S,

  // ── The reading's own sentences ──────────────────────────────────────
  characterSentence,
  leadSentence,
  daysSentence,
  reflection,
  driverTitle: (lead) => `${P(lead.planet)} ${ASPECT_TITLE[lead.aspect] ?? lead.aspect} ${yourPoint(lead.point)}`,
  tierLabel: {
    open: 'Ein weit offenes Jahr',
    supportive: 'Ein Jahr mit Rückenwind',
    balanced: 'Ein ausgeglichenes Jahr',
    pressure: 'Ein Jahr mit stetigem Druck',
    'heavy-pressure': 'Ein Jahr mit starkem Druck',
  } as Record<ScoreTier['key'], string>,
  tierInline: {
    open: 'ein weit offenes Jahr',
    supportive: 'ein Jahr mit Rückenwind',
    balanced: 'ein ausgeglichenes Jahr',
    pressure: 'ein Jahr mit stetigem Druck',
    'heavy-pressure': 'ein Jahr mit starkem Druck',
  } as Record<ScoreTier['key'], string>,
  characterInline: { focus: 'ein Fokusmonat', balanced: 'ein ausgeglichener Monat', reset: 'ein Pausenmonat' } as Record<MonthCharacter, string>,
  confidence,
  confidenceNote: 'Die Deutungssicherheit zeigt, wie viele Geburtsangaben die Deutung genutzt hat: 40 % nur mit dem Sonnenzeichen, 55 % nur mit dem Geburtsdatum, 70 % mit Datum, Uhrzeit und Ort. Das ist nicht die Wahrscheinlichkeit, dass etwas eintritt. Ein Kontakt innerhalb von einem Grad bringt fünf Prozentpunkte dazu.',
  confidenceQuestion: 'Was bedeutet die Deutungssicherheit?',

  // ── The good day finder's sentences ──────────────────────────────────
  focusCaution: 'Ein gemischter Tag',
  goodDaysNote: 'Tage, gedeutet nach den traditionellen Regeln der Elektionsastrologie: der Mond, der Mond im Leerlauf, Rückläufigkeiten, Finsternisse und die Aspekte des Mondes an diesem Tag.',
  ...dayLanguage(DAYS),
  days: DAYS,
  minorRules: [
    ['neuen Bindungen des Herzens', 'neuen persönlichen Zusagen'],
    ['Bindungen des Herzens', 'Zusagen'],
    ['Herzensangelegenheiten', 'Privatangelegenheiten'],
    ['Liebesleben', 'Miteinander'],
    ['Verliebtheit', 'Verbundenheit'],
    ['romantischen', 'persönlichen'],
    ['romantischer', 'persönlicher'],
    ['romantisches', 'persönliches'],
    ['romantische', 'persönliche'],
    ['romantisch', 'persönlich'],
    ['Romantik', 'Spiel'],
    ['Romanze', 'Freundschaft'],
    ['verliebten', 'verbundenen'],
    ['verliebte', 'verbundene'],
    ['verliebt', 'verbunden'],
    ['Liebe', 'Zuneigung'],
    ['Intimität', 'Vertrauen'],
    ['Anziehungskraft', 'Wirkung'],
    ['Anziehung', 'Interesse'],
    ['sexuellen', 'privaten'],
    ['sexuelle', 'private'],
    ['sexuell', 'privat'],
    ['Chemie', 'Verbundenheit'],
  ],
  minorRulesAlsoEnglish: true,

  // ── The page around the almanac ──────────────────────────────────────
  chaptersTitle: 'Die zwölf Kapitel',
  methodTitle: 'Wie der Almanach entsteht',
  methodLede: 'Drei Berechnungen, die die Website bereits veröffentlicht, gelesen für ein einzelnes Horoskop. Jeder Monat beginnt mit einem schlichten Fazit, und die Planeten dahinter stehen einen Tipp weiter.',
  methodSteps: [
    {
      title: 'Das Tempo jedes Monats',
      text: 'Von 0 bis 10: wie viel vom Himmel deinem Horoskop in diesem Monat hilft und wie viel auf ihm lastet.',
      from: ['Aus ', { to: 'year-score', text: 'dem Jahreswert für die nächsten zwölf Monate' }],
    },
    {
      title: 'Deine Wendepunkte',
      text: 'Die Termine, an denen die langsameren Planeten des Jahres die Stellen in deinem eigenen Geburtshoroskop erreichen.',
      from: ['Aus ', { to: 'year-sky', text: '„Dein Himmel 2027“' }],
    },
    {
      title: 'Fokus- und Pausentage',
      text: 'Die Tage, die die Tradition für einen Anfang bevorzugt, und die Tage, die sie fürs Abschließen und Ausruhen freihält.',
      from: ['Aus ', { to: 'good-days', text: 'der Suche nach günstigen Tagen' }],
    },
  ],
  methodMoreTitle: 'Woher die Termine kommen',
  methodMore: [
    'Zeichenwechsel und die Stillstände rückläufiger Planeten am gemeinsamen Himmel tragen dieselben Zeiten, die auch die Ereignisseiten der Website nennen.',
    'Deine eigenen Termine, Werte und Tage werden auf diesem Gerät vom Rechenkern der Website berechnet, aus den Planetenpositionen deines Horoskops.',
    'Das Tempo eines Monats ergibt sich aus den langsamen Planeten, von Jupiter bis Pluto, wenn sie auf deine Sonne, deinen Mond, Merkur, Venus und Mars treffen; Fokus- und Pausentage ergeben sich aus Phase und Zeichen des Mondes, dem Mond im Leerlauf, Rückläufigkeiten, Finsternissen und den Kontakten des Mondes an diesem Tag, ergänzt um dein eigenes Horoskop.',
  ],
  faqTitle: 'Fragen und Antworten',
  moreTitle: 'Mehr zu 2027',
  moreLinks: {
    yearSky: 'Dein Himmel 2027: die großen Momente des Jahres für dein Horoskop',
    yearScore: 'Der Jahreswert für die nächsten zwölf Monate',
    goodDays: 'Die Suche nach günstigen Tagen',
    eclipses: 'Die Finsternisse im Jahr 2027',
    mercury: 'Merkur rückläufig im Jahr 2027',
    transits: 'Transite, Tag für Tag',
  },
  printTitle: 'Zodiacs.org Almanach 2027',
  printGiftTitle: 'Zodiacs.org Almanach 2027, Geschenkkarte',

  // ── The cover card's own buttons and notes ───────────────────────────
  shareCard: {
    note: 'Wird auf diesem Gerät erstellt. Die Karte zeigt weder Namen noch Geburtsdatum.',
    make: 'Karte erstellen',
    making: 'Wird erstellt…',
    share: 'Karte teilen',
    save: 'Speichern',
    copyLink: 'Link kopieren',
    preparing: 'Die Karte wird erstellt…',
    ready: 'Fertig. Teile die Karte oder speichere sie auf deinem Gerät.',
    failed: 'Die Karte konnte in diesem Browser nicht erstellt werden. Der Link unten funktioniert weiterhin.',
    shared: 'Geteilt.',
    saved: 'Auf deinem Gerät gespeichert.',
    notShared: 'Nicht geteilt.',
    linkShared: 'Link geteilt.',
    linkCopied: 'Link kopiert.',
    linkIs: (url) => `Der Link lautet ${url}`,
  },
};

export const ALMANAC_WORDS_DE = defineAlmanacWords(WORDS);
