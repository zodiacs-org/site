/**
 * Pleines et Nouvelles Lunes en français, écrites à partir des faits du
 * catalogue. Les heures de Paris, Bruxelles et Montréal sont tirées de
 * l’instant lui-même, avec le fuseau de chaque lieu (Intl), donc heure
 * d’hiver et heure d’été comprises. Tutoiement, apostrophe typographique,
 * aucun tiret long. Les gabarits écrivent une espace simple avant « : ; ? ! % »,
 * et frenchSpacing la rend fine et insécable (U+202F), comme dans les
 * horoscopes et la page du jour.
 */
import { signBySlug, signName } from '../../signs';
import { degreeMinutes } from '../../today-sky';
import { dayMonthYear } from '../horoscope/format';
import { THEME, frenchSpacing, of } from '../horoscope/fr';
import type { LunationCopy, LunationFacts } from './types';

const L = 'fr' as const;
const sign = (slug: string) => signName(signBySlug(slug), L);
const kindName = (facts: LunationFacts) => (facts.kind === 'full' ? 'Pleine Lune' : 'Nouvelle Lune');
/** "24 novembre 2026", avec "1er" pour le premier du mois. */
const when = (f: LunationFacts) => dayMonthYear(L, f.at).replace(/^1 /, '1er ');
/** "14:53", comme les autres pages françaises du site (horoscopes, year-sky). */
const hm = (hour: string, minute: string) => `${hour}:${minute}`;
const clock = (f: LunationFacts) => `${hm(f.at.slice(11, 13), f.at.slice(14, 16))} UTC`;
/** "2°19′ des Gémeaux", "14°05′ de la Vierge". */
const degree = (f: LunationFacts) => `${degreeMinutes(f.degree)} ${of(f.sign)}`;

/** L’heure locale d’un fuseau, avec le jour quand il diffère de celui en UTC. */
function localTime(f: LunationFacts, timeZone: string): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', day: 'numeric', month: 'numeric', year: 'numeric',
  }).formatToParts(new Date(f.at)).map((part) => [part.type, part.value]));
  const time = hm(parts.hour, parts.minute);
  if (Number(parts.day) === Number(f.at.slice(8, 10))) return time;
  const local = `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}T12:00:00Z`;
  return `${time}, le ${dayMonthYear(L, local).replace(/^1 /, '1er ').replace(/ \d{4}$/, '')}`;
}

/** Le décalage en vigueur à cette date, en heures sur le temps universel (Intl, donc heure d’été comprise). */
function offsetHours(f: LunationFacts, timeZone: string): number {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(new Date(f.at)).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = name.match(/GMT([+-]\d+)/);
  return match ? Number(match[1]) : 0;
}
const HOURS = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six'];
/** "une heure d’avance sur le temps universel (heure d’hiver)" */
function offsetWords(f: LunationFacts, timeZone: string, winter: number): string {
  const hours = offsetHours(f, timeZone);
  const n = Math.abs(hours);
  const amount = `${HOURS[n] ?? n} heure${n > 1 ? 's' : ''}`;
  const season = hours === winter ? 'heure d’hiver' : 'heure d’été';
  return hours >= 0
    ? `${amount} d’avance sur le temps universel (${season})`
    : `${amount} de retard sur le temps universel (${season})`;
}

/** Ce que chaque signe met en jeu quand la Lune l’éclaire ou l’assombrit. */
const SIGN_TOPIC: Record<string, string> = {
  aries: 'l’élan, le courage et l’impatience',
  taurus: 'la sécurité, le confort et ce qui se construit lentement',
  gemini: 'les mots, la curiosité et les liens proches',
  cancer: 'le foyer, le soin des siens et la mémoire familiale',
  leo: 'l’expression de soi, la fierté et la joie',
  virgo: 'l’ordre, le travail soigné et les détails',
  libra: 'les accords, le sens de la justice et la vie à deux',
  scorpio: 'la confiance, ce qui se partage et ce qui se transforme',
  sagittarius: 'le sens des choses, les voyages et les convictions',
  capricorn: 'les responsabilités, les objectifs et le temps long',
  aquarius: 'l’amitié, les groupes et les idées neuves',
  pisces: 'la sensibilité, le repos et ce qui reste non dit',
};

/**
 * Le premier pas concret que propose la Nouvelle Lune dans chaque signe :
 * une petite chose à faire tout de suite, liée à ce que le signe met en jeu
 * (SIGN_TOPIC) sans en reprendre les mots.
 */
const FIRST_STEP: Record<string, string> = {
  aries: 'Pour commencer, choisis une chose que tu repousses depuis longtemps et consacre-lui dix minutes aujourd’hui.',
  taurus: 'Pour commencer, choisis une habitude simple qui t’apaise et tiens-la pendant une semaine.',
  gemini: 'Pour commencer, écris aujourd’hui à quelqu’un à qui tu n’as pas parlé depuis longtemps.',
  cancer: 'Pour commencer, accorde du temps, sans te presser, à ta maison ou à un proche.',
  leo: 'Pour commencer, reprends une activité que tu aimes et montre le résultat à une personne de confiance.',
  virgo: 'Pour commencer, choisis une seule tâche en attente et termine-la avant la fin de la journée.',
  libra: 'Pour commencer, parle calmement d’un point resté en suspens avec une autre personne.',
  scorpio: 'Pour commencer, dis à un proche une chose que tu gardais pour toi jusqu’ici.',
  sagittarius: 'Pour commencer, choisis un sujet que tu veux mieux comprendre et trouve un livre ou un cours qui en parle.',
  capricorn: 'Pour commencer, fixe un cap pour les prochains mois et inscris dans ton agenda la date du premier pas.',
  aquarius: 'Pour commencer, présente à quelqu’un de ton entourage un projet qui te tient à cœur et écoute son avis.',
  pisces: 'Pour commencer, garde une heure sans écran ni programme, rien que pour toi.',
};

/** "une éclipse totale de Soleil", "une éclipse pénombrale de Lune" ; sans le type, "une éclipse de Soleil". */
const ECLIPSE_KIND: Record<string, string> = {
  total: 'totale', partial: 'partielle', annular: 'annulaire', penumbral: 'pénombrale', hybrid: 'hybride',
};
const eclipseName = (eclipse: NonNullable<LunationFacts['eclipse']>) => {
  const kind = eclipse.kind && ECLIPSE_KIND[eclipse.kind] ? ` ${ECLIPSE_KIND[eclipse.kind]}` : '';
  return `une éclipse${kind} de ${eclipse.type === 'solar' ? 'Soleil' : 'Lune'}`;
};

const copy: LunationCopy = {
  locale: L,
  title: (f) => `${kindName(f)} en ${sign(f.sign)} : ${when(f)}`,
  h1: (f) => `${kindName(f)} en ${sign(f.sign)}`,
  description: (f) => `La ${kindName(f)} du ${when(f)} est exacte à ${clock(f)}, à ${degree(f)}. Ce qu’elle signifie et comment elle touche chaque signe.`,
  kindLabel: (kind) => (kind === 'full' ? 'Pleine Lune' : 'Nouvelle Lune'),
  crumbsRoot: 'Calendrier lunaire',
  lead: (f) => (f.kind === 'full'
    ? `La Pleine Lune du ${when(f)} est exacte à ${clock(f)}, avec la Lune à ${degree(f)} et le Soleil juste en face. C’est le moment le plus lumineux du cycle : ce qui a commencé à la Nouvelle Lune précédente se voit maintenant clairement.`
    : `La Nouvelle Lune du ${when(f)} est exacte à ${clock(f)}, avec le Soleil et la Lune réunis à ${degree(f)}. Elle ouvre un cycle d’environ quatre semaines, le moment classique pour poser une intention modeste et concrète.`),
  eclipseNote: (f) => (f.eclipse
    ? f.eclipse.type === 'solar'
      ? `Cette Nouvelle Lune coïncide avec ${eclipseName(f.eclipse)} : en astrologie, on y lit un départ plus marqué que d’habitude.`
      : `Cette Pleine Lune coïncide avec ${eclipseName(f.eclipse)} : en astrologie, on y lit une clôture plus nette que d’habitude.`
    : ''),
  factLabels: { exact: 'Moment exact', position: 'Position', phase: 'Phase' },
  meaning: (f) => (f.kind === 'full'
    ? [
      `En ${sign(f.sign)}, la Pleine Lune met en lumière ${SIGN_TOPIC[f.sign]}. Elle invite à constater des résultats, à finir ce qui traînait et à dire tout haut ce que tu sais déjà.`,
      'Inutile de prendre de grandes décisions le jour même : la Pleine Lune éclaire, et la semaine qui suit sert à ajuster sans hâte.',
    ]
    : [
      `En ${sign(f.sign)}, la Nouvelle Lune met l’accent sur ${SIGN_TOPIC[f.sign]}. ${FIRST_STEP[f.sign]}`,
      'Note ce que tu décides et reviens-y à la Pleine Lune suivante, une quinzaine de jours plus tard.',
    ]),
  signNotesHeading: 'Comment elle touche chaque signe',
  signNotesIntro: 'Si l’on compte depuis ton signe solaire (maisons solaires en signes entiers), cette Lune tombe dans un domaine différent pour chaque signe.',
  signNote: (sunSign, house) => `${sign(sunSign)} : maison ${house}, ${THEME[house]}.`,
  previous: 'Précédente',
  next: 'Suivante',
  calendarLink: 'Calendrier des pleines lunes',
  moonPhaseLink: 'La phase de la Lune aujourd’hui',
  horoscopesLink: 'Horoscopes',
  confidence: (value) => `Confiance de lecture ${value} %`,
  confidenceNote: 'Le chiffre dit à quel point les données de la lecture sont détaillées (ici, le signe solaire seul), pas la probabilité que quelque chose arrive.',
  method: 'Le moment exact et la position sont calculés par le moteur astronomique du site. Les heures sont en UTC.',
  nasaMethod: 'La position est calculée par le moteur astronomique du site. Le moment exact est celui du JPL de la NASA, tiré de ses éphémérides DE441. Les heures sont en UTC.',
  faqHeading: 'Questions fréquentes',
  faq: (f) => [
    {
      q: `À quelle heure a lieu la ${kindName(f)} du ${when(f)} ?`,
      a: `Elle est exacte à ${clock(f)}. En France et en Belgique, qui ont à cette date ${offsetWords(f, 'Europe/Paris', 1)}, il est alors ${localTime(f, 'Europe/Paris')}. Au Québec, qui a ${offsetWords(f, 'America/Toronto', -5)}, il est ${localTime(f, 'America/Toronto')}.`,
    },
    {
      q: `Dans quel signe se trouve la ${kindName(f)} ?`,
      a: `En ${sign(f.sign)}, à ${degreeMinutes(f.degree)}.`,
    },
    {
      q: 'Ai-je besoin de mon thème astral pour la lire ?',
      a: 'Non. Les notes par signe n’utilisent que le signe solaire. Avec ton thème astral, tu vois dans quelle maison elle tombe exactement pour toi.',
    },
  ],
};

/** Le module rendu avec l’espace fine insécable avant « : ; ? ! % ». */
export const fr: LunationCopy = frenchSpacing(copy);
