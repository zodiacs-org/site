/**
 * Lune piene e lune nuove in italiano, scritte a partire dai fatti del catalogo.
 * Niente lineette lunghe o medie.
 */
import { signBySlug, signName } from '../../signs';
import { degreeMinutes } from '../../today-sky';
import { dayMonthYear, utcClock } from '../horoscope/format';
import { THEME, prep, withArticle } from '../horoscope/it';
import type { LunationCopy, LunationFacts } from './types';

const L = 'it' as const;
const sign = (slug: string) => signName(signBySlug(slug), L);
/** "del Sagittario", "dei Gemelli", "dell’Ariete". */
const ofSign = (slug: string) => prep('di', withArticle(sign(slug)));
const kindName = (facts: LunationFacts) => (facts.kind === 'full' ? 'Luna piena' : 'Luna nuova');

/** "24 novembre 2026", con "1°" per il primo del mese. */
const day = (at: string) => dayMonthYear(L, at).replace(/^1 /u, '1° ');
const when = (facts: LunationFacts) => day(facts.at);
/** "il 24 novembre 2026", "l’8 novembre 2026", "l’11 novembre 2026". */
const theDate = (facts: LunationFacts) => {
  const day = Number(facts.at.slice(8, 10));
  return day === 8 || day === 11 ? `l’${when(facts)}` : `il ${when(facts)}`;
};

/** L'ora in Italia (Europe/Rome), con lo scarto da UTC del giorno: +1 d'inverno, +2 con l'ora legale. */
function italianTime(at: string): { clock: string; offset: number; nextDay: boolean } {
  const instant = new Date(at);
  const parts = new Intl.DateTimeFormat('it-IT', {
    timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit', day: '2-digit', hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  const hour = Number(get('hour'));
  const offset = ((hour - instant.getUTCHours()) + 24) % 24;
  return { clock: `${get('hour')}:${get('minute')}`, offset, nextDay: Number(get('day')) !== instant.getUTCDate() };
}

/** Che cosa mette in gioco ogni segno quando la Luna lo illumina o lo lascia al buio. */
const SIGN_TOPIC: Record<string, string> = {
  aries: 'l’iniziativa, il coraggio e la fretta',
  taurus: 'la sicurezza, i sensi e ciò che si costruisce con pazienza',
  gemini: 'le parole, la curiosità e i legami di tutti i giorni',
  cancer: 'la casa, la cura e la memoria di famiglia',
  leo: 'l’espressione di sé, l’orgoglio e la gioia',
  virgo: 'l’ordine, il lavoro fatto bene e i dettagli',
  libra: 'gli accordi, l’equità e la vita in comune',
  scorpio: 'la fiducia, ciò che si condivide e ciò che cambia in profondità',
  sagittarius: 'il senso delle cose, i viaggi e le convinzioni',
  capricorn: 'la responsabilità, gli obiettivi e il tempo',
  aquarius: 'l’amicizia, i gruppi e le idee nuove',
  pisces: 'la sensibilità, il riposo e ciò che resta non detto',
};

/** Il tipo d’eclissi prima di "di Sole" o "di Luna": "un’eclissi totale di Luna", "un’eclissi penombrale di Luna". */
const ECLIPSE_KIND: Record<string, string> = {
  total: 'totale', partial: 'parziale', annular: 'anulare', penumbral: 'penombrale', hybrid: 'ibrida',
};

/**
 * Il primo passo concreto che la Luna nuova suggerisce in ogni segno: una
 * cosa piccola, da fare subito, legata a ciò che il segno mette in gioco
 * (SIGN_TOPIC) senza ripeterne le parole.
 */
const FIRST_STEP: Record<string, string> = {
  aries: 'Come primo passo, scegli una cosa che rimandi da tempo e dedicale dieci minuti oggi stesso.',
  taurus: 'Come primo passo, scegli un’abitudine semplice che ti dia calma e mantienila per una settimana.',
  gemini: 'Come primo passo, scrivi oggi a qualcuno che non senti da tempo.',
  cancer: 'Come primo passo, dedica un po’ di tempo, con calma, a chi ti sta vicino.',
  leo: 'Come primo passo, riprendi qualcosa che ti piace fare e mostralo a una persona di fiducia.',
  virgo: 'Come primo passo, scegli un solo compito in sospeso e portalo a termine entro sera.',
  libra: 'Come primo passo, parla con calma di una questione rimasta aperta con un’altra persona.',
  scorpio: 'Come primo passo, racconta a una persona vicina qualcosa che finora hai tenuto per te.',
  sagittarius: 'Come primo passo, scegli un argomento che vuoi capire meglio e cerca un libro o un corso che ne parli.',
  capricorn: 'Come primo passo, scegli un traguardo per i prossimi mesi e segna in agenda la data in cui inizi a lavorarci.',
  aquarius: 'Come primo passo, racconta a qualcuno della tua cerchia un progetto a cui tieni e ascolta che cosa ne pensa.',
  pisces: 'Come primo passo, tieniti un’ora senza schermi né impegni, solo per te.',
};

export const it: LunationCopy = {
  locale: L,
  title: (f) => `${kindName(f)} in ${sign(f.sign)}: ${when(f)}`,
  h1: (f) => `${kindName(f)} in ${sign(f.sign)}`,
  description: (f) => `La ${kindName(f)} ${prep('di', theDate(f))} è esatta alle ${utcClock(f.at)}, a ${degreeMinutes(f.degree)} ${ofSign(f.sign)}. Che cosa significa e che cosa cambia per ogni segno.`,
  kindLabel: (kind) => (kind === 'full' ? 'Luna piena' : 'Luna nuova'),
  day,
  crumbsRoot: 'Calendario lunare',
  lead: (f) => (f.kind === 'full'
    ? `La Luna piena ${prep('di', theDate(f))} è esatta alle ${utcClock(f.at)}, con la Luna a ${degreeMinutes(f.degree)} ${ofSign(f.sign)} e il Sole proprio di fronte. È il punto più luminoso del ciclo: quello che è partito con la Luna nuova precedente ora si vede con chiarezza.`
    : `La Luna nuova ${prep('di', theDate(f))} è esatta alle ${utcClock(f.at)}, con il Sole e la Luna insieme a ${degreeMinutes(f.degree)} ${ofSign(f.sign)}. Comincia un ciclo di circa quattro settimane: per tradizione è il momento di fissare un’intenzione piccola e concreta.`),
  eclipseNote: (f) => {
    if (!f.eclipse) return '';
    const kind = f.eclipse.kind && ECLIPSE_KIND[f.eclipse.kind] ? ` ${ECLIPSE_KIND[f.eclipse.kind]}` : '';
    return f.eclipse.type === 'solar'
      ? `Questa Luna nuova coincide con un’eclissi${kind} di Sole, perciò in astrologia la si legge come un inizio più marcato del solito.`
      : `Questa Luna piena coincide con un’eclissi${kind} di Luna, perciò in astrologia la si legge come una chiusura più netta del solito.`;
  },
  factLabels: { exact: 'Momento esatto', position: 'Posizione', phase: 'Fase' },
  meaning: (f) => (f.kind === 'full'
    ? [
      `In ${sign(f.sign)} la Luna piena mette a fuoco ${SIGN_TOPIC[f.sign]}. È un buon momento per raccogliere i risultati, chiudere qualcosa rimasto a metà e dire ad alta voce ciò che sai già.`,
      'Non serve prendere grandi decisioni quel giorno stesso: la Luna piena fa luce, e nella settimana che segue puoi aggiustare le cose con calma.',
    ]
    : [
      `In ${sign(f.sign)} la Luna nuova mette al centro ${SIGN_TOPIC[f.sign]}. ${FIRST_STEP[f.sign]}`,
      'Annota quello che decidi e riprendilo alla Luna piena successiva, mezzo mese dopo.',
    ]),
  signNotesHeading: 'Che cosa cambia per ogni segno',
  signNotesIntro: 'Se si conta dal tuo segno solare (case solari a segno intero), questa Luna cade in un’area diversa per ogni segno.',
  signNote: (sunSign, house) => `${sign(sunSign)}: casa ${house}, ${THEME[house]}.`,
  previous: 'Precedente',
  next: 'Successiva',
  calendarLink: 'Calendario delle lune piene',
  moonPhaseLink: 'La fase lunare di oggi',
  horoscopesLink: 'Oroscopi',
  confidence: (value) => `Fiducia della lettura ${value}%`,
  confidenceNote: 'Il numero dice quanto sono dettagliati i dati della lettura (qui, solo il segno solare), non la probabilità che qualcosa accada.',
  method: 'Il momento esatto e la posizione sono calcolati con il motore astronomico del sito. Gli orari sono in UTC.',
  nasaMethod: 'La posizione è calcolata con il motore astronomico del sito. Il momento esatto è quello del JPL della NASA, tratto dalle sue effemeridi DE441. Gli orari sono in UTC.',
  faqHeading: 'Domande frequenti',
  faq: (f) => {
    const local = italianTime(f.at);
    const rule = local.offset === 2
      ? 'dove in quel periodo vale l’ora legale (UTC+2); d’inverno, con l’ora solare, lo scarto scende a un’ora (UTC+1)'
      : 'dove in quel periodo vale l’ora solare (UTC+1); d’estate, con l’ora legale, lo scarto sale a due ore (UTC+2)';
    return [
      {
        q: `A che ora è la ${kindName(f)} ${prep('di', theDate(f))}?`,
        a: `È esatta alle ${utcClock(f.at)}, cioè alle ${local.clock}${local.nextDay ? ' del giorno dopo' : ''} in Italia, ${rule}.`,
      },
      {
        q: `In quale segno cade la ${kindName(f)}?`,
        a: `In ${sign(f.sign)}, a ${degreeMinutes(f.degree)}.`,
      },
      {
        q: 'Mi serve il tema natale per leggerla?',
        a: 'No. Le note per segno usano solo il segno solare. Con il tuo tema natale puoi vedere in quale casa cade esattamente per te.',
      },
    ];
  },
};
