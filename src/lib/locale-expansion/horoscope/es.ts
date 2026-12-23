/**
 * Horóscopos por periodo en español: mañana, semana, mes, amor, trabajo y año.
 * Escrito en español a partir de los hechos (./types.ts), no traducido del
 * inglés. Registro: tuteo, frases llanas, sin dramatismo; ninguna promesa
 * sobre salud, dinero o destino. Sin rayas ni guiones largos.
 */
import { signBySlug, signName } from '../../signs';
import { aspectLabel, planetLabel } from '../../i18n/astrology';
import { aspectMeaning, freshVariant } from './fresh';
import { cap, dayMonth, dayMonthYear, loveByPlanet, monthName, monthYear, pick, utcClock, weekday, workSky } from './format';
import type {
  EventFact,
  Fact,
  HoroscopeLocaleModule,
  LocalizedPassage,
  MonthlyContext,
  PeriodContext,
  PeriodSurface,
  PositionFact,
} from './types';

const L = 'es' as const;
const SIGN_ORDER = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const idx = (slug: string) => SIGN_ORDER.indexOf(slug);

const sign = (slug: string) => signName(signBySlug(slug), L);
const planet = (body: string) => planetLabel(L, body);
/** El Sol y la Luna llevan artículo; los planetas, no. */
const subject = (body: string) => (body === 'Sun' ? 'el Sol' : body === 'Moon' ? 'la Luna' : planet(body));
const date = (at: string) => dayMonth(L, at);
/** "del 2 al 8 de noviembre", o "del 30 de noviembre al 6 de diciembre". */
const range = (from: string, through: string) => (from.slice(0, 7) === through.slice(0, 7)
  ? `del ${Number(from.slice(8, 10))} al ${date(through)}`
  : `del ${date(from)} al ${date(through)}`);
/** En el título, una semana entre dos meses va en cifras para caber: "del 30/11 al 6/12". */
const shortRange = (from: string, through: string) => (from.slice(0, 7) === through.slice(0, 7)
  ? range(from, through)
  : `del ${Number(from.slice(8, 10))}/${Number(from.slice(5, 7))} al ${Number(through.slice(8, 10))}/${Number(through.slice(5, 7))}`);
/** "a las 07:02 UTC", pero "a la 01:15 UTC". */
const atClock = (at: string) => `${at.slice(11, 13) === '01' ? 'a la' : 'a las'} ${utcClock(at)}`;
/** Venus concuerda en femenino: "Venus retrógrada". */
const rxWord = (body: string) => (body === 'Venus' ? 'retrógrada' : 'retrógrado');
/** Contracciones obligatorias: "a el" y "de el" no existen en español escrito. */
const tidy = (text: string) => text.replace(/\ba el\b/g, 'al').replace(/\bde el\b/g, 'del').replace(/\s+/g, ' ').trim();

const ORDINAL = ['', 'primera', 'segunda', 'tercera', 'cuarta', 'quinta', 'sexta', 'séptima', 'octava', 'novena', 'décima', 'undécima', 'duodécima'];

/** Lo que cada casa solar pone sobre la mesa, con artículo. */
export const THEME: Record<number, string> = {
  1: 'tu imagen, tus comienzos y la impresión que causas',
  2: 'el dinero, lo que posees y lo que te da estabilidad',
  3: 'los mensajes, las gestiones y tu entorno cercano',
  4: 'el hogar, la familia y tu vida privada',
  5: 'el placer, el romance y lo que creas por gusto',
  6: 'el trabajo diario, los hábitos y tus rutinas',
  7: 'la pareja y los acuerdos de igual a igual',
  8: 'el dinero compartido, las deudas y la confianza íntima',
  9: 'los viajes, el estudio y tus creencias',
  10: 'la carrera, la reputación y lo que se ve de ti en público',
  11: 'las amistades, los grupos y los planes de futuro',
  12: 'el descanso, el retiro y lo que se mueve por dentro',
};

/** Títulos cortos para los encabezados del año. */
const SHORT: Record<number, string> = {
  1: 'Imagen y comienzos',
  2: 'Dinero y prioridades',
  3: 'Mensajes y entorno',
  4: 'Hogar y familia',
  5: 'Placer y creatividad',
  6: 'Rutinas y trabajo diario',
  7: 'Pareja y acuerdos',
  8: 'Lo compartido y la intimidad',
  9: 'Estudio y horizontes',
  10: 'Carrera y reputación',
  11: 'Amistades y proyectos',
  12: 'Descanso y retiro',
};

/** El ámbito de cada casa en pocas palabras, para situar una fecha del año sin repetir su tema entero. */
const AREA: Record<number, string> = {
  1: 'tu imagen',
  2: 'el dinero',
  3: 'los mensajes y el entorno',
  4: 'el hogar y la familia',
  5: 'el placer y la creatividad',
  6: 'el trabajo diario',
  7: 'la pareja y los acuerdos',
  8: 'el dinero compartido',
  9: 'los viajes y el estudio',
  10: 'la carrera',
  11: 'las amistades y los grupos',
  12: 'el descanso',
};

/** Un primer paso concreto por casa. */
const ADVICE: Record<number, string> = {
  1: 'Di qué quieres empezar antes de reaccionar a lo que proponen los demás.',
  2: 'Escribe tres cosas que de verdad valoras y mira si tu día les deja espacio.',
  3: 'Contesta el mensaje pendiente y deja por escrito lo que se acordó.',
  4: 'Mira qué necesitas en casa y resérvale tiempo antes de aceptar otro plan.',
  5: 'Dedica un rato a algo que hagas solo porque quieres, sin pensar en el resultado.',
  6: 'Ordena la lista del día y quita una tarea que no te corresponde.',
  7: 'Habla claro con la otra persona y pregunta en lugar de suponer.',
  8: 'Separa lo que es tuyo, lo que es compartido y lo que se debe.',
  9: 'Lee, pregunta o planea un viaje: algo que te saque de la rutina mental.',
  10: 'Termina lo que otros van a ver y deja claro quién lo hizo.',
  11: 'Escribe a esa amistad o a ese grupo y concreta una fecha.',
  12: 'Guarda una hora sin pantallas y deja que el día baje de ritmo.',
};

/** Una segunda mirada a la misma casa, para no repetir el consejo. */
const REFINE: Record<number, string> = {
  1: 'Un cambio pequeño en cómo te presentas dice más que un gran anuncio.',
  2: 'Lo importante no siempre es lo que más se ve; revisa tus prioridades con calma.',
  3: 'Relee lo que envías: una palabra mal puesta puede costar una tarde.',
  4: 'Arregla una cosa concreta de la casa en vez de planear una reforma entera.',
  5: 'Deja que el juego sea juego; no todo tiene que convertirse en proyecto.',
  6: 'Revisa un hábito que se ha vuelto automático y decide si lo quieres conservar.',
  7: 'Un acuerdo justo se nota en que los dos saben qué toca a cada uno.',
  8: 'Una conversación incómoda sobre dinero o confianza ahorra muchas sospechas.',
  9: 'Una idea nueva vale más cuando la pruebas en algo práctico.',
  10: 'Elige una meta visible y mide el avance con hechos, no con impresiones.',
  11: 'Mira qué grupos te suman de verdad y cuáles sigues por costumbre.',
  12: 'Dormir bien y cerrar temas pendientes también cuenta como avanzar.',
};

/** El ángulo afectivo de cada casa. */
const LOVE: Record<number, string> = {
  1: 'Muéstrate como eres; lo que atrae ahora es la naturalidad.',
  2: 'El cariño se nota en lo tangible: un detalle, una ayuda, tiempo dedicado.',
  3: 'Una conversación sencilla vale más que cualquier gesto grande.',
  4: 'La calma en casa es la base: cuida el espacio que comparten.',
  5: 'Hay ganas de disfrutar; propón un plan que los haga reír a los dos.',
  6: 'El amor también está en lo cotidiano: repartir tareas sin llevar la cuenta.',
  7: 'En la relación, escuchar antes de responder vale más que tener razón.',
  8: 'La cercanía crece cuando hablas de lo que de verdad te importa.',
  9: 'Abre la relación a algo nuevo: un lugar, una idea, un tema distinto.',
  10: 'Cuida que el trabajo no ocupe todo el espacio que le toca a la otra persona.',
  11: 'La amistad es parte del amor ahora; los planes en grupo ayudan.',
  12: 'Hay cosas que se dicen mejor en privado y sin prisa.',
};

/** El ángulo laboral de cada casa. */
const WORK: Record<number, string> = {
  1: 'Toma la iniciativa en una tarea que lleve tu nombre.',
  2: 'Deja claro qué valor aporta tu trabajo y qué condiciones necesitas para hacerlo bien.',
  3: 'Los correos, las llamadas y los trámites piden orden y respuesta rápida.',
  4: 'Organiza el lugar desde donde trabajas para que no te robe energía.',
  5: 'Un proyecto creativo o una propuesta propia merece tu mejor hora.',
  6: 'Ordena procesos y plazos; la constancia cuenta más que el esfuerzo puntual.',
  7: 'Negocia con claridad: socios, clientes y acuerdos firmados.',
  8: 'Mira deudas, recursos compartidos y lo que depende de otros.',
  9: 'Formarte, publicar o llegar a un público nuevo da resultado a largo plazo.',
  10: 'Tu reputación se juega en lo que entregas; termina lo que tiene más visibilidad.',
  11: 'Los contactos y el trabajo en equipo abren puertas.',
  12: 'Trabaja en lo que todavía no se ve y no pidas aplausos antes de tiempo.',
};

/** Una segunda mirada laboral a la misma casa, para no repetir la primera. */
const WORK_MORE: Record<number, string> = {
  1: 'Preséntate en la reunión con una propuesta concreta, no solo con disponibilidad.',
  2: 'Fíjate en qué tareas te hacen avanzar y cuáles solo te ocupan tiempo.',
  3: 'Un correo claro hoy evita tres aclaraciones mañana.',
  4: 'Marca la hora en que termina tu jornada y respétala.',
  5: 'Presenta tu idea aunque no esté perfecta; el borrador también cuenta.',
  6: 'Revisa un proceso que se repite cada semana y quita un paso que sobra.',
  7: 'Pon por escrito lo que acordaste con un cliente o un compañero.',
  8: 'Aclara quién responde de cada parte de un proyecto compartido.',
  9: 'Dedica una hora a aprender algo que tu trabajo pedirá dentro de unos meses.',
  10: 'Pide una opinión sincera sobre tu trabajo a alguien cuyo criterio respetes.',
  11: 'Comparte el mérito con el equipo; la confianza también se construye así.',
  12: 'Cierra los asuntos pendientes antes de abrir uno nuevo.',
};

/** Cómo funciona mejor cada signo, en una frase. */
const KEY: Record<string, string> = {
  aries: 'A Aries le va mejor un primer paso limpio que una carrera desordenada.',
  taurus: 'A Tauro le conviene avanzar a su ritmo y no ceder lo que de verdad le da seguridad.',
  gemini: 'Para Géminis, la claridad está en elegir una conversación y llevarla hasta el final.',
  cancer: 'Para Cáncer, cuidar no significa cargar con todo: también cuenta lo que necesitas tú.',
  leo: 'Para Leo, la presencia pesa más cuando el fondo importa más que el espectáculo.',
  virgo: 'A Virgo le basta con mejorar una cosa y hacerla bien; no hace falta corregirlo todo.',
  libra: 'Para Libra, el equilibrio llega cuando dices lo que prefieres en lugar de adivinar lo que quieren los demás.',
  scorpio: 'Para Escorpio, la fuerza está en saber qué conservar y qué soltar sin dramatismo.',
  sagittarius: 'A Sagitario le sirve más una dirección clara que diez posibilidades abiertas.',
  capricorn: 'Para Capricornio, el progreso se mide en pasos que se puedan mantener.',
  aquarius: 'Para Acuario, una idea vale cuando encuentra un lugar concreto donde aplicarse.',
  pisces: 'Para Piscis, poner límites claros protege la sensibilidad en vez de apagarla.',
};

/** El hilo de cada signo para el año. */
const YEAR: Record<string, string> = {
  aries: 'Este año premia la iniciativa que se sostiene: empezar es fácil para ti, lo valioso es terminar.',
  taurus: 'Este año te pide revisar qué te da seguridad de verdad y soltar lo que solo es costumbre.',
  gemini: 'Este año gira en torno a elegir: menos frentes abiertos y más conversaciones que lleguen a algo.',
  cancer: 'Este año trata de cuidar sin desgastarte y de que tu casa sea refugio, no obligación.',
  leo: 'Este año te pide separar el ser visto del ser conocido y valorar lo que tendría sentido aunque nadie aplaudiera.',
  virgo: 'Este año pide orden sin perfeccionismo: mejorar lo que importa y dejar pasar lo demás.',
  libra: 'Este año pone a prueba tus acuerdos: cuáles son justos y cuáles mantienes por evitar un conflicto.',
  scorpio: 'Este año habla de confianza: en quién la pones, qué compartes y qué decides guardar.',
  sagittarius: 'Este año te invita a convertir la curiosidad en un plan con fechas.',
  capricorn: 'Este año confirma lo que has construido y señala qué estructura ya no te hace falta.',
  aquarius: 'Este año une tus ideas con la gente adecuada: los proyectos crecen en compañía.',
  pisces: 'Este año te ayuda a dar forma a lo que intuyes, con límites que te protejan.',
};

/** La pregunta de cada signo para las tres fechas del año, distinta de lo que su página ya dice. */
const YEAR_QUESTION: Record<string, string> = {
  aries: '¿qué decisión tomaste a tiempo y cuál por impaciencia?',
  taurus: '¿qué gasto de tiempo o de dinero te dio tranquilidad?',
  gemini: '¿qué aprendiste que ya puedes explicar en dos frases?',
  cancer: '¿qué pediste para ti, y no solo para los demás?',
  leo: '¿a quién le diste el mérito que le tocaba?',
  virgo: '¿qué tarea delegaste y cuál sigues haciendo tú por costumbre?',
  libra: '¿qué decisión tomaste sin esperar a que todos estuvieran de acuerdo?',
  scorpio: '¿qué sospecha resultó cierta y cuál no?',
  sagittarius: '¿qué opinión tuya cambió con lo que viste?',
  capricorn: '¿qué compromiso aceptaste y cuál podrías haber rechazado?',
  aquarius: '¿qué experiencia tuya podría repetir otra persona siguiendo tus pasos?',
  pisces: '¿qué sentimiento llegaste a convertir en una petición o en una pausa?',
};

const KIND_LOVE: Record<string, string> = {
  aries: 'En el amor, Aries necesita franqueza y espacio para moverse.',
  taurus: 'En el amor, Tauro valora la constancia por encima de las promesas.',
  gemini: 'En el amor, Géminis necesita conversación y sorpresa a partes iguales.',
  cancer: 'En el amor, Cáncer se abre cuando se siente en un lugar seguro.',
  leo: 'En el amor, Leo brilla cuando la admiración va en las dos direcciones.',
  virgo: 'En el amor, Virgo demuestra el cariño con hechos pequeños y precisos.',
  libra: 'En el amor, Libra busca reciprocidad, no solo armonía.',
  scorpio: 'En el amor, Escorpio necesita verdad antes que intensidad.',
  sagittarius: 'En el amor, Sagitario quiere compartir camino sin perder libertad.',
  capricorn: 'En el amor, Capricornio confía en lo que se demuestra con el tiempo.',
  aquarius: 'En el amor, Acuario necesita amistad dentro de la pareja.',
  pisces: 'En el amor, Piscis da mucho; conviene que también reciba.',
};

const KIND_WORK: Record<string, string> = {
  aries: 'En el trabajo, Aries rinde cuando puede abrir camino.',
  taurus: 'En el trabajo, Tauro rinde con plazos realistas y recursos claros.',
  gemini: 'En el trabajo, Géminis rinde cuando puede explicar y conectar.',
  cancer: 'En el trabajo, Cáncer rinde cuando el equipo se siente cuidado.',
  leo: 'En el trabajo, la visibilidad ayuda a Leo cuando lo que hay debajo está listo.',
  virgo: 'En el trabajo, Virgo rinde cuando puede mejorar un proceso concreto.',
  libra: 'En el trabajo, Libra rinde negociando y equilibrando intereses.',
  scorpio: 'En el trabajo, Escorpio rinde investigando a fondo.',
  sagittarius: 'En el trabajo, Sagitario rinde cuando ve hacia dónde va el proyecto.',
  capricorn: 'En el trabajo, Capricornio rinde con objetivos medibles.',
  aquarius: 'En el trabajo, Acuario rinde proponiendo otra forma de hacer las cosas.',
  pisces: 'En el trabajo, Piscis rinde cuando la tarea tiene un sentido claro.',
};

/** El primer elemento de un tema: "la carrera" de "la carrera, la reputación y …". */
const firstTheme = (house: number) => THEME[house].split(/, | y /u)[0];

/**
 * El marco de un aspecto: las casas que une. Cada forma empieza con palabras
 * distintas, para que los aspectos de un mismo mes no arranquen igual (ZOD-447).
 */
const ASPECT_FRAMES = (h1: number, h2: number) => [
  `Conecta ${THEME[h1]} con ${THEME[h2]}.`,
  `De un lado están ${THEME[h1]}; del otro, ${THEME[h2]}.`,
  `El vínculo pasa por ${firstTheme(h1)} y ${firstTheme(h2)}.`,
  `Entran en juego ${THEME[h1]}, por un lado, y ${THEME[h2]}, por otro.`,
];
/** Cuando el aspecto cae entero en una sola casa. */
const ASPECT_FRAMES_ONE = (h: number) => [
  `Todo pasa por ${THEME[h]}.`,
  `El aspecto se queda en un solo ámbito: ${THEME[h]}.`,
  `Un solo ámbito está en juego: ${THEME[h]}.`,
];
/** El tono de cada tipo de aspecto, en tres formas que se sostienen solas. */
const ASPECT_TONES: Record<string, string[]> = {
  conjunction: [
    'Las dos fuerzas actúan juntas.',
    'Sus efectos se suman: un solo gesto puede contar doble.',
    'Lo que se mueve en un punto arrastra al resto.',
  ],
  sextile: [
    'Es una oportunidad tranquila; aprovéchala con un paso pequeño y concreto.',
    'Se abre una puerta discreta: basta un gesto concreto para cruzarla.',
    'Una ocasión modesta pide solo un primer paso.',
  ],
  square: [
    'Hay fricción; ajusta una cosa antes de forzar otra.',
    'Una tensión pide un ajuste, no un empujón.',
    'Mejor corregir un detalle que empujar más fuerte.',
  ],
  trine: [
    'Las cosas fluyen; buen momento para avanzar sin forzar.',
    'Todo avanza con menos esfuerzo de lo habitual: aprovecha para seguir adelante.',
    'El terreno es favorable: un esfuerzo pequeño rinde mucho.',
  ],
  opposition: [
    'Hay dos tirones contrarios; busca el punto medio.',
    'Hace falta equilibrio entre dos demandas opuestas.',
    'En vez de elegir un bando, busca lo que sirva a los dos lados.',
  ],
};

function houseIn(house: number): string {
  return `tu ${ORDINAL[house]} casa`;
}

/** "la Luna está en Escorpio, en tu cuarta casa"; "Saturno sigue retrógrado en Aries, en tu décima casa". */
function positionClause(fact: PositionFact): string {
  const verb = fact.retrograde ? `sigue ${rxWord(fact.body)}` : 'está';
  return `${subject(fact.body)} ${verb} en ${sign(fact.sign)}, en ${houseIn(fact.house)}`;
}

/**
 * Las posiciones como lista, con los cuerpos del mismo signo juntos:
 * "la Luna y Mercurio en Escorpio", no "la Luna en Escorpio y Mercurio en Escorpio".
 */
function placesList(facts: PositionFact[]): string {
  const groups: Array<{ sign: string; names: string[] }> = [];
  for (const fact of facts) {
    const name = `${subject(fact.body)}${fact.retrograde ? ` ${rxWord(fact.body)}` : ''}`;
    const group = groups.find((entry) => entry.sign === fact.sign);
    if (group) group.names.push(name);
    else groups.push({ sign: fact.sign, names: [name] });
  }
  const and = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} y ${items.at(-1)}` : items[0] ?? '');
  return and(groups.map((group) => `${and(group.names)} en ${sign(group.sign)}`));
}

/** Frase sobre un evento, sin la fecha. */
function eventClause(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  switch (fact.eventKind) {
    case 'ingress':
      return `${subject(fact.body!)} entra en ${where}`;
    case 'station':
      return fact.eventType === 'retrograde'
        ? `${subject(fact.body!)} se detiene y empieza a retroceder en ${where}`
        : `${subject(fact.body!)} retoma su marcha directa en ${where}`;
    case 'lunation':
      return fact.eventType === 'full' ? `llega la Luna llena en ${where}` : `llega la Luna nueva en ${where}`;
    case 'eclipse':
      return fact.eventType === 'solar' ? `hay un eclipse de Sol en ${where}` : `hay un eclipse de Luna en ${where}`;
    case 'aspect': {
      const a = subject(fact.a!);
      const b = subject(fact.b!);
      const type = fact.eventType ?? 'conjunction';
      if (type === 'conjunction') return `${a} forma una conjunción con ${b}`;
      if (type === 'opposition') return `${a} se opone a ${b}`;
      const article = type === 'square' ? 'una' : 'un';
      return `${a} forma ${article} ${aspectLabel(L, type)} con ${b}`;
    }
  }
}

/** El evento como nombre, para la lista del cielo: "Luna nueva en Sagitario". */
function eventNoun(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  if (fact.eventKind === 'lunation') return fact.eventType === 'full' ? `Luna llena en ${where}` : `Luna nueva en ${where}`;
  if (fact.eventKind === 'eclipse') return fact.eventType === 'solar' ? `Eclipse de Sol en ${where}` : `Eclipse de Luna en ${where}`;
  return cap(eventClause(fact));
}

const FAST = ['Sun', 'Mercury', 'Venus', 'Mars'];

/** Las formas de lo que significa el evento en la casa en la que cae (los aspectos, aparte). */
function meaningVariants(fact: EventFact): { pool: string; lines: string[] } {
  const h = fact.houses[0];
  const theme = THEME[h];
  switch (fact.eventKind) {
    case 'ingress':
      // The Sun and the fast planets stay weeks, not years: no "long stage" for them.
      return FAST.includes(fact.body ?? '')
        ? {
          pool: 'ingress:fast',
          lines: [
            `Durante las próximas semanas, el foco está en ${theme}.`,
            `Hasta su próximo cambio de signo, pasan a primer plano ${theme}.`,
            `Por unas semanas, ${theme} piden más espacio en tus días.`,
            `En este tramo, ${theme} merecen más tiempo.`,
            `El centro de las próximas semanas: ${theme}.`,
          ],
        }
        : {
          pool: 'ingress:slow',
          lines: [
            `Se abre una etapa larga para ${theme}.`,
            `Empieza un capítulo nuevo para ${theme}.`,
            `A partir de ahí, conviene cambiar la forma de llevar ${theme}.`,
          ],
        };
    case 'station':
      return fact.eventType === 'retrograde'
        ? {
          pool: 'station:retrograde',
          lines: [
            `Toca revisar ${theme} antes de comprometerte con nada nuevo.`,
            `Es tiempo de repasar sin prisa ${theme}.`,
            `Conviene volver sobre ${theme} para corregir lo que haga falta.`,
          ],
        }
        : {
          pool: 'station:direct',
          lines: [
            `Lo que estaba en pausa en ${theme} vuelve a moverse.`,
            `${cap(theme)} recuperan el impulso.`,
            `Las decisiones aplazadas sobre ${theme} pueden avanzar de nuevo.`,
          ],
        };
    case 'lunation':
      return fact.eventType === 'full'
        ? { pool: 'lunation:full', lines: [`Algo que venía madurando en ${theme} llega a su punto.`, `Se cierra un ciclo en ${theme}.`] }
        : { pool: 'lunation:new', lines: [`Buen momento para empezar algo nuevo en lo que toca a ${theme}.`, `Empieza un ciclo nuevo para ${theme}.`] };
    case 'eclipse':
      return {
        pool: 'eclipse',
        lines: [
          `Marca un giro en ${theme}; conviene no forzar decisiones ese mismo día.`,
          `Señala un cambio de rumbo en ${theme}; deja que las cosas se asienten antes de decidir.`,
          `Algo da un giro en ${theme}; mejor observar unos días que reaccionar en caliente.`,
        ],
      };
    case 'aspect':
      return { pool: 'aspect', lines: [] };
  }
}

/**
 * Lo que significa el evento. Con `used` (la página), en una forma que la
 * página todavía no ha dicho, o nada: la frase con la fecha basta. La forma
 * cuenta sin la casa, así el mismo molde no se repite con otro tema (ZOD-447).
 */
function eventMeaning(fact: EventFact, used?: Set<string>): string {
  const [h1, h2] = fact.houses;
  if (!h1) return '';
  const day = Number(fact.at.slice(8, 10)) + Number(fact.at.slice(5, 7));
  if (fact.eventKind === 'aspect') {
    const two = Boolean(h2 && h2 !== h1);
    const type = fact.eventType ?? 'conjunction';
    // The first aspect on a page keeps the frame and tone it had before ZOD-447.
    return aspectMeaning(two ? ASPECT_FRAMES(h1, h2) : ASPECT_FRAMES_ONE(h1), ASPECT_TONES[type] ?? [], type, two, 0, used);
  }
  const { pool, lines } = meaningVariants(fact);
  // Lunations and fast ingresses had one form before ZOD-447: the first on a page keeps it.
  const seed = pool.startsWith('lunation') || pool === 'ingress:fast' ? 0
    : day + (fact.eventKind === 'eclipse' && fact.eventType !== 'solar' ? 1 : 0);
  return freshVariant(lines, pool, seed, used);
}

function factSentence(fact: Fact, when: 'tomorrow' | 'dated', used?: Set<string>): string {
  if (fact.kind === 'position') {
    const lead = when === 'tomorrow' ? 'Mañana ' : '';
    return `${cap(`${lead}${positionClause(fact)}`)}.`;
  }
  // Sin coma tras una fecha corta ("El 17 de febrero hay..."); la hora va entre comas.
  const at = `El ${date(fact.at)}${fact.eventKind === 'lunation' || fact.eventKind === 'eclipse' || fact.eventKind === 'aspect' ? `, ${atClock(fact.at)},` : ''}`;
  return `${at} ${eventClause(fact)}. ${eventMeaning(fact, used)}`.trim();
}

/** First mention of a house gets its first step, the second its refinement, and later ones nothing more. */
function adviser() {
  const seen = new Map<number, number>();
  return (house: number) => {
    const count = seen.get(house) ?? 0;
    seen.set(house, count + 1);
    return count === 0 ? ADVICE[house] : count === 1 ? REFINE[house] : '';
  };
}

/** Devuelve la primera línea de la lista que aún no ha salido en la página; así ningún consejo se repite. */
function once() {
  const used = new Set<string>();
  return (...lines: string[]) => {
    const line = lines.find((candidate) => candidate && !used.has(candidate)) ?? '';
    if (line) used.add(line);
    return line;
  };
}

const firstHouse = (facts: Fact[]) => facts.find((fact) => fact.kind === 'position')?.house
  ?? (facts.find((fact) => fact.kind === 'event') as EventFact | undefined)?.houses[0] ?? 1;

// ── Superficies ──

function tomorrow(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const advise = adviser();
  const stated = new Set<string>();
  const key = (fact: Fact) => (fact.kind === 'position' ? `${fact.body}:${fact.sign}:${fact.retrograde}` : `${fact.eventKind}:${fact.at}`);
  const used = new Set<string>();
  // Solo la primera posición de la página lleva "Mañana": toda la página habla de mañana.
  let led = false;
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    let advice = advise(h);
    // Las posiciones ya dichas en la página se recogen en una sola cláusula, sin repetir "Mañana".
    const repeated = facts.filter((fact): fact is PositionFact => fact.kind === 'position' && stated.has(key(fact)));
    const fresh = facts.filter((fact) => !repeated.includes(fact as PositionFact));
    facts.forEach((fact) => stated.add(key(fact)));
    const sentences = fresh.map((fact) => {
      if (fact.kind !== 'position') return factSentence(fact, 'dated', used);
      const lead = !led;
      led = true;
      return factSentence(fact, lead ? 'tomorrow' : 'dated');
    });
    if (repeated.length) {
      const joined = placesList(repeated);
      if (advice) advice = `Con ${joined}, ${advice.charAt(0).toLowerCase()}${advice.slice(1)}`;
      else sentences.push(`${cap(joined)} ${repeated.length > 1 ? 'siguen' : 'sigue'} marcando el día.`);
    }
    if (index === 0) {
      return { text: `${sentences.join(' ')} Eso pone en primer plano ${THEME[h]}. ${advice} ${KEY[s]}` };
    }
    if (index === ctx.passages.length - 1) {
      return { text: `${sentences.join(' ')} ${advice} ${pick(CLOSE_TOMORROW, idx(s))}` };
    }
    return { text: `${sentences.join(' ')} ${advice}` };
  });
}

const CLOSE_TOMORROW = [
  'Prepara esta noche el primer paso y el día empezará más ligero.',
  'Anota hoy lo que no quieres olvidar mañana.',
  'Si algo puede esperar a pasado mañana, déjalo esperar.',
  'Empieza por lo que depende solo de ti.',
];

function weekly(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const advise = adviser();
  const used = new Set<string>();
  const last = ctx.passages.length - 1;
  return ctx.passages.map(({ facts, index }) => {
    const moons = facts.filter((fact): fact is PositionFact => fact.kind === 'position');
    if (index === 0 && moons.length >= 2) {
      const [start, ...rest] = moons;
      const end = rest.at(-1)!;
      const mid = rest.length > 1 ? rest[0] : undefined;
      // Una frase por tramo: la Luna es el sujeto de cada una, y los paréntesis no se mezclan con punto y coma.
      const endText = `${sign(end.sign)} (${THEME[end.house]})`;
      // Las posiciones son fotos del mediodía UTC, no la hora del cambio de signo: dicen dónde está la Luna
      // ese día ("hacia el jueves ya está en Libra"), nunca el día en que entra ni el día en que llega.
      const after = mid
        ? `Hacia el ${weekday(L, mid.at)} ya está en ${sign(mid.sign)} (${THEME[mid.house]}), y la semana termina con la Luna en ${endText}.`
        : `La semana termina con la Luna en ${endText}.`;
      return {
        text: `La semana ${range(ctx.from, ctx.through)} empieza con la Luna en ${sign(start.sign)} (${THEME[start.house]}). ${after} ${KEY[s]}`,
      };
    }
    const h = firstHouse(facts);
    const event = facts.find((fact): fact is EventFact => fact.kind === 'event');
    if (event) return { text: factSentence(event, 'dated', used) };
    const advice = advise(h);
    if (index === 1) return { text: `Los primeros días piden atención a ${THEME[h]}. ${advice}` };
    if (index === last) return { text: `La semana cierra con ${THEME[h]}. ${advice} ${pick(CLOSE_WEEK, idx(s))}` };
    return { text: `A mitad de semana, el foco pasa a ${THEME[h]}. ${advice}` };
  });
}

const CLOSE_WEEK = [
  'Para el repaso del domingo, quédate con una cosa que funcionó y otra que cambiarías.',
  'Antes de que empiece la siguiente semana, decide qué no vas a repetir.',
  'Cierra la semana con algo terminado, aunque sea pequeño.',
];

const CLOSE_MONTH = [
  'Al final del mes, quédate con una cosa que funcionó y otra que cambiarías.',
  'Antes de que empiece el mes siguiente, decide qué no vas a repetir.',
  'Cierra el mes con algo terminado, aunque sea pequeño.',
];

function love(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const line = once();
  const used = new Set<string>();
  return loveByPlanet(ctx.passages, (facts, venus) => {
    const h = firstHouse(facts);
    const sentences = facts.map((fact) => factSentence(fact, 'dated', used)).join(' ');
    if (venus) return { text: `${sentences} ${line(LOVE[h])} ${KIND_LOVE[s]}` };
    // Las líneas de cierre giran con el signo y el día, no con la casa: la casa de la Luna sumada al signo da el mismo
    // número para los doce signos, y cuando Venus y la Luna comparten signo los doce cerraban igual (ZOD-448).
    const start = (idx(s) + Number(ctx.from.slice(8, 10))) % LOVE_CLOSE.length;
    const closers = [...LOVE_CLOSE.slice(start), ...LOVE_CLOSE.slice(0, start)];
    // Primero la línea de la casa hacia la que se inclina el clima; las de cierre, si esa ya salió. "Se inclina", no
    // "se mueve": la casa 12 ya dice "lo que se mueve por dentro".
    return { text: `${sentences} El clima emocional se inclina hacia ${THEME[h]}. ${line(LOVE[h], ...closers)}` };
  });
}

const LOVE_CLOSE = [
  'Una pregunta sincera aclara más que una suposición.',
  'Escucha la respuesta de la otra persona antes de sacar conclusiones.',
  'No hace falta resolverlo todo hoy; basta con no callar lo que sientes.',
  'Di lo que necesitas con una frase sencilla.',
];

function career(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const line = once();
  const used = new Set<string>();
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const sentences = workSky(facts, (fact) => factSentence(fact, 'dated', used), (sun, other) =>
      `El Sol y ${subject(other.body)}${other.retrograde ? ` ${rxWord(other.body)}` : ''} están en ${sign(sun.sign)}, en ${houseIn(sun.house)}.`);
    if (index === 0) return { text: `${sentences} ${line(WORK[h], WORK_MORE[h])} ${KIND_WORK[s]}` };
    // Not "El trabajo también mira hacia el trabajo diario": the sixth house's theme already names work.
    return { text: `${sentences} En lo laboral, también entran en juego ${THEME[h]}. ${line(WORK[h], WORK_MORE[h])}` };
  });
}

// ── El año ──

const QUARTERS: Array<[number, number]> = [[1, 3], [4, 6], [7, 9], [10, 12]];

/** Las casas de los hechos, de la más frecuente a la menos. */
function rankedHouses(facts: Fact[]): number[] {
  const counts = new Map<number, number>();
  for (const fact of facts) {
    const houses = fact.kind === 'position' ? [fact.house] : fact.houses;
    for (const house of houses) counts.set(house, (counts.get(house) ?? 0) + 1);
  }
  return [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0] - right[0]).map(([house]) => house);
}

/**
 * La casa que titula cada trimestre. Si la más frecuente ya tituló el
 * trimestre anterior, pasa a la siguiente más frecuente, así dos trimestres
 * seguidos nunca comparten encabezado; y prefiere casas que aún no han
 * titulado ninguno, para que la línea de cierre no se repita en la página.
 */
function quarterHouses(passages: PeriodContext['passages']): Map<number, number> {
  const chosen = new Map<number, number>();
  const used = new Set<number>();
  let previous = 0;
  for (const { facts, index } of passages) {
    if (index < 1 || index > 4) continue;
    const ranked = rankedHouses(facts);
    const house = ranked.find((h) => !used.has(h)) ?? ranked.find((h) => h !== previous) ?? ranked[0] ?? 1;
    chosen.set(index, house);
    used.add(house);
    previous = house;
  }
  return chosen;
}

/** Un evento de la página, para no explicarlo dos veces. */
const eventKey = (fact: EventFact) => `${fact.eventKind}:${fact.eventType ?? ''}:${fact.body ?? ''}:${fact.at}`;

/**
 * Dónde cae una fecha que no lleva su sentido detrás, en pocas palabras y en formas que se turnan por la página: el
 * primer ámbito que el trimestre aún no nombró, o la vuelta a uno que ya nombró (ZOD-448). `tidy` contrae "de el".
 */
const AREA_FIRST: Array<(house: number) => string> = [
  (house) => `, en el terreno de ${AREA[house]}`,
  (house) => `, en el ámbito de ${AREA[house]}`,
  (house) => `, en lo que toca a ${AREA[house]}`,
];
const AREA_AGAIN: Array<(house: number) => string> = [
  (house) => `, de nuevo en el terreno de ${AREA[house]}`,
  (house) => `, otra vez en el ámbito de ${AREA[house]}`,
  (house) => `, una vez más en lo que toca a ${AREA[house]}`,
];

/**
 * Las fechas de un trimestre. Un trimestre nombra cada tema una vez: si las casas del evento ya salieron en el
 * trimestre (la frase de entrada nombra la suya) o el evento ya se explicó en la página, la fecha dice solo dónde cae,
 * en pocas palabras; una fecha en el mismo ámbito que la frase anterior dice "en ese mismo terreno".
 */
function datedList(facts: Fact[], used: Set<string>, named: Set<number>, explained: Set<string>, turn: { first: number; again: number }): string {
  let previous = [...named][0] ?? 0;
  let same = 0;
  return facts
    .filter((fact): fact is EventFact => fact.kind === 'event')
    .map((fact) => {
      const dated = `El ${date(fact.at)} ${eventClause(fact)}`;
      const houses = fact.houses.filter(Boolean);
      const house = houses[0] ?? 0;
      if (!explained.has(eventKey(fact)) && !houses.every((h) => named.has(h))) {
        const meaning = eventMeaning(fact, used);
        if (meaning) {
          explained.add(eventKey(fact));
          for (const h of houses) named.add(h);
          previous = house;
          return `${dated}. ${meaning}`;
        }
      }
      let where = '';
      if (house && house === previous) {
        where = same % 2 === 0 ? ', en ese mismo terreno' : ', también en ese terreno';
        same += 1;
      } else if (house) {
        const again = named.has(house);
        const forms = again ? AREA_AGAIN : AREA_FIRST;
        const n = again ? turn.again++ : turn.first++;
        where = forms[n % forms.length](house);
        named.add(house);
      }
      if (house) previous = house;
      return `${dated}${where}.`;
    })
    .join(' ');
}

/** El evento en pocas palabras, entre paréntesis: "eclipse de Sol en Acuario", "Júpiter entra en Virgo". */
function eventShort(fact: EventFact): string {
  if (fact.eventKind === 'lunation' || fact.eventKind === 'eclipse') {
    const noun = eventNoun(fact);
    return noun.startsWith('Eclipse') ? `e${noun.slice(1)}` : noun;
  }
  return eventClause(fact);
}

/** "el 10 de enero (…), el 26 de julio (…) y el 24 de diciembre (…)" */
function dateRun(events: EventFact[]): string {
  const dates = events.map((fact) => `el ${date(fact.at)} (${eventShort(fact)})`);
  return dates.length > 1 ? `${dates.slice(0, -1).join(', ')} y ${dates.at(-1)}` : dates.join('');
}

const THEMED_HEADINGS = [
  'Amor, amistad y acuerdos claros',
  'Trabajo, dinero y una autoridad que dure',
  'Hogar, descanso y vida privada',
  'Tu propio rumbo',
];

const THEMED_LEADS = [
  'En los afectos, cuenta lo que se puede ver: una petición, un acuerdo que se revisa, un tiempo protegido.',
  'Para el trabajo y el dinero, mide la capacidad, los plazos y lo que entregas, no solo las ganas.',
  'En casa y en el descanso, protege lo básico: sueño, espacio y tiempo sin obligaciones.',
  'En lo personal, el crecimiento sirve cuando cambia una decisión concreta.',
];

function yearly(ctx: PeriodContext, year: string): LocalizedPassage[] {
  const s = ctx.sign;
  const name = sign(s);
  const houses = quarterHouses(ctx.passages);
  const line = once();
  // Lo que la página ya dijo: el sentido de un evento no se repite en el año (ZOD-448), ni el evento se explica dos veces.
  const used = new Set<string>();
  const explained = new Set<string>();
  const turn = { first: idx(s), again: idx(s) };
  return ctx.passages.map(({ facts, index }) => {
    const events = facts.filter((fact): fact is EventFact => fact.kind === 'event');
    if (index === 0) {
      const first = events[0];
      if (first) explained.add(eventKey(first));
      const firstText = first ? ` La primera fecha que conviene marcar es el ${date(first.at)}: ${eventClause(first)}. ${eventMeaning(first, used)}` : '';
      return { heading: `El ${year} de ${name}`, text: `${YEAR[s]}${firstText}` };
    }
    if (index >= 1 && index <= 4) {
      const [from, to] = QUARTERS[index - 1];
      const h = houses.get(index) ?? 1;
      const lead = pick([
        `Este trimestre gira en torno a ${THEME[h]}.`,
        `El foco de estos meses está en ${THEME[h]}.`,
        `Aquí el peso cae sobre ${THEME[h]}.`,
        `Estos tres meses ponen en primer plano ${THEME[h]}.`,
      ], index, idx(s));
      return {
        heading: `De ${monthName(L, from)} a ${monthName(L, to)}: ${SHORT[h].toLowerCase()}`,
        text: `${lead} ${datedList(facts, used, new Set([h]), explained, turn)} ${line(REFINE[h], ADVICE[h])}`.trim(),
      };
    }
    if (index >= 5 && index <= 8) {
      const k = index - 5;
      const extra = k === 0 ? KIND_LOVE[s] : k === 1 ? KIND_WORK[s] : k === 3 ? KEY[s] : '';
      // Estas fechas ya salieron con su sentido en los trimestres: aquí van juntas en una frase, sin repetirlas.
      const dates = events.length
        ? `${events.length > 1 ? 'Las fechas que cuentan aquí son' : 'La fecha que cuenta aquí es'} ${dateRun(events)}.`
        : '';
      return { heading: THEMED_HEADINGS[k], text: `${THEMED_LEADS[k]} ${extra} ${dates}`.replace(/\s+/g, ' ').trim() };
    }
    return {
      heading: 'Tres fechas para repasar el año',
      // Termina en una pregunta de cada signo: la instrucción de las fechas era la última frase de los doce (ZOD-448).
      text: `Apunta tres fechas para revisar cómo va el año: ${dateRun(events)}. En cada una, anota qué cambió y qué quieres mantener. Y una pregunta pensada para ${name}: ${YEAR_QUESTION[s]}`,
    };
  });
}

function period(ctx: PeriodContext): LocalizedPassage[] {
  return periodRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

function periodRaw(ctx: PeriodContext): LocalizedPassage[] {
  switch (ctx.surface) {
    case 'tomorrow': return tomorrow(ctx);
    case 'weekly': return weekly(ctx);
    case 'love': return love(ctx);
    case 'career': return career(ctx);
    case 'yearly-2027': return yearly(ctx, '2027');
  }
}

// ── El mes ──

function monthly(ctx: MonthlyContext): LocalizedPassage[] {
  return monthlyRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

function monthlyRaw(ctx: MonthlyContext): LocalizedPassage[] {
  const s = ctx.sign;
  const label = monthYear(L, ctx.month);
  const lunations = ctx.events.filter((fact) => fact.eventKind === 'lunation' || fact.eventKind === 'eclipse');
  const stations = ctx.events.filter((fact) => fact.eventKind === 'station');
  const ingresses = ctx.events.filter((fact) => fact.eventKind === 'ingress');
  const aspects = ctx.events.filter((fact) => fact.eventKind === 'aspect').slice(0, 4);
  const lead = lunations[0];
  const used = new Set<string>();
  const passages: LocalizedPassage[] = [{
    text: `${cap(label)} para ${sign(s)}. Las casas se cuentan desde tu signo solar, que ocupa la casa 1. ${lead ? `El mes gira en torno a ${THEME[lead.houses[0]]}.` : ''} ${KEY[s]}`.replace(/\s+/g, ' ').trim(),
  }];
  if (lunations.length) passages.push({ heading: 'Lunas del mes', text: lunations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (stations.length) passages.push({ heading: 'Planetas que cambian de marcha', text: stations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (ingresses.length) passages.push({ heading: 'Cambios de signo', text: ingresses.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (aspects.length) passages.push({ heading: 'Aspectos exactos', text: aspects.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  const close = lead ? ADVICE[lead.houses[0]] : REFINE[1];
  passages.push({ heading: 'Para cerrar el mes', text: `${close} ${pick(CLOSE_MONTH, idx(s))}` });
  return passages;
}

// ── Página ──

type ChromeCtx = { surface: PeriodSurface | 'monthly'; from: string; through: string; month?: string };

/** "El horóscopo de Leo para mañana, 9 de noviembre", "El horóscopo del amor de Leo para el 8 de noviembre". */
function periodPhrase(name: string, ctx: ChromeCtx): string {
  switch (ctx.surface) {
    case 'tomorrow': return `El horóscopo de ${name} para mañana, ${date(ctx.from)}`;
    case 'weekly': return `El horóscopo de ${name} de la semana ${range(ctx.from, ctx.through)}`;
    case 'monthly': return `El horóscopo de ${name} de ${monthYear(L, ctx.month!)}`;
    case 'love': return `El horóscopo del amor de ${name} para el ${date(ctx.from)}`;
    case 'career': return `El horóscopo del trabajo de ${name} para el ${date(ctx.from)}`;
    case 'yearly-2027': return `El horóscopo de ${name} para 2027`;
  }
}

export const es: HoroscopeLocaleModule = {
  locale: L,
  period,
  monthly,
  chrome: {
    title: (name, ctx) => {
      switch (ctx.surface) {
        case 'tomorrow': return `Horóscopo de ${name} para mañana, ${date(ctx.from)}`;
        case 'weekly': return `Horóscopo semanal de ${name}, ${shortRange(ctx.from, ctx.through)}`;
        case 'monthly': return `Horóscopo mensual de ${name}: ${monthYear(L, ctx.month!)}`;
        case 'love': return `Horóscopo del amor de ${name} hoy`;
        case 'career': return `Horóscopo del trabajo de ${name} hoy`;
        case 'yearly-2027': return `Horóscopo de ${name} 2027`;
      }
    },
    h1: (name, ctx) => {
      switch (ctx.surface) {
        case 'tomorrow': return `Horóscopo de ${name} para mañana`;
        case 'weekly': return `Horóscopo semanal de ${name}`;
        case 'monthly': return `Horóscopo mensual de ${name}`;
        case 'love': return `Horóscopo del amor de ${name}`;
        case 'career': return `Horóscopo del trabajo de ${name}`;
        case 'yearly-2027': return `Horóscopo de ${name} 2027`;
      }
    },
    description: (name, ctx) => `${periodPhrase(name, ctx)}, escrito a partir del cielo calculado: posiciones, lunas y fechas exactas, con las casas contadas desde tu signo solar.`,
    periodLabel: {
      today: 'Hoy', tomorrow: 'Mañana', weekly: 'Semana', monthly: 'Mes', love: 'Amor', career: 'Trabajo', 'yearly-2026': '2026', 'yearly-2027': '2027',
    },
    crumbs: 'Horóscopos',
    switchAria: 'Elige el periodo',
    skyHeading: 'El cielo detrás de esta lectura',
    skyIntro: 'Cada frase se apoya en estos datos, calculados para el mediodía UTC o al minuto exacto del evento.',
    skyRow: (fact) => (fact.kind === 'position'
      ? `${cap(planet(fact.body))}${fact.retrograde ? ` ${rxWord(fact.body)}` : ''} en ${sign(fact.sign)}, casa ${fact.house} · ${dayMonthYear(L, fact.at)}`
      : `${eventNoun(fact)} · ${dayMonthYear(L, fact.at)}, ${utcClock(fact.at)}`),
    moreHeading: 'Más para tu signo',
    signGuide: (name) => `Guía de ${name}`,
    pairs: (name) => `Compatibilidad de ${name}`,
    calculator: 'Calcula tu carta natal',
    otherSigns: 'Los otros signos',
    method: 'Las casas se cuentan desde tu signo solar (casas solares de signo entero). Las horas están en UTC.',
    confidence: (value) => `Confianza de lectura ${value}%`,
    confidenceNote: 'La cifra dice qué tan detallados son los datos en los que se apoya la lectura (aquí, solo el signo solar), no la probabilidad de que algo pase.',
    faq: (name, surface) => [
      {
        q: `¿De dónde sale el horóscopo de ${name}?`,
        a: 'De las posiciones calculadas de los planetas y la Luna para estas fechas. Cada frase se apoya en un dato del cielo, y la lista que sigue a la lectura los muestra todos; las casas se cuentan desde tu signo solar.',
      },
      {
        q: surface === 'weekly' ? '¿Qué semana cubre?' : surface === 'monthly' ? '¿Qué mes cubre?' : surface === 'yearly-2027' ? '¿Qué periodo cubre?' : '¿Cuándo se actualiza?',
        a: surface === 'weekly'
          ? 'La semana va de lunes a domingo en horario UTC y se renueva cada lunes.'
          : surface === 'monthly'
            ? 'Cubre el mes natural en UTC; el del mes siguiente se publica el día 1.'
            : surface === 'yearly-2027'
              ? 'Cubre todo 2027, del 1 de enero al 31 de diciembre, con las fechas en UTC.'
              : 'Se recalcula cada día con el mismo cielo que usa la edición diaria.',
      },
      {
        q: '¿Sirve si no conozco mi hora de nacimiento?',
        a: 'Sí. Este horóscopo usa solo el signo solar. Con fecha, hora y lugar puedes calcular tu carta natal completa y ver tu ascendente.',
      },
    ],
  },
};
