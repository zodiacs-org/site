/**
 * "Tu almanaque de 2027": the Spanish words of the 2027 almanac. Importing
 * this module registers them (defineAlmanacWords), so only the Spanish page
 * and its island carry them. It fills the shape English sets (./copy.ts,
 * AlmanacWords) key for key; nothing here is a word-for-word rendering.
 *
 * Sign names, planet names, the reading confidence label and its note, the
 * forecast line and the line about a missing birth time are Your 2027 sky's
 * own Spanish (src/lib/year-sky/copy-es.ts), so the two pages and their
 * calendar files say the same thing the same way.
 *
 * House rules, as in ./copy.ts: plain, warm and dry; tú, as the rest of the
 * Spanish site; no em or en dashes; no health, money, betting or guarantees;
 * nothing about tokens or markets. No price, payment or locked month: the
 * checkout speaks English only (./edition.ts, ALMANAC_OFFER_LOCALES).
 */
import '../year-sky/copy-es';
import { yearSkyWords } from '../year-sky/copy';
import type { ScorePoint, SlowPlanet } from '../year-score/core';
import type { DriverTone } from '../year-score/reading';
import type { ScoreTier } from '../year-score/tier';
import { defineAlmanacWords, type AlmanacLead, type AlmanacWords, type MonthCharacter } from './copy';
import { dayLanguage, type DayAspect, type DayClock, type DayEclipse, type DayTemplates, type MoonCourse, type MoonWhen } from './day-words';

const Y = yearSkyWords('es');
const P = (body: string) => Y.planet(body);
const S = (sign: string) => Y.signName(sign);

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const decimal = (value: string) => value.replace('.', ',');
const list = (items: readonly string[]) => Y.list([...items]);

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const NUMBERS = ['cero', 'un', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];
/** "cinco" for 5; "una" for one of a feminine noun; digits from 13 on. */
const number = (count: number, feminine = false) => (count === 1 && feminine ? 'una' : NUMBERS[count] ?? String(count));

const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];
const dayOf = (date: string) => Number(date.slice(8, 10));

/** "12 de enero" for 2027-01-12. */
const dayName = (date: string) => `${dayOf(date)} de ${monthOf(date)}`;
/** "Martes, 12 de enero". */
const weekdayName = (date: string) => `${cap(WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()])}, ${dayName(date)}`;
/** "6, 12 y 25 de enero": days of one month, in order. */
function dayList(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  if (!sorted.length) return '';
  return `${list(sorted.map((date) => String(dayOf(date))))} de ${monthOf(sorted[0])}`;
}
/** "el 6 de enero", "el 6, el 12 y el 25 de enero". */
function daysPhrase(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  return `${list(sorted.map((date) => `el ${dayOf(date)}`))} de ${monthOf(sorted[0])}`;
}

const POINT_WORDS: Record<ScorePoint, string> = {
  Sun: 'tu sentido del rumbo',
  Moon: 'tu vida en casa y tu ánimo',
  Mercury: 'tus planes y conversaciones',
  Venus: 'tu cercanía con los demás y lo que valoras',
  Mars: 'tu energía y tu empuje',
};

const LEAD_VERB: Record<DriverTone, Record<string, string>> = {
  support: { conjunction: 'se encuentra con', sextile: 'apoya', trine: 'apoya', square: 'se encuentra con', opposition: 'se encuentra con' },
  mixed: { conjunction: 'exige más de', sextile: 'exige más de', trine: 'exige más de', square: 'exige más de', opposition: 'exige más de' },
  pressure: { conjunction: 'presiona sobre', sextile: 'presiona sobre', trine: 'presiona sobre', square: 'presiona sobre', opposition: 'tira en contra de' },
};

const LEAD_PHRASE: Record<SlowPlanet, Record<DriverTone, string>> = {
  Jupiter: { support: 'espacio para crecer y ayuda que llega con facilidad', mixed: 'un crecimiento que pide mesura', pressure: 'un crecimiento que pide mesura' },
  Saturn: { support: 'trabajo constante que se sostiene', mixed: 'trabajo constante que se sostiene', pressure: 'una etapa que premia la paciencia y la constancia' },
  Uranus: { support: 'puertas abiertas a los cambios que tú elijas', mixed: 'cambios que piden planes flexibles', pressure: 'cambios que te piden mantener los planes flexibles' },
  Neptune: { support: 'una etapa más suave e imaginativa', mixed: 'detalles que piden una segunda revisión', pressure: 'detalles que piden una segunda revisión antes de comprometerte' },
  Pluto: { support: 'un cambio constante desde la base', mixed: 'un cambio profundo que se toma su tiempo', pressure: 'un momento para soltar lo que ya no encaja' },
};

const REFLECTION: Record<ScorePoint | 'none', Record<DriverTone, string>> = {
  Sun: {
    support: '¿A qué le pondrías tu nombre este mes si confiaras en el momento?',
    mixed: '¿Dónde te serviría más un paso pequeño que uno grande?',
    pressure: '¿Qué compromiso merece tu esfuerzo constante, y qué puede esperar?',
  },
  Moon: {
    support: '¿Qué hace que tu casa se sienta fácil ahora, y cómo puedes conservar más de eso?',
    mixed: '¿Cómo es una buena tarde en casa este mes?',
    pressure: '¿Dónde necesitas más descanso, y qué le haría sitio?',
  },
  Mercury: {
    support: '¿Qué conversación o qué plan está listo para avanzar?',
    mixed: '¿Qué plan necesita una conversación más antes de avanzar?',
    pressure: '¿Qué necesita una segunda lectura antes de enviarlo?',
  },
  Venus: {
    support: '¿A quién o a qué quieres dedicarle más tiempo?',
    mixed: '¿Qué te gusta y llevas tiempo dejando para después?',
    pressure: '¿Qué valoras lo bastante como para protegerlo cuando falta tiempo?',
  },
  Mars: {
    support: '¿Dónde hará más bien tu energía este mes?',
    mixed: '¿Dónde conviene más un paso constante que una carrera?',
    pressure: '¿Dónde puedes dosificar el esfuerzo en lugar de empujar?',
  },
  none: {
    support: '¿Qué pequeño hábito haría que este mes se sintiera estable?',
    mixed: '¿Qué merece un comienzo este mes, y qué merece un final?',
    pressure: '¿Qué podrías dejar este mes para hacer sitio?',
  },
};

const CHARACTER_TONE: Record<MonthCharacter, DriverTone> = { focus: 'support', balanced: 'mixed', reset: 'pressure' };

/** A contact's name, as Your 2027 sky names one in Spanish: "Saturno en cuadratura con tu Sol". */
const ASPECT_TITLE: Record<string, string> = {
  conjunction: 'se une a',
  sextile: 'en sextil con',
  square: 'en cuadratura con',
  trine: 'en trígono con',
  opposition: 'en oposición a',
};

// ── The good day finder's sentences (./day-words.ts) ─────────────────────

/** What the Moon or a planet does to another body, as a verb. */
const ASPECT_VERB: Record<DayAspect, string> = {
  conjunction: 'se une a',
  sextile: 'hace sextil con',
  square: 'hace cuadratura con',
  trine: 'hace trígono con',
  opposition: 'se opone a',
};
/** "se une al Sol", "hace trígono con el Sol", "se une a Júpiter". */
const toBody = (aspect: DayAspect, body: string) => {
  const verb = ASPECT_VERB[aspect];
  if (body !== 'Sun') return `${verb} ${P(body)}`;
  return verb.endsWith(' a') ? `${verb}l Sol` : `${verb} el Sol`;
};
/** "las 14:10", "el lunes 11 de enero a las 22:05". */
const hour = (at: DayClock) => (at.day ? `el ${WEEKDAYS[at.day.weekday]} ${at.day.date} de ${MONTHS[at.day.month]} a las ${at.time}` : `las ${at.time}`);
const atHour = (at: DayClock) => (at.day ? hour(at) : `a ${hour(at)}`);
const course = (parts: MoonCourse) => parts.map((part) => `${S(part.sign)}${part.until ? ` hasta ${hour(part.until)}` : ''}`).join(', luego en ');
const when = (moon: MoonWhen) => [moon.from ? `desde ${hour(moon.from)}` : '', moon.until ? `hasta ${hour(moon.until)}` : ''].filter(Boolean).join(' ');
const longDay = (date: string) => `${dayOf(date)} de ${monthOf(date)} de ${date.slice(0, 4)}`;
/** "un eclipse solar anular en Acuario". */
const eclipse = (found: DayEclipse) => `un ${lower(Y.eclipseTitle(found.type, found.kind))} en ${S(found.sign)}`;
const WHY_GOOD = 'un signo que la tradición lee como audaz y duradero para un comienzo';
const WHY_POOR = 'un signo que la tradición deja aparte para empezar algo';
/** After "Pero": everything but a planet's name loses its capital. */
const afterBut = (text: string) => (/^(?:Mercurio|Venus|Marte|Júpiter|Saturno)(?!\p{L})/u.test(text) ? text : lower(text));

const DAYS: DayTemplates = {
  quietest: 'Ningún contacto fuerte en un sentido ni en otro; es el día más tranquilo de estas fechas.',
  supports: (clauses) => (clauses.length === 1 ? `${cap(clauses[0])}.` : `${cap(clauses[0])} y ${clauses[1]}.`),
  but: (caution) => `Pero ${afterBut(caution)}`,
  waxing: (lit) => `una Luna creciente (${lit}% iluminada)`,
  moonIn: (parts) => `la Luna en ${course(parts)}`,
  direct: (planet) => `${P(planet)} directo`,
  moonAspect: (aspect, body, at) => `la Luna ${toBody(aspect, body)} ${atHour(at)}`,
  inStep: (moon, sun) => `la Luna${moon ? ` en ${S(moon.sign)} ${when(moon)},` : ''} en sintonía con tu Sol en ${S(sun)}`,
  natal: (planet, aspect, point) => `${P(planet)} ${ASPECT_VERB[aspect]} tu ${P(point)} natal`,
  dark: 'La Luna está oscura, cerca de la Luna nueva: la tradición espera al primer creciente antes de empezar algo.',
  waning: (lit) => `La Luna está menguante (${lit}% iluminada): la tradición la reserva para terminar, no para empezar.`,
  moonSigns: (parts, rated, tail) => {
    const why = (good: boolean) => (good ? WHY_GOOD : WHY_POOR);
    const words = tail ? `, ${why(rated[0].good)}` : `: ${rated.map((entry) => `${S(entry.sign)} es ${why(entry.good)}`).join(', y ')}`;
    return `La Luna está en ${course(parts)}${words}.`;
  },
  eclipseToday: (found) => `Hoy hay ${eclipse(found)}: la tradición aleja de los eclipses los comienzos importantes.`,
  eclipseNear: (found, gap, away) => (away
    ? `${gap === 1 ? 'Falta 1 día' : `Faltan ${gap} días`} para ${eclipse(found)}: la tradición aleja los comienzos importantes de los días que lo rodean.`
    : `Hace ${gap} ${gap === 1 ? 'día' : 'días'} hubo ${eclipse(found)}: la tradición aleja los comienzos importantes de los días que lo rodean.`),
  station: (planet, turns) => `${P(planet)} se detiene hoy y se vuelve ${turns === 'retrograde' ? 'retrógrado' : 'directo'}: la tradición aleja los comienzos importantes de un día de estación.`,
  retrograde: {
    Mercury: 'Mercurio está retrógrado, algo que la tradición lee como retrasos y dudas en planes, mensajes y papeleo.',
    Venus: 'Venus está retrógrado, la cautela tradicional de la astrología ante nuevos compromisos del corazón.',
    Mars: 'Marte está retrógrado, algo que la tradición lee como un tiempo para contenerse en los pasos decisivos.',
  },
  voidMost: (from, to) => `La Luna está vacía de curso casi todo el día (desde ${hour(from)} hasta ${hour(to)}), cuando la tradición dice que lo que empieza pierde el rumbo.`,
  voidPart: (from, to) => `La Luna está vacía de curso desde ${hour(from)} hasta ${hour(to)}; la tradición empezaría fuera de esas horas.`,
  moonHard: (aspect, body, at) => `La Luna ${toBody(aspect, body)} ${atHour(at)}, un contacto que la tradición lee como fricción.`,
  outOfStep: (moon, sun) => {
    const span = when(moon);
    return `La Luna está en ${S(moon.sign)}${span ? ` ${span}` : ''}, en cuadratura u oposición con tu Sol en ${S(sun)} por signo: un día que la tradición lee como un poco fuera de compás contigo.`;
  },
  natalPressure: (planet, aspect, point, exact) => `${P(planet)} ${ASPECT_VERB[aspect]} tu ${P(point)} natal hoy${exact ? ` (exacto a las ${exact})` : ''}, un contacto que la tradición lee como presión en tu propia carta.`,
  nothing: 'Nada en particular habla a su favor.',
  retrogradePeriod: (planet, from, before, to, after) => `${P(planet)} está retrógrado del ${longDay(from)}${before ? ' (empezó antes de estas fechas)' : ''} al ${longDay(to)}${after ? ' (sigue después de estas fechas)' : ''}.`,
  eclipsePeriod: (found, date) => `${Y.eclipseTitle(found.type, found.kind)} en ${S(found.sign)} el ${longDay(date)}: la tradición deja libres de comienzos ese día, el anterior y el siguiente.`,
  messages: {
    'no-time': 'No se dio hora de nacimiento, así que la Luna natal queda fuera de la lectura personal.',
    'sun-changed': 'El Sol cambió de signo el día del nacimiento, así que sin hora de nacimiento la lectura personal deja fuera tu signo solar.',
    'untimed-dropped': 'No se dio hora de nacimiento, así que los contactos de Venus, Marte, Júpiter y Saturno solo se cuentan en los pocos días en que una fecha de nacimiento basta para fecharlos; la mayoría, a menudo todos, quedan fuera.',
    'none-clear': 'Ningún día de estas fechas se lee como claramente bueno para ello; estos son los mejores que hay. Un periodo más amplio puede tener días mejores.',
    'all-avoid': 'Todos los días de estas fechas caen en un día que la tradición evitaría. Un periodo más amplio puede tener días mejores.',
    'others-avoid': 'Todos los demás días de estas fechas caen en un día que la tradición evitaría.',
    utc: 'Los días y las horas están en UTC porque no se dio zona horaria.',
  },
  fallback: {
    focus: 'Un día que la tradición lee como despejado para empezar.',
    reset: 'Un día que la tradición mantiene libre de comienzos.',
  },
};

// ── The reading's own sentences ──────────────────────────────────────────

function characterSentence(month: string, character: MonthCharacter, quiet = false): string {
  if (quiet) return `${month} es tranquilo para los planetas lentos: ninguno toca tu Sol, Luna, Mercurio, Venus ni Marte.`;
  if (character === 'focus') return `${month} se inclina a tu favor: el clima de los planetas lentos ayuda más de lo que presiona.`;
  if (character === 'reset') return `${month} pide un ritmo más lento: el clima de los planetas lentos presiona más de lo que ayuda.`;
  return `${month} es un mes equilibrado: los planetas lentos ni ayudan ni presionan durante mucho tiempo.`;
}

function leadSentence(lead: AlmanacLead | null): string {
  if (!lead) return '';
  const verb = LEAD_VERB[lead.tone][lead.aspect] ?? 'se encuentra con';
  return `${P(lead.planet)} ${verb} ${POINT_WORDS[lead.point]}: ${LEAD_PHRASE[lead.planet][lead.tone]}.`;
}

function daysSentence(focus: readonly string[], reset: readonly string[]): string {
  if (!focus.length) return reset.length ? `Guarda ${daysPhrase(reset)} para revisar y descansar.` : '';
  const clear = focus.length === 1 ? `Tu día más claro para empezar cosas es ${daysPhrase(focus)}` : `Tus días más claros para empezar cosas son ${daysPhrase(focus)}`;
  return reset.length ? `${clear}; guarda ${daysPhrase(reset)} para revisar y descansar.` : `${clear}.`;
}

function reflection(lead: { point: ScorePoint; tone: DriverTone } | null, character: MonthCharacter): string {
  return lead ? REFLECTION[lead.point][lead.tone] : REFLECTION.none[CHARACTER_TONE[character]];
}

const FORECAST_FAQ = {
  q: '¿Es un pronóstico de lo que va a pasar?',
  a: 'No. Lee el año como la astrología lee los tiempos: qué días cuenta la tradición como buenos para empezar cosas y qué semanas lee como mejores para bajar el ritmo. Nunca anuncia un hecho concreto, y lo práctico va primero.',
};

const WORDS: AlmanacWords = {
  pageTitle: 'Tu almanaque de 2027: tu calendario personal del año',
  pageDescription: 'Tu almanaque de 2027, a partir de tu carta natal: los días de enfoque, los momentos clave y los días de pausa de enero, con un archivo de calendario y una edición para imprimir, calculado en tu navegador.',
  kicker: 'El almanaque de 2027',
  heroTitle: 'Tu almanaque de 2027',
  heroLede: 'Un calendario personal para enero de 2027: tus días para empezar cosas, tus días para descansar y los momentos clave entre unos y otros. Se lee de tu carta natal y se calcula en tu navegador.',
  heroCta: 'Abre gratis tu enero de 2027',
  noscript: 'El almanaque se calcula en la página y necesita JavaScript. Los doce capítulos de abajo funcionan sin él.',

  // ── Whose year ───────────────────────────────────────────────────────
  chooserTitle: '¿El año de quién abrimos?',
  chooserSaved: 'Carta guardada',
  savedLede: (name) => (name ? `De tu carta guardada, ${name}.` : 'Elige una de tus cartas guardadas.'),
  enterOther: 'Usar otros datos de nacimiento',
  useSaved: 'Usar una carta guardada',
  enterLede: 'Necesitas una fecha y un lugar de nacimiento. Añade también la hora de nacimiento si la sabes.',
  enterButton: 'Escribir datos de nacimiento',
  open: 'Abrir enero',
  openFull: 'Abrir mi 2027',
  working: 'Calculando el año…',
  cancel: 'Cancelar',
  error: 'No se pudo calcular el almanaque. Revisa los datos y vuelve a intentarlo.',
  savedRemoved: 'Esa carta guardada cambió mientras se leía el año. Vuelve a intentarlo.',
  saveHint: 'Si guardas una carta, puedes volver sin escribir los datos otra vez.',
  saveChart: 'Guardar una carta',
  privacy: 'Tu almanaque se calcula en este dispositivo. Tus datos de nacimiento no se envían, no se guardan y no aparecen en ningún enlace.',

  // ── The cover ────────────────────────────────────────────────────────
  coverTitle: 'Tu 2027',
  coverSigns: (signs) => [
    signs.sun ? `Sol en ${S(signs.sun)}` : '',
    signs.moon ? `Luna en ${S(signs.moon)}` : '',
    signs.rising ? `Ascendente en ${S(signs.rising)}` : '',
  ].filter(Boolean).join(' · '),
  coverPlacements: { sun: 'Sol', moon: 'Luna', rising: 'Ascendente' },
  coverEclipses: 'Eclipses',
  yearScoreLabel: 'Puntuación del año',
  outOfTen: 'de 10',
  coverTier: {
    open: 'Los planetas lentos ayudan a tu carta casi todo 2027. La tradición lee un año así como una buena ventana para empezar cosas y construir.',
    supportive: 'En 2027, el clima de los planetas lentos ayuda a tu carta más de lo que la presiona. Un buen año para construir sobre lo que ya funciona.',
    balanced: 'En 2027, el apoyo y la presión llegan más o menos a partes iguales, y cada uno manda en sus propios meses.',
    pressure: 'En 2027, los planetas lentos le piden a tu carta más de lo que le dan. La astrología lo lee como un año de paciencia y constancia: trabajo sostenido, planes sencillos y el descanso tomado en serio.',
    'heavy-pressure': 'En 2027, los planetas lentos presionan con fuerza sobre tu carta. La tradición lo lee como un año exigente: mantén claros tus compromisos y deja que el trabajo paciente vaya construyendo.',
  } as Record<ScoreTier['key'], string>,
  yearScoreNote: 'Se puntúa de 0 a 10, y 5 es un año corriente.',
  coverBasis: (confidence, timeKnown) => `Se lee de los contactos de los planetas lentos con tu Sol, ${timeKnown ? 'tu Luna, ' : ''}Mercurio, Venus y Marte a lo largo de 2027. ${Y.confidence(confidence)}.`,
  unknownTime: Y.unknownTime,
  briefTitle: 'El año en breve',
  allYearTitle: 'Todo el año',
  paceTitle: 'El ritmo mes a mes',
  paceLede: 'Cada mes de 0 a 10. Por encima de 6,5, el cielo ayuda más de lo que presiona; por debajo de 3,5, presiona más de lo que ayuda.',
  paceLedeJanuary: 'Cada mes de 0 a 10, donde 5 es un mes corriente, con los eclipses y las retrogradaciones de Mercurio de 2027. La página de enero está abajo; elige otro mes para ver las fechas que todos comparten en él.',
  ribbonLabel: 'El ritmo mes a mes de 2027, con los eclipses del año y las retrogradaciones de Mercurio',
  ribbonMonths: 'Los meses de 2027',
  ribbonMonth: (name, score, character) => `${name}: ritmo ${score} de 10, ${character}`,
  ribbonShared: (name) => `${name}: las fechas que todos comparten`,
  ribbonKey: {
    focus: 'Mes de enfoque',
    even: 'Mes equilibrado',
    reset: 'Mes de pausa',
    solar: 'Eclipse solar',
    lunar: 'Eclipse lunar',
    mercury: 'Mercurio retrógrado',
  },
  season: (sign) => `Temporada de ${S(sign)}`,
  dedicationToggle: 'Añadir una dedicatoria a la portada impresa (opcional)',
  dedicationLabel: 'Una línea para la portada impresa',
  dedicationHelp: 'Opcional, para un regalo impreso. Solo aparece en la portada.',
  dedicationPlaceholder: 'Para Sam',
  januaryLabel: 'Edición de enero',
  fullLabel: 'Edición completa',
  jumpLabel: 'Atajos',
  jumpCalendar: 'Añadir al calendario',
  jumpPrint: 'Imprimir / PDF',
  jumpShare: 'Compartir la portada',

  // ── Calendar and print ───────────────────────────────────────────────
  toolsTitle: 'Calendario e impresión',
  calendarButton: (full) => (full ? 'Añadir 2027 a mi calendario' : 'Añadir enero a mi calendario'),
  printButton: 'Imprimir o guardar como PDF',
  calendarNote: (filename) => `El archivo se llama ${filename}. La mayoría de las apps de calendario lo importan con un doble toque o desde su menú de importación. Los días de enfoque, los días de pausa y los momentos clave llevan cada uno un aviso el día antes.`,
  calendarDone: 'Archivo de calendario guardado. Ábrelo para añadir los eventos a tu app de calendario.',
  toolsWaiting: (full) => (full
    ? 'El archivo de calendario y la edición para imprimir estarán listos cuando estén calculados los días de todos los meses.'
    : 'El archivo de calendario y la edición para imprimir estarán listos cuando estén calculados los días de enero.'),
  printNote: (full) => (full
    ? 'La edición para imprimir está pensada para papel blanco: la portada y, después, cada mes en su propia página.'
    : 'La edición para imprimir está pensada para papel blanco: la portada, después enero en su propia página y, al final, las fechas que comparte el resto del año.'),
  fileNote: 'Ni el archivo de calendario ni la edición para imprimir llevan fecha, hora o lugar de nacimiento, y la dedicatoria solo se imprime si escribes una.',

  // ── The cover card to share ──────────────────────────────────────────
  shareTitle: 'Comparte la portada de tu 2027',
  shareLede: 'Una tarjeta con la puntuación de tu 2027, el emblema de tu cielo y tus signos, lista para publicar o enviar. No muestra nombre, dedicatoria ni datos de nacimiento.',
  shareText: (score, tier) => `Mi almanaque de 2027: ${score} de 10, ${tier}`,
  shareImageKicker: 'Almanaque de 2027',
  shareImageTitle: 'Mi 2027',
  shareBasis: (confidence) => `Planetas lentos en 2027 · ${confidence}`,

  // ── A month ──────────────────────────────────────────────────────────
  monthTitle: (name) => `${name} de 2027`,
  character: { focus: 'Un mes de enfoque', balanced: 'Un mes equilibrado', reset: 'Un mes de pausa' } as Record<MonthCharacter, string>,
  pace: (score) => `Ritmo ${score} de 10`,
  turnsTitle: 'Momentos clave',
  stripKey: { focus: 'Día de enfoque', reset: 'Día de pausa', turn: 'Momento clave' },
  turnsEmpty: 'Nada grande toca tu carta este mes. El cielo compartido sigue contando.',
  sharedTag: 'Cielo compartido',
  focusTitle: 'Días de enfoque',
  focusLede: 'Los días más claros para empezar cosas o darles impulso, según las reglas tradicionales para elegir un día.',
  focusEmpty: 'Ningún día de este mes se lee como claramente bueno para empezar; la tradición esperaría una ventana mejor.',
  resetTitle: 'Días de pausa',
  resetLede: 'Días que la tradición deja libres de comienzos. Buenos para revisar, descansar y terminar.',
  resetEmpty: 'Ningún día de este mes destaca como uno que convenga dejar libre.',
  daysPending: 'Calculando los días de este mes…',
  fillingMonth: (name, done) => `Calculando ${lower(name)}: ${done} de 12 meses listos.`,
  daysFailed: 'No se pudieron calcular los días de enfoque y de pausa de este mes. El resto del mes sigue en pie.',
  reflectionTitle: 'Una pregunta para el mes',
  mechanicsTitle: (name) => `El cielo detrás de ${lower(name)}`,
  underWay: Y.underWay,
  sharedTitle: (body, label) => `${P(body)} ${label}`,
  runningHead: 'Tu almanaque de 2027',

  // ── The Meridian Plate ───────────────────────────────────────────────
  plateMonths: 'Los doce meses de 2027',
  plateRest: (eclipses, loops) => `El cielo de 2027: ${number(eclipses)} eclipses y ${number(loops, true)} retrogradaciones de Mercurio. Elige un mes para ver sus fechas.`,

  // ── The example January in the hero ──────────────────────────────────
  specimenChip: 'Un ejemplo',
  specimenLabel: 'Un enero de 2027 de ejemplo, tomado del almanaque',
  specimenFocus: 'Buenos para empezar algo nuevo.',
  specimenReset: 'Buenos para descansar y revisar.',
  specimenTurn: 'Momento clave',
  specimenBasis: (signs, confidence) => `${signs}. ${Y.confidence(confidence)}.`,

  // ── The rest of the year ─────────────────────────────────────────────
  appendixTitle: 'El resto de 2027',
  appendixLede: 'Las fechas que todos comparten de febrero a diciembre, en tu propio reloj.',
  chaptersLede: 'Las fechas que todos comparten en 2027, mes a mes y por día UTC. Dentro de tu almanaque pasan a tu propio reloj.',
  chapterJanuary: 'En tu almanaque, enero trae además tu ritmo, tus días de enfoque y de pausa, los momentos clave que tocan tu carta y una pregunta para el mes.',
  chapterOpen: 'Abre tu enero',
  chapterQuiet: 'Un mes tranquilo en el cielo compartido.',

  // ── The page's questions ─────────────────────────────────────────────
  faq: [
    {
      q: '¿Qué trae tu enero de 2027?',
      a: 'Tu enero completo: el ritmo del mes, los momentos clave que tocan tu carta, tres días de enfoque, los días de pausa, una pregunta para el mes, un archivo de calendario y una edición para imprimir.',
    },
    {
      q: '¿Mis datos de nacimiento salen de este dispositivo?',
      a: 'No. Tu almanaque se calcula en este dispositivo, a partir de una carta guardada en este navegador o de los datos que escribes. Tus datos de nacimiento no se envían, no se guardan y no aparecen en ningún enlace.',
    },
    { q: '¿Y si no sé mi hora de nacimiento?', a: `Deja la hora en blanco: basta con una fecha y un lugar de nacimiento. ${Y.unknownTime}` },
    {
      q: '¿Puedo imprimirlo o añadirlo a mi calendario?',
      a: 'Sí. Imprímelo o guárdalo como PDF desde tu navegador, pensado para papel blanco: la portada, después enero en su propia página y, al final, las fechas que comparte el resto del año. El archivo de calendario pone en tu app de calendario el ritmo de enero, sus días de enfoque, sus días de pausa y sus momentos clave. Ninguno de los dos lleva fecha, hora o lugar de nacimiento.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Tu enero de 2027',
    text: 'lee tu enero de 2027 con esta puntuación y añade los momentos clave que tocan tu carta, tus días de enfoque y de pausa, un archivo de calendario y una edición para imprimir, calculado en tu navegador.',
  },

  // ── The calendar file ────────────────────────────────────────────────
  calendarName: 'Zodiacs.org · Mi almanaque de 2027',
  monthEvent: (name, score) => `${name}: ritmo ${score} de 10`,
  focusEvent: 'Día de enfoque',
  resetEvent: 'Día de pausa',
  calendarForecast: Y.calendarForecast,
  calendarMore: (url) => `Más: ${url}`,

  // ── The sky behind the month ─────────────────────────────────────────
  mechanicsPace: (score, support, pressure) => `Ritmo ${score} de 10, a partir de los contactos diarios de los planetas lentos con tu Sol, Luna, Mercurio, Venus y Marte: apoyo medio ${decimal(support)}, presión media ${decimal(pressure)}. Un mes corriente ronda el 5.`,
  mechanicsLead: (title, span) => (span
    ? `Contacto más fuerte: ${title}, en orbe del ${span.from} al ${span.to} y más cerca el ${span.peak}.`
    : `Contacto más fuerte: ${title}.`),
  mechanicsNoLead: 'Ningún planeta lento entra en orbe con tu Sol, Luna, Mercurio, Venus o Marte este mes.',
  mechanicsPersonal: 'Tu carta añade el signo de la Luna frente a tu signo solar y los contactos exactos de Venus, Marte, Júpiter y Saturno con tu Sol y tu Venus, y con tu Luna cuando se conoce la hora de nacimiento.',
  mechanicsZone: (zone) => `Los días se cuentan en tu propio reloj, en la zona horaria ${zone}.`,
  mechanicsTurns: 'Los planetas lentos se quedan cerca durante semanas antes y después de una fecha exacta, así que lee cada momento clave como una temporada con un punto más intenso.',

  // ── The language itself ──────────────────────────────────────────────
  locale: 'es',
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
  driverTitle: (lead) => `${P(lead.planet)} ${ASPECT_TITLE[lead.aspect] ?? lead.aspect} tu ${P(lead.point)}`,
  tierLabel: {
    open: 'Un año muy abierto',
    supportive: 'Un año favorable',
    balanced: 'Un año equilibrado',
    pressure: 'Un año de presión constante',
    'heavy-pressure': 'Un año de mucha presión',
  } as Record<ScoreTier['key'], string>,
  tierInline: {
    open: 'un año muy abierto',
    supportive: 'un año favorable',
    balanced: 'un año equilibrado',
    pressure: 'un año de presión constante',
    'heavy-pressure': 'un año de mucha presión',
  } as Record<ScoreTier['key'], string>,
  characterInline: { focus: 'un mes de enfoque', balanced: 'un mes equilibrado', reset: 'un mes de pausa' } as Record<MonthCharacter, string>,
  confidence: (value) => Y.confidence(value),
  confidenceNote: Y.confidenceNote,
  confidenceQuestion: '¿Qué significa la confianza de lectura?',

  // ── The good day finder's sentences ──────────────────────────────────
  focusCaution: 'Un día mixto',
  goodDaysNote: 'Días leídos con las reglas tradicionales de la astrología electiva: la Luna, la Luna vacía de curso, las retrogradaciones, los eclipses y los aspectos de la Luna ese día.',
  ...dayLanguage(DAYS),
  days: DAYS,
  minorRules: [
    ['el juego, el romance y crear cosas', 'el juego y crear cosas'],
    ['la intimidad, la confianza y lo que compartes', 'la confianza y lo que compartes'],
    ['forma de amar', 'forma de cuidar'],
    ['compromisos del corazón', 'compromisos personales'],
    ['románticos', 'personales'],
    ['románticas', 'personales'],
    ['romántico', 'personal'],
    ['romántica', 'personal'],
    ['romance', 'juego'],
    ['atracción', 'interés'],
    ['intimidad', 'confianza'],
    ['enamorado', 'cercano'],
    ['enamorada', 'cercana'],
    ['sexual', 'privado'],
    ['química', 'afinidad'],
  ],
  minorRulesAlsoEnglish: false,

  // ── The page around the almanac ──────────────────────────────────────
  chaptersTitle: 'Los doce capítulos',
  methodTitle: 'Cómo se hace el almanaque',
  methodLede: 'Tres cálculos que el sitio ya publica, leídos para una sola carta. Cada mes empieza con una conclusión sencilla, y los planetas que hay detrás están un toque más adentro.',
  methodSteps: [
    {
      title: 'El ritmo de cada mes',
      text: 'De 0 a 10, cuánto del cielo ayuda a tu carta ese mes y cuánto la presiona.',
      from: ['De ', { to: 'year-score', text: 'la puntuación del año que viene' }],
    },
    {
      title: 'Tus momentos clave',
      text: 'Las fechas en que los planetas más lentos del año llegan a los puntos de tu propia carta natal.',
      from: ['De ', { to: 'year-sky', text: 'Tu cielo de 2027' }],
    },
    {
      title: 'Días de enfoque y de pausa',
      text: 'Los días que la tradición favorece para empezar, y los que reserva para terminar y descansar.',
      from: ['Del ', { to: 'good-days', text: 'buscador de días favorables' }],
    },
  ],
  methodMoreTitle: 'De dónde salen las fechas',
  methodMore: [
    'Los cambios de signo y las estaciones retrógradas del cielo compartido llevan las mismas horas que muestran las páginas de eventos del sitio.',
    'Tus propias fechas, puntuaciones y días se calculan en este dispositivo con el motor de cartas del sitio, a partir de las posiciones planetarias de tu carta.',
    'El ritmo de un mes sale de los planetas lentos, de Júpiter a Plutón, al encontrarse con tu Sol, Luna, Mercurio, Venus y Marte; los días de enfoque y de pausa salen de la fase y el signo de la Luna, la Luna vacía de curso, las retrogradaciones, los eclipses y los contactos de la Luna ese día, con tu propia carta añadida.',
  ],
  faqTitle: 'Preguntas y respuestas',
  moreTitle: 'Más sobre 2027',
  moreLinks: {
    yearSky: 'Tu cielo de 2027: los grandes momentos del año para tu carta',
    yearScore: 'La puntuación de tus próximos doce meses',
    goodDays: 'El buscador de días favorables',
    eclipses: 'Los eclipses de 2027',
    mercury: 'Mercurio retrógrado en 2027',
    transits: 'Tránsitos, día a día',
  },
  printTitle: 'Zodiacs.org Almanaque 2027',
  printGiftTitle: 'Zodiacs.org Almanaque 2027, tarjeta de regalo',

  // ── The cover card's own buttons and notes ───────────────────────────
  shareCard: {
    note: 'Se crea en este dispositivo. No muestra nombre ni fecha de nacimiento.',
    make: 'Crear tarjeta',
    making: 'Creando…',
    share: 'Compartir tarjeta',
    save: 'Guardar',
    copyLink: 'Copiar enlace',
    preparing: 'Creando la tarjeta…',
    ready: 'Lista. Compártela o guárdala en tu dispositivo.',
    failed: 'No se pudo crear la tarjeta en este navegador. El enlace de abajo sigue funcionando.',
    shared: 'Compartida.',
    saved: 'Guardada en tu dispositivo.',
    notShared: 'No se compartió.',
    linkShared: 'Enlace compartido.',
    linkCopied: 'Enlace copiado.',
    linkIs: (url) => `El enlace es ${url}`,
  },
};

export const ALMANAC_WORDS_ES = defineAlmanacWords(WORDS);
