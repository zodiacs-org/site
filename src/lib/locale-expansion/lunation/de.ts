/**
 * Voll- und Neumonde auf Deutsch, aus den Fakten des Katalogs geschrieben,
 * nicht aus dem Englischen übersetzt. Die Uhrzeit für Deutschland, Österreich
 * und die Schweiz kommt aus dem Zeitpunkt selbst (Intl, Zone Europe/Berlin),
 * also mit Sommerzeit. Du-Form, Uhrzeiten mit "Uhr", Grad als "15° 32′",
 * kein Gedankenstrich. Krebs, Jungfrau und Waage stehen immer mit
 * "Sternzeichen" davor (docs/i18n/staging/de/COPY-DECK.md).
 */
import { HOUSE_THEME_DE, IN_SIGN_DE, degreeMinutesDe as degreeDe, signLabelDe } from '../de-terms';
import { cap, dayMonth, dayMonthYear } from '../horoscope/format';
import type { LunationCopy, LunationFacts } from './types';

const L = 'de' as const;
const kindName = (facts: LunationFacts) => (facts.kind === 'full' ? 'Vollmond' : 'Neumond');
/** "24. November 2026" */
const when = (f: LunationFacts) => dayMonthYear(L, f.at);
/** "14:53 Uhr UTC" */
const clock = (f: LunationFacts) => `${f.at.slice(11, 16)} Uhr UTC`;
/** "bei 2° 19′ in den Zwillingen", "bei 14° 05′ im Sternzeichen Jungfrau". */
const position = (f: LunationFacts) => `bei ${degreeDe(f.degree)} ${IN_SIGN_DE[f.sign]}`;

const ZONE = 'Europe/Berlin';

/** The wall clock in Germany, Austria and Switzerland, with the day when it is not the UTC day. */
function localTime(f: LunationFacts): string {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23', day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(new Date(f.at)).map((part) => [part.type, part.value]));
  const time = `${parts.hour}:${parts.minute} Uhr`;
  const day = `${parts.year}-${parts.month}-${parts.day}`;
  return day === f.at.slice(0, 10) ? time : `${time} am ${dayMonth(L, `${day}T12:00:00Z`)}`;
}

/** Whether summer time is in force there at that instant (Intl, so the rule of the year in question). */
function summerTime(f: LunationFacts): boolean {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, timeZoneName: 'shortOffset' })
    .formatToParts(new Date(f.at)).find((part) => part.type === 'timeZoneName')?.value ?? '';
  return /GMT\+2/u.test(name);
}

/**
 * What each sign is about when a Moon lights it up or starts a cycle there
 * (accusative, after "um" and as an object). Three end on a relative clause,
 * so a topic always ends its sentence.
 */
const SIGN_TOPIC: Record<string, string> = {
  aries: 'Tatkraft, Mut und den ersten Schritt',
  taurus: 'Sicherheit, Behaglichkeit und alles, was langsam wächst',
  gemini: 'Worte, Neugier und die Menschen in deiner Nähe',
  cancer: 'das Zuhause, die Familie und alles, was Geborgenheit gibt',
  leo: 'Selbstausdruck, Stolz und Lebensfreude',
  virgo: 'Ordnung, sorgfältige Arbeit und die Details',
  libra: 'Absprachen, Gerechtigkeitssinn und das Leben zu zweit',
  scorpio: 'Vertrauen, Geteiltes und alles, was sich wandelt',
  sagittarius: 'Sinnfragen, Reisen und Überzeugungen',
  capricorn: 'Verantwortung, Ziele und den langen Atem',
  aquarius: 'Freundschaften, Gruppen und neue Ideen',
  pisces: 'Feingefühl, Ruhe und das Unausgesprochene',
};

export const de: LunationCopy = {
  locale: L,
  title: (f) => `${kindName(f)} ${IN_SIGN_DE[f.sign]}: ${when(f)}`,
  h1: (f) => `${kindName(f)} ${IN_SIGN_DE[f.sign]}`,
  description: (f) => `Der ${kindName(f)} am ${when(f)} ist um ${clock(f)} exakt, ${position(f)}. Was er bedeutet und in welchen Lebensbereich er für jedes Sternzeichen fällt.`,
  kindLabel: (kind) => (kind === 'full' ? 'Vollmond' : 'Neumond'),
  crumbsRoot: 'Mondkalender',
  lead: (f) => (f.kind === 'full'
    ? `Der Vollmond am ${when(f)} ist um ${clock(f)} exakt: Der Mond steht ${position(f)}, die Sonne genau gegenüber. Es ist der hellste Moment des Mondzyklus. Was mit dem letzten Neumond begonnen hat, wird jetzt sichtbar.`
    : `Der Neumond am ${when(f)} ist um ${clock(f)} exakt: Sonne und Mond treffen sich ${position(f)}. Damit beginnt ein Zyklus von etwa vier Wochen, der klassische Moment für einen kleinen, konkreten Vorsatz.`),
  eclipseNote: (f) => (f.eclipse
    ? f.eclipse.type === 'solar'
      ? 'Dieser Neumond fällt mit einer Sonnenfinsternis zusammen: Die Astrologie liest ihn deshalb als deutlicheren Neuanfang als sonst.'
      : 'Dieser Vollmond fällt mit einer Mondfinsternis zusammen: Der Abschluss, den er bringt, gilt in der Astrologie deshalb als klarer als sonst.'
    : ''),
  factLabels: { exact: 'Exakter Zeitpunkt', position: 'Position', phase: 'Phase' },
  meaning: (f) => (f.kind === 'full'
    ? [
      `${cap(IN_SIGN_DE[f.sign])} beleuchtet der Vollmond ${SIGN_TOPIC[f.sign]}. Ein guter Moment, um Ergebnisse anzusehen, Liegengebliebenes abzuschließen und auszusprechen, was du längst weißt.`,
      'Große Entscheidungen müssen nicht am selben Tag fallen: Der Vollmond zeigt, was ist, und die Woche danach ist zum Nachjustieren da.',
    ]
    : [
      `${cap(IN_SIGN_DE[f.sign])} beginnt mit dem Neumond ein neuer Zyklus: Es geht um ${SIGN_TOPIC[f.sign]}. Ein erster kleiner Schritt hilft mehr als eine lange Liste guter Vorsätze.`,
      'Schreib dir einen einzigen Vorsatz auf und schau beim nächsten Vollmond wieder darauf, etwa zwei Wochen später.',
    ]),
  signNotesHeading: 'Was das für dein Sternzeichen bedeutet',
  signNotesIntro: 'Vom Sonnenzeichen aus gezählt (Sonnenhäuser als Ganzzeichen-Häuser) fällt dieser Mond für jedes Sternzeichen in einen anderen Lebensbereich.',
  signNote: (sunSign, house) => `${signLabelDe(sunSign)}: Haus ${house}, ${HOUSE_THEME_DE[house]}.`,
  previous: 'Vorheriger',
  next: 'Nächster',
  calendarLink: 'Vollmondkalender',
  moonPhaseLink: 'Die Mondphase heute',
  horoscopesLink: 'Horoskope',
  confidence: (value) => `Deutungssicherheit ${value} %`,
  confidenceNote: 'Die Deutungssicherheit zeigt, welche Angaben für die Deutung vorliegen (hier nur das Sonnenzeichen). Sie ist nicht die Wahrscheinlichkeit, dass etwas eintritt.',
  method: 'Zeitpunkt und Position berechnet der Rechenkern der Seite. Alle Uhrzeiten in UTC (Weltzeit).',
  faqHeading: 'Häufige Fragen',
  faq: (f) => [
    {
      q: `Um wie viel Uhr ist der ${kindName(f)} am ${when(f)}?`,
      a: `Er ist um ${clock(f)} exakt. In Deutschland, Österreich und der Schweiz gilt an diesem Tag die ${summerTime(f) ? 'mitteleuropäische Sommerzeit (MESZ), zwei Stunden' : 'mitteleuropäische Zeit (MEZ), eine Stunde'} vor der Weltzeit: Dort ist es dann ${localTime(f)}.`,
    },
    {
      q: `In welchem Sternzeichen steht der ${kindName(f)}?`,
      a: `${cap(IN_SIGN_DE[f.sign])}, bei ${degreeDe(f.degree)}.`,
    },
    {
      q: 'Brauche ich mein Geburtshoroskop, um ihn zu deuten?',
      a: 'Nein. Die Hinweise für die zwölf Sternzeichen kommen mit dem Sonnenzeichen aus. Mit deinem Geburtshoroskop siehst du, in welches Haus er bei dir genau fällt.',
    },
  ],
};
