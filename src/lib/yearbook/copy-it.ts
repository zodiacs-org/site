/**
 * "Il tuo almanacco del 2027": the Italian words of the 2027 almanac.
 * Importing this module registers them (defineAlmanacWords), so only the
 * Italian page and its island carry them. It fills the shape English sets
 * (./copy.ts, AlmanacWords) key for key; nothing here is a word-for-word
 * rendering.
 *
 * Sign names, planet names, the reading confidence label and its note, the
 * forecast line and the line about a missing birth time are Your 2027 sky's
 * own Italian (src/lib/year-sky/copy-it.ts), so the two pages and their
 * calendar files say the same thing the same way.
 *
 * House rules, as in ./copy.ts: plain, warm and dry; tu, as the rest of the
 * Italian site; no em or en dashes; no health, money, betting or guarantees;
 * nothing about tokens or markets. No price, payment or locked month: the
 * checkout speaks English only (./edition.ts, ALMANAC_OFFER_LOCALES).
 */
import '../year-sky/copy-it';
import { yearSkyWords } from '../year-sky/copy';
import type { ScorePoint, SlowPlanet } from '../year-score/core';
import type { DriverTone } from '../year-score/reading';
import type { ScoreTier } from '../year-score/tier';
import { defineAlmanacWords, type AlmanacLead, type AlmanacWords, type MonthCharacter } from './copy';
import { dayLanguage, type DayAspect, type DayClock, type DayEclipse, type DayTemplates, type MoonCourse, type MoonWhen } from './day-words';

const Y = yearSkyWords('it');
const P = (body: string) => Y.planet(body);
const S = (sign: string) => Y.signName(sign);

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const decimal = (value: string) => value.replace('.', ',');
const list = (items: readonly string[]) => Y.list([...items]);

const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const MONTHS_SHORT = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const WEEKDAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const NUMBERS = ['zero', 'un', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici'];
/** "cinque" for 5; "una" for one of a feminine noun; digits from 13 on. */
const number = (count: number, feminine = false) => (count === 1 && feminine ? 'una' : NUMBERS[count] ?? String(count));

const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];
const dayOf = (date: string) => Number(date.slice(8, 10));
/** "12", and "1º" for the first, as Your 2027 sky writes it. */
const dayText = (day: number) => (day === 1 ? '1º' : String(day));

/** "12 gennaio" for 2027-01-12. */
const dayName = (date: string) => `${dayText(dayOf(date))} ${monthOf(date)}`;
/** "Martedì 12 gennaio". */
const weekdayName = (date: string) => `${cap(WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()])} ${dayName(date)}`;
/** "6, 12 e 25 gennaio": days of one month, in order. */
function dayList(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  if (!sorted.length) return '';
  return `${list(sorted.map((date) => dayText(dayOf(date))))} ${monthOf(sorted[0])}`;
}
/** The article before a day: "il 6", "l’8", "l’11", "il 1º". */
const elides = (day: string) => /^(?:8|11)(?!\d)/u.test(day);
const il = (day: string) => (elides(day) ? `l’${day}` : `il ${day}`);
const al = (day: string) => (elides(day) ? `all’${day}` : `al ${day}`);
const dal = (day: string) => (elides(day) ? `dall’${day}` : `dal ${day}`);
/** "il 6 gennaio", "il 6, l’8 e il 25 gennaio". */
function daysPhrase(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  return `${list(sorted.map((date) => il(dayText(dayOf(date)))))} ${monthOf(sorted[0])}`;
}

/** What each point stands for, with the article each verb needs. */
const POINT_WORDS: Record<ScorePoint, { the: string; to: string; on: string }> = {
  Sun: { the: 'il tuo senso della direzione', to: 'al tuo senso della direzione', on: 'sul tuo senso della direzione' },
  Moon: { the: 'la tua vita in casa e il tuo umore', to: 'alla tua vita in casa e al tuo umore', on: 'sulla tua vita in casa e sul tuo umore' },
  Mercury: { the: 'i tuoi piani e le tue conversazioni', to: 'ai tuoi piani e alle tue conversazioni', on: 'sui tuoi piani e sulle tue conversazioni' },
  Venus: { the: 'i tuoi affetti e ciò a cui tieni', to: 'ai tuoi affetti e a ciò a cui tieni', on: 'sui tuoi affetti e su ciò a cui tieni' },
  Mars: { the: 'la tua energia e la tua spinta', to: 'alla tua energia e alla tua spinta', on: 'sulla tua energia e sulla tua spinta' },
};

type LeadVerb = { verb: string; form: 'the' | 'to' | 'on' };
const MEETS: LeadVerb = { verb: 'incontra', form: 'the' };
const SUPPORTS: LeadVerb = { verb: 'sostiene', form: 'the' };
const STRETCHES: LeadVerb = { verb: 'chiede di più', form: 'to' };
const PRESSES: LeadVerb = { verb: 'preme', form: 'on' };
const PULLS: LeadVerb = { verb: 'tira in senso opposto', form: 'to' };
const LEAD_VERB: Record<DriverTone, Record<string, LeadVerb>> = {
  support: { conjunction: MEETS, sextile: SUPPORTS, trine: SUPPORTS, square: MEETS, opposition: MEETS },
  mixed: { conjunction: STRETCHES, sextile: STRETCHES, trine: STRETCHES, square: STRETCHES, opposition: STRETCHES },
  pressure: { conjunction: PRESSES, sextile: PRESSES, trine: PRESSES, square: PRESSES, opposition: PULLS },
};

const LEAD_PHRASE: Record<SlowPlanet, Record<DriverTone, string>> = {
  Jupiter: { support: 'spazio per crescere, e un aiuto che arriva con facilità', mixed: 'una crescita che chiede misura', pressure: 'una crescita che chiede misura' },
  Saturn: { support: 'un lavoro costante che regge', mixed: 'un lavoro costante che regge', pressure: 'un tratto che premia la pazienza e la costanza' },
  Uranus: { support: 'porte aperte ai cambiamenti che scegli tu', mixed: 'un cambiamento che vuole piani flessibili', pressure: 'un cambiamento che ti chiede di tenere i piani flessibili' },
  Neptune: { support: 'un tratto più morbido e fantasioso', mixed: 'dettagli che vogliono un secondo controllo', pressure: 'dettagli che vogliono un secondo controllo prima di impegnarti' },
  Pluto: { support: 'un cambiamento costante, dalle fondamenta', mixed: 'un cambiamento profondo che si prende il suo tempo', pressure: 'un momento per lasciare andare ciò che non ti corrisponde più' },
};

const REFLECTION: Record<ScorePoint | 'none', Record<DriverTone, string>> = {
  Sun: {
    support: 'Su che cosa metteresti la firma questo mese, se ti fidassi del momento?',
    mixed: 'Dove un passo piccolo ti servirebbe più di uno grande?',
    pressure: 'Quale impegno, uno solo, merita il tuo sforzo costante, e che cosa può aspettare?',
  },
  Moon: {
    support: 'Che cosa rende leggera la vita in casa in questo periodo, e come puoi tenerne di più?',
    mixed: 'Com’è una bella serata in casa, questo mese?',
    pressure: 'Dove ti serve più riposo, e che cosa gli farebbe spazio?',
  },
  Mercury: {
    support: 'Quale conversazione o quale piano è pronto a partire?',
    mixed: 'Quale piano ha bisogno di un’altra conversazione prima di partire?',
    pressure: 'Che cosa merita una seconda lettura prima di inviarlo?',
  },
  Venus: {
    support: 'A chi o a che cosa vuoi dedicare più tempo?',
    mixed: 'Che cosa ti piace e stai rimandando da un po’?',
    pressure: 'A che cosa tieni abbastanza da proteggerlo quando il tempo è poco?',
  },
  Mars: {
    support: 'Dove farà più bene la tua energia questo mese?',
    mixed: 'Dove un passo costante vale più di uno scatto?',
    pressure: 'Dove puoi dosare lo sforzo invece di spingere?',
  },
  none: {
    support: 'Quale piccola abitudine darebbe stabilità a questo mese?',
    mixed: 'Che cosa merita un inizio questo mese, e che cosa una conclusione?',
    pressure: 'Che cosa potresti posare questo mese per fare spazio?',
  },
};

const CHARACTER_TONE: Record<MonthCharacter, DriverTone> = { focus: 'support', balanced: 'mixed', reset: 'pressure' };

/** Points that are feminine in Italian. */
const FEMININE = new Set(['Moon', 'Venus']);
const your = (point: string) => `${FEMININE.has(point) ? 'la tua' : 'il tuo'} ${P(point)}`;
const toYour = (point: string) => `${FEMININE.has(point) ? 'alla tua' : 'al tuo'} ${P(point)}`;
const withYour = (point: string) => `${FEMININE.has(point) ? 'con la tua' : 'con il tuo'} ${P(point)}`;

/** A contact's name, as Your 2027 sky names one in Italian: "Saturno in quadratura al tuo Sole". */
const ASPECT_TITLE: Record<string, (point: string) => string> = {
  conjunction: (point) => `incontra ${your(point)}`,
  sextile: (point) => `in sestile ${toYour(point)}`,
  square: (point) => `in quadratura ${toYour(point)}`,
  trine: (point) => `in trigono ${toYour(point)}`,
  opposition: (point) => `in opposizione ${toYour(point)}`,
};

/** "il Capricorno" after "di": the season each sign names. */
const OF_SIGN: Record<string, string> = {
  aries: 'dell’Ariete',
  taurus: 'del Toro',
  gemini: 'dei Gemelli',
  cancer: 'del Cancro',
  leo: 'del Leone',
  virgo: 'della Vergine',
  libra: 'della Bilancia',
  scorpio: 'dello Scorpione',
  sagittarius: 'del Sagittario',
  capricorn: 'del Capricorno',
  aquarius: 'dell’Acquario',
  pisces: 'dei Pesci',
};

// ── The good day finder's sentences (./day-words.ts) ─────────────────────

/** What the Moon or a planet does to another body: the verb, and the preposition it takes. */
const ASPECT_VERB: Record<DayAspect, { verb: string; prep: 'a' | 'con' }> = {
  conjunction: { verb: 'si unisce', prep: 'a' },
  sextile: { verb: 'forma un sestile', prep: 'con' },
  square: { verb: 'forma una quadratura', prep: 'con' },
  trine: { verb: 'forma un trigono', prep: 'con' },
  opposition: { verb: 'si oppone', prep: 'a' },
};
/** "si unisce al Sole", "forma un trigono con il Sole", "si oppone a Giove". */
const toBody = (aspect: DayAspect, body: string) => {
  const { verb, prep } = ASPECT_VERB[aspect];
  if (body === 'Sun') return `${verb} ${prep === 'a' ? 'al' : 'con il'} Sole`;
  if (body === 'Moon') return `${verb} ${prep === 'a' ? 'alla' : 'con la'} Luna`;
  return `${verb} ${prep} ${P(body)}`;
};
/** "si unisce al tuo Sole natale", "forma un trigono con la tua Venere natale". */
const toNatal = (aspect: DayAspect, point: string) => {
  const { verb, prep } = ASPECT_VERB[aspect];
  return `${verb} ${prep === 'a' ? toYour(point) : withYour(point)} natale`;
};
/** "lunedì 11 gennaio alle 22:05": a time on a day of its own. */
const named = (at: DayClock) => (at.day ? `${WEEKDAYS[at.day.weekday]} ${dayText(at.day.date)} ${MONTHS[at.day.month]} alle ${at.time}` : '');
/** "alle 14:10", "lunedì 11 gennaio alle 22:05". */
const atHour = (at: DayClock) => (at.day ? named(at) : `alle ${at.time}`);
/** "fino alle 14:10", "fino a lunedì 11 gennaio alle 22:05". */
const untilHour = (at: DayClock) => (at.day ? `fino a ${named(at)}` : `fino alle ${at.time}`);
/** "dalle 12:18", "da lunedì 11 gennaio alle 22:05". */
const fromHour = (at: DayClock) => (at.day ? `da ${named(at)}` : `dalle ${at.time}`);
/** "dalle 09:00 alle 14:10", "dalle 20:00 fino a lunedì 11 gennaio alle 04:10", "da domenica 7 marzo alle 23:29 fino alle 23:02". */
const span = (from: DayClock, to: DayClock) => `${fromHour(from)} ${from.day || to.day ? untilHour(to) : `alle ${to.time}`}`;
const course = (parts: MoonCourse) => parts.map((part) => `${S(part.sign)}${part.until ? ` ${untilHour(part.until)}` : ''}`).join(', poi in ');
const when = (moon: MoonWhen) => (moon.from && moon.until
  ? span(moon.from, moon.until)
  : [moon.from ? fromHour(moon.from) : '', moon.until ? untilHour(moon.until) : ''].filter(Boolean).join(' '));
const longDay = (date: string) => `${dayName(date)} ${date.slice(0, 4)}`;
/** "al 63%", "all’8%", "all’80%": how much of the Moon is lit. */
const lit = (percent: number) => (percent === 0
  ? 'allo 0%'
  : percent === 1 || percent === 8 || percent === 11 || (percent >= 80 && percent <= 89) ? `all’${percent}%` : `al ${percent}%`);
/** "un’eclissi solare anulare in Acquario". */
const eclipse = (found: DayEclipse) => `un’${lower(Y.eclipseTitle(found.type, found.kind))} in ${S(found.sign)}`;
const retrograde = (planet: string) => (FEMININE.has(planet) ? 'retrograda' : 'retrogrado');
const WHY_GOOD = 'un segno che la tradizione legge come audace e duraturo per un inizio';
const WHY_POOR = 'un segno che la tradizione sconsiglia per cominciare qualcosa';
/** After "Ma": everything but a planet's name loses its capital. */
const afterBut = (text: string) => (/^(?:Mercurio|Venere|Marte|Giove|Saturno)(?!\p{L})/u.test(text) ? text : lower(text));

const DAYS: DayTemplates = {
  quietest: 'Nessun contatto forte in un senso o nell’altro; è il giorno più tranquillo di questo periodo.',
  supports: (clauses) => (clauses.length === 1 ? `${cap(clauses[0])}.` : `${cap(clauses[0])} e ${clauses[1]}.`),
  but: (caution) => `Ma ${afterBut(caution)}`,
  waxing: (percent) => `una Luna crescente (illuminata ${lit(percent)})`,
  moonIn: (parts) => `la Luna in ${course(parts)}`,
  direct: (planet) => `${P(planet)} in moto diretto`,
  moonAspect: (aspect, body, at) => `la Luna ${toBody(aspect, body)} ${atHour(at)}`,
  inStep: (moon, sun) => `la Luna${moon ? ` in ${[S(moon.sign), when(moon)].filter(Boolean).join(' ')},` : ''} in sintonia con il tuo Sole in ${S(sun)}`,
  natal: (planet, aspect, point) => `${P(planet)} ${toNatal(aspect, point)}`,
  dark: 'La Luna è buia, a ridosso della Luna nuova: la tradizione aspetta la prima falce prima di cominciare qualcosa.',
  waning: (percent) => `La Luna è calante (illuminata ${lit(percent)}): la tradizione la riserva alle conclusioni, non agli inizi.`,
  moonSigns: (parts, rated, tail) => {
    const why = (good: boolean) => (good ? WHY_GOOD : WHY_POOR);
    const words = tail ? `, ${why(rated[0].good)}` : `: ${rated.map((entry) => `${S(entry.sign)} è ${why(entry.good)}`).join(', e ')}`;
    return `La Luna è in ${course(parts)}${words}.`;
  },
  eclipseToday: (found) => `Oggi c’è ${eclipse(found)}: la tradizione tiene gli inizi importanti lontani dalle eclissi.`,
  eclipseNear: (found, gap, away) => (away
    ? `${gap === 1 ? 'Manca 1 giorno' : `Mancano ${gap} giorni`} a ${eclipse(found)}: la tradizione tiene gli inizi importanti lontani dai giorni che la circondano.`
    : `C’è stata ${eclipse(found)} ${gap === 1 ? '1 giorno' : `${gap} giorni`} fa: la tradizione tiene gli inizi importanti lontani dai giorni che la circondano.`),
  station: (planet, turns) => `${P(planet)} oggi si ferma e ${turns === 'retrograde' ? 'inizia il moto retrogrado' : 'torna al moto diretto'}: la tradizione tiene gli inizi importanti lontani da un giorno di stazione.`,
  retrograde: {
    Mercury: 'Mercurio è retrogrado, cosa che la tradizione legge come ritardi e ripensamenti in piani, messaggi e documenti.',
    Venus: 'Venere è retrograda, la cautela tradizionale dell’astrologia verso i nuovi impegni del cuore.',
    Mars: 'Marte è retrogrado, cosa che la tradizione legge come un tempo per trattenersi nelle mosse decisive.',
  },
  voidMost: (from, to) => `La Luna è vuota di corso per quasi tutto il giorno (${span(from, to)}), quando secondo la tradizione ciò che comincia va alla deriva.`,
  voidPart: (from, to) => `La Luna è vuota di corso ${span(from, to)}; la tradizione comincerebbe fuori da queste ore.`,
  moonHard: (aspect, body, at) => `La Luna ${toBody(aspect, body)} ${atHour(at)}, un contatto che la tradizione legge come attrito.`,
  outOfStep: (moon, sun) => {
    const hours = when(moon);
    return `La Luna è in ${S(moon.sign)}${hours ? ` ${hours}` : ''}, in quadratura o in opposizione al tuo Sole in ${S(sun)} per segno: un giorno che la tradizione legge come un po’ fuori sintonia con te.`;
  },
  natalPressure: (planet, aspect, point, exact) => `${P(planet)} oggi ${toNatal(aspect, point)}${exact ? ` (esatto alle ${exact})` : ''}, un contatto che la tradizione legge come pressione nel tuo stesso tema.`,
  nothing: 'Niente in particolare parla a suo favore.',
  retrogradePeriod: (planet, from, before, to, after) => `${P(planet)} è ${retrograde(planet)} ${dal(longDay(from))}${before ? ' (era cominciato prima di questo periodo)' : ''} ${al(longDay(to))}${after ? ' (continua dopo questo periodo)' : ''}.`,
  eclipsePeriod: (found, date) => `${Y.eclipseTitle(found.type, found.kind)} in ${S(found.sign)} ${il(longDay(date))}: la tradizione tiene liberi da nuovi inizi il giorno stesso, quello prima e quello dopo.`,
  messages: {
    'no-time': 'Non è stata indicata un’ora di nascita, quindi la Luna natale resta fuori dalla lettura personale.',
    'sun-changed': 'Il Sole ha cambiato segno nel giorno della nascita, quindi senza ora di nascita la lettura personale lascia fuori il tuo segno solare.',
    'untimed-dropped': 'Non è stata indicata un’ora di nascita, quindi i contatti di Venere, Marte, Giove e Saturno si contano solo nei rari giorni in cui la sola data di nascita basta a datarli; la maggior parte, spesso tutti, resta fuori.',
    'none-clear': 'Nessun giorno di questo periodo si legge come chiaramente buono per farlo; questi sono i migliori che il periodo offre. Un periodo più ampio può contenere giorni migliori.',
    'all-avoid': 'Ogni giorno di questo periodo cade in un giorno che la tradizione eviterebbe. Un periodo più ampio può contenere giorni migliori.',
    'others-avoid': 'Tutti gli altri giorni del periodo cadono in un giorno che la tradizione eviterebbe.',
    utc: 'Giorni e orari sono in UTC perché non è stato indicato un fuso orario.',
  },
  fallback: {
    focus: 'Un giorno che la tradizione legge come libero per cominciare.',
    reset: 'Un giorno che la tradizione tiene libero da nuovi inizi.',
  },
};

// ── The reading's own sentences ──────────────────────────────────────────

function characterSentence(month: string, character: MonthCharacter, quiet = false): string {
  if (quiet) return `${month} è tranquillo per i pianeti lenti: nessuno tocca Sole, Luna, Mercurio, Venere o Marte del tuo tema.`;
  if (character === 'focus') return `${month} gioca a tuo favore: il clima dei pianeti lenti aiuta più di quanto prema.`;
  if (character === 'reset') return `${month} chiede un ritmo più lento: il clima dei pianeti lenti preme più di quanto aiuti.`;
  return `${month} è un mese equilibrato: i pianeti lenti non aiutano né premono a lungo.`;
}

function leadSentence(lead: AlmanacLead | null): string {
  if (!lead) return '';
  const { verb, form } = LEAD_VERB[lead.tone][lead.aspect] ?? MEETS;
  return `${P(lead.planet)} ${verb} ${POINT_WORDS[lead.point][form]}: ${LEAD_PHRASE[lead.planet][lead.tone]}.`;
}

function daysSentence(focus: readonly string[], reset: readonly string[]): string {
  const keep = reset.length ? `ieni ${daysPhrase(reset)} per fare il punto e riposare.` : '';
  if (!focus.length) return keep ? `T${keep}` : '';
  const clear = focus.length === 1
    ? `Il tuo giorno più chiaro per cominciare qualcosa è ${daysPhrase(focus)}`
    : `I tuoi giorni più chiari per cominciare qualcosa sono ${daysPhrase(focus)}`;
  return keep ? `${clear}; t${keep}` : `${clear}.`;
}

function reflection(lead: { point: ScorePoint; tone: DriverTone } | null, character: MonthCharacter): string {
  return lead ? REFLECTION[lead.point][lead.tone] : REFLECTION.none[CHARACTER_TONE[character]];
}

const FORECAST_FAQ = {
  q: 'È una previsione di eventi?',
  a: 'No. Legge l’anno come l’astrologia legge i tempi: quali giorni la tradizione considera buoni per cominciare qualcosa, e quali settimane legge come più adatte a rallentare. Non annuncia mai un singolo evento, e le cose pratiche vengono prima.',
};

const WORDS: AlmanacWords = {
  pageTitle: 'Il tuo almanacco del 2027: il calendario personale del tuo anno',
  pageDescription: 'Il tuo almanacco del 2027, dal tuo tema natale: i giorni di slancio, i punti di svolta e i giorni di pausa di gennaio, con un file di calendario e un’edizione da stampare, calcolato nel tuo browser.',
  kicker: 'L’almanacco del 2027',
  heroTitle: 'Il tuo almanacco del 2027',
  heroLede: 'Un calendario personale per gennaio 2027: i tuoi giorni per cominciare le cose, i tuoi giorni per riposare e i punti di svolta nel mezzo. Letto dal tuo tema natale e calcolato nel tuo browser.',
  heroCta: 'Apri gratis il tuo gennaio 2027',
  noscript: 'L’almanacco viene calcolato nella pagina e ha bisogno di JavaScript. I dodici capitoli qui sotto funzionano anche senza.',

  // ── Whose year ───────────────────────────────────────────────────────
  chooserTitle: 'Di chi apriamo l’anno?',
  chooserSaved: 'Tema salvato',
  savedLede: (name) => (name ? `Dal tuo tema salvato, ${name}.` : 'Scegli uno dei tuoi temi salvati.'),
  enterOther: 'Inserisci altri dati di nascita',
  useSaved: 'Usa un tema salvato',
  enterLede: 'Servono una data e un luogo di nascita. Aggiungi anche l’ora di nascita, se la conosci.',
  enterButton: 'Inserisci i dati di nascita',
  open: 'Apri gennaio',
  openFull: 'Apri il mio 2027',
  working: 'Calcolo dell’anno…',
  cancel: 'Annulla',
  error: 'Non è stato possibile calcolare l’almanacco. Controlla i dati e riprova.',
  savedRemoved: 'Quel tema salvato è cambiato mentre leggevamo l’anno. Riprova.',
  saveHint: 'Salvando un tema puoi tornare qui senza scrivere di nuovo i dati.',
  saveChart: 'Salva un tema',
  privacy: 'Il tuo almanacco viene calcolato su questo dispositivo. I tuoi dati di nascita non vengono inviati, né conservati, né messi in un link.',

  // ── The cover ────────────────────────────────────────────────────────
  coverTitle: 'Il tuo 2027',
  coverSigns: (signs) => [
    signs.sun ? `Sole in ${S(signs.sun)}` : '',
    signs.moon ? `Luna in ${S(signs.moon)}` : '',
    signs.rising ? `Ascendente in ${S(signs.rising)}` : '',
  ].filter(Boolean).join(' · '),
  coverPlacements: { sun: 'Sole', moon: 'Luna', rising: 'Ascendente' },
  coverEclipses: 'Eclissi',
  yearScoreLabel: 'Punteggio dell’anno',
  outOfTen: 'su 10',
  coverTier: {
    open: 'Per quasi tutto il 2027 i pianeti lenti aiutano il tuo tema. La tradizione legge un anno così come una buona finestra per cominciare e costruire.',
    supportive: 'Nel 2027 il clima dei pianeti lenti aiuta il tuo tema più di quanto lo metta sotto pressione. Un buon anno per costruire su ciò che già funziona.',
    balanced: 'Nel 2027 sostegno e pressione arrivano in misura più o meno uguale, e ciascuno guida i suoi mesi.',
    pressure: 'Nel 2027 i pianeti lenti chiedono al tuo tema più di quanto gli diano. L’astrologia lo legge come un anno di pazienza e di costanza: lavoro regolare, piani semplici e il riposo preso sul serio.',
    'heavy-pressure': 'Nel 2027 i pianeti lenti premono forte sul tuo tema. La tradizione lo legge come un anno impegnativo: tieni chiari gli impegni e lascia che sia il lavoro paziente a costruire.',
  } as Record<ScoreTier['key'], string>,
  yearScoreNote: 'Il punteggio va da 0 a 10, e 5 è un anno nella norma.',
  coverBasis: (confidence, timeKnown) => `Letto dai contatti dei pianeti lenti con Sole, ${timeKnown ? 'Luna, ' : ''}Mercurio, Venere e Marte del tuo tema lungo il 2027. ${Y.confidence(confidence)}.`,
  unknownTime: Y.unknownTime,
  briefTitle: 'L’anno in breve',
  allYearTitle: 'Tutto l’anno',
  paceTitle: 'Il ritmo mese per mese',
  paceLede: 'Ogni mese da 0 a 10. Sopra 6,5 il cielo aiuta più di quanto prema; sotto 3,5 preme più di quanto aiuti.',
  paceLedeJanuary: 'Ogni mese da 0 a 10, dove 5 è un mese nella norma, con le eclissi e i moti retrogradi di Mercurio del 2027. La pagina di gennaio è qui sotto; scegli un altro mese per vedere le date che lì condividiamo tutti.',
  ribbonLabel: 'Il ritmo mese per mese del 2027, con le eclissi dell’anno e i moti retrogradi di Mercurio',
  ribbonMonths: 'I mesi del 2027',
  ribbonMonth: (name, score, character) => `${name}: ritmo ${score} su 10, ${character}`,
  ribbonShared: (name) => `${name}: le date che condividiamo tutti`,
  ribbonKey: {
    focus: 'Mese di slancio',
    even: 'Mese equilibrato',
    reset: 'Mese di pausa',
    solar: 'Eclissi solare',
    lunar: 'Eclissi lunare',
    mercury: 'Mercurio retrogrado',
  },
  season: (sign) => `Stagione ${OF_SIGN[sign] ?? `di ${S(sign)}`}`,
  dedicationToggle: 'Aggiungi una dedica alla copertina stampata (facoltativo)',
  dedicationLabel: 'Una riga per la copertina stampata',
  dedicationHelp: 'Facoltativa, per un regalo stampato. Compare solo in copertina.',
  dedicationPlaceholder: 'Per Sam',
  januaryLabel: 'Edizione di gennaio',
  fullLabel: 'Edizione completa',
  jumpLabel: 'Scorciatoie',
  jumpCalendar: 'Aggiungi al calendario',
  jumpPrint: 'Stampa / PDF',
  jumpShare: 'Condividi la copertina',

  // ── Calendar and print ───────────────────────────────────────────────
  toolsTitle: 'Calendario e stampa',
  calendarButton: (full) => (full ? 'Aggiungi il 2027 al mio calendario' : 'Aggiungi gennaio al mio calendario'),
  printButton: 'Stampa o salva come PDF',
  calendarNote: (filename) => `Il file si chiama ${filename}. La maggior parte delle app di calendario lo importa con un doppio tocco o dal menu di importazione. I giorni di slancio, i giorni di pausa e i punti di svolta hanno ciascuno un promemoria il giorno prima.`,
  calendarDone: 'File di calendario salvato. Aprilo per aggiungere gli eventi alla tua app di calendario.',
  toolsWaiting: (full) => (full
    ? 'Il file di calendario e l’edizione da stampare saranno pronti quando saranno calcolati i giorni di tutti i mesi.'
    : 'Il file di calendario e l’edizione da stampare saranno pronti quando saranno calcolati i giorni di gennaio.'),
  printNote: (full) => (full
    ? 'L’edizione da stampare è pensata per la carta bianca: la copertina, poi ogni mese su una pagina tutta sua.'
    : 'L’edizione da stampare è pensata per la carta bianca: la copertina, poi gennaio su una pagina tutta sua, infine le date che il resto dell’anno condivide.'),
  fileNote: 'Né il file di calendario né l’edizione da stampare riportano data, ora o luogo di nascita, e la dedica viene stampata solo se ne scrivi una.',

  // ── The cover card to share ──────────────────────────────────────────
  shareTitle: 'Condividi la copertina del tuo 2027',
  shareLede: 'Una card con il punteggio del tuo 2027, l’emblema del tuo cielo e i tuoi segni, pronta da pubblicare o inviare. Non mostra nomi, dediche né dati di nascita.',
  shareText: (score, tier) => `Il mio almanacco del 2027: ${score} su 10, ${tier}`,
  shareImageKicker: 'Almanacco 2027',
  shareImageTitle: 'Il mio 2027',
  shareBasis: (confidence) => `Pianeti lenti nel 2027 · ${confidence}`,

  // ── A month ──────────────────────────────────────────────────────────
  monthTitle: (name) => `${name} 2027`,
  character: { focus: 'Un mese di slancio', balanced: 'Un mese equilibrato', reset: 'Un mese di pausa' } as Record<MonthCharacter, string>,
  pace: (score) => `Ritmo ${score} su 10`,
  turnsTitle: 'Punti di svolta',
  stripKey: { focus: 'Giorno di slancio', reset: 'Giorno di pausa', turn: 'Punto di svolta' },
  turnsEmpty: 'Niente di grande tocca il tuo tema questo mese. Il cielo condiviso vale comunque.',
  sharedTag: 'Cielo condiviso',
  focusTitle: 'Giorni di slancio',
  focusLede: 'I giorni più chiari per cominciare le cose o mandarle avanti, secondo le regole tradizionali per scegliere un giorno.',
  focusEmpty: 'Nessun giorno di questo mese si legge come chiaramente buono per cominciare; la tradizione aspetterebbe una finestra migliore.',
  resetTitle: 'Giorni di pausa',
  resetLede: 'Giorni che la tradizione tiene liberi da nuovi inizi. Buoni per fare il punto, riposare e concludere.',
  resetEmpty: 'Nessun giorno di questo mese spicca come uno da tenere libero.',
  daysPending: 'Calcolo dei giorni di questo mese…',
  fillingMonth: (name, done) => `Calcolo di ${lower(name)}: ${done} mesi su 12 pronti.`,
  daysFailed: 'Non è stato possibile calcolare i giorni di slancio e di pausa di questo mese. Il resto del mese resta valido.',
  reflectionTitle: 'Una domanda per il mese',
  mechanicsTitle: (name) => `Il cielo dietro ${lower(name)}`,
  underWay: Y.underWay,
  sharedTitle: (body, label) => `${P(body)}: ${label}`,
  runningHead: 'Il tuo almanacco del 2027',

  // ── The Meridian Plate ───────────────────────────────────────────────
  plateMonths: 'I dodici mesi del 2027',
  plateRest: (eclipses, loops) => `Il cielo del 2027: ${number(eclipses, true)} eclissi e ${loops === 1 ? 'un moto retrogrado' : `${number(loops)} moti retrogradi`} di Mercurio. Scegli un mese per vederne le date.`,

  // ── The example January in the hero ──────────────────────────────────
  specimenChip: 'Un esempio',
  specimenLabel: 'Un gennaio 2027 di esempio, dall’almanacco',
  specimenFocus: 'Buoni per cominciare qualcosa di nuovo.',
  specimenReset: 'Buoni per riposare e fare il punto.',
  specimenTurn: 'Punto di svolta',
  specimenBasis: (signs, confidence) => `${signs}. ${Y.confidence(confidence)}.`,

  // ── The rest of the year ─────────────────────────────────────────────
  appendixTitle: 'Il resto del 2027',
  appendixLede: 'Le date che condividiamo tutti da febbraio a dicembre, secondo il tuo orologio.',
  chaptersLede: 'Le date che condividiamo tutti nel 2027, mese per mese e per giorno UTC. Dentro il tuo almanacco passano al tuo orologio.',
  chapterJanuary: 'Nel tuo almanacco, gennaio contiene anche il tuo ritmo, i tuoi giorni di slancio e di pausa, i punti di svolta che toccano il tuo tema e una domanda per il mese.',
  chapterOpen: 'Apri il tuo gennaio',
  chapterQuiet: 'Un mese tranquillo nel cielo condiviso.',

  // ── The page's questions ─────────────────────────────────────────────
  faq: [
    {
      q: 'Che cosa c’è nel tuo gennaio 2027?',
      a: 'Il tuo gennaio per intero: il ritmo del mese, i punti di svolta che toccano il tuo tema, tre giorni di slancio, i giorni di pausa, una domanda per il mese, un file di calendario e un’edizione da stampare.',
    },
    {
      q: 'I miei dati di nascita lasciano questo dispositivo?',
      a: 'No. Il tuo almanacco viene calcolato su questo dispositivo, da un tema salvato in questo browser o dai dati che scrivi. I tuoi dati di nascita non vengono inviati, né conservati, né messi in un link.',
    },
    { q: 'E se non conosco la mia ora di nascita?', a: `Lascia vuota l’ora: bastano una data e un luogo di nascita. ${Y.unknownTime}` },
    {
      q: 'Posso stamparlo o aggiungerlo al mio calendario?',
      a: 'Sì. Stampalo o salvalo come PDF dal tuo browser, impaginato per la carta bianca: la copertina, poi gennaio su una pagina tutta sua, infine le date che il resto dell’anno condivide. Il file di calendario porta nella tua app di calendario il ritmo di gennaio, i suoi giorni di slancio, i giorni di pausa e i punti di svolta. Nessuno dei due riporta data, ora o luogo di nascita.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Il tuo gennaio 2027',
    text: 'legge il tuo gennaio 2027 con questo punteggio e aggiunge i punti di svolta che toccano il tuo tema, i tuoi giorni di slancio e di pausa, un file di calendario e un’edizione da stampare, calcolato nel tuo browser.',
  },

  // ── The calendar file ────────────────────────────────────────────────
  calendarName: 'Zodiacs.org · Il mio almanacco 2027',
  monthEvent: (name, score) => `${name}: ritmo ${score} su 10`,
  focusEvent: 'Giorno di slancio',
  resetEvent: 'Giorno di pausa',
  calendarForecast: Y.calendarForecast,
  calendarMore: (url) => `Altro: ${url}`,

  // ── The sky behind the month ─────────────────────────────────────────
  mechanicsPace: (score, support, pressure) => `Ritmo ${score} su 10, dai contatti quotidiani dei pianeti lenti con Sole, Luna, Mercurio, Venere e Marte del tuo tema: sostegno medio ${decimal(support)}, pressione media ${decimal(pressure)}. Un mese nella norma sta intorno a 5.`,
  mechanicsLead: (title, orb) => (orb
    ? `Contatto più forte: ${title}, entro l’orbita ${dal(orb.from)} ${al(orb.to)} e più stretto ${il(orb.peak)}.`
    : `Contatto più forte: ${title}.`),
  mechanicsNoLead: 'Questo mese nessun pianeta lento entra nell’orbita di Sole, Luna, Mercurio, Venere o Marte del tuo tema.',
  mechanicsPersonal: 'Il tuo tema aggiunge il segno della Luna rispetto al tuo segno solare e i contatti esatti di Venere, Marte, Giove e Saturno con il tuo Sole e la tua Venere, e con la tua Luna quando l’ora di nascita è nota.',
  mechanicsZone: (zone) => `I giorni si contano secondo il tuo orologio, nel fuso orario ${zone}.`,
  mechanicsTurns: 'I pianeti lenti restano vicini per settimane prima e dopo una data esatta, quindi leggi ogni punto di svolta come una stagione con un culmine.',

  // ── The language itself ──────────────────────────────────────────────
  locale: 'it',
  monthNames: MONTHS.map(cap),
  monthShort: MONTHS_SHORT,
  monthInitials: MONTHS.map((month) => month.charAt(0).toUpperCase()),
  dayName,
  weekdayName,
  dayList,
  list,
  shortDay: (date) => `${dayOf(date)} ${MONTHS_SHORT[Number(date.slice(5, 7)) - 1]}`,
  cursorPattern: '{day} {month}',
  decimal,
  signName: S,

  // ── The reading's own sentences ──────────────────────────────────────
  characterSentence,
  leadSentence,
  daysSentence,
  reflection,
  driverTitle: (lead) => `${P(lead.planet)} ${ASPECT_TITLE[lead.aspect]?.(lead.point) ?? `${lead.aspect} ${your(lead.point)}`}`,
  tierLabel: {
    open: 'Un anno molto aperto',
    supportive: 'Un anno favorevole',
    balanced: 'Un anno equilibrato',
    pressure: 'Un anno di pressione costante',
    'heavy-pressure': 'Un anno di forte pressione',
  } as Record<ScoreTier['key'], string>,
  tierInline: {
    open: 'un anno molto aperto',
    supportive: 'un anno favorevole',
    balanced: 'un anno equilibrato',
    pressure: 'un anno di pressione costante',
    'heavy-pressure': 'un anno di forte pressione',
  } as Record<ScoreTier['key'], string>,
  characterInline: { focus: 'un mese di slancio', balanced: 'un mese equilibrato', reset: 'un mese di pausa' } as Record<MonthCharacter, string>,
  confidence: (value) => Y.confidence(value),
  confidenceNote: Y.confidenceNote,
  confidenceQuestion: 'Che cosa significa la fiducia della lettura?',

  // ── The good day finder's sentences ──────────────────────────────────
  focusCaution: 'Un giorno misto',
  goodDaysNote: 'Giorni letti con le regole tradizionali dell’astrologia elettiva: la Luna, la Luna vuota di corso, i moti retrogradi, le eclissi e gli aspetti della Luna in quel giorno.',
  ...dayLanguage(DAYS),
  days: DAYS,
  minorRules: [
    ['il gioco, l’amore e il creare', 'il gioco e il creare'],
    ['l’intimità, la fiducia e ciò che condividi', 'la fiducia e ciò che condividi'],
    ['modo di amare', 'modo di voler bene'],
    ['impegni del cuore', 'impegni personali'],
    ['il romanticismo', 'il gioco'],
    ['romanticismo', 'gioco'],
    ['romantiche', 'personali'],
    ['romantici', 'personali'],
    ['romantica', 'personale'],
    ['romantico', 'personale'],
    ['l’attrazione', 'l’interesse'],
    ['attrazione', 'interesse'],
    ['l’intimità', 'la fiducia'],
    ['intimità', 'fiducia'],
    ['innamorate', 'vicine'],
    ['innamorati', 'vicini'],
    ['innamorata', 'vicina'],
    ['innamorato', 'vicino'],
    ['sessuali', 'personali'],
    ['sessuale', 'personale'],
    ['la chimica', 'l’intesa'],
    ['chimica', 'intesa'],
  ],
  minorRulesAlsoEnglish: false,

  // ── The page around the almanac ──────────────────────────────────────
  chaptersTitle: 'I dodici capitoli',
  methodTitle: 'Come nasce l’almanacco',
  methodLede: 'Tre calcoli che il sito pubblica già, letti per un solo tema. Ogni mese si apre con una conclusione semplice, e i pianeti che ci stanno dietro sono a un tocco di distanza.',
  methodSteps: [
    {
      title: 'Il ritmo di ogni mese',
      text: 'Da 0 a 10, quanto del cielo aiuta il tuo tema in quel mese e quanto lo mette sotto pressione.',
      from: ['Dal ', { to: 'year-score', text: 'punteggio dell’anno che viene' }],
    },
    {
      title: 'I tuoi punti di svolta',
      text: 'Le date in cui i pianeti più lenti dell’anno raggiungono i punti del tuo tema natale.',
      from: ['Dalla pagina ', { to: 'year-sky', text: 'Il tuo cielo del 2027' }],
    },
    {
      title: 'Giorni di slancio e di pausa',
      text: 'I giorni che la tradizione favorisce per cominciare, e quelli che tiene per concludere e riposare.',
      from: ['Dalla ', { to: 'good-days', text: 'ricerca dei giorni favorevoli' }],
    },
  ],
  methodMoreTitle: 'Da dove vengono le date',
  methodMore: [
    'I cambi di segno e le stazioni retrograde del cielo condiviso hanno gli stessi orari che riportano le pagine degli eventi del sito.',
    'Le tue date, i tuoi punteggi e i tuoi giorni vengono calcolati su questo dispositivo dal motore di calcolo del sito, a partire dalle posizioni planetarie del tuo tema.',
    'Il ritmo di un mese viene dai pianeti lenti, da Giove a Plutone, quando incontrano Sole, Luna, Mercurio, Venere e Marte del tuo tema; i giorni di slancio e di pausa vengono dalla fase e dal segno della Luna, dalla Luna vuota di corso, dai moti retrogradi, dalle eclissi e dai contatti della Luna in quel giorno, con l’aggiunta del tuo tema.',
  ],
  faqTitle: 'Domande e risposte',
  moreTitle: 'Altro sul 2027',
  moreLinks: {
    yearSky: 'Il tuo cielo del 2027: i grandi momenti dell’anno per il tuo tema',
    yearScore: 'Il punteggio dei tuoi prossimi dodici mesi',
    goodDays: 'La ricerca dei giorni favorevoli',
    eclipses: 'Le eclissi del 2027',
    mercury: 'Mercurio retrogrado nel 2027',
    transits: 'I transiti, giorno per giorno',
  },
  printTitle: 'Zodiacs.org Almanacco 2027',
  printGiftTitle: 'Zodiacs.org Almanacco 2027, carta regalo',

  // ── The cover card's own buttons and notes ───────────────────────────
  shareCard: {
    note: 'Creata su questo dispositivo. Non mostra né nome né data di nascita.',
    make: 'Crea la card',
    making: 'Creazione…',
    share: 'Condividi la card',
    save: 'Salva',
    copyLink: 'Copia il link',
    preparing: 'Creazione della card…',
    ready: 'Pronta. Condividila o salvala sul tuo dispositivo.',
    failed: 'Non è stato possibile creare la card in questo browser. Il link qui sotto funziona comunque.',
    shared: 'Condivisa.',
    saved: 'Salvata sul tuo dispositivo.',
    notShared: 'Non condivisa.',
    linkShared: 'Link condiviso.',
    linkCopied: 'Link copiato.',
    linkIs: (url) => `Il link è ${url}`,
  },
};

export const ALMANAC_WORDS_IT = defineAlmanacWords(WORDS);
