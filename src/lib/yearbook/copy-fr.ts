/**
 * "Ton almanach 2027" : the French words of the 2027 almanac. Importing this
 * module registers them (defineAlmanacWords), so only the French page and
 * its island carry them. It fills the shape English sets (./copy.ts,
 * AlmanacWords) key for key; nothing here is a word-for-word rendering.
 *
 * Sign names, planet names, the reading confidence label and its note, the
 * forecast line and the line about a missing birth time are Your 2027 sky's
 * own French (src/lib/year-sky/copy-fr.ts), so the two pages and their
 * calendar files say the same thing the same way.
 *
 * House rules, as in ./copy.ts: plain, warm and dry; tu, as the rest of the
 * French site; a space before a colon, a semicolon, a question mark and a
 * per cent sign, as that file writes them; no em or en dashes; no health,
 * money, betting or guarantees; nothing about tokens or markets. No price,
 * payment or locked month: the checkout speaks English only (./edition.ts,
 * ALMANAC_OFFER_LOCALES).
 */
import '../year-sky/copy-fr';
import { yearSkyWords } from '../year-sky/copy';
import type { ScorePoint, SlowPlanet } from '../year-score/core';
import type { DriverTone } from '../year-score/reading';
import type { ScoreTier } from '../year-score/tier';
import { defineAlmanacWords, type AlmanacLead, type AlmanacWords, type MonthCharacter } from './copy';
import { dayLanguage, type DayAspect, type DayClock, type DayEclipse, type DayTemplates, type MoonCourse, type MoonWhen } from './day-words';

const Y = yearSkyWords('fr');
const P = (body: string) => Y.planet(body);
const S = (sign: string) => Y.signName(sign);

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const decimal = (value: string) => value.replace('.', ',');
const list = (items: readonly string[]) => Y.list([...items]);

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
/** The ribbon's axis and the plate's cursor: four letters at most, so twelve fit across a phone. */
const MONTHS_SHORT = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
/** Inside a line of text, an abbreviation takes its full stop: "10 janv.". */
const MONTHS_ABBREVIATED = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const NUMBERS = ['zéro', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze'];
/** "cinq" for 5; digits from 13 on. */
const number = (count: number) => NUMBERS[count] ?? String(count);

const monthIndex = (date: string) => Number(date.slice(5, 7)) - 1;
const monthOf = (date: string) => MONTHS[monthIndex(date)];
const dayOf = (date: string) => Number(date.slice(8, 10));
/** The first of a month is "1er". */
const ordinal = (day: number) => (day === 1 ? '1er' : String(day));

/** "12 janvier" for 2027-01-12, "1er janvier" for the first. */
const dayName = (date: string) => `${ordinal(dayOf(date))} ${monthOf(date)}`;
/** "Mardi 12 janvier". */
const weekdayName = (date: string) => `${cap(WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()])} ${dayName(date)}`;
/** "6, 12 et 25 janvier": days of one month, in order. */
function dayList(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  if (!sorted.length) return '';
  return `${list(sorted.map((date) => ordinal(dayOf(date))))} ${monthOf(sorted[0])}`;
}
/** "le 6 janvier", "les 6, 12 et 25 janvier". */
const daysPhrase = (dates: readonly string[]) => `${dates.length === 1 ? 'le' : 'les'} ${dayList(dates)}`;

/** A sign's article, for the places French gives it one: "le Lion", "la Vierge", "les Gémeaux". */
const SIGN_ARTICLE: Record<string, 'le' | 'la' | 'les'> = {
  aries: 'le',
  taurus: 'le',
  gemini: 'les',
  cancer: 'le',
  leo: 'le',
  virgo: 'la',
  libra: 'la',
  scorpio: 'le',
  sagittarius: 'le',
  capricorn: 'le',
  aquarius: 'le',
  pisces: 'les',
};
const OF_ARTICLE = { le: 'du', la: 'de la', les: 'des' } as const;
/** "du Capricorne", "de la Vierge", "des Gémeaux". */
const ofSign = (sign: string) => `${OF_ARTICLE[SIGN_ARTICLE[sign] ?? 'le']} ${S(sign)}`;
/** "le Lion est", "les Gémeaux sont". */
const signIs = (sign: string) => `${SIGN_ARTICLE[sign] ?? 'le'} ${S(sign)} ${SIGN_ARTICLE[sign] === 'les' ? 'sont' : 'est'}`;

/** The Moon and Venus are feminine in French: "ta Lune", "Vénus directe". */
const FEMININE = new Set(['Moon', 'Venus']);
const your = (point: string) => `${FEMININE.has(point) ? 'ta' : 'ton'} ${P(point)}`;

const POINT_WORDS: Record<ScorePoint, string> = {
  Sun: 'ton cap',
  Moon: 'ta vie à la maison et tes humeurs',
  Mercury: 'tes projets et tes conversations',
  Venus: 'tes liens proches et ce à quoi tu tiens',
  Mars: 'ton énergie et ton élan',
};

const LEAD_VERB: Record<DriverTone, Record<string, string>> = {
  support: { conjunction: 'rencontre', sextile: 'soutient', trine: 'soutient', square: 'rencontre', opposition: 'rencontre' },
  mixed: { conjunction: 'sollicite', sextile: 'sollicite', trine: 'sollicite', square: 'sollicite', opposition: 'sollicite' },
  pressure: { conjunction: 'pèse sur', sextile: 'pèse sur', trine: 'pèse sur', square: 'pèse sur', opposition: 'contrarie' },
};

const LEAD_PHRASE: Record<SlowPlanet, Record<DriverTone, string>> = {
  Jupiter: { support: 'de la place pour grandir, et une aide qui vient facilement', mixed: 'une croissance qui demande de la retenue', pressure: 'une croissance qui demande de la retenue' },
  Saturn: { support: 'un travail régulier qui tient', mixed: 'un travail régulier qui tient', pressure: 'une période qui récompense la patience et la persévérance' },
  Uranus: { support: 'des ouvertures pour les changements que tu choisis', mixed: 'du changement qui demande des projets souples', pressure: 'du changement qui te demande de garder des projets souples' },
  Neptune: { support: 'une période plus douce et plus imaginative', mixed: 'des détails à vérifier une seconde fois', pressure: 'des détails à vérifier une seconde fois avant de t’engager' },
  Pluto: { support: 'un changement régulier, en partant de la base', mixed: 'un changement profond qui prend son temps', pressure: 'un moment pour lâcher ce qui ne te convient plus' },
};

const REFLECTION: Record<ScorePoint | 'none', Record<DriverTone, string>> = {
  Sun: {
    support: 'Que signerais-tu de ton nom ce mois-ci si tu faisais confiance au moment\u202F?',
    mixed: 'Où un petit pas te servirait-il mieux qu’un grand\u202F?',
    pressure: 'Quel est l’engagement qui mérite ton effort régulier, et qu’est-ce qui peut attendre\u202F?',
  },
  Moon: {
    support: 'Qu’est-ce qui rend la maison facile à vivre en ce moment, et comment en garder davantage\u202F?',
    mixed: 'À quoi ressemble une bonne soirée à la maison ce mois-ci\u202F?',
    pressure: 'Où as-tu besoin de plus de repos, et qu’est-ce qui lui ferait de la place\u202F?',
  },
  Mercury: {
    support: 'Quelle conversation ou quel projet est prêt à avancer\u202F?',
    mixed: 'Quel projet a besoin d’une conversation de plus avant d’avancer\u202F?',
    pressure: 'Qu’est-ce qui mérite une seconde lecture avant d’être envoyé\u202F?',
  },
  Venus: {
    support: 'À qui ou à quoi veux-tu donner plus de ton temps\u202F?',
    mixed: 'Qu’est-ce qui te fait plaisir et que tu remets à plus tard\u202F?',
    pressure: 'À quoi tiens-tu assez pour le protéger quand le temps manque\u202F?',
  },
  Mars: {
    support: 'Où ton énergie fera-t-elle le plus de bien ce mois-ci\u202F?',
    mixed: 'Où un rythme régulier vaut-il mieux qu’un sprint\u202F?',
    pressure: 'Où peux-tu doser ton effort plutôt que forcer\u202F?',
  },
  none: {
    support: 'Quelle petite habitude rendrait ce mois plus stable\u202F?',
    mixed: 'Qu’est-ce qui mérite un début ce mois-ci, et qu’est-ce qui mérite une fin\u202F?',
    pressure: 'Que pourrais-tu poser ce mois-ci pour faire de la place\u202F?',
  },
};

const CHARACTER_TONE: Record<MonthCharacter, DriverTone> = { focus: 'support', balanced: 'mixed', reset: 'pressure' };

/** A contact's name, as Your 2027 sky names one in French: "Saturne au carré de ton Soleil". */
const ASPECT_TITLE: Record<string, string> = {
  conjunction: 'rejoint',
  sextile: 'en sextile à',
  square: 'au carré de',
  trine: 'en trigone à',
  opposition: 'en opposition à',
};

// ── The good day finder's sentences (./day-words.ts) ─────────────────────

/** What the Moon or a planet does to another body, as a verb. */
const ASPECT_VERB: Record<DayAspect, string> = {
  conjunction: 'rejoint',
  sextile: 'forme un sextile avec',
  square: 'forme un carré avec',
  trine: 'forme un trigone avec',
  opposition: 's’oppose à',
};
/** "rejoint le Soleil", "forme un trigone avec le Soleil", "s’oppose au Soleil", "s’oppose à Jupiter". */
function toBody(aspect: DayAspect, body: string): string {
  const verb = ASPECT_VERB[aspect];
  if (body === 'Sun') return verb.endsWith(' à') ? `${verb.slice(0, -2)} au Soleil` : `${verb} le Soleil`;
  if (body === 'Moon') return `${verb} la Lune`;
  return `${verb} ${P(body)}`;
}
/** "ton Soleil natal", "ta Lune natale". */
const yourNatal = (point: string) => `${your(point)} ${FEMININE.has(point) ? 'natale' : 'natal'}`;
/** "direct" as the planet takes it: "Mercure direct", "Vénus directe". */
const direct = (planet: string) => (FEMININE.has(planet) ? 'directe' : 'direct');

/** A clock's day, when it is not the day being read: "lundi 11 janvier à 22:05". */
const dated = (at: DayClock) => (at.day ? `${WEEKDAYS[at.day.weekday]} ${ordinal(at.day.date)} ${MONTHS[at.day.month]} à ${at.time}` : at.time);
/** "à 14:10", "le lundi 11 janvier à 22:05". */
const atHour = (at: DayClock) => (at.day ? `le ${dated(at)}` : `à ${at.time}`);
/** "de 09:00", "du lundi 11 janvier à 22:05". */
const fromHour = (at: DayClock) => (at.day ? `du ${dated(at)}` : `de ${at.time}`);
/** "à 14:10", "au lundi 11 janvier à 22:05". */
const toHour = (at: DayClock) => (at.day ? `au ${dated(at)}` : `à ${at.time}`);
/** "jusqu’à 14:10", "jusqu’au lundi 11 janvier à 22:05". */
const untilHour = (at: DayClock) => (at.day ? `jusqu’au ${dated(at)}` : `jusqu’à ${at.time}`);
/** "à partir de 12:18", "à partir du lundi 11 janvier à 22:05". */
const sinceHour = (at: DayClock) => (at.day ? `à partir du ${dated(at)}` : `à partir de ${at.time}`);
const course = (parts: MoonCourse) => parts.map((part) => `${S(part.sign)}${part.until ? ` ${untilHour(part.until)}` : ''}`).join(', puis en ');
/** When the Moon holds a sign: "de 06:00 à 18:00", "à partir de 12:18", "jusqu’à 14:10", or nothing. */
function when(moon: MoonWhen): string {
  if (moon.from && moon.until) return `${fromHour(moon.from)} ${toHour(moon.until)}`;
  if (moon.from) return sinceHour(moon.from);
  return moon.until ? untilHour(moon.until) : '';
}
const longDay = (date: string) => `${dayName(date)} ${date.slice(0, 4)}`;
/** "une éclipse solaire annulaire en Verseau". */
const eclipse = (found: DayEclipse) => `une ${lower(Y.eclipseTitle(found.type, found.kind))} en ${S(found.sign)}`;
const WHY_GOOD = 'un signe que la tradition lit comme audacieux et durable pour un début';
const WHY_POOR = 'un signe que la tradition déconseille pour un lancement';
const AROUND_ECLIPSE = 'la tradition tient les débuts importants à l’écart des jours qui l’entourent';
/** After "Mais": everything but a planet's name loses its capital. */
const afterBut = (text: string) => (/^(?:Mercure|Vénus|Mars|Jupiter|Saturne)(?!\p{L})/u.test(text) ? text : lower(text));

const DAYS: DayTemplates = {
  quietest: 'Aucun contact fort dans un sens ni dans l’autre\u202F; c’est le jour le plus calme de cette période.',
  supports: (clauses) => (clauses.length === 1 ? `${cap(clauses[0])}.` : `${cap(clauses[0])}, et ${clauses[1]}.`),
  but: (caution) => `Mais ${afterBut(caution)}`,
  waxing: (lit) => `une Lune croissante (éclairée à ${lit} %)`,
  moonIn: (parts) => `la Lune en ${course(parts)}`,
  direct: (planet) => `${P(planet)} ${direct(planet)}`,
  moonAspect: (aspect, body, at) => `la Lune ${toBody(aspect, body)} ${atHour(at)}`,
  inStep: (moon, sun) => {
    const held = moon ? [`en ${S(moon.sign)}`, when(moon)].filter(Boolean).join(' ') : '';
    return `la Lune${held ? ` ${held},` : ''} en accord avec ton Soleil en ${S(sun)}`;
  },
  natal: (planet, aspect, point) => `${P(planet)} ${ASPECT_VERB[aspect]} ${yourNatal(point)}`,
  dark: 'La Lune est sombre, autour de la nouvelle Lune\u202F: la tradition attend le premier croissant avant de commencer quelque chose.',
  waning: (lit) => `La Lune est décroissante (éclairée à ${lit} %)\u202F: la tradition la réserve à ce qui se termine plutôt qu’à ce qui commence.`,
  moonSigns: (parts, rated, tail) => {
    const why = (good: boolean) => (good ? WHY_GOOD : WHY_POOR);
    const words = tail ? `, ${why(rated[0].good)}` : `\u202F: ${rated.map((entry) => `${signIs(entry.sign)} ${why(entry.good)}`).join(', et ')}`;
    return `La Lune est en ${course(parts)}${words}.`;
  },
  eclipseToday: (found) => `${cap(eclipse(found))} a lieu aujourd’hui\u202F: la tradition tient les débuts importants à l’écart des éclipses.`,
  eclipseNear: (found, gap, away) => (away
    ? `${cap(eclipse(found))} a lieu ${gap === 1 ? 'demain' : `dans ${gap} jours`}\u202F: ${AROUND_ECLIPSE}.`
    : `${cap(eclipse(found))} a eu lieu ${gap === 1 ? 'hier' : `il y a ${gap} jours`}\u202F: ${AROUND_ECLIPSE}.`),
  station: (planet, turns) => `${P(planet)} s’immobilise aujourd’hui et ${turns === 'retrograde' ? 'devient rétrograde' : `redevient ${direct(planet)}`}\u202F: la tradition tient les débuts importants à l’écart d’un jour de station.`,
  retrograde: {
    Mercury: 'Mercure est rétrograde, ce que la tradition lit comme des retards et des hésitations dans les projets, les messages et les papiers.',
    Venus: 'Vénus est rétrograde, la mise en garde traditionnelle de l’astrologie contre les nouveaux engagements du cœur.',
    Mars: 'Mars est rétrograde, ce que la tradition lit comme un temps de retenue pour les gestes décisifs.',
  },
  voidMost: (from, to) => `La Lune est vide de course presque toute la journée (${fromHour(from)} ${toHour(to)}), quand la tradition dit que ce qui commence part à la dérive.`,
  voidPart: (from, to) => `La Lune est vide de course ${fromHour(from)} ${toHour(to)}\u202F; la tradition commencerait en dehors de ces heures.`,
  moonHard: (aspect, body, at) => `La Lune ${toBody(aspect, body)} ${atHour(at)}, un contact que la tradition lit comme une friction.`,
  outOfStep: (moon, sun) => {
    const span = when(moon);
    return `La Lune est en ${S(moon.sign)}${span ? ` ${span}` : ''}, au carré ou à l’opposé de ton Soleil en ${S(sun)} par signe\u202F: un jour que la tradition lit comme un peu en décalage avec toi.`;
  },
  natalPressure: (planet, aspect, point, exact) => `${P(planet)} ${ASPECT_VERB[aspect]} ${yourNatal(point)} aujourd’hui${exact ? ` (exact à ${exact})` : ''}, un contact que la tradition lit comme une pression dans ton propre thème.`,
  nothing: 'Rien de particulier ne plaide en sa faveur.',
  retrogradePeriod: (planet, from, before, to, after) => `${P(planet)} est rétrograde du ${longDay(from)}${before ? ' (déjà en cours avant cette période)' : ''} au ${longDay(to)}${after ? ' (encore en cours après cette période)' : ''}.`,
  eclipsePeriod: (found, date) => `${Y.eclipseTitle(found.type, found.kind)} en ${S(found.sign)} le ${longDay(date)}\u202F: la tradition garde ce jour, la veille et le lendemain libres de tout début.`,
  messages: {
    'no-time': 'Aucune heure de naissance n’a été donnée\u202F: la Lune natale est donc laissée de côté dans la lecture personnelle.',
    'sun-changed': 'Le Soleil a changé de signe le jour de la naissance\u202F: sans heure de naissance, la lecture personnelle laisse donc ton signe solaire de côté.',
    'untimed-dropped': 'Aucune heure de naissance n’a été donnée\u202F: les contacts de Vénus, Mars, Jupiter et Saturne ne sont donc comptés que les rares jours où une date de naissance suffit à les dater\u202F; la plupart, souvent tous, sont laissés de côté.',
    'none-clear': 'Aucun jour de cette période ne se lit comme clairement bon pour cela\u202F; voici les meilleurs qu’elle offre. Une période plus large peut contenir de meilleurs jours.',
    'all-avoid': 'Tous les jours de cette période tombent sur un jour que la tradition éviterait. Une période plus large peut contenir de meilleurs jours.',
    'others-avoid': 'Tous les autres jours de cette période tombent sur un jour que la tradition éviterait.',
    utc: 'Les jours et les heures sont en UTC, car aucun fuseau horaire n’a été donné.',
  },
  fallback: {
    focus: 'Un jour que la tradition lit comme dégagé pour un début.',
    reset: 'Un jour que la tradition garde libre de tout nouveau départ.',
  },
};

// ── The reading's own sentences ──────────────────────────────────────────

function characterSentence(month: string, character: MonthCharacter, quiet = false): string {
  if (quiet) return `${month} est calme du côté des planètes lentes\u202F: aucune ne touche ton Soleil, ta Lune, Mercure, Vénus ni Mars.`;
  if (character === 'focus') return `${month} penche en ta faveur\u202F: le climat des planètes lentes aide plus qu’il ne pèse.`;
  if (character === 'reset') return `${month} demande un rythme plus lent\u202F: le climat des planètes lentes pèse plus qu’il n’aide.`;
  return `${month} est un mois équilibré\u202F: les planètes lentes n’aident ni ne pèsent longtemps.`;
}

function leadSentence(lead: AlmanacLead | null): string {
  if (!lead) return '';
  const verb = LEAD_VERB[lead.tone][lead.aspect] ?? 'rencontre';
  return `${P(lead.planet)} ${verb} ${POINT_WORDS[lead.point]}\u202F: ${LEAD_PHRASE[lead.planet][lead.tone]}.`;
}

function daysSentence(focus: readonly string[], reset: readonly string[]): string {
  const clear = focus.length === 1
    ? `Ton jour le plus clair pour commencer quelque chose est ${daysPhrase(focus)}`
    : `Tes jours les plus clairs pour commencer quelque chose sont ${daysPhrase(focus)}`;
  if (focus.length && reset.length) return `${clear}\u202F; garde ${daysPhrase(reset)} pour relire et te reposer.`;
  if (focus.length) return `${clear}.`;
  if (reset.length) return `Garde ${daysPhrase(reset)} pour relire et te reposer.`;
  return '';
}

function reflection(lead: { point: ScorePoint; tone: DriverTone } | null, character: MonthCharacter): string {
  return lead ? REFLECTION[lead.point][lead.tone] : REFLECTION.none[CHARACTER_TONE[character]];
}

const FORECAST_FAQ = {
  q: 'Est-ce une prévision d’événements\u202F?',
  a: 'Non. Il lit l’année à la manière de l’astrologie, qui s’intéresse au bon moment\u202F: quels jours la tradition compte comme bons pour commencer quelque chose, et quelles semaines elle juge meilleures pour ralentir. Il n’annonce jamais un événement précis, et le concret passe d’abord.',
};

const WORDS: AlmanacWords = {
  pageTitle: 'Ton almanach 2027\u202F: ton calendrier personnel de l’année',
  pageDescription: 'Ton almanach 2027, à partir de ton thème astral\u202F: les jours porteurs, les tournants et les jours de pause de janvier, avec un fichier de calendrier et une édition à imprimer, calculés dans ton navigateur.',
  kicker: 'L’almanach 2027',
  heroTitle: 'Ton almanach 2027',
  heroLede: 'Un calendrier personnel pour janvier 2027\u202F: tes jours pour commencer quelque chose, tes jours pour te reposer et les tournants entre les deux. Il se lit dans ton thème astral et se calcule dans ton navigateur.',
  heroCta: 'Ouvre gratuitement ton janvier 2027',
  noscript: 'L’almanach se calcule dans la page et a besoin de JavaScript. Les douze chapitres ci-dessous fonctionnent sans.',

  // ── Whose year ───────────────────────────────────────────────────────
  chooserTitle: 'De qui ouvrons-nous l’année\u202F?',
  chooserSaved: 'Thème enregistré',
  savedLede: (name) => (name ? `Avec ton thème enregistré, ${name}.` : 'Choisis un de tes thèmes enregistrés.'),
  enterOther: 'Saisir d’autres données de naissance',
  useSaved: 'Utiliser un thème enregistré',
  enterLede: 'Il te faut une date et un lieu de naissance. Ajoute aussi l’heure de naissance si tu la connais.',
  enterButton: 'Saisir des données de naissance',
  open: 'Ouvrir janvier',
  openFull: 'Ouvrir mon 2027',
  working: 'Calcul de l’année…',
  cancel: 'Annuler',
  error: 'L’almanach n’a pas pu être calculé. Vérifie les données et réessaie.',
  savedRemoved: 'Ce thème enregistré a changé pendant la lecture de l’année. Réessaie.',
  saveHint: 'Enregistrer un thème te permet de revenir sans tout ressaisir.',
  saveChart: 'Enregistrer un thème',
  privacy: 'Ton almanach est calculé sur cet appareil. Tes données de naissance ne sont ni envoyées, ni conservées, ni mises dans un lien.',

  // ── The cover ────────────────────────────────────────────────────────
  coverTitle: 'Ton 2027',
  coverSigns: (signs) => [
    signs.sun ? `Soleil en ${S(signs.sun)}` : '',
    signs.moon ? `Lune en ${S(signs.moon)}` : '',
    signs.rising ? `Ascendant en ${S(signs.rising)}` : '',
  ].filter(Boolean).join(' · '),
  coverPlacements: { sun: 'Soleil', moon: 'Lune', rising: 'Ascendant' },
  coverEclipses: 'Éclipses',
  yearScoreLabel: 'Score de l’année',
  outOfTen: 'sur 10',
  coverTier: {
    open: 'Les planètes lentes aident ton thème pendant presque tout 2027. La tradition voit dans une telle année un bon moment pour commencer et pour construire.',
    supportive: 'En 2027, le climat des planètes lentes aide ton thème plus qu’il ne pèse sur lui. Une bonne année pour bâtir sur ce qui fonctionne déjà.',
    balanced: 'En 2027, le soutien et la pression arrivent à parts à peu près égales, chacun prenant le dessus certains mois.',
    pressure: 'En 2027, les planètes lentes demandent à ton thème plus qu’elles ne lui donnent. L’astrologie y lit une année de patience et de persévérance\u202F: un travail régulier, des projets simples et du repos pris au sérieux.',
    'heavy-pressure': 'En 2027, les planètes lentes pèsent fort sur ton thème. La tradition y lit une année exigeante\u202F: garde des engagements clairs et laisse le travail patient faire son œuvre.',
  } as Record<ScoreTier['key'], string>,
  yearScoreNote: 'Noté de 0 à 10\u202F; 5 correspond à une année ordinaire.',
  coverBasis: (confidence, timeKnown) => `Lu à partir des contacts des planètes lentes avec ton Soleil, ${timeKnown ? 'ta Lune, ' : ''}Mercure, Vénus et Mars tout au long de 2027. ${Y.confidence(confidence)}.`,
  unknownTime: Y.unknownTime,
  briefTitle: 'L’année en bref',
  allYearTitle: 'Toute l’année',
  paceTitle: 'Le rythme mois par mois',
  paceLede: 'Chaque mois de 0 à 10. Au-dessus de 6,5, le ciel aide plus qu’il ne pèse\u202F; en dessous de 3,5, il pèse plus qu’il n’aide.',
  paceLedeJanuary: 'Chaque mois de 0 à 10, 5 correspondant à un mois ordinaire, avec les éclipses et les rétrogradations de Mercure de 2027. La page de janvier est plus bas\u202F; choisis un autre mois pour voir les dates que tout le monde y partage.',
  ribbonLabel: 'Le rythme mois par mois de 2027, avec les éclipses de l’année et les rétrogradations de Mercure',
  ribbonMonths: 'Les mois de 2027',
  ribbonMonth: (name, score, character) => `${name}\u202F: rythme ${score} sur 10, ${character}`,
  ribbonShared: (name) => `${name}\u202F: les dates que tout le monde partage`,
  ribbonKey: {
    focus: 'Mois porteur',
    even: 'Mois équilibré',
    reset: 'Mois de pause',
    solar: 'Éclipse solaire',
    lunar: 'Éclipse lunaire',
    mercury: 'Mercure rétrograde',
  },
  season: (sign) => `Saison ${ofSign(sign)}`,
  dedicationToggle: 'Ajouter une dédicace à la couverture imprimée (facultatif)',
  dedicationLabel: 'Une ligne pour la couverture imprimée',
  dedicationHelp: 'Facultatif, pour un cadeau imprimé. Elle n’apparaît que sur la couverture.',
  dedicationPlaceholder: 'Pour Sam',
  januaryLabel: 'Édition de janvier',
  fullLabel: 'Édition complète',
  jumpLabel: 'Raccourcis',
  jumpCalendar: 'Ajouter au calendrier',
  jumpPrint: 'Imprimer / PDF',
  jumpShare: 'Partager la couverture',

  // ── Calendar and print ───────────────────────────────────────────────
  toolsTitle: 'Calendrier et impression',
  calendarButton: (full) => (full ? 'Ajouter 2027 à mon calendrier' : 'Ajouter janvier à mon calendrier'),
  printButton: 'Imprimer ou enregistrer en PDF',
  calendarNote: (filename) => `Le fichier s’appelle ${filename}. La plupart des applications de calendrier l’importent d’un double appui ou depuis leur menu d’importation. Les jours porteurs, les jours de pause et les tournants ont chacun un rappel la veille.`,
  calendarDone: 'Fichier de calendrier enregistré. Ouvre-le pour ajouter les événements à ton application de calendrier.',
  toolsWaiting: (full) => (full
    ? 'Le fichier de calendrier et l’édition à imprimer seront prêts une fois les jours de chaque mois calculés.'
    : 'Le fichier de calendrier et l’édition à imprimer seront prêts une fois les jours de janvier calculés.'),
  printNote: (full) => (full
    ? 'L’édition à imprimer est pensée pour du papier blanc\u202F: la couverture, puis chaque mois sur sa propre page.'
    : 'L’édition à imprimer est pensée pour du papier blanc\u202F: la couverture, puis janvier sur sa propre page, puis les dates que partage le reste de l’année.'),
  fileNote: 'Ni le fichier de calendrier ni l’édition à imprimer ne contiennent de date, d’heure ou de lieu de naissance, et la dédicace n’est imprimée que si tu en écris une.',

  // ── The cover card to share ──────────────────────────────────────────
  shareTitle: 'Partage la couverture de ton 2027',
  shareLede: 'Une carte avec ton score de 2027, l’emblème de ton ciel et tes signes, prête à publier ou à envoyer. Elle ne montre ni nom, ni dédicace, ni données de naissance.',
  shareText: (score, tier) => `Mon almanach 2027\u202F: ${score} sur 10, ${tier}`,
  shareImageKicker: 'Almanach 2027',
  shareImageTitle: 'Mon 2027',
  shareBasis: (confidence) => `Planètes lentes en 2027 · ${confidence}`,

  // ── A month ──────────────────────────────────────────────────────────
  monthTitle: (name) => `${name} 2027`,
  character: { focus: 'Un mois porteur', balanced: 'Un mois équilibré', reset: 'Un mois de pause' } as Record<MonthCharacter, string>,
  pace: (score) => `Rythme ${score} sur 10`,
  turnsTitle: 'Tournants',
  stripKey: { focus: 'Jour porteur', reset: 'Jour de pause', turn: 'Tournant' },
  turnsEmpty: 'Rien de grand ne touche ton thème ce mois-ci. Le ciel partagé compte toujours.',
  sharedTag: 'Ciel partagé',
  focusTitle: 'Jours porteurs',
  focusLede: 'Les jours les plus clairs pour commencer quelque chose ou le faire avancer, selon les règles traditionnelles du choix d’un jour.',
  focusEmpty: 'Aucun jour de ce mois ne se lit comme clairement bon pour un début\u202F; la tradition attendrait un meilleur moment.',
  resetTitle: 'Jours de pause',
  resetLede: 'Des jours que la tradition garde libres de tout nouveau départ. Bons pour relire, se reposer et terminer.',
  resetEmpty: 'Aucun jour de ce mois ne ressort comme un jour à garder libre.',
  daysPending: 'Calcul des jours de ce mois…',
  fillingMonth: (name, done) => `${name} en cours de calcul\u202F: ${done} mois prêts sur 12.`,
  daysFailed: 'Les jours porteurs et les jours de pause de ce mois n’ont pas pu être calculés. Le reste du mois tient toujours.',
  reflectionTitle: 'Une question pour le mois',
  mechanicsTitle: (name) => `Le ciel derrière ${lower(name)}`,
  underWay: Y.underWay,
  sharedTitle: (body, label) => `${P(body)}\u202F: ${label}`,
  runningHead: 'Ton almanach 2027',

  // ── The Meridian Plate ───────────────────────────────────────────────
  plateMonths: 'Les douze mois de 2027',
  plateRest: (eclipses, loops) => `Le ciel de 2027\u202F: ${eclipses === 1 ? 'une éclipse' : `${number(eclipses)} éclipses`} et ${loops === 1 ? 'une rétrogradation' : `${number(loops)} rétrogradations`} de Mercure. Choisis un mois pour voir ses dates.`,

  // ── The example January in the hero ──────────────────────────────────
  specimenChip: 'Un exemple',
  specimenLabel: 'Un exemple de janvier 2027, tiré de l’almanach',
  specimenFocus: 'Bons pour un nouveau départ.',
  specimenReset: 'Bons pour se reposer et faire le point.',
  specimenTurn: 'Tournant',
  specimenBasis: (signs, confidence) => `${signs}. ${Y.confidence(confidence)}.`,

  // ── The rest of the year ─────────────────────────────────────────────
  appendixTitle: 'Le reste de 2027',
  appendixLede: 'Les dates que tout le monde partage de février à décembre, à ton heure locale.',
  chaptersLede: 'Les dates que tout le monde partage en 2027, mois par mois et par jour UTC. Dans ton almanach, elles passent à ton heure locale.',
  chapterJanuary: 'Dans ton almanach, janvier contient aussi ton rythme, tes jours porteurs et tes jours de pause, les tournants qui touchent ton thème et une question pour le mois.',
  chapterOpen: 'Ouvre ton janvier',
  chapterQuiet: 'Un mois calme dans le ciel partagé.',

  // ── The page's questions ─────────────────────────────────────────────
  faq: [
    {
      q: 'Que contient ton janvier 2027\u202F?',
      a: 'Ton janvier en entier\u202F: le rythme du mois, les tournants qui touchent ton thème, trois jours porteurs, les jours de pause, une question pour le mois, un fichier de calendrier et une édition à imprimer.',
    },
    {
      q: 'Mes données de naissance quittent-elles cet appareil\u202F?',
      a: 'Non. Ton almanach est calculé sur cet appareil, à partir d’un thème enregistré dans ce navigateur ou des données que tu saisis. Tes données de naissance ne sont ni envoyées, ni conservées, ni mises dans un lien.',
    },
    { q: 'Et si je ne connais pas mon heure de naissance\u202F?', a: `Laisse l’heure vide\u202F: une date et un lieu de naissance suffisent. ${Y.unknownTime}` },
    {
      q: 'Puis-je l’imprimer ou l’ajouter à mon calendrier\u202F?',
      a: 'Oui. Imprime-le ou enregistre-le en PDF depuis ton navigateur. La mise en page est pensée pour du papier blanc\u202F: la couverture, puis janvier sur sa propre page, puis les dates que partage le reste de l’année. Le fichier de calendrier met dans ton application de calendrier le rythme de janvier, ses jours porteurs, ses jours de pause et ses tournants. Aucun des deux ne contient de date, d’heure ou de lieu de naissance.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Ton janvier 2027',
    text: 'lit ton janvier 2027 avec ce score et y ajoute les tournants qui touchent ton thème, tes jours porteurs et tes jours de pause, un fichier de calendrier et une édition à imprimer, calculés dans ton navigateur.',
  },

  // ── The calendar file ────────────────────────────────────────────────
  calendarName: 'Zodiacs.org · Mon almanach 2027',
  monthEvent: (name, score) => `${name}\u202F: rythme ${score} sur 10`,
  focusEvent: 'Jour porteur',
  resetEvent: 'Jour de pause',
  calendarForecast: Y.calendarForecast,
  calendarMore: (url) => `Plus\u202F: ${url}`,

  // ── The sky behind the month ─────────────────────────────────────────
  mechanicsPace: (score, support, pressure) => `Rythme ${score} sur 10, d’après les contacts quotidiens des planètes lentes avec ton Soleil, ta Lune, Mercure, Vénus et Mars\u202F: soutien moyen ${decimal(support)}, pression moyenne ${decimal(pressure)}. Un mois ordinaire tourne autour de 5.`,
  mechanicsLead: (title, span) => (span
    ? `Contact le plus fort\u202F: ${title}, en orbe du ${span.from} au ${span.to}, au plus près le ${span.peak}.`
    : `Contact le plus fort\u202F: ${title}.`),
  mechanicsNoLead: 'Aucune planète lente n’entre en orbe avec ton Soleil, ta Lune, Mercure, Vénus ou Mars ce mois-ci.',
  mechanicsPersonal: 'Ton thème ajoute le signe de la Lune comparé à ton signe solaire, et les contacts exacts de Vénus, Mars, Jupiter et Saturne avec ton Soleil et ta Vénus, et avec ta Lune quand l’heure de naissance est connue.',
  mechanicsZone: (zone) => `Les jours sont comptés à ton heure locale, dans le fuseau horaire ${zone}.`,
  mechanicsTurns: 'Les planètes lentes restent proches pendant des semaines avant et après une date exacte\u202F: lis chaque tournant comme une saison avec un sommet.',

  // ── The language itself ──────────────────────────────────────────────
  locale: 'fr',
  monthNames: MONTHS.map(cap),
  monthShort: MONTHS_SHORT,
  monthInitials: MONTHS.map((month) => month.charAt(0).toUpperCase()),
  dayName,
  weekdayName,
  dayList,
  list,
  shortDay: (date) => `${ordinal(dayOf(date))} ${MONTHS_ABBREVIATED[monthIndex(date)]}`,
  cursorPattern: '{day} {month}',
  decimal,
  signName: S,

  // ── The reading's own sentences ──────────────────────────────────────
  characterSentence,
  leadSentence,
  daysSentence,
  reflection,
  driverTitle: (lead) => `${P(lead.planet)} ${ASPECT_TITLE[lead.aspect] ?? lead.aspect} ${your(lead.point)}`,
  tierLabel: {
    open: 'Une année grande ouverte',
    supportive: 'Une année favorable',
    balanced: 'Une année équilibrée',
    pressure: 'Une année de pression constante',
    'heavy-pressure': 'Une année de forte pression',
  } as Record<ScoreTier['key'], string>,
  tierInline: {
    open: 'une année grande ouverte',
    supportive: 'une année favorable',
    balanced: 'une année équilibrée',
    pressure: 'une année de pression constante',
    'heavy-pressure': 'une année de forte pression',
  } as Record<ScoreTier['key'], string>,
  characterInline: { focus: 'un mois porteur', balanced: 'un mois équilibré', reset: 'un mois de pause' } as Record<MonthCharacter, string>,
  confidence: (value) => Y.confidence(value),
  confidenceNote: Y.confidenceNote,
  confidenceQuestion: 'Que veut dire la confiance de lecture\u202F?',

  // ── The good day finder's sentences ──────────────────────────────────
  focusCaution: 'Un jour mitigé',
  goodDaysNote: 'Jours lus selon les règles traditionnelles de l’astrologie électionnelle\u202F: la Lune, la Lune vide de course, les rétrogradations, les éclipses et les aspects de la Lune ce jour-là.',
  ...dayLanguage(DAYS),
  days: DAYS,
  minorRules: [
    ['le jeu, l’amour et la création', 'le jeu et la création'],
    ['l’intimité, la confiance et ce que tu partages', 'la confiance et ce que tu partages'],
    ['le couple et les liens en tête à tête', 'les liens en tête à tête'],
    ['le couple et l’équité', 'les liens et l’équité'],
    ['façon d’aimer', 'façon de prendre soin des autres'],
    ['engagements du cœur', 'engagements personnels'],
    ['romantiques', 'proches'],
    ['romantique', 'proche'],
    ['amoureuses', 'proches'],
    ['amoureuse', 'proche'],
    ['amoureux', 'proche'],
    ['romance', 'complicité'],
    ['attirance', 'affinité'],
    ['séduction', 'sympathie'],
    ['intimité', 'entente'],
    ['alchimie', 'affinité'],
    ['sexuelles', 'privées'],
    ['sexuelle', 'privée'],
    ['sexuels', 'privés'],
    ['sexuel', 'privé'],
    ['amour', 'affection'],
  ],
  minorRulesAlsoEnglish: false,

  // ── The page around the almanac ──────────────────────────────────────
  chaptersTitle: 'Les douze chapitres',
  methodTitle: 'Comment l’almanach est fait',
  methodLede: 'Trois calculs que le site publie déjà, lus pour un seul thème. Chaque mois s’ouvre sur une conclusion simple, et les planètes qui sont derrière se trouvent un appui plus loin.',
  methodSteps: [
    {
      title: 'Le rythme de chaque mois',
      text: 'De 0 à 10, la part du ciel qui aide ton thème ce mois-là et celle qui pèse sur lui.',
      from: ['D’après ', { to: 'year-score', text: 'le Score de l’année' }],
    },
    {
      title: 'Tes tournants',
      text: 'Les dates où les planètes les plus lentes de l’année atteignent les points de ton propre thème astral.',
      from: ['D’après ', { to: 'year-sky', text: 'Ton ciel de 2027' }],
    },
    {
      title: 'Jours porteurs et jours de pause',
      text: 'Les jours que la tradition favorise pour commencer, et ceux qu’elle garde pour terminer et se reposer.',
      from: ['D’après ', { to: 'good-days', text: 'l’outil Bons jours' }],
    },
  ],
  methodMoreTitle: 'D’où viennent les dates',
  methodMore: [
    'Les changements de signe et les stations rétrogrades du ciel partagé portent les mêmes heures que les pages d’événements du site.',
    'Tes propres dates, scores et jours sont calculés sur cet appareil par le moteur de thèmes du site, à partir des positions planétaires de ton thème.',
    'Le rythme d’un mois vient des planètes lentes, de Jupiter à Pluton, quand elles rencontrent ton Soleil, ta Lune, Mercure, Vénus et Mars\u202F; les jours porteurs et les jours de pause viennent de la phase et du signe de la Lune, de la Lune vide de course, des rétrogradations, des éclipses et des contacts de la Lune ce jour-là, auxquels s’ajoute ton propre thème.',
  ],
  faqTitle: 'Questions et réponses',
  moreTitle: 'Plus sur 2027',
  moreLinks: {
    yearSky: 'Ton ciel de 2027\u202F: les grands moments de l’année pour ton thème',
    yearScore: 'Le Score de l’année pour les douze prochains mois',
    goodDays: 'L’outil Bons jours',
    eclipses: 'Les éclipses de 2027',
    mercury: 'Mercure rétrograde en 2027',
    transits: 'Les transits, jour après jour',
  },
  printTitle: 'Zodiacs.org Almanach 2027',
  printGiftTitle: 'Zodiacs.org Almanach 2027, carte cadeau',

  // ── The cover card's own buttons and notes ───────────────────────────
  shareCard: {
    note: 'Créée sur cet appareil. Elle ne montre ni nom ni date de naissance.',
    make: 'Créer la carte',
    making: 'Création…',
    share: 'Partager la carte',
    save: 'Enregistrer',
    copyLink: 'Copier le lien',
    preparing: 'Création de la carte…',
    ready: 'Prête. Partage-la ou enregistre-la sur ton appareil.',
    failed: 'La carte n’a pas pu être créée dans ce navigateur. Le lien ci-dessous fonctionne toujours.',
    shared: 'Partagée.',
    saved: 'Enregistrée sur ton appareil.',
    notShared: 'Non partagée.',
    linkShared: 'Lien partagé.',
    linkCopied: 'Lien copié.',
    linkIs: (url) => `Le lien est ${url}`,
  },
};

export const ALMANAC_WORDS_FR = defineAlmanacWords(WORDS);
