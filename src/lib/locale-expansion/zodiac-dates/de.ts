/**
 * Die Daten der Sternzeichen auf Deutsch. Du-Form, Uhrzeiten mit "Uhr",
 * "bis" statt Strich, kein Gedankenstrich. Die Spaltentitel folgen dem
 * Glossar (docs/i18n/staging/de/glossary.json): Qualität, Herrscher,
 * Zeichenwechsel, Zeichengrenze (nie "Cusp").
 */
import { dayMonth, dayMonthYear } from '../horoscope/format';
import { ariesIngress, wallClock } from './aries';
import type { ZodiacDatesCopy } from './types';

/** "15:45 Uhr", mit dem Tag, wenn er vom UTC-Tag abweicht: "00:24 Uhr am 21. März". */
function localClock(at: string, timeZone: string): string {
  const local = wallClock(at, timeZone);
  return local.day === at.slice(0, 10) ? `${local.clock} Uhr` : `${local.clock} Uhr am ${dayMonth('de', `${local.day}T12:00:00Z`)}`;
}

export const de: ZodiacDatesCopy = {
  locale: 'de',
  title: (current, next) => `Sternzeichen: Daten und Zeiträume ${current} und ${next}`,
  h1: 'Die Daten der zwölf Sternzeichen',
  description: (current, next) => `Die zwölf Sternzeichen mit Zeitraum, Element, Qualität und Herrscher, dazu die exakte Minute in UTC, in der die Sonne ${current} und ${next} in jedes Zeichen wechselt.`,
  lede: (current, next) => `Die üblichen Daten der Sternzeichen sind Näherungen: Die Sonne wechselt das Zeichen jedes Jahr zu einem etwas anderen Zeitpunkt. Hier steht die exakte Minute jedes Zeichenwechsels in UTC für ${current} und ${next}.`,
  crumbs: 'Lernen',
  tableHeading: 'Die zwölf Sternzeichen in einer Tabelle',
  tableCaption: (current, next) => `Daten, Zuordnungen und exakter Eintritt der Sonne in jedes Zeichen, ${current} und ${next}`,
  columns: {
    sign: 'Sternzeichen', dates: 'Übliche Daten', longitude: 'Länge', element: 'Element', modality: 'Qualität',
    ruler: 'Herrscher', seasons: 'Jahreszeit', ingress: (year) => `Eintritt der Sonne ${year}`,
  },
  north: 'Nord',
  south: 'Süd',
  season: { Spring: 'Frühling', Summer: 'Sommer', Autumn: 'Herbst', Winter: 'Winter' },
  explainerHeading: 'Was die exakten Daten bedeuten',
  explainer: [
    'Der tropische Tierkreis beginnt mit dem Widder bei 0° ekliptikaler Länge und teilt den Kreis in zwölf gleich große Zeichen von je 30°. Diese Grenzen stehen fest. Was sich ändert, sind Tag und Uhrzeit, zu denen die Sonne sie überquert, denn ein Jahr hat keine ganze Zahl von Tagen.',
    'Zwei Menschen mit demselben Geburtstag, aber verschiedenen Geburtsjahren, können deshalb unterschiedliche Sonnenzeichen haben, wenn sie nahe an einem Zeichenwechsel geboren sind. Ein Geburtstag an der Zeichengrenze ergibt kein Mischzeichen: Die Sonne steht immer in dem einen oder in dem anderen Zeichen.',
    'Liegt dein Geburtstag nahe an einem dieser Daten, dann prüf dein Sternzeichen mit Geburtsdatum, Geburtszeit und Geburtsort. Die Ortszeit hängt von der Zeitzone ab, die an jenem Tag galt, und die Berechnung des Geburtshoroskops berücksichtigt das.',
  ],
  calculatorLink: 'Berechne dein Geburtshoroskop',
  methodLink: 'So werden die Daten berechnet',
  csvLink: 'Tabelle herunterladen (CSV, auf Englisch)',
  faqHeading: 'Häufige Fragen',
  faq: (current) => [
    {
      q: 'Warum ändern sich die Daten der Sternzeichen jedes Jahr?',
      a: 'Weil Kalenderjahr und Sonnenjahr nicht auf die Minute übereinstimmen. Die Sonne überquert jedes Jahr denselben Punkt am Himmel, aber zu einer anderen Uhrzeit und manchmal an einem anderen Tag.',
    },
    {
      q: `Wann beginnt der Widder ${current}?`,
      a: (() => {
        const at = ariesIngress(current);
        if (!at) return 'Die Tabelle nennt die exakte Minute in UTC. In Deutschland, Österreich und der Schweiz rechnest du im Winter eine Stunde dazu, im Sommer zwei.';
        return `Die Sonne wechselt am ${dayMonthYear('de', at)} um ${at.slice(11, 16)} Uhr UTC in den Widder. In Deutschland, Österreich und der Schweiz ist es dann ${localClock(at, 'Europe/Berlin')}.`;
      })(),
    },
    {
      q: 'Und wenn mein Geburtstag auf eine Zeichengrenze fällt?',
      a: 'Deine Sonne steht in genau einem Zeichen. Berechne dein Geburtshoroskop mit Geburtszeit und Geburtsort, dann weißt du, in welchem.',
    },
  ],
};
