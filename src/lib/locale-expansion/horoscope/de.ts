/**
 * Horoscopes by period in German: tomorrow, the week, the month, love, work
 * and the year. Written in German from the facts (./types.ts), never
 * translated from the English or from another locale. Register: "du", short
 * plain sentences, calm; no promise about health, money or fate. No dashes.
 *
 * The grammar the templates are built around (docs/i18n/staging/de/):
 * - A sign is declined with its article: "im Löwen", "in den Zwillingen",
 *   "in den Schützen". The three signs that are everyday words always carry
 *   "Sternzeichen": "im Sternzeichen Krebs", "ins Sternzeichen Jungfrau".
 * - A house theme is the glossary's list without articles, so it reads the
 *   same as a subject and after "um", "für" or "auf". It always ends its
 *   sentence, since five of the twelve close on a relative clause ("die Art,
 *   wie du wirkst"), and no template puts one in the dative. Mid-sentence a
 *   house is named in brief after its head word: "im Bereich Beruf".
 * - A sentence that opens with its date puts the verb second, so every event
 *   clause is written verb first: "Am 4. Dezember wechselt Mars in den Stier".
 * - A date holds a full stop that ends no sentence ("4. Dezember"); houses are
 *   written as words ("in deinem dritten Haus") for the same reason.
 */
import {
  FOR_SIGN_DE,
  HOUSE_AREA_DE as AREA,
  HOUSE_ORDINAL_DATIVE_DE as ORDINAL,
  HOUSE_THEME_DE,
  IN_SIGN_DE as IN,
  INTO_SIGN_DE as INTO,
  PLANET_DE,
  aspectClauseDe,
  aspectShorthandDe,
  bodySubjectDe as subject,
  clockDe as clock,
  withSternzeichen,
} from '../de-terms';
import { aspectMeaning } from './fresh';
import { cap, dayMonth, dayMonthYear, monthName, monthYear, pick, weekday } from './format';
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

const L = 'de' as const;
const SIGN_ORDER = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const idx = (slug: string) => SIGN_ORDER.indexOf(slug);

const planet = (body: string) => PLANET_DE[body] ?? body;
const Subject = (body: string) => cap(subject(body));

/** "4. Dezember" and "4. Dezember 2026", as Intl prints them for de-DE. */
const date = (at: string) => dayMonth(L, at);
const dateYear = (at: string) => dayMonthYear(L, at);
/** "vom 14. bis 20. Dezember", or "vom 30. November bis 6. Dezember": always "bis", never a dash. */
const range = (from: string, through: string) => (from.slice(0, 7) === through.slice(0, 7)
  ? `vom ${Number(from.slice(8, 10))}. bis ${date(through)}`
  : `vom ${date(from)} bis ${date(through)}`);

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** What each solar house is about: the glossary's wording, shared with the Moon pages. */
export const THEME = HOUSE_THEME_DE;

/** One word per house, to link two positions the page has already given; none shows a dative ending after "zwischen". */
const LINK: Record<number, string> = {
  1: 'Auftreten', 2: 'Besitz', 3: 'Austausch', 4: 'Familie', 5: 'Kreativität', 6: 'Alltag',
  7: 'Partnerschaft', 8: 'Vertrauen', 9: 'Reisen', 10: 'Beruf', 11: 'Freundschaft', 12: 'Ruhe',
};

/** Short headings for the year's quarters. */
const SHORT: Record<number, string> = {
  1: 'Auftreten und Neuanfänge',
  2: 'Werte und Sicherheit',
  3: 'Austausch und Umfeld',
  4: 'Zuhause und Familie',
  5: 'Freude und Kreativität',
  6: 'Alltag und Routinen',
  7: 'Partnerschaft und Vereinbarungen',
  8: 'Geteiltes und Vertrauen',
  9: 'Studium und Horizonte',
  10: 'Beruf und Ansehen',
  11: 'Freundschaften und Pläne',
  12: 'Rückzug und Ruhe',
};

/** One concrete first step per house. */
const ADVICE: Record<number, string> = {
  1: 'Sag, was du anfangen willst, bevor du auf die Vorschläge anderer reagierst.',
  2: 'Frag dich, was dir gerade wirklich wichtig ist, und schütze es.',
  3: 'Antworte auf das, was noch offen ist, und halte schriftlich fest, was vereinbart wurde.',
  4: 'Schau, was du in deinen vier Wänden brauchst, und kümmere dich darum, bevor du Neues zusagst.',
  5: 'Nimm dir Zeit für etwas, das du nur zum Vergnügen tust, ganz ohne Ziel.',
  6: 'Geh deine Liste für den Tag durch und streich eine Aufgabe, die nicht deine ist.',
  7: 'Sprich offen mit deinem Gegenüber und frag nach, statt zu vermuten.',
  8: 'Trenne, was dir gehört, was ihr teilt und was noch offen ist.',
  9: 'Lies, erkundige dich oder plane einen Ausflug: etwas, das dich aus gewohnten Gedanken holt.',
  10: 'Bring zu Ende, was öffentlich wird, und sag dazu, von wem es stammt.',
  11: 'Melde dich bei jemandem, den du lange nicht gesehen hast, und macht ein Datum aus.',
  12: 'Halte dir eine Stunde ohne Bildschirm frei und lass den Tag langsamer werden.',
};

/** A second look at the same house, so the advice does not come twice. */
const REFINE: Record<number, string> = {
  1: 'Eine kleine Änderung in deinem Auftreten sagt mehr als eine große Ankündigung.',
  2: 'Bevor du dich festlegst, überleg, ob die Entscheidung in einer Woche noch Sinn ergibt.',
  3: 'Lies noch einmal, was du abschickst: Ein falsch gesetztes Wort kann einen Nachmittag kosten.',
  4: 'Repariere zu Hause eine bestimmte Sache, statt den großen Umbau zu planen.',
  5: 'Lass das Spiel ein Spiel bleiben: Nicht alles muss ein Projekt werden.',
  6: 'Sieh dir eine Gewohnheit an, die von allein läuft, und entscheide, ob du sie behalten willst.',
  7: 'Eine faire Abmachung erkennst du daran, dass beide wissen, was ihnen zusteht.',
  8: 'Ein etwas unbequemes Gespräch über Geld oder Vertrauen erspart viel Misstrauen.',
  9: 'Eine neue Idee zeigt, was sie taugt, wenn du sie an etwas Konkretem prüfst.',
  10: 'Wähle ein sichtbares Ziel und miss deinen Fortschritt an Tatsachen, nicht an Eindrücken.',
  11: 'Prüfe, welche Gruppen dir wirklich etwas geben und welchen du nur aus Gewohnheit folgst.',
  12: 'Gut schlafen und Offenes abschließen heißt auch vorankommen.',
};

/** A third piece of advice per house, for a page that already holds the first two. */
const EXTRA: Record<number, string> = {
  1: 'Entscheide dich für eine einzige Sache, die du zeigen willst, und lass den Rest warten.',
  2: 'Finde heraus, was dir echten Halt gibt, und stütz dich darauf.',
  3: 'Stell die Frage direkt, statt sie über Dritte laufen zu lassen.',
  4: 'Reserviere einen Abend nur für dich und deine Leute, ohne weiteres Programm.',
  5: 'Mach etwas aus reiner Lust am Tun, ohne es jemandem zu zeigen.',
  6: 'Fang mit der kürzesten Aufgabe an: Sie macht den Weg für den Rest frei.',
  7: 'Hör dir die Antwort bis zum Ende an, bevor du deine eigene anbietest.',
  8: 'Benenne klar, was du teilen kannst und was du für dich behältst.',
  9: 'Notiere eine Frage, die dich wirklich interessiert, und such eine erste Antwort.',
  10: 'Kläre, was von dir erwartet wird und wie viel davon du einhalten kannst.',
  11: 'Schlag ein einfaches gemeinsames Vorhaben vor, mit einem Datum.',
  12: 'Schließ eine offene Sache ab, bevor du eine neue beginnst.',
};

/**
 * Each house from the side of love. The love page reads the line right after
 * a position, or after the house's theme, so no line repeats the theme's words.
 */
const LOVE: Record<number, string> = {
  1: 'Bleib du selbst, ohne Inszenierung: Gerade das Ungekünstelte berührt.',
  2: 'Zuneigung zeigt sich im Konkreten: eine helfende Hand, eine Nachricht, ein Abend nur für euch.',
  3: 'Ein paar einfache Worte tragen weiter als eine große Erklärung.',
  4: 'Frieden daheim ist die Grundlage: Kümmere dich um den Raum, den ihr teilt.',
  5: 'Jetzt ist Raum fürs Genießen: Schlag etwas vor, das euch zum Lachen bringt.',
  6: 'Aufgaben teilen, ohne aufzurechnen, ist auch eine Art zu lieben.',
  7: 'Dem anderen bis zum Ende zuhören zählt mehr, als das letzte Wort zu haben.',
  8: 'Nähe wächst, wenn du aussprichst, was dir wirklich wichtig ist.',
  9: 'Bring etwas Neues in die Beziehung: einen Ort, eine Idee, ein ungewohntes Thema.',
  10: 'Achte darauf, dass die Arbeit nicht in eure Abende hineinreicht.',
  11: 'Unternehmungen mit anderen tun der Beziehung gerade gut.',
  12: 'Manches sagt sich besser zu zweit, ohne Eile.',
};

/**
 * What each house means when the page is about love: the house's theme seen
 * from a relationship, so the eighth house speaks of trust and what two people
 * share, not of money and debts. After "geht es jetzt um", accusative.
 */
const LOVE_THEME: Record<number, string> = {
  1: 'dich selbst und die Art, wie du auf andere zugehst',
  2: 'Verlässlichkeit und das, was dir Sicherheit gibt',
  3: 'Gespräche, Nachrichten und kleine Zeichen',
  4: 'Zuhause, Familie und Geborgenheit',
  5: 'Freude, Verliebtsein und Leichtigkeit',
  6: 'den gemeinsamen Alltag und kleine Aufmerksamkeiten',
  7: 'Partnerschaft und Begegnung auf Augenhöhe',
  8: 'tiefes Vertrauen und das, was ihr miteinander teilt',
  9: 'neue Horizonte und gemeinsame Überzeugungen',
  10: 'den Platz der Liebe neben Beruf und Verpflichtungen',
  11: 'Freundschaften und gemeinsame Zukunftspläne',
  12: 'Rückzug, Ruhe und das Unausgesprochene',
};

/** Each house from the side of work. */
const WORK: Record<number, string> = {
  1: 'Geh bei einer Aufgabe voran, die deinen Namen trägt.',
  2: 'Mach dir klar, was du einbringst und wovon du nicht abrückst.',
  3: 'Mails, Anrufe und Formalitäten brauchen Ordnung und schnelle Antworten.',
  4: 'Richte deinen Arbeitsplatz so ein, dass er dir keine Kraft raubt.',
  5: 'Ein kreatives Vorhaben oder ein eigener Vorschlag verdient deine beste Stunde.',
  6: 'Bring Ordnung in Abläufe und Kalender: Regelmäßigkeit trägt weiter als ein Kraftakt.',
  7: 'Verhandle klar mit allen, mit denen du zusammenarbeitest, im Team wie mit der Kundschaft.',
  8: 'Prüfe gemeinsame Budgets und alles, was von anderen abhängt.',
  9: 'Dich weiterzubilden, etwas zu veröffentlichen oder dein Publikum zu erweitern, lohnt sich auf Dauer.',
  10: 'Was du ablieferst, spricht für dich: Erledige zuerst, was am sichtbarsten ist.',
  11: 'Kontakte und Zusammenarbeit öffnen Türen.',
  12: 'Arbeite an dem weiter, was noch niemand sieht, ohne zu früh auf Beifall zu warten.',
};

/** A second line from the side of work, for the work page. */
const WORK2: Record<number, string> = {
  1: 'Zeig klar, was du beiträgst, ohne darauf zu warten, dass es jemand bemerkt.',
  2: 'Erinnere dich, was deiner Arbeit Sinn gibt, und bleib dabei.',
  3: 'Eine klare Nachricht zur rechten Zeit erspart eine weitere Besprechung.',
  4: 'Schütze deinen Arbeitsbereich vor unnötigen Unterbrechungen.',
  5: 'Lass im laufenden Projekt Platz für eine eigene Idee.',
  6: 'Vereinfache einen Ablauf, der dich jeden Tag Zeit kostet.',
  7: 'Notiere, was im Team oder mit der Kundschaft vereinbart wurde.',
  8: 'Finde heraus, wer von wem abhängt, bevor du eine Frist zusagst.',
  9: 'Eine kurze Fortbildung oder gezielte Lektüre kann den nächsten Schritt klären.',
  10: 'Sag den Zuständigen, wo du stehst, ohne die Frist abzuwarten.',
  11: 'Ein Gespräch mit jemandem aus einer Nachbarabteilung kann den Knoten lösen.',
  12: 'Bring still zu Ende, was fertig werden muss: Die Ergebnisse sprechen später für sich.',
};

/** The first line of the list that the page does not hold yet; no line of advice comes twice. */
const fresh = (used: Set<string>, ...options: string[]) => {
  const line = options.find((option) => !used.has(option)) ?? options[0];
  used.add(line);
  return line;
};
const adviceFor = (used: Set<string>, h: number) => fresh(used, ADVICE[h], REFINE[h], EXTRA[h]);

/**
 * What suits each sign best, in one sentence. Krebs, Jungfrau and Waage say
 * "Sternzeichen"; Zwillinge and Fische are never the subject of a verb.
 */
const KEY: Record<string, string> = {
  aries: 'Als Widder erreichst du mehr mit einem klaren ersten Schritt als mit Tempo in alle Richtungen.',
  taurus: 'Als Stier kommst du in deinem eigenen Rhythmus am weitesten, ohne aufzugeben, was dir wirklich Halt gibt.',
  gemini: 'Für Zwillinge entsteht Klarheit aus einem einzigen Gespräch, das du auswählst und zu Ende führst.',
  cancer: 'Im Sternzeichen Krebs gilt: Für andere da sein heißt nicht, alles zu tragen, auch deine eigenen Bedürfnisse zählen.',
  leo: 'Als Löwe strahlst du am stärksten, wenn die Sache steht, bevor der Auftritt beginnt.',
  virgo: 'Im Sternzeichen Jungfrau gilt: Du musst nicht alles verbessern, eine einzige gut gemachte Sache genügt.',
  libra: 'Im Sternzeichen Waage gilt: Ausgleich entsteht, wenn du sagst, was dir lieber ist, statt zu erraten, was andere wollen.',
  scorpio: 'Als Skorpion liegt deine Stärke darin, zu wissen, was du behältst und was du loslässt, ganz ohne Drama.',
  sagittarius: 'Als Schütze hast du mehr von einer klaren Richtung als von zehn offenen Fährten.',
  capricorn: 'Als Steinbock misst du Fortschritt am besten in Schritten, die du durchhalten kannst.',
  aquarius: 'Als Wassermann erlebst du, dass eine Idee erst zählt, wenn sie einen konkreten Platz findet.',
  pisces: 'Für Fische gilt: Klare Grenzen schützen dein Feingefühl, statt es zu dämpfen.',
};

/** Each sign's thread through the year. */
const YEAR: Record<string, (year: string) => string> = {
  aries: (year) => `Das Jahr ${year} belohnt Schwung, der anhält: Anfangen fällt dir leicht, es zählt das Zuendebringen.`,
  taurus: (year) => `Das Jahr ${year} bittet dich zu prüfen, was dir wirklich Sicherheit gibt, und loszulassen, was nur Gewohnheit ist.`,
  gemini: (year) => `Das Jahr ${year} dreht sich ums Auswählen: weniger offene Baustellen, mehr Gespräche, die zu etwas führen.`,
  cancer: (year) => `Das Jahr ${year} handelt davon, für andere zu sorgen, ohne dich zu verausgaben, und dein Zuhause zum Rückzugsort statt zur Pflicht zu machen.`,
  leo: (year) => `Das Jahr ${year} lehrt dich den Unterschied zwischen Aufmerksamkeit und Anerkennung und stärkt, was auch ohne Publikum Sinn hätte.`,
  virgo: (year) => `Das Jahr ${year} verlangt Ordnung ohne Perfektionismus: verbessern, was zählt, und den Rest ziehen lassen.`,
  libra: (year) => `Das Jahr ${year} stellt deine Abmachungen auf die Probe: welche fair sind und welche nur halten, um Streit zu vermeiden.`,
  scorpio: (year) => `Das Jahr ${year} handelt von Vertrauen: wem du es schenkst, was du teilst und was du bewusst für dich behältst.`,
  sagittarius: (year) => `Das Jahr ${year} lädt dich ein, aus deiner Neugier einen Plan zu machen, mit Terminen.`,
  capricorn: (year) => `Das Jahr ${year} bestätigt, was du aufgebaut hast, und zeigt, welche Struktur dir nicht mehr dient.`,
  aquarius: (year) => `Das Jahr ${year} bringt deine Ideen mit den richtigen Menschen zusammen: Vorhaben wachsen gemeinsam.`,
  pisces: (year) => `Das Jahr ${year} hilft dir, dem eine Form zu geben, was du ahnst, mit Grenzen, die dich schützen.`,
};

/**
 * The year's last sentence, each sign's own: the closing dates are the same
 * for all twelve signs, the exercise is not.
 */
const YEAR_CLOSE: Record<string, string> = {
  aries: 'mit dem Machbaren anfangen und die große Geste beiseitelassen.',
  taurus: 'bewahren, was trägt, und nur ändern, was nicht mehr funktioniert.',
  gemini: 'die Frage formulieren, bevor du eine weitere Meinung einholst.',
  cancer: 'unterscheiden, was Schutz verdient und was bloß vertraut ist.',
  leo: 'mehr Sorgfalt auf das legen, was du tust, als darauf, wie es ankommt.',
  virgo: 'den Fehler beheben, der wiederkehrt, und aufhören, bevor aus Anspruch Strenge wird.',
  libra: 'ein faires Angebot machen, ein einziges Mal, und dann die Antwort sprechen lassen.',
  scorpio: 'von den bekannten Tatsachen ausgehen, bevor du dem Verborgenen eine Bedeutung gibst.',
  sagittarius: 'die große Idee an einen Termin, einen Entwurf oder einen messbaren Schritt binden.',
  capricorn: 'das unverzichtbare Fundament festlegen, bevor du eine weitere Pflicht annimmst.',
  aquarius: 'deinen Versuch so erklären, dass ihn jemand anderes wiederholen kann.',
  pisces: 'ein Gefühl in eine Bitte, eine Skizze oder eine Pause übersetzen.',
};
const yearClose = (s: string) => `Die Jahresübung für ${FOR_SIGN_DE[s]}: ${YEAR_CLOSE[s]}`;

const KIND_LOVE: Record<string, string> = {
  aries: 'In der Liebe braucht der Widder Offenheit und Raum für Bewegung.',
  taurus: 'In der Liebe vertraut der Stier der Beständigkeit mehr als großen Versprechen.',
  gemini: 'In der Liebe brauchen Zwillinge Gespräch und Überraschung zu gleichen Teilen.',
  cancer: 'In der Liebe öffnen sich Krebs-Geborene, sobald sie sich geborgen fühlen.',
  leo: 'In der Liebe blüht der Löwe auf, wenn Bewunderung in beide Richtungen fließt.',
  virgo: 'In der Liebe zeigen Jungfrau-Geborene ihre Zuneigung durch Aufmerksamkeiten, die genau passen.',
  libra: 'In der Liebe suchen Waage-Geborene Gegenseitigkeit, nicht nur Harmonie.',
  scorpio: 'In der Liebe braucht der Skorpion Wahrheit vor Intensität.',
  sagittarius: 'In der Liebe will der Schütze zu zweit unterwegs sein, ohne seine Freiheit zu verlieren.',
  capricorn: 'In der Liebe glaubt der Steinbock, was sich mit der Zeit beweist.',
  aquarius: 'In der Liebe braucht der Wassermann Freundschaft in der Partnerschaft.',
  pisces: 'In der Liebe geben Fische viel: Es ist nur gerecht, dass auch etwas zurückkommt.',
};

const KIND_WORK: Record<string, string> = {
  aries: 'Im Beruf gibt der Widder sein Bestes, wenn er den Weg bahnen darf.',
  taurus: 'Im Beruf fühlt sich der Stier mit realistischen Fristen und klaren Mitteln wohl.',
  gemini: 'Im Beruf glänzen Zwillinge, wenn sie erklären und verbinden können.',
  cancer: 'Im Beruf bringen sich Krebs-Geborene ganz ein, wenn das Team Rückhalt spürt.',
  leo: 'Im Beruf nützt dem Löwen Sichtbarkeit, wenn die Vorarbeit stimmt.',
  virgo: 'Im Beruf sind Jungfrau-Geborene am wirksamsten, wenn sie einen bestimmten Ablauf verbessern können.',
  libra: 'Im Beruf sind Waage-Geborene in ihrem Element, wenn sie vermitteln und Interessen ausgleichen.',
  scorpio: 'Im Beruf überzeugt der Skorpion, wenn er einer Sache auf den Grund gehen kann.',
  sagittarius: 'Im Beruf hält der Schütze durch, wenn er das Ziel vor Augen hat.',
  capricorn: 'Im Beruf stützt sich der Steinbock auf messbare Ziele.',
  aquarius: 'Im Beruf bringt der Wassermann am meisten ein, wenn er einen anderen Weg vorschlagen darf.',
  pisces: 'Im Beruf engagieren sich Fische, wenn ihr Tun einen klaren Sinn hat.',
};

/**
 * An aspect's frame: the houses it joins. Each wording opens on other words,
 * so the aspects of one month do not begin alike. A house is named in brief,
 * and the full theme only where it ends the sentence.
 */
const ASPECT_FRAMES = (h1: number, h2: number) => [
  `Zwei Bereiche greifen ineinander: ${AREA[h1]} auf der einen Seite, ${AREA[h2]} auf der anderen.`,
  `Der Aspekt verbindet den Bereich ${AREA[h1]} mit dem Bereich ${AREA[h2]}.`,
  `Es geht zugleich um ${AREA[h1]} und um ${THEME[h2]}.`,
  `Angesprochen sind zwei Felder: ${AREA[h1]} sowie ${AREA[h2]}.`,
];
/** Both bodies in the same house. */
const ASPECT_FRAMES_ONE = (h: number) => [
  `Alles dreht sich um ${THEME[h]}.`,
  `Der Aspekt bleibt in einem einzigen Bereich: ${THEME[h]}.`,
  `Betroffen ist nur ein Bereich: ${THEME[h]}.`,
];
/** The tone of each kind of aspect, in three wordings that stand on their own. */
const ASPECT_TONES: Record<string, string[]> = {
  conjunction: [
    'Beide Kräfte ziehen an einem Strang.',
    'Ihre Wirkungen addieren sich: Ein einziger Schritt kann doppelt zählen.',
    'Was sich an einer Stelle bewegt, nimmt den Rest mit.',
  ],
  sextile: [
    'Das ist eine leise Öffnung: Nutze sie mit einem kleinen, konkreten Schritt.',
    'Eine bescheidene Gelegenheit zeigt sich: Ein konkreter Schritt genügt, um sie zu ergreifen.',
    'Eine Tür geht einen Spalt weit auf, und ein kleiner Handgriff reicht, um hindurchzugehen.',
  ],
  square: [
    'Es reibt: Stell erst einen Punkt nach, bevor du den Rest erzwingst.',
    'Eine Spannung verlangt nach Feinarbeit statt nach Durchsetzen um jeden Preis.',
    'Besser ein Detail korrigieren, als stärker zu drücken.',
  ],
  trine: [
    'Es läuft rund: ein guter Moment, um ohne Druck voranzukommen.',
    'Vieles fügt sich leichter als sonst: Nutz das, um ein Stück weiterzukommen.',
    'Der Boden ist günstig: Schon ein kleiner Einsatz trägt weit.',
  ],
  opposition: [
    'Jede Seite zieht in ihre Richtung: Such die Mitte.',
    'Gefragt ist das Gleichgewicht zwischen zwei gegensätzlichen Ansprüchen.',
    'Statt dich für eine Seite zu entscheiden, such nach dem, was beiden gerecht wird.',
  ],
};

/** Four ways to say an eclipse's turning point, each with its own ending. */
const ECLIPSE_LINES: Array<(theme: string) => string> = [
  (theme) => `Triff an diesem Tag besser keine Entscheidung: Es ist ein Wendepunkt für ${theme}.`,
  (theme) => `Lass Entscheidungen ein paar Tage reifen, denn dieser Tag markiert eine Wende für ${theme}.`,
  (theme) => `Beobachte erst und handle dann: Ein Abschnitt endet oder beginnt für ${theme}.`,
  (theme) => `Etwas gerät in Bewegung, ohne dass du sofort entscheiden musst: Es geht um ${theme}.`,
];

const SLOW_YEARS = new Set(['Saturn', 'Uranus', 'Neptune', 'Pluto']);

const houseIn = (house: number) => `in deinem ${ORDINAL[house]} Haus`;

/** "der Mond steht im Skorpion, in deinem dritten Haus"; verb first after "Morgen": "steht der Mond im Skorpion, …". */
function positionClause(fact: PositionFact, verbFirst = false): string {
  const rx = fact.retrograde ? ' rückläufig' : '';
  const where = `${IN[fact.sign]}, ${houseIn(fact.house)}`;
  return verbFirst ? `steht ${subject(fact.body)}${rx} ${where}` : `${subject(fact.body)} steht${rx} ${where}`;
}

/** The event with its verb first, for a sentence that opens with the date: "wechselt Mars in den Stier". */
function eventClause(fact: EventFact): string {
  const sign = fact.sign ?? '';
  switch (fact.eventKind) {
    case 'ingress':
      return `wechselt ${subject(fact.body!)} ${INTO[sign]}`;
    case 'station':
      return fact.eventType === 'retrograde'
        ? `wird ${subject(fact.body!)} ${IN[sign]} rückläufig`
        : `wird ${subject(fact.body!)} ${IN[sign]} wieder direktläufig`;
    case 'lunation':
      return fact.eventType === 'full' ? `ist Vollmond ${IN[sign]}` : `ist Neumond ${IN[sign]}`;
    case 'eclipse':
      return fact.eventType === 'solar' ? `gibt es eine Sonnenfinsternis ${IN[sign]}` : `gibt es eine Mondfinsternis ${IN[sign]}`;
    case 'aspect':
      return aspectClauseDe(fact.a!, fact.eventType ?? 'conjunction', fact.b!);
  }
}

/** The same event with the body first, for the sky list and for a date in parentheses: "Mars wechselt in den Stier". */
function eventStatement(fact: EventFact): string {
  const sign = fact.sign ?? '';
  switch (fact.eventKind) {
    case 'ingress': return `${subject(fact.body!)} wechselt ${INTO[sign]}`;
    case 'station': return fact.eventType === 'retrograde'
      ? `${subject(fact.body!)} wird ${IN[sign]} rückläufig`
      : `${subject(fact.body!)} wird ${IN[sign]} wieder direktläufig`;
    case 'lunation': return `${fact.eventType === 'full' ? 'Vollmond' : 'Neumond'} ${IN[sign]}`;
    case 'eclipse': return `${fact.eventType === 'solar' ? 'Sonnenfinsternis' : 'Mondfinsternis'} ${IN[sign]}`;
    case 'aspect': return aspectShorthandDe(fact.a!, fact.eventType ?? 'conjunction', fact.b!);
  }
}

/**
 * The wordings for what an event means in the house it falls in. The day
 * chooses the first one read; freshMeaning moves on when a wording is already
 * on the page, so a paragraph never repeats a sentence.
 */
function meaningVariants(fact: EventFact): string[] {
  const h = fact.houses[0];
  if (!h) return [];
  const theme = THEME[h];
  switch (fact.eventKind) {
    case 'ingress':
      if (fact.body === 'Jupiter') {
        return [
          `Für etwa ein Jahr richtet sich der Blick auf ${theme}.`,
          `Ein Jahr beginnt, das viel Raum lässt für ${theme}.`,
        ];
      }
      if (fact.body && SLOW_YEARS.has(fact.body)) {
        return [
          `Eine lange Phase beginnt für ${theme}.`,
          `Über mehrere Jahre geht es immer wieder um ${theme}.`,
          `Ein langes Kapitel fängt an, und sein Thema lautet: ${theme}.`,
        ];
      }
      return [
        `In den folgenden Wochen richtet sich die Aufmerksamkeit auf ${theme}.`,
        `Das Scheinwerferlicht fällt jetzt auf ${theme}.`,
        `Ein paar Wochen lang bekommen deine Tage mehr Platz für ${theme}.`,
        `Bis zum nächsten Zeichenwechsel geht es verstärkt um ${theme}.`,
        `Für einige Wochen heißt das Thema: ${theme}.`,
      ];
    case 'station':
      return fact.eventType === 'retrograde'
        ? [
          `Zeit für einen zweiten Blick, bevor du Neues beginnst: Es geht um ${theme}.`,
          `Geh ohne Eile noch einmal durch, was dazugehört: ${theme}.`,
          `Prüfe und korrigiere, wo es nötig ist, und zwar rund um ${theme}.`,
        ]
        : [
          `Was stillstand, kommt wieder in Gang: Gemeint sind ${theme}.`,
          `Der Schwung kehrt zurück für ${theme}.`,
          `Aufgeschobene Entscheidungen können wieder vorankommen, sie betreffen ${theme}.`,
        ];
    case 'lunation':
      return fact.eventType === 'full'
        ? [
          `Was gereift ist, kommt zum Abschluss: Das betrifft ${theme}.`,
          `Ein Ergebnis zeichnet sich ab für ${theme}.`,
        ]
        : [
          `Ein guter Ausgangspunkt für ${theme}.`,
          `Ein neuer Zyklus beginnt für ${theme}.`,
        ];
    case 'eclipse':
      return ECLIPSE_LINES.map((line) => line(theme));
    case 'aspect':
      // The frame and the tone are chosen apart (aspectMeaningFor).
      return [];
  }
}

/** A wording's template, without the house: two events of one kind do not repeat it. */
const variantKey = (fact: EventFact, index: number) => `${fact.eventKind}:${fact.eventKind === 'ingress'
  ? (fact.body === 'Jupiter' ? 'jupiter' : SLOW_YEARS.has(fact.body ?? '') ? 'slow' : 'fast')
  : fact.eventKind === 'eclipse' ? 'any' : fact.eventType}:${index}`;

const daySeed = (fact: EventFact, shift: number) => Number(fact.at.slice(8, 10)) + Number(fact.at.slice(5, 7)) + shift;

/** An aspect: the frame (its houses) and the tone (its type), each in a wording the page has not read yet. */
function aspectMeaningFor(fact: EventFact, used: Set<string> | undefined, shift: number): string {
  const [h1, h2] = fact.houses;
  if (!h1) return '';
  const two = Boolean(h2 && h2 !== h1);
  const type = fact.eventType ?? 'conjunction';
  return aspectMeaning(two ? ASPECT_FRAMES(h1, h2) : ASPECT_FRAMES_ONE(h1), ASPECT_TONES[type] ?? [], type, two, daySeed(fact, shift), used);
}

/** What the event means, in a wording the page has not read yet; otherwise nothing, and the dated fact stands alone. */
function freshMeaning(fact: EventFact, used: Set<string> | undefined, shift = 0): string {
  if (fact.eventKind === 'aspect') return aspectMeaningFor(fact, used, shift);
  const variants = meaningVariants(fact);
  if (!variants.length) return '';
  const day = daySeed(fact, shift);
  if (!used) return pick(variants, day);
  for (let k = 0; k < variants.length; k += 1) {
    const index = (((day + k) % variants.length) + variants.length) % variants.length;
    const key = variantKey(fact, index);
    if (!used.has(key)) {
      used.add(key);
      return variants[index];
    }
  }
  return '';
}

const timed = (fact: EventFact) => fact.eventKind === 'lunation' || fact.eventKind === 'eclipse' || fact.eventKind === 'aspect';
/** "Am 4. Dezember um 07:02 Uhr UTC" for an event read to the minute, "Am 4. Dezember" for the others. */
const onDate = (fact: EventFact) => (timed(fact) ? `Am ${date(fact.at)} um ${clock(fact.at)}` : `Am ${date(fact.at)}`);

function factSentence(fact: Fact, when: 'tomorrow' | 'dated', used?: Set<string>): string {
  if (fact.kind === 'position') {
    // A position the page has given already is not given again.
    const key = `position:${fact.body}:${fact.at}`;
    if (used?.has(key)) return '';
    used?.add(key);
    return when === 'tomorrow' ? `Morgen ${positionClause(fact, true)}.` : `${cap(positionClause(fact))}.`;
  }
  return `${onDate(fact)} ${eventClause(fact)}. ${freshMeaning(fact, used)}`.trim();
}

const firstHouse = (facts: Fact[]) => facts.find((fact) => fact.kind === 'position')?.house
  ?? (facts.find((fact) => fact.kind === 'event') as EventFact | undefined)?.houses[0] ?? 1;

// ── The surfaces ──

const CLOSE_TOMORROW = [
  'Leg dir schon heute Abend den ersten Handgriff zurecht: Dann beginnt der Tag leichter.',
  'Schreib dir heute Abend auf, was du am nächsten Tag nicht vergessen willst.',
  'Was bis übermorgen warten kann, darf warten.',
  'Beginne mit dem, was nur von dir abhängt.',
  'Plane im Kalender etwas Luft für Unvorhergesehenes ein.',
];

function tomorrow(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  // "Morgen" opens the page's first position, not each one: the page already says which day it is.
  let opened = false;
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const advice = adviceFor(used, h);
    const sentences = facts.map((fact) => {
      if (fact.kind !== 'position') return factSentence(fact, 'dated', used);
      const line = factSentence(fact, opened ? 'dated' : 'tomorrow', used);
      if (line) opened = true;
      return line;
    }).filter(Boolean);
    if (!sentences.length) {
      // Every fact of the passage is on the page already, and so are their themes: link them in brief.
      const houses = [...new Set(facts.map((fact) => (fact.kind === 'position' ? fact.house : fact.houses[0])).filter(Boolean))];
      sentences.push(houses.length > 1
        ? `Achte zum Schluss darauf, wie ${LINK[houses[0]]} und ${LINK[houses[1]]} zusammenhängen.`
        : `Es bleibt beim Thema ${LINK[h]}.`);
    }
    if (index === 0) {
      return { text: `${sentences.join(' ')} Damit geht es vor allem um ${THEME[h]}. ${advice} ${KEY[s]}` };
    }
    if (index === ctx.passages.length - 1) {
      return { text: `${sentences.join(' ')} ${advice} ${pick(CLOSE_TOMORROW, idx(s))}` };
    }
    return { text: `${sentences.join(' ')} ${advice}` };
  });
}

const CLOSE_WEEK = [
  'Halte am Sonntag fest, was gut lief und was du anders machen würdest.',
  'Entscheide vor der nächsten Woche, was du nicht wiederholen willst.',
  'Beende die Woche mit etwas Fertigem, auch wenn es klein ist.',
  'Nutze den Sonntagabend zum Ordnen, nicht zum Aufholen aller Rückstände.',
];

function weekly(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  const last = ctx.passages.length - 1;
  return ctx.passages.map(({ facts, index }) => {
    const moons = facts.filter((fact): fact is PositionFact => fact.kind === 'position');
    if (index === 0 && moons.length >= 2) {
      const [start, ...rest] = moons;
      const end = rest.at(-1)!;
      const mid = rest.length > 1 ? rest[0] : undefined;
      // Noon UTC positions, not the hour of a sign change: they say where the Moon is on that day, never the day it arrives.
      // So the middle day comes with "schon", and the last day is not named at all.
      const midText = mid ? ` Am ${weekday(L, mid.at)} steht er schon im Bereich ${AREA[mid.house]}.` : '';
      return {
        text: `Die Woche ${range(ctx.from, ctx.through)} beginnt mit dem Mond ${IN[start.sign]}, im Bereich ${AREA[start.house]}.${midText} Am Ende der Woche steht der Mond im Bereich ${AREA[end.house]}. ${KEY[s]}`,
      };
    }
    const h = firstHouse(facts);
    const event = facts.find((fact): fact is EventFact => fact.kind === 'event');
    if (event) return { text: factSentence(event, 'dated', used) };
    const advice = adviceFor(used, h);
    if (index === 1) return { text: `In den ersten Tagen lohnt sich der Blick auf ${THEME[h]}. ${advice}` };
    if (index === last) return { text: `Zum Ausklang der Woche geht es um ${THEME[h]}. ${advice} ${pick(CLOSE_WEEK, idx(s))}` };
    return { text: `Zur Wochenmitte verlagert sich die Aufmerksamkeit auf ${THEME[h]}. ${advice}` };
  });
}

const LOVE_CLOSE = [
  'Eine ehrliche Frage klärt mehr als eine Vermutung.',
  'Beobachte, was eure gemeinsame Zeit leichter macht.',
  'Es muss sich nicht alles sofort klären: Es genügt, nichts zu verbergen.',
  'Sag in einem einfachen Satz, was du brauchst.',
  'Eine eingehaltene Zusage zählt mehr als ein weiteres Versprechen.',
];

function love(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const sentences = facts.map((fact) => factSentence(fact, 'dated', used)).join(' ');
    if (index === 0) return { text: `${sentences} ${fresh(used, LOVE[h])} ${KIND_LOVE[s]}` };
    // The line of the house the mood turns to; when the page holds it already, a closing line that turns with the sign.
    // Turning with sign and house together gives all twelve signs one sentence whenever Venus and the Moon share a sign.
    const start = idx(s) % LOVE_CLOSE.length;
    const closers = [...LOVE_CLOSE.slice(start), ...LOVE_CLOSE.slice(0, start)];
    return { text: `${sentences} In Herzensdingen geht es jetzt um ${LOVE_THEME[h]}. ${fresh(used, LOVE[h], ...closers)}` };
  });
}

const WORK_CLOSE = [
  'Eine abgeschlossene Aufgabe ist mehr wert als drei angefangene.',
  'Halte fest, wo du stehst, bevor du zur nächsten Sache übergehst.',
  'Frag lieber nach, statt zu raten, was von dir erwartet wird.',
];

function career(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const sentences = facts.map((fact) => factSentence(fact, 'dated', used)).join(' ');
    if (index === 0) return { text: `${sentences} ${fresh(used, WORK[h], WORK2[h])} ${KIND_WORK[s]}` };
    // "Der zweite Schwerpunkt" only when there is a second one: in the first passage's house the theme stays the same.
    const focus = h === firstHouse(ctx.passages[0]?.facts ?? [])
      ? `Derselbe Bereich bleibt im Vordergrund: ${THEME[h]}.`
      : `Der zweite Schwerpunkt: ${THEME[h]}.`;
    return { text: `${sentences} ${focus} ${fresh(used, WORK2[h], WORK[h])} ${pick(WORK_CLOSE, idx(s))}` };
  });
}

// ── The year ──

const QUARTERS: Array<[number, number]> = [[1, 3], [4, 6], [7, 9], [10, 12]];

/** A passage's houses, from the most named to the least. */
function rankedHouses(facts: Fact[]): number[] {
  const counts = new Map<number, number>();
  for (const fact of facts) {
    const houses = fact.kind === 'position' ? [fact.house] : fact.houses;
    for (const house of houses) counts.set(house, (counts.get(house) ?? 0) + 1);
  }
  return [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0] - right[0]).map(([house]) => house);
}

/**
 * Where an event of the year falls, in brief and in four wordings that turn
 * down the page. The full theme is said once, at the head of the quarter; an
 * event in the house just named says "im selben Bereich" instead.
 */
const SECTOR_TAILS: Array<(house: number) => string> = [
  (house) => `, im Bereich ${AREA[house]}`,
  (house) => `, beim Thema ${AREA[house]}`,
  (house) => `: Das betrifft ${AREA[house]}`,
  (house) => `, mit Blick auf ${AREA[house]}`,
];

/**
 * What can be done in that area, without naming it again: the sentence
 * follows the date, which has just placed it. Each line comes once a page at
 * most; when a kind of event has none left, the date and its area are enough.
 */
const YEAR_ACTIONS: Record<string, string[]> = {
  'station:retrograde': [
    'Nimm dir Zeit für einen zweiten Blick und geh erst dann weiter.',
    'Hier ist Prüfen klüger als Vorpreschen.',
    'Hol nach, was dort zu schnell erledigt wurde.',
  ],
  'station:direct': [
    'Was dort klemmte, kann sich lösen.',
    'Du kannst den Faden wieder aufnehmen.',
    'Offene Entscheidungen bekommen dort wieder Schwung.',
  ],
  eclipse: [
    'Dort bahnt sich eine Wende an, und nichts muss sofort entschieden werden.',
    'Ein paar Tage Abstand sind mehr wert als ein Entschluss aus dem Moment.',
  ],
  'ingress:jupiter': ['Der Schwerpunkt bleibt dort etwa ein Jahr.'],
  'ingress:slow': ['Dort setzt sich der Schwerpunkt für Jahre fest.'],
  'ingress:fast': ['Für einige Wochen geht die Aufmerksamkeit dorthin.'],
  'lunation:full': ['Dort kommt etwas zum Abschluss.'],
  'lunation:new': ['Dort zeichnet sich ein Neubeginn ab.'],
};

const actionKind = (fact: EventFact) => (fact.eventKind === 'ingress'
  ? `ingress:${fact.body === 'Jupiter' ? 'jupiter' : SLOW_YEARS.has(fact.body ?? '') ? 'slow' : 'fast'}`
  : fact.eventKind === 'eclipse' ? 'eclipse' : `${fact.eventKind}:${fact.eventType}`);

/**
 * A quarter's events: the date, the fact, its area in brief and then, when
 * one is left, a line of action. `named` is the house the sentence before has
 * just named.
 */
function quarterEvents(events: EventFact[], named: number, used: Set<string>, turn: { n: number }): string {
  let previous = named;
  let same = 0;
  const tailed = new Set<number>();
  let leadBack = 0;
  let again = 0;
  return events.map((fact) => {
    const house = fact.houses[0];
    let where = '';
    if (house && house === previous) {
      // Twice running in one area: the second says "weiterhin", not "im selben" again.
      where = same % 2 === 0 ? ', im selben Bereich' : ', weiterhin in diesem Bereich';
      same += 1;
    } else if (house && house === named) {
      // The area the head of the quarter has just set out: point back to it without its words.
      where = leadBack === 0 ? ', im Bereich dieses Quartals' : ', wieder im Bereich dieses Quartals';
      leadBack += 1;
    } else if (house && tailed.has(house)) {
      // An area placed earlier in the paragraph: "erneut", not the same wording a second time.
      where = again % 2 === 0 ? `, erneut im Bereich ${AREA[house]}` : `, noch einmal beim Thema ${AREA[house]}`;
      again += 1;
    } else if (house) {
      where = SECTOR_TAILS[turn.n % SECTOR_TAILS.length](house);
      turn.n += 1;
      tailed.add(house);
    }
    if (house) previous = house;
    const action = (YEAR_ACTIONS[actionKind(fact)] ?? []).find((line) => !used.has(line));
    if (action) used.add(action);
    return `Am ${date(fact.at)} ${eventClause(fact)}${where}.${action ? ` ${action}` : ''}`;
  }).join(' ');
}

/** "am 10. Januar (Mars wird im Löwen rückläufig), … und am 24. Dezember (…)" */
function dateRun(events: EventFact[]): string {
  const dates = events.map((fact) => `am ${date(fact.at)} (${eventStatement(fact)})`);
  return dates.length > 1 ? `${dates.slice(0, -1).join(', ')} und ${dates.at(-1)}` : dates.join('');
}

const THEMED_HEADINGS = [
  'Liebe, Freundschaft und klare Absprachen',
  'Arbeit, Geld und Ansehen auf Dauer',
  'Zuhause, Ruhe und Privatleben',
  'Dein eigener Kurs',
];

const THEMED_LEADS = [
  'In deinen Beziehungen verlass dich auf Taten: ein gehaltenes Wort, eine helfende Hand, ein Abend, der für den anderen frei bleibt.',
  'Bei Beruf und Geld rechne mit deinen Stärken, mit der Zeit, die du hast, und mit dem, was du ablieferst, nicht nur mit dem Wunsch.',
  'Zu Hause schütze das Wesentliche: Schlaf, Raum und Zeit ohne Verpflichtung.',
  'Für dich selbst gilt: Wachsen hat nur Sinn, wenn es eine konkrete Entscheidung verändert.',
];

/** How each section opens its dates, each its own: the same formula four times running shows. */
const THEMED_DATES = ['Zum Merken', 'Im Kalender', 'Die Fixpunkte des Jahres', 'Für deinen Planer'];

const COUNT = ['', 'ein', 'zwei', 'drei', 'vier'];

function yearly(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const year = ctx.from.slice(0, 4);
  const headed = new Set<number>();
  const used = new Set<string>();
  const turn = { n: idx(s) };
  return ctx.passages.map(({ facts, index }) => {
    const events = facts.filter((fact): fact is EventFact => fact.kind === 'event');
    if (index === 0) {
      // The date alone: the first quarter gives it again with its area, so it is not explained twice.
      const first = events[0];
      const firstText = first ? ` Der erste Termin zum Vormerken: Am ${date(first.at)} ${eventClause(first)}.` : '';
      return { heading: `Das Jahr ${year} für ${FOR_SIGN_DE[s]}`, text: `${YEAR[s](year)}${firstText}` };
    }
    if (index >= 1 && index <= 4) {
      const [from, to] = QUARTERS[index - 1];
      // Two quarters never share a heading: take the next most named house.
      const ranked = rankedHouses(facts);
      const h = ranked.find((house) => !headed.has(house)) ?? ranked[0] ?? 1;
      headed.add(h);
      const lead = pick([
        `In diesem Quartal dreht sich viel um ${THEME[h]}.`,
        `Diese Monate lenken den Blick auf ${THEME[h]}.`,
        `Der Schwerpunkt dieser drei Monate: ${THEME[h]}.`,
        `Ein Vierteljahr lang geht es immer wieder um ${THEME[h]}.`,
      ], index, idx(s));
      return {
        heading: `${monthName(L, from)} bis ${monthName(L, to)}: ${SHORT[h]}`,
        text: `${lead} ${quarterEvents(events, h, used, turn)} ${fresh(used, REFINE[h], EXTRA[h])}`.trim(),
      };
    }
    if (index >= 5 && index <= 8) {
      const k = index - 5;
      const extra = k === 0 ? KIND_LOVE[s] : k === 1 ? KIND_WORK[s] : k === 3 ? KEY[s] : '';
      // These dates were given, each with its area, in the quarters: here one sentence, without saying them again.
      const dates = events.length ? `${THEMED_DATES[k]}: ${dateRun(events)}.` : '';
      return { heading: THEMED_HEADINGS[k], text: `${THEMED_LEADS[k]} ${extra} ${dates}` };
    }
    // The count follows the dates given: three in the program, fewer when two fall together.
    const one = events.length === 1;
    const count = COUNT[events.length] ?? String(events.length);
    return {
      heading: one ? 'Ein Termin für eine Zwischenbilanz' : `${cap(count)} Termine für eine Zwischenbilanz`,
      text: `Merk dir ${one ? 'einen Termin' : `${count} Termine`}, um zu sehen, wo dein Jahr steht: ${dateRun(events)}. ${one ? 'Schreib an diesem Tag auf' : 'Schreib jedes Mal auf'}, was sich verändert hat und was du behalten willst. ${yearClose(s)}`,
    };
  });
}

function periodRaw(ctx: PeriodContext): LocalizedPassage[] {
  switch (ctx.surface) {
    case 'tomorrow': return tomorrow(ctx);
    case 'weekly': return weekly(ctx);
    case 'love': return love(ctx);
    case 'career': return career(ctx);
    case 'yearly-2027': return yearly(ctx);
  }
}

function period(ctx: PeriodContext): LocalizedPassage[] {
  return periodRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

// ── The month ──

const CLOSE_MONTH = [
  'Notiere am Monatsende, was gut lief und was du ändern würdest.',
  'Entscheide vor dem nächsten Monat, was du nicht wiederholen willst.',
  'Beende den Monat mit etwas Fertigem, auch wenn es klein ist.',
];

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
    text: `${label} für ${FOR_SIGN_DE[s]}. Die Häuser werden von deinem Sonnenzeichen aus gezählt, das im ersten Haus steht. ${lead ? `Der Monat dreht sich um ${THEME[lead.houses[0]]}.` : ''} ${KEY[s]}`,
  }];
  if (lunations.length) passages.push({ heading: 'Neumond und Vollmond in diesem Monat', text: lunations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (stations.length) passages.push({ heading: 'Planeten, die die Richtung wechseln', text: stations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (ingresses.length) passages.push({ heading: 'Zeichenwechsel', text: ingresses.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (aspects.length) passages.push({ heading: 'Exakte Aspekte', text: aspects.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  const close = lead ? ADVICE[lead.houses[0]] : REFINE[1];
  passages.push({ heading: 'Zum Monatsende', text: `${close} ${pick(CLOSE_MONTH, idx(s))}` });
  return passages;
}

function monthly(ctx: MonthlyContext): LocalizedPassage[] {
  return monthlyRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

// ── The page ──

type ChromeCtx = { surface: PeriodSurface | 'monthly'; from: string; through: string; month?: string };

/** "Horoskop Sternzeichen Widder für morgen, 9. November", the head of the description. */
function headline(name: string, ctx: ChromeCtx): string {
  const sign = withSternzeichen(name);
  switch (ctx.surface) {
    case 'tomorrow': return `Horoskop ${sign} für morgen, ${date(ctx.from)}`;
    case 'weekly': return `Wochenhoroskop ${sign} ${range(ctx.from, ctx.through)}`;
    case 'monthly': return `Monatshoroskop ${sign} für ${monthYear(L, ctx.month!)}`;
    case 'love': return `Liebeshoroskop ${sign} für den ${date(ctx.from)}`;
    case 'career': return `Berufshoroskop ${sign} für den ${date(ctx.from)}`;
    case 'yearly-2027': return `Jahreshoroskop ${sign} 2027`;
  }
}

export const de: HoroscopeLocaleModule = {
  locale: L,
  period,
  monthly,
  chrome: {
    // "Sternzeichen" before every sign in a title: the form readers search, and required for Krebs, Jungfrau and Waage.
    title: (name, ctx) => {
      const sign = withSternzeichen(name);
      switch (ctx.surface) {
        case 'tomorrow': return `Horoskop ${sign} morgen, ${date(ctx.from)}`;
        case 'weekly': return `Wochenhoroskop ${sign} ab ${date(ctx.from)}`;
        case 'monthly': return `Monatshoroskop ${sign}, ${monthYear(L, ctx.month!)}`;
        case 'love': return `Liebeshoroskop ${sign} heute`;
        case 'career': return `Berufshoroskop ${sign} heute`;
        case 'yearly-2027': return `Jahreshoroskop ${sign} 2027`;
      }
    },
    // The heading takes the name as the page gives it: "Widder", and "Sternzeichen Krebs" for the three everyday words.
    h1: (name, ctx) => {
      switch (ctx.surface) {
        case 'tomorrow': return `Horoskop ${name} für morgen`;
        case 'weekly': return `Wochenhoroskop ${name}`;
        case 'monthly': return `Monatshoroskop ${name}`;
        case 'love': return `Liebeshoroskop ${name}`;
        case 'career': return `Berufshoroskop ${name}`;
        case 'yearly-2027': return `Jahreshoroskop ${name} 2027`;
      }
    },
    description: (name, ctx) => tidy(`${headline(name, ctx)}: aus dem berechneten Himmel geschrieben, mit Stellungen, Mondphasen und genauen Terminen. Die Häuser werden von deinem Sonnenzeichen aus gezählt.`),
    periodLabel: {
      today: 'Heute', tomorrow: 'Morgen', weekly: 'Woche', monthly: 'Monat', love: 'Liebe', career: 'Beruf', 'yearly-2026': '2026', 'yearly-2027': '2027',
    },
    crumbs: 'Horoskope',
    switchAria: 'Zeitraum wählen',
    skyHeading: 'Der Himmel hinter dieser Deutung',
    skyIntro: 'Jeder Satz stützt sich auf diese Werte, berechnet für 12 Uhr UTC oder auf die Minute des Ereignisses.',
    skyRow: (fact) => (fact.kind === 'position'
      ? `${cap(planet(fact.body))}${fact.retrograde ? ' rückläufig' : ''} ${IN[fact.sign]}, Haus ${fact.house} · ${dateYear(fact.at)}`
      : `${cap(eventStatement(fact))} · ${dateYear(fact.at)}, ${clock(fact.at)}`),
    moreHeading: 'Mehr zu deinem Sternzeichen',
    signGuide: (name) => `Mehr über das ${withSternzeichen(name)}`,
    pairs: (name) => `Wer passt zum ${withSternzeichen(name)}?`,
    calculator: 'Berechne dein Geburtshoroskop',
    otherSigns: 'Die anderen Sternzeichen',
    method: 'Die Häuser werden von deinem Sonnenzeichen aus gezählt (Sonnenhäuser in ganzen Zeichen). Alle Uhrzeiten sind in UTC angegeben.',
    // A no-break space (U+00A0) keeps the number and "%" on one line, as DIN 5008 writes a percentage.
    // The label's wording is the glossary's proposal and waits for the owner's yes (claim wording).
    confidence: (value) => `Deutungssicherheit ${value} %`,
    confidenceNote: 'Die Deutungssicherheit zeigt, welche Angaben für die Deutung vorliegen (hier nur das Sonnenzeichen). Sie ist nicht die Wahrscheinlichkeit, dass etwas eintritt.',
    faq: (name, surface) => [
      {
        q: `Woher kommt das Horoskop für das ${withSternzeichen(name)}?`,
        a: 'Aus den berechneten Stellungen der Planeten und des Mondes für diese Tage. Jeder Satz stützt sich auf einen Wert vom Himmel, und die Liste nach der Deutung nennt sie alle. Die Häuser werden von deinem Sonnenzeichen aus gezählt.',
      },
      {
        q: surface === 'weekly' ? 'Welche Woche deckt es ab?'
          : surface === 'monthly' ? 'Welchen Monat deckt es ab?'
            : surface === 'yearly-2027' ? 'Welchen Zeitraum deckt es ab?'
              : 'Wann wird es aktualisiert?',
        a: surface === 'weekly'
          ? 'Die Woche reicht von Montag bis Sonntag, in UTC, und wird jeden Montag erneuert.'
          : surface === 'monthly'
            ? 'Den Kalendermonat, in UTC. Das Horoskop für den nächsten Monat erscheint am Ersten.'
            : surface === 'yearly-2027'
              // The answer names the year and its limits.
              ? 'Das ganze Jahr 2027, vom 1. Januar bis zum 31. Dezember. Termine und Uhrzeiten stehen in UTC.'
              : 'Es wird jeden Tag neu berechnet, mit demselben Himmel wie die Tagesausgabe.',
      },
      {
        q: 'Hilft es mir, wenn ich meine Geburtszeit nicht kenne?',
        a: 'Ja. Diese Deutung verwendet nur das Sonnenzeichen. Mit Geburtsdatum, Geburtszeit und Geburtsort kannst du dein vollständiges Geburtshoroskop berechnen und deinen Aszendenten erfahren.',
      },
    ],
  },
};
