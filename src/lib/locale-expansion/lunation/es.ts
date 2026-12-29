/** Lunas llenas y nuevas en español, escritas a partir de los hechos del catálogo. */
import { signBySlug, signName } from '../../signs';
import { degreeMinutes } from '../../today-sky';
import { dayMonth, dayMonthYear, utcClock } from '../horoscope/format';
import { THEME } from '../horoscope/es';
import type { LunationCopy, LunationFacts } from './types';

const L = 'es' as const;
const sign = (slug: string) => signName(signBySlug(slug), L);
const kindName = (facts: LunationFacts) => (facts.kind === 'full' ? 'Luna llena' : 'Luna nueva');
const when = (facts: LunationFacts) => dayMonthYear(L, facts.at);
/** "a las 14:53 UTC", pero "a la 01:15 UTC". */
const atClock = (at: string) => `${at.slice(11, 13) === '01' ? 'a la' : 'a las'} ${utcClock(at)}`;

const HOURS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce'];

/**
 * La hora local de un lugar para ese instante, calculada con Intl y su zona
 * horaria, con la diferencia respecto a UTC que rige en esa fecha y el día
 * cuando no coincide con el de UTC.
 */
function localTime(at: string, timeZone: string): { said: string; offset: string } {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', day: '2-digit', month: '2-digit', year: 'numeric', timeZoneName: 'longOffset',
  }).formatToParts(new Date(at)).map((part) => [part.type, part.value]));
  const clock = `${parts.hour}:${parts.minute}`;
  const verb = parts.hour === '01' ? `es la ${clock}` : `son las ${clock}`;
  const localDay = `${parts.year}-${parts.month}-${parts.day}`;
  const said = localDay === at.slice(0, 10) ? verb : `${verb} del ${dayMonth(L, `${localDay}T12:00:00Z`)}`;
  const match = /([+-])(\d{2}):(\d{2})/u.exec(parts.timeZoneName ?? '');
  const hours = match ? Number(match[2]) : 0;
  const minutes = match ? Number(match[3]) : 0;
  const amount = `${HOURS[hours] ?? hours} ${hours === 1 ? 'hora' : 'horas'}${minutes ? ` y ${minutes} minutos` : ''}`;
  const offset = !match || (hours === 0 && minutes === 0)
    ? 'va a la misma hora que UTC'
    : `va ${amount} por ${match[1] === '+' ? 'delante' : 'detrás'} de UTC`;
  return { said, offset };
}


/** Lo que cada signo pone en juego cuando la Luna lo ilumina o lo oscurece. */
const SIGN_TOPIC: Record<string, string> = {
  aries: 'la iniciativa, la valentía y la prisa',
  taurus: 'la seguridad, el cuerpo y lo que se construye despacio',
  gemini: 'las palabras, la curiosidad y los vínculos cercanos',
  cancer: 'el hogar, el cuidado y la memoria familiar',
  leo: 'la expresión personal, el orgullo y la alegría',
  virgo: 'el orden, el trabajo bien hecho y los detalles',
  libra: 'los acuerdos, la justicia y la convivencia',
  scorpio: 'la confianza, lo compartido y lo que se transforma',
  sagittarius: 'el sentido de las cosas, los viajes y las creencias',
  capricorn: 'la responsabilidad, las metas y el tiempo',
  aquarius: 'la amistad, los grupos y las ideas nuevas',
  pisces: 'la sensibilidad, el descanso y lo que no se dice',
};

/**
 * El primer paso concreto que propone la Luna nueva en cada signo: algo
 * pequeño, para hacer ya, ligado a lo que el signo pone en juego (SIGN_TOPIC)
 * sin repetir sus palabras.
 */
const FIRST_STEP: Record<string, string> = {
  aries: 'Para empezar, elige algo que llevas tiempo aplazando y dedícale hoy diez minutos.',
  taurus: 'Para empezar, elige un hábito sencillo que te dé calma y sostenlo durante una semana.',
  gemini: 'Para empezar, escribe hoy a alguien con quien hace tiempo que no hablas.',
  cancer: 'Para empezar, dedica un rato tranquilo a tu casa o a alguien de los tuyos.',
  leo: 'Para empezar, retoma algo que te gusta hacer y enséñaselo a una persona de confianza.',
  virgo: 'Para empezar, elige una sola tarea pendiente y déjala terminada antes de que acabe el día.',
  libra: 'Para empezar, habla con calma de algo que tengas pendiente con otra persona.',
  scorpio: 'Para empezar, cuéntale a alguien cercano algo que hasta ahora te has guardado.',
  sagittarius: 'Para empezar, elige un tema que quieras entender mejor y busca un libro o una clase sobre él.',
  capricorn: 'Para empezar, elige un objetivo para los próximos meses y apunta en el calendario la fecha del primer paso.',
  aquarius: 'Para empezar, cuéntale a alguien de tu entorno un proyecto que te ilusione y escucha qué le parece.',
  pisces: 'Para empezar, guarda un rato sin pantallas ni planes, solo para ti.',
};

/** "un eclipse total de Sol", "un eclipse penumbral de Luna"; sin tipo, "un eclipse de Sol". */
const ECLIPSE_KIND: Record<string, string> = {
  total: 'total', partial: 'parcial', annular: 'anular', penumbral: 'penumbral', hybrid: 'híbrido',
};
const eclipseName = (eclipse: NonNullable<LunationFacts['eclipse']>) => {
  const kind = eclipse.kind && ECLIPSE_KIND[eclipse.kind] ? ` ${ECLIPSE_KIND[eclipse.kind]}` : '';
  return `un eclipse${kind} de ${eclipse.type === 'solar' ? 'Sol' : 'Luna'}`;
};

export const es: LunationCopy = {
  locale: L,
  title: (f) => `${kindName(f)} en ${sign(f.sign)}: ${when(f)}`,
  h1: (f) => `${kindName(f)} en ${sign(f.sign)}`,
  description: (f) => `La ${kindName(f)} del ${when(f)} es exacta ${atClock(f.at)}, a ${degreeMinutes(f.degree)} de ${sign(f.sign)}. Qué significa y cómo afecta a cada signo.`,
  kindLabel: (kind) => (kind === 'full' ? 'Luna llena' : 'Luna nueva'),
  crumbsRoot: 'Calendario lunar',
  lead: (f) => (f.kind === 'full'
    ? `La Luna llena del ${when(f)} es exacta ${atClock(f.at)}, con la Luna a ${degreeMinutes(f.degree)} de ${sign(f.sign)} y el Sol justo enfrente. Es el punto más iluminado del ciclo: lo que empezó con la Luna nueva anterior se ve ahora con claridad.`
    : `La Luna nueva del ${when(f)} es exacta ${atClock(f.at)}, con el Sol y la Luna juntos a ${degreeMinutes(f.degree)} de ${sign(f.sign)}. Es el inicio de un ciclo de unas cuatro semanas, el momento clásico para fijar una intención pequeña y concreta.`),
  eclipseNote: (f) => (f.eclipse
    ? f.eclipse.type === 'solar'
      ? `Esta Luna nueva coincide con ${eclipseName(f.eclipse)}, y en astrología se lee como un comienzo más marcado de lo habitual.`
      : `Esta Luna llena coincide con ${eclipseName(f.eclipse)}, y en astrología se lee como un cierre más rotundo de lo habitual.`
    : ''),
  factLabels: { exact: 'Momento exacto', position: 'Posición', phase: 'Fase' },
  meaning: (f) => (f.kind === 'full'
    ? [
      `En ${sign(f.sign)}, la Luna llena pone el foco en ${SIGN_TOPIC[f.sign]}. Es un buen momento para ver resultados, terminar algo que estaba a medias y decir en voz alta lo que ya sabes.`,
      'No hace falta tomar grandes decisiones el mismo día: la Luna llena aclara, y la semana siguiente sirve para ajustar con calma.',
    ]
    : [
      `En ${sign(f.sign)}, la Luna nueva pone el acento en ${SIGN_TOPIC[f.sign]}. ${FIRST_STEP[f.sign]}`,
      'Anota lo que decidas y revísalo en la Luna llena siguiente, unos quince días después.',
    ]),
  signNotesHeading: 'Cómo afecta a cada signo',
  signNotesIntro: 'Si se cuenta desde tu signo solar (casas solares de signo entero), esta Luna cae en una casa distinta para cada signo.',
  signNote: (sunSign, house) => `${sign(sunSign)}: casa ${house}, ${THEME[house]}.`,
  previous: 'Anterior',
  next: 'Siguiente',
  calendarLink: 'Calendario de lunas llenas',
  moonPhaseLink: 'La fase lunar de hoy',
  horoscopesLink: 'Horóscopos',
  confidence: (value) => `Confianza de lectura ${value}%`,
  confidenceNote: 'La cifra dice qué tan detallados son los datos de la lectura (aquí, solo el signo solar), no la probabilidad de que algo pase.',
  method: 'El momento exacto y la posición se calculan con el motor astronómico del sitio. Las horas están en UTC.',
  nasaMethod: 'La posición se calcula con el motor astronómico del sitio. El momento exacto es el de NASA JPL, tomado de sus efemérides DE441. Las horas están en UTC.',
  faqHeading: 'Preguntas frecuentes',
  faq: (f) => {
    const spain = localTime(f.at, 'Europe/Madrid');
    const mexico = localTime(f.at, 'America/Mexico_City');
    return [
    {
      q: `¿A qué hora es la ${kindName(f)} del ${when(f)}?`,
      a: `Es exacta ${atClock(f.at)}. En la España peninsular, que en esa fecha ${spain.offset}, ${spain.said}. En Ciudad de México, que ${mexico.offset}, ${mexico.said}.`,
    },
    {
      q: `¿En qué signo está la ${kindName(f)}?`,
      a: `En ${sign(f.sign)}, a ${degreeMinutes(f.degree)}.`,
    },
    {
      q: '¿Necesito mi carta natal para leerla?',
      a: 'No. Las notas por signo usan solo el signo solar. Con tu carta natal puedes ver en qué casa cae exactamente para ti.',
    },
    ];
  },
};
