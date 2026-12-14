/**
 * Die sichtbaren Texte der Tagesseiten auf Deutsch: das Tageshoroskop je
 * Sternzeichen (LocalizedHoroscope.astro), der Himmel des Tages
 * (LocalizedToday.astro) und die Horoskop-Übersicht
 * (LocalizedHoroscopeHub.astro). Du-Form wie die Tagesdeutung
 * (../daily-de.ts), Uhrzeiten mit "Uhr", Prozent mit geschütztem Leerzeichen,
 * kein Gedankenstrich (docs/i18n/staging/de/COPY-DECK.md).
 *
 * Die Seiten reichen den Namen eines Zeichens im Nominativ herein. Die
 * gebeugten Formen kommen aus ../de-terms.ts ("im Löwen", "für den
 * Schützen"), nie durch Anhängen an den Nominativ; Krebs, Jungfrau und Waage
 * stehen dort immer mit "Sternzeichen". Kein Zeichen ist Subjekt eines Verbs,
 * weil Zwillinge und Fische den Plural verlangen würden.
 *
 * Jedes "heute" hier wird von den deutschen Regeln in
 * src/lib/edition-freshness.ts datiert, sobald die Ausgabe nicht mehr die
 * aktuelle ist ("am 14. Dezember 2026" steht dann an derselben Stelle). Das
 * Adjektiv "heutig" kommt nicht vor.
 */
import type { Copy } from '../../../components/localized/horoscope-copy';
import type { HubCopy } from '../../../components/localized/hub-copy';
import { TODAY, cap, type TodayCopy } from '../../../components/localized/today-copy';
import {
  DATIVE_SIGN_DE,
  FOR_SIGN_DE,
  INTO_SIGN_DE,
  IN_SIGN_DE,
  OF_SIGN_DE,
  PLANET_DE,
  bodySubjectDe,
  fromSignDe,
  outOfSignDe,
  signLabelDe,
  slugFromNameDe,
} from '../de-terms';

/** A form of the sign a name stands for; a text that names no sign falls back to a neutral wording. */
const form = (table: Readonly<Record<string, string>>, fallback: (name: string) => string) => (name: string) => {
  const slug = slugFromNameDe(name);
  return slug ? table[slug] : fallback(name);
};
/** "Widder", "Sternzeichen Krebs": the sign as a title, a heading or a link names it. */
const label = (name: string) => {
  const slug = slugFromNameDe(name);
  return slug ? signLabelDe(slug) : name;
};
/** "im Löwen", "in den Zwillingen", "im Sternzeichen Krebs" */
const inSign = form(IN_SIGN_DE, (name) => `im Zeichen ${name}`);
/** "in den Löwen", "ins Sternzeichen Krebs" */
const intoSign = form(INTO_SIGN_DE, (name) => `ins Zeichen ${name}`);
/** "den Löwen", "das Sternzeichen Krebs": after "für" and "über". */
const forSign = form(FOR_SIGN_DE, (name) => `das Zeichen ${name}`);
/** "des Löwen", "der Fische" */
const ofSign = form(OF_SIGN_DE, (name) => `des Zeichens ${name}`);
/** "dem Löwen", "den Zwillingen": after "mit". */
const withSign = form(DATIVE_SIGN_DE, (name) => `dem Zeichen ${name}`);
/** "vom Löwen", "von den Zwillingen" */
const fromSign = (name: string) => {
  const slug = slugFromNameDe(name);
  return slug ? fromSignDe(slug) : `vom Zeichen ${name}`;
};
/** "aus dem Löwen": the sign a body leaves. */
const outOf = (name: string) => {
  const slug = slugFromNameDe(name);
  return slug ? outOfSignDe(slug) : `aus dem Zeichen ${name}`;
};
const notes = (count: number) => (count === 1 ? '1 Hinweis' : `${count} Hinweise`);
/** "40 %": a no-break space before the percent sign (DIN 5008). */
const percent = (value: number) => `${value} %`;

const horoscope: Copy = {
  title: (name, date) => `Horoskop ${label(name)} heute, ${date} | Zodiacs.org`,
  description: (name, date, count) => `Horoskop ${label(name)} am ${date}: ${count} aus den Sonnenhäusern des Zeichens, mit den berechneten Positionen am Himmel und ihren Belegen.`,
  notes,
  imageAlt: (name) => `Tageshoroskop ${label(name)}, Zodiacs.org`,
  crumbs: 'Horoskope',
  crumbsAria: 'Brotkrumennavigation',
  h1: (name) => `${label(name)} heute`,
  credit: (name) => `${label(name)}, nach den Sternzeichen-Illustrationen von Zodiacs`,
  periodsAria: (name) => `Zeiträume im Horoskop für ${forSign(name)}`,
  todayWord: 'Heute',
  week: 'Diese Woche',
  month: 'Dieser Monat',
  periodsNote: 'Woche und Monat derzeit nur auf Englisch',
  railLabel: 'Sternzeichen wechseln',
  metaLabel: 'Tageshoroskop',
  noteCount: notes,
  readingTitle: (name) => `Der Himmel des Tages für ${forSign(name)}`,
  foot: (name) => `Geschrieben für ${forSign(name)} als Sonnenzeichen. Die Positionen am Himmel sind berechnet, ihre Bedeutung ist astrologische Deutung. Nimm sie als Anstoß zum Nachdenken, nicht als Vorhersage von Ereignissen.`,
  methodLink: 'So rechnen wir',
  share: (name) => `Tageshoroskop ${label(name)}`,
  shareLabel: 'Diese Deutung teilen',
  askLead: 'Fragen zu dieser Deutung?',
  askLabel: 'Guide fragen',
  prompts: (name) => [
    `Was bedeutet der Himmel des Tages für ${forSign(name)}?`,
    'Von welchen Planeten stammt diese Deutung?',
    'Wie lese ich das in meinem Geburtshoroskop?',
  ],
  railAria: 'Zu dieser Deutung',
  skyTitle: 'Der Himmel hinter dieser Deutung',
  skyBasis: '12 Uhr UTC',
  skySub: 'Jeder Hinweis geht auf eine dieser Positionen zurück.',
  skyRow: (planet, sign) => `${planet} ${inSign(sign)}`,
  skyHouse: (house, name) => `Haus ${house}, ${fromSign(name)} aus gezählt.`,
  moonLit: (phase, lit) => `${phase}, zu ${percent(lit)} beleuchtet.`,
  retrograde: 'Rückläufig.',
  alsoSun: (position) => `Auch an diesem Himmel: Sonne ${position}`,
  fullSky: 'Der ganze Himmel des Tages',
  wheelAria: (date, name) => `Der Himmel am ${date} um 12 Uhr UTC, mit ${withSign(name)} als erstem Haus`,
  wheelCaption: (date, name, focus, count) => `Der Himmel am ${date} um 12 Uhr UTC im Horoskoprad ${ofSign(name)}.${count > 0 ? ` Farbig: ${focus}, ${count === 1 ? 'der Himmelskörper dieser Deutung' : 'die Himmelskörper dieser Deutung'}.` : ''}`,
  ctaKicker: 'Über dein Sonnenzeichen hinaus',
  ctaTitle: 'Sieh, wohin dieser Himmel in deinem eigenen Horoskop fällt.',
  ctaLede: (name, moonSign, house) => `Diese Deutung zählt die Häuser ${fromSign(name)} aus, deshalb fällt der Mond ${inSign(moonSign)} hier in Haus ${house}. Dein Geburtshoroskop beginnt bei deinem eigenen Aszendenten: Derselbe Mond kann bei dir also einen anderen Lebensbereich berühren.`,
  ticks: [
    'Deine Sonne, dein Mond und dein Aszendent, und was jedes davon bedeutet',
    'Der Himmel jedes Tages, gelesen in deinem eigenen Horoskop',
    'In deinem Browser berechnet, ohne Konto',
  ],
  reassure: ['Geburtsdatum, Geburtszeit und Geburtsort.', 'Etwa zwanzig Sekunden.'],
  saved: 'Du hast schon ein Horoskop gespeichert? ',
  savedLink: 'Vergleich es mit dem Himmel des Tages',
  moreTitle: (name) => `Mehr über ${forSign(name)}`,
  moreLede: 'Derselbe Himmel über längere Zeiträume, und das Zeichen von einer anderen Stelle im Horoskop aus gelesen.',
  moreLonger: 'Morgen, Woche und Monat',
  moreLongerText: (name) => `Die längeren Deutungen für ${forSign(name)}, auch zu Liebe, Beruf und 2027.`,
  moreRising: (name) => `Aszendent ${inSign(name)}`,
  moreRisingNote: 'Profil des Aszendenten',
  moreRisingText: (name) => `${cap(label(name))} als Aszendent: das Zeichen, das im Moment deiner Geburt am östlichen Horizont aufging.`,
  moreAll: 'Alle Sternzeichen',
  moreAllText: 'Die zwölf Horoskope zum Himmel des Tages auf einer Seite.',
  guideKicker: 'Das Sternzeichen im Porträt',
  guideTitle: (name) => `${label(name)}, ausführlich`,
  guideCopy: () => 'Persönlichkeit, Liebe und Beruf, wer dazu passt, und welche Rolle das Zeichen in deinem Geburtshoroskop spielt.',
  guideLink: (name) => `Alles über ${forSign(name)}`,
  signsTitle: 'Ein anderes Sternzeichen lesen',
  signsLede: 'Die Hinweise zum Himmel des Tages für alle zwölf Sternzeichen, aus denselben Positionen.',
  allHoroscopes: 'Alle Horoskope',
  signsAria: 'Andere Sternzeichen',
  readingNow: 'Liest du gerade',
  faqTitle: (name) => `Tageshoroskop ${label(name)}: Fragen`,
  faqMore: 'Mehr zur Methode: ',
  faq: (name) => [
    {
      q: `Was deckt das Tageshoroskop für ${forSign(name)} ab?`,
      a: `Bis zu vier Hinweise aus dem Himmel des Tages: die Sonnenhäuser ${ofSign(name)}, in denen der Mond und die persönlichen Planeten stehen, und jedes Ereignis, das an diesem Datum exakt wird. Jeder Hinweis trägt seinen Beleg.`,
    },
    {
      q: `Gilt diese Deutung nur für Menschen mit der Sonne ${inSign(name)}?`,
      a: `Sie geht ${fromSign(name)} als Sonnenzeichen aus. Wenn du deinen Aszendenten kennst, lies auch ihn. Dein vollständiges Geburtshoroskop gibt das persönlichste Bild.`,
    },
    {
      q: 'Wie nutze ich diese Deutung am besten?',
      a: 'Nimm, was dir nützt, mach daraus eine Frage oder einen konkreten Schritt, und lass dein eigenes Urteil entscheiden.',
    },
  ],
};

/** "das Trigon", "die Konjunktion": the aspect with its article, as the subject of "wird exakt". */
const THE_ASPECT: Record<string, string> = {
  conjunction: 'die Konjunktion', sextile: 'das Sextil', square: 'das Quadrat', trine: 'das Trigon', opposition: 'die Opposition',
};
const NUMBER_WORDS = ['kein', 'ein', 'zwei', 'drei', 'vier', 'fünf', 'sechs', 'sieben', 'acht', 'neun', 'zehn'];
const word = (count: number) => NUMBER_WORDS[count] ?? String(count);
/** "totale Sonnenfinsternis", "Halbschatten-Mondfinsternis" */
const eclipseName = (type: string, kind: string) => (kind === 'Halbschatten' ? `${kind}-${type}` : `${kind} ${type}`.trim());

const today: TodayCopy = {
  title: (date) => `Der Himmel heute, ${date} | Zodiacs.org`,
  description: (date) => `Der Himmel am ${date} für die zwölf Sternzeichen: bis zu vier Hinweise je Zeichen, berechnet aus den tatsächlichen Positionen der Planeten.`,
  crumbsAria: 'Brotkrumennavigation',
  home: 'Startseite',
  todayWord: 'heute',
  TodayWord: 'Heute',
  onDate: (date) => `am ${date}`,
  h1: 'Der Himmel heute',
  lede: 'Wo jeder Planet steht, wofür jede Position traditionell steht und was als Nächstes im Kalender kommt.',
  cta: 'Vergleich ihn mit deinem Horoskop',
  yourSign: 'Dein Sternzeichen',
  reassure: 'Kostenlos · Ohne Anmeldung · Positionen für 12 Uhr UTC',
  wheelAria: (date) => `Der Himmel am ${date} um 12 Uhr UTC: Sonne, Mond und Planeten in ihren Zeichen, mit den Aspekten, die weniger als drei Grad von der Exaktheit entfernt sind`,
  legendRx: 'Rückläufig',
  legendEasy: 'Trigon oder Sextil',
  legendTense: 'Quadrat oder Opposition',
  legendJoined: 'Konjunktion',
  lightsKicker: 'Wo der Tag beginnt',
  lightsTitle: 'Sonne und Mond',
  lightsLede: 'Die beiden Lichter, mit denen die Astrologie beginnt: wo sie stehen und wofür ihre Zeichen traditionell stehen.',
  moonLink: 'Die Mondphase im Detail',
  sunTag: (degree) => `Sonne · ${degree}`,
  moonTag: (degree, lit) => `Mond · ${degree} · zu ${percent(lit)} beleuchtet`,
  sunIn: (sign) => `Sonne ${inSign(sign)}`,
  moonIn: (sign) => `Mond ${inSign(sign)}`,
  sunNote: (third, ingress) => `Die Sonne steht im ${['ersten', 'mittleren', 'letzten'][third]} Drittel des Zeichens${ingress ? ` und wechselt am ${ingress.date} ${intoSign(ingress.sign)}` : ''}.`,
  moonNote: (age, single, lastDegree) => `Der Neumond liegt ${age} ${single ? 'Tag' : 'Tage'} zurück${lastDegree ? ', und der Mond steht im letzten Grad des Zeichens' : ''}.`,
  moonAge: (age, single) => `Mondalter: ${age} ${single ? 'Tag' : 'Tage'}`,
  cycleAria: 'Dieser Mondzyklus',
  signsKicker: 'Dein Sternzeichen',
  signsLede: 'Wähl dein Sonnenzeichen. Jeder Hinweis stammt aus den berechneten Positionen dieses Tages, gelesen über die Sonnenhäuser deines Zeichens. Die Belege unter jeder Deutung zeigen genau, woher sie kommt. Es sind Themen zum Beobachten, keine Anweisungen.',
  allHoroscopes: 'Alle Horoskope',
  signsAria: 'Sternzeichen',
  horoscopeLink: (sign) => `Tageshoroskop ${label(sign)}`,
  guideLink: (sign) => `Mehr über ${forSign(sign)}`,
  personalTitle: 'Dein Horoskop und der Himmel des Tages',
  personalBody: 'Mit Geburtsdatum, Geburtszeit und Geburtsort wird dein Geburtshoroskop hier in deinem Browser berechnet. Den privaten Vergleich eines gespeicherten Horoskops mit jeder Ausgabe gibt es derzeit nur in der englischen Ausgabe.',
  personalCompare: 'Zum privaten Vergleich',
  planetsTitle: 'Wo die Planeten stehen',
  planetsSub: (date) => `12 Uhr UTC, ${date}.`,
  planetsSubMore: ' Jeder Himmelskörper mit dem, wofür er traditionell steht.',
  // Ohne Artikel und ohne männliches Adjektiv, damit die Wendung nach "für" (Akkusativ) genauso stimmt wie als Etikett.
  topics: {
    Sun: 'Identität und Richtung',
    Moon: 'Gefühlsbedürfnisse und Instinkte',
    Mercury: 'Denken und Kommunikation',
    Venus: 'Zuneigung, Genuss und Werte',
    Mars: 'Antrieb und Durchsetzung',
    Jupiter: 'Wachstum und Überzeugungen',
    Saturn: 'Verantwortung und Aufbau auf Dauer',
    Uranus: 'Unabhängigkeit und Wandel',
    Neptune: 'Fantasie und Ideale',
    Pluto: 'Macht und tiefgreifende Veränderungen',
  },
  direct: 'Direktläufig',
  retrograde: 'Rückläufig',
  station: (type, clock) => `${type === 'retrograde' ? 'Rückläufig' : 'Direktläufig'} seit ${clock} UTC`,
  comingTitle: 'Was am Himmel ansteht',
  comingSub: 'Zeiten in UTC: In Deutschland, Österreich und der Schweiz ist es eine Stunde später, im Sommer zwei.',
  eclipseTitle: (type, kind, sign) => `${cap(eclipseName(type, kind))} ${inSign(sign)}`,
  eclipseShort: (type, kind) => eclipseName(type, kind),
  eclipseType: { solar: 'Sonnenfinsternis', lunar: 'Mondfinsternis' },
  eclipseKind: { total: 'totale', partial: 'partielle', annular: 'ringförmige', penumbral: 'Halbschatten', hybrid: 'hybride' },
  ingressTitle: (subject, sign) => `${subject} wechselt ${intoSign(sign)}`,
  ingressDetail: (retrograde, from) => (retrograde ? `Rückläufig, ${outOf(from)}` : cap(outOf(from))),
  lunationTitle: (type, sign) => `${type === 'new' ? 'Neumond' : 'Vollmond'} ${inSign(sign)}`,
  stationTitle: (planet, type) => `${planet} wird ${type === 'retrograde' ? 'rückläufig' : 'direktläufig'}`,
  aspectDetail: (a, b) => `${a} und ${b}`,
  nextEclipse: (name, date) => `Nächste Finsternis: ${name}, ${date}`,
  calendarLink: 'Der ganze Himmelskalender',
  // Das Verb steht vorn: Die Seite stellt "Heute" oder "Am 14. Dezember 2026" davor (dayFirst).
  dayFirst: true,
  dayEvent: (event) => {
    if (event.kind === 'station' && event.planet) {
      return `wird ${PLANET_DE[event.planet] ?? event.planet} ${event.type === 'retrograde' ? 'rückläufig' : 'wieder direktläufig'}`;
    }
    if (event.kind === 'aspect' && event.a && event.b && event.type) {
      return `wird ${THE_ASPECT[event.type] ?? 'der Aspekt'} zwischen ${PLANET_DE[event.a] ?? event.a} und ${PLANET_DE[event.b] ?? event.b} exakt`;
    }
    if (event.kind === 'ingress' && event.planet && event.sign) return `wechselt ${bodySubjectDe(event.planet)} ${INTO_SIGN_DE[event.sign]}`;
    if (event.kind === 'lunation' && event.sign) return `ist ${event.type === 'new' ? 'Neumond' : 'Vollmond'} ${IN_SIGN_DE[event.sign]}`;
    return null;
  },
  rxTitle: 'Rückläufige Planeten im Überblick',
  rxLink: 'Alle Daten der Rückläufigkeit',
  rxNone: ['Kein Planet ist ', TODAY, ' rückläufig.'],
  rxNow: (list, count) => [`${list} ${count === 1 ? 'ist' : 'sind'} `, TODAY, ' rückläufig.'],
  rxNext: (planet, date) => [`${planet} wird am ${date} rückläufig.`],
  rxEnded: (planet, date) => (date
    ? [`Die rückläufige Phase von ${planet} endete am ${date}.`]
    : [`Die rückläufige Phase von ${planet} endet `, TODAY, '.']),
  rxTableAria: (range) => `Rückläufige Phasen, ${range}`,
  rxPlanet: 'Planet',
  rxPeriod: 'Zeitraum',
  rxNowPrefix: 'Rückläufig · ',
  rxNowDirect: ', wieder direktläufig',
  rxStateNow: 'Gerade rückläufig',
  rxStateUpcoming: 'Steht bevor',
  rxStateEnded: 'Beendet',
  rxMeansKicker: 'Was rückläufig bedeutet',
  rxMeans: 'Von der Erde aus gesehen scheint ein Planet manchmal langsamer zu werden, stillzustehen und dann vor dem Sternenhintergrund rückwärts zu laufen. Seine tatsächliche Bahn ändert sich nicht. Die Astrologie liest diese Phasen seit Langem als Zeit der Durchsicht: Man nimmt die Themen des Planeten noch einmal auf, statt neue zu beginnen.',
  aspectsTitle: 'Die genauesten Aspekte',
  aspectsLede: (all, shown) => {
    if (all > shown) return `Aspekte sind die Winkel zwischen den Planeten. ${cap(word(all))} sind um 12 Uhr UTC weniger als drei Grad von der Exaktheit entfernt. Hier stehen die ${word(shown)} genauesten.`;
    return `Aspekte sind die Winkel zwischen den Planeten. ${all === 1 ? 'Dieser eine ist' : `Diese ${word(all)} sind`} um 12 Uhr UTC weniger als drei Grad von der Exaktheit entfernt.`;
  },
  definitions: {
    conjunction: 'Ein Aspekt von 0°: Zwei Teile des Horoskops stehen an derselben Stelle.',
    sextile: 'Ein Aspekt von 60°, gelesen als Gelegenheit, bei der zwei Teile des Horoskops zusammenarbeiten.',
    square: 'Ein Aspekt von 90°, gelesen als Reibung, die zum Handeln oder Anpassen drängt.',
    trine: 'Ein Aspekt von 120°, gelesen als leichte Verbindung zwischen zwei Teilen des Horoskops.',
    opposition: 'Ein Aspekt von 180°: Zwei Punkte des Horoskops stehen einander gegenüber.',
  },
  represent: (a, topicA, b, topicB) => `Traditionell steht ${a} für ${topicA}, ${b} für ${topicB}.`,
  exactAt: (clock) => `Exakt um ${clock} UTC`,
  fromExact: (orb) => `${orb} von der Exaktheit entfernt`,
  furtherTitle: 'Weiter in den Himmel',
  furtherLede: 'Weitere Wege, dem Himmel Datum für Datum zu folgen.',
  allTools: 'Alle Werkzeuge',
  tools: [
    { href: '/transits/', title: 'Transite', promise: 'Der Himmel des Tages im Vergleich mit deinem Horoskop.' },
    { href: '/moon-phase/', title: 'Mondphase', promise: 'Der Mond an diesem Abend oder an jedem anderen Datum.' },
    { href: '/sky-calendar/', title: 'Himmelskalender', promise: 'Neumonde und Vollmonde in deinem Kalender.' },
    { href: '/eclipses/', title: 'Finsternisse', promise: 'Sonnen- und Mondfinsternisse bis 2030.' },
  ],
  askTitle: 'Fragen zum Himmel des Tages?',
  askLead: 'Guide ist ein KI-Assistent für Fragen zur Astrologie und zur Nutzung von Zodiacs.',
  askLabel: 'Guide fragen',
  prompts: [
    'Was bedeutet der Himmel des Tages für mein Sternzeichen?',
    'Was ist ein rückläufiger Planet?',
    'Wie lese ich den Himmel des Tages in meinem Geburtshoroskop?',
  ],
  methodTitle: 'Wie diese Seite entsteht',
  methodBody: (date) => `Die Positionen sind für 12 Uhr UTC am Datum der Ausgabe berechnet, dem ${date}. Die Uhrzeiten im Kalender stehen in UTC. Die Hinweise je Sternzeichen beschreiben Themen zum Nachdenken, keine Ratschläge.`,
  coverage: 'Diese Ausgabe nutzt nur die Positionen der Planeten. Die exakte Uhrzeit der Ereignisse liegt für dieses Datum nicht vor.',
  provenanceLabel: 'Hinter dieser Tagesdeutung',
  provenanceDescription: 'Himmelsdaten, Grenzen und redaktionelle Entscheidungen',
  provenanceBefore: 'Jeder Hinweis gehört zum berechneten Himmel am ',
  provenanceAfter: ', dem Datum der Ausgabe in UTC. Die Positionen der Planeten stammen aus einer Momentaufnahme um 12 Uhr UTC. Die deutschen Hinweise gehen von denselben Fakten aus wie die englische Ausgabe, mit Vorlagen, die auf Deutsch geschrieben sind, und ein automatischer Test prüft, dass jeder Hinweis auf dasselbe Haus und denselben Himmelskörper verweist wie sein englisches Gegenstück.',
  methodLink: 'So rechnen wir',
  publicationLink: 'So wird jede Ausgabe veröffentlicht',
  correctionsLink: 'Korrekturen',
};

const hub: HubCopy = {
  title: (date) => `Horoskope heute, ${date} | Zodiacs.org`,
  description: (date) => `Tageshoroskope am ${date}: ein klarer Hinweis für jedes der zwölf Sternzeichen, berechnet aus den tatsächlichen Positionen am Himmel.`,
  imageAlt: 'Tageshoroskope für die zwölf Sternzeichen, Zodiacs.org',
  h1: 'Tageshoroskope',
  dateline: (date) => `Tagesausgabe · ${date}`,
  lede: 'Such dein Sternzeichen und lies den konkretesten Hinweis zum Himmel des Tages. Fang mit deinem Sonnenzeichen an und lies dann, wenn du ihn kennst, deinen Aszendenten.',
  stamp: (date) => `Täglich aktualisiert · ${date}`,
  jumpLabel: 'Direkt zu deinem Sternzeichen',
  pickerAria: 'Wähl dein Sternzeichen',
  read: 'Heute lesen →',
  notePersonal: 'Du möchtest es persönlicher? ',
  noteChart: 'Berechne dein kostenloses Geburtshoroskop',
  noteSky: ' Den ganzen Himmel, Planet für Planet, findest du auf ',
  noteSkyLink: 'der Seite zum Himmel des Tages',
  noteLonger: '. Eine Übersicht der Deutungen für morgen, die Woche und den Monat gibt es in ',
  noteEnglish: 'der englischen Ausgabe',
  askLead: 'Du weißt nicht, wo du anfangen sollst?',
  askLabel: 'Guide fragen',
  prompts: [
    'Soll ich mein Sonnenzeichen oder meinen Aszendenten lesen?',
    'Was bedeutet der Himmel des Tages für alle?',
    'Wie werden diese Horoskope berechnet?',
  ],
  methodSummary: 'Hinter diesen Deutungen',
  methodBefore: (date) => `Das ist die UTC-Ausgabe vom ${date}. Die Positionen stammen aus dem berechneten Himmel um 12 Uhr UTC. Horoskope nach Sonnenzeichen geben den Überblick. Mehr dazu: `,
  methodLink: 'So rechnen wir',
};

export const de: { horoscope: Copy; today: TodayCopy; hub: HubCopy } = { horoscope, today, hub };
