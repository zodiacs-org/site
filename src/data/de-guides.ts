import type { Sign } from '../lib/signs';

/**
 * German (de) sign guides, written natively from docs/i18n/staging/de/COPY-DECK.md
 * and glossary.json: "du", no dashes, "Sternzeichen Krebs / Jungfrau / Waage"
 * wherever the bare word could be read as the everyday one, and the weak nouns
 * declined ("im Löwen", "im Schützen").
 *
 * Held (ZOD-539): no page imports this file, so no /de/ sign guide is built.
 * de-guides.test.ts fails as soon as a route does, so the release is a decision.
 */
export const DE_GUIDES_DRAFT = true;

export interface GermanGuide {
  sign: string;
  title: string;
  description: string;
  intro: string[];
  sections: { heading: string; body: string[]; risingProfile?: boolean }[];
  faq: { q: string; a: string }[];
}

interface Grammar {
  /** Nominative without article: the form after "Sternzeichen". */
  name: string;
  /** With article, as the subject of a sentence. */
  nom: string;
  gen: string;
  /** "im Widder", "im Löwen", "in den Zwillingen". */
  inSign: string;
  /** Zwillinge and Fische take a plural verb. */
  plural: boolean;
  /**
   * Krebs, Jungfrau and Waage are everyday words (COPY-DECK.md section 3):
   * every heading, question and frame sentence says "Sternzeichen" for them.
   */
  sternzeichen: boolean;
  dates: string;
  element: 'Feuer' | 'Erde' | 'Luft' | 'Wasser';
  modality: 'kardinales' | 'fixes' | 'veränderliches';
  /** Completes "Herrscher des Zeichens ist ...". */
  ruler: string;
}

const GRAMMAR: Record<string, Grammar> = {
  aries: { name: 'Widder', nom: 'der Widder', gen: 'des Widders', inSign: 'im Widder', plural: false, sternzeichen: false, dates: '21. März bis 19. April', element: 'Feuer', modality: 'kardinales', ruler: 'Mars' },
  taurus: { name: 'Stier', nom: 'der Stier', gen: 'des Stiers', inSign: 'im Stier', plural: false, sternzeichen: false, dates: '20. April bis 20. Mai', element: 'Erde', modality: 'fixes', ruler: 'Venus' },
  gemini: { name: 'Zwillinge', nom: 'die Zwillinge', gen: 'der Zwillinge', inSign: 'in den Zwillingen', plural: true, sternzeichen: false, dates: '21. Mai bis 20. Juni', element: 'Luft', modality: 'veränderliches', ruler: 'Merkur' },
  cancer: { name: 'Krebs', nom: 'der Krebs', gen: 'des Krebses', inSign: 'im Krebs', plural: false, sternzeichen: true, dates: '21. Juni bis 22. Juli', element: 'Wasser', modality: 'kardinales', ruler: 'der Mond' },
  leo: { name: 'Löwe', nom: 'der Löwe', gen: 'des Löwen', inSign: 'im Löwen', plural: false, sternzeichen: false, dates: '23. Juli bis 22. August', element: 'Feuer', modality: 'fixes', ruler: 'die Sonne' },
  virgo: { name: 'Jungfrau', nom: 'die Jungfrau', gen: 'der Jungfrau', inSign: 'in der Jungfrau', plural: false, sternzeichen: true, dates: '23. August bis 22. September', element: 'Erde', modality: 'veränderliches', ruler: 'Merkur' },
  libra: { name: 'Waage', nom: 'die Waage', gen: 'der Waage', inSign: 'in der Waage', plural: false, sternzeichen: true, dates: '23. September bis 22. Oktober', element: 'Luft', modality: 'kardinales', ruler: 'Venus' },
  scorpio: { name: 'Skorpion', nom: 'der Skorpion', gen: 'des Skorpions', inSign: 'im Skorpion', plural: false, sternzeichen: false, dates: '23. Oktober bis 21. November', element: 'Wasser', modality: 'fixes', ruler: 'in der Tradition Mars, in der modernen Astrologie Pluto' },
  sagittarius: { name: 'Schütze', nom: 'der Schütze', gen: 'des Schützen', inSign: 'im Schützen', plural: false, sternzeichen: false, dates: '22. November bis 21. Dezember', element: 'Feuer', modality: 'veränderliches', ruler: 'Jupiter' },
  capricorn: { name: 'Steinbock', nom: 'der Steinbock', gen: 'des Steinbocks', inSign: 'im Steinbock', plural: false, sternzeichen: false, dates: '22. Dezember bis 19. Januar', element: 'Erde', modality: 'kardinales', ruler: 'Saturn' },
  aquarius: { name: 'Wassermann', nom: 'der Wassermann', gen: 'des Wassermanns', inSign: 'im Wassermann', plural: false, sternzeichen: false, dates: '20. Januar bis 18. Februar', element: 'Luft', modality: 'fixes', ruler: 'in der Tradition Saturn, in der modernen Astrologie Uranus' },
  pisces: { name: 'Fische', nom: 'die Fische', gen: 'der Fische', inSign: 'in den Fischen', plural: true, sternzeichen: false, dates: '19. Februar bis 20. März', element: 'Wasser', modality: 'veränderliches', ruler: 'in der Tradition Jupiter, in der modernen Astrologie Neptun' },
};

const EDGE_COPY =
  'Liegt dein Geburtstag nahe an einer Zeichengrenze, dann berechne dein Geburtshoroskop: Die Sonne wechselt das Zeichen nicht jedes Jahr zur selben Stunde.';

/** The opening of each guide, written sign by sign: two introductory paragraphs and the first three sections. */
interface Seed {
  intro: [string, string];
  character: [string, string];
  love: [string, string];
  chart: string;
}

const SEEDS: Record<string, Seed> = {
  aries: {
    intro: [
      'Der Widder eröffnet den Tierkreis. Mit ihm beginnt das astrologische Jahr zur Tagundnachtgleiche im Frühling, und so liest die Tradition auch das Zeichen: als Anfang, als ersten Schritt, als Mut, loszugehen, bevor alle Antworten da sind.',
      'In einem Geburtshoroskop zeigt der Widder, wo du am direktesten handelst. Geduld ist dort selten die erste Regung. Häufiger sind es Ehrlichkeit, ein klarer Wille und das Bedürfnis, zu spüren, dass etwas vorangeht.',
    ],
    character: [
      'Der Widder ist ein kardinales Feuerzeichen, sein Herrscher ist Mars. Das klingt nach Lehrbuch und beschreibt doch etwas Alltägliches: Menschen mit starker Widder-Betonung sagen, was sie wollen, entscheiden schnell und lernen eher durch Ausprobieren als durch Zusehen. Was ihnen wichtig ist, sieht man ihnen an.',
      'Die helle Seite ist die Initiative: anstoßen, ermutigen, den Weg frei machen. Schwieriger wird es, wenn die erste Begeisterung nachlässt und das Begonnene trotzdem Ausdauer braucht. Reife bedeutet für den Widder nicht, leiser zu werden, sondern besser zu wählen, wofür sich das Feuer lohnt.',
    ],
    love: [
      'In der Liebe sucht der Widder Klarheit. Zuneigung zeigt er früh und deutlich, er macht gern den ersten Schritt und möchte nicht raten müssen, was die andere Person empfindet. Spiel, Herausforderung und ein Gegenüber mit eigener Welt halten sein Interesse länger wach als ständige Harmonie.',
      'In Freundschaften ist er die Person, die spontan zusagt, mitkommt und im Zweifel den Anfang macht. Verabredungen dürfen kurzfristig sein, und ein Streit darf laut werden, solange er danach erledigt ist. Nachtragend ist der Widder selten: Ein offenes Wort zählt für ihn mehr als ein langes Schweigen.',
    ],
    chart:
      'Der Widder steht in jedem Geburtshoroskop, auch in deinem. Das Haus, in das er fällt, zeigt den Lebensbereich, in dem du selbst entscheiden, ausprobieren und unabhängig sein willst. Die Sonne im Widder macht daraus ein Stück Identität, der Mond im Widder eine schnelle Gefühlsreaktion, der Aszendent im Widder den ersten Eindruck.',
  },
  taurus: {
    intro: [
      'Der Stier folgt auf den Widder, und mit ihm wird aus dem Anfang etwas, das bleibt. Mitten im Frühling steht das Zeichen für alles, was Zeit braucht und Zeit bekommt: Genuss, Verlässlichkeit, ein eigener Rhythmus und Zuneigung, die sich in Taten zeigt.',
      'In einem Geburtshoroskop zeigt der Stier, wo du festen Boden brauchst. Gemeint ist mehr als Bequemlichkeit: ein Tempo, das zu dir passt, klare Grenzen und die Geduld, etwas aufzubauen, das hält.',
    ],
    character: [
      'Der Stier ist ein fixes Erdzeichen, sein Herrscher ist Venus. Menschen mit starker Stier-Betonung wirken ruhig, sinnlich und beständig. Entschieden wird langsam, dann aber bleibt es dabei, auch wenn von außen gedrängt wird. Vertrauen entsteht bei ihnen durch Anwesenheit, die sich wiederholt, nicht durch große Worte.',
      'Die Stärke des Stiers ist Beständigkeit: Er hält durch, kümmert sich um das, was er hat, und macht einen Ort bewohnbar. Die Aufgabe liegt darin, zu merken, wann aus Treue Trägheit geworden ist. Manchmal ist Loslassen auch eine Art, für das zu sorgen, was zählt.',
    ],
    love: [
      'Der Stier liebt mit Taten: mit Zeit, einem gedeckten Tisch, Berührung, einem guten Gedächtnis für Vorlieben und praktischer Fürsorge. Er braucht Verlässlichkeit und klare Zeichen. Wechselnde Signale ermüden ihn schnell, und ein Versprechen zählt für ihn erst, wenn es gehalten wird.',
      'In Freundschaften ist er die feste Größe: dieselbe Runde, derselbe Treffpunkt, über Jahre. Er vergisst keinen Geburtstag und kein Lieblingsgericht. Wer ihn drängt, erreicht wenig. Wer ihm Zeit lässt, bekommt eine Verbundenheit, die lange trägt.',
    ],
    chart:
      'Der Stier zeigt in deinem Geburtshoroskop, wo du Ruhe, Beständigkeit und ein Leben suchst, das sich bewohnbar anfühlt. Bei Venus im Stier geht es um Geschmack und Zuneigung, beim Mond im Stier um das, was dich innerlich beruhigt, beim Aszendenten im Stier um ein ruhiges, festes Auftreten.',
  },
  gemini: {
    intro: [
      'Die Zwillinge sind Luft in Bewegung. Das Zeichen steht am Übergang vom Frühling zum Sommer und beschreibt einen wachen, neugierigen Geist, der Fragen stellt, Verbindungen knüpft und mehrere Sichtweisen gleichzeitig im Blick behält.',
      'In einem Geburtshoroskop zeigen die Zwillinge, wo du Austausch brauchst. Dort willst du reden, lesen, vergleichen und deine Meinung ändern dürfen, wenn ein besseres Argument auftaucht.',
    ],
    character: [
      'Die Zwillinge sind ein veränderliches Luftzeichen, ihr Herrscher ist Merkur. Menschen mit starker Zwillinge-Betonung denken schnell, sprechen gern und langweilen sich, sobald ein Thema keine neue Seite mehr zeigt. Eindrücke, Namen und Geschichten werden gesammelt, und oft kommen durch sie Menschen zusammen, die sich sonst nie begegnet wären.',
      'Die helle Seite ist Beweglichkeit: zuhören, übersetzen, vermitteln, einen festgefahrenen Gedanken wieder in Gang bringen. Die Aufgabe liegt in der Tiefe. Wer vieles anreißt, braucht irgendwann den Mut, bei einer Sache zu bleiben, auch wenn sie unbequem wird.',
    ],
    love: [
      'In der Liebe beginnt bei den Zwillingen vieles im Kopf. Ein gutes Gespräch, gemeinsamer Humor und die Freiheit, laut zu denken, schaffen mehr Nähe als große Gesten. Wer Neugier als Unruhe auslegt, verfehlt das Zeichen: Interesse ist hier eine Form von Zuneigung.',
      'In Freundschaften sind die Zwillinge die Verbindung zwischen den Kreisen. Geschrieben wird spät, vorgeschlagen kurzfristig, und was du nebenbei erwähnt hast, bleibt in Erinnerung. Verbindlichkeit zeigt das Zeichen weniger durch feste Abläufe als dadurch, dass das Gespräch über Jahre nicht abreißt.',
    ],
    chart:
      'Die Zwillinge zeigen in deinem Geburtshoroskop, wo du Abwechslung, Sprache und Austausch suchst. Die Sonne in den Zwillingen macht Neugier zum Kern der Person, der Mond in den Zwillingen verarbeitet Gefühle im Gespräch, der Aszendent in den Zwillingen wirkt wach, beweglich und kontaktfreudig.',
  },
  cancer: {
    intro: [
      'Das Sternzeichen Krebs beginnt mit der Sommersonnenwende, dem längsten Tag des Jahres. Die Tradition verbindet es mit Zuhause, Erinnerung und Fürsorge: mit allem, was Menschen Geborgenheit gibt und was sie deshalb schützen.',
      'In einem Geburtshoroskop zeigt das Zeichen, wo du dich zugehörig fühlen willst. Dort reagierst du feinfühlig, merkst dir, was andere brauchen, und öffnest dich erst, wenn Vertrauen da ist.',
    ],
    character: [
      'Das Sternzeichen Krebs ist ein kardinales Wasserzeichen, sein Herrscher ist der Mond. Krebs-Geborene nehmen Stimmungen früh wahr, erinnern sich lange und zeigen Zuneigung durch Fürsorge: ein gedeckter Tisch, eine Nachfrage, ein Platz, an den man zurückkehren kann. Nach außen wirken sie oft zurückhaltend, bis sie wissen, woran sie sind.',
      'Die helle Seite des Zeichens ist Geborgenheit: einen Rahmen schaffen, in dem andere sich zeigen können. Die Aufgabe liegt darin, eigene Bedürfnisse auszusprechen, statt zu hoffen, dass jemand sie errät. Feinfühligkeit und klare Worte schließen sich nicht aus.',
    ],
    love: [
      'In der Liebe suchen Krebs-Geborene Verlässlichkeit und Wärme. Zuneigung zeigt sich in kleinen, wiederholten Gesten und in gemeinsamen Erinnerungen, die mit den Jahren zahlreicher werden. Vertrauen entsteht langsam. Wer es einmal hat, wird umsorgt und nicht so schnell wieder losgelassen.',
      'In Freundschaften zählen für das Zeichen Treue und leise Gespräche mehr als große Runden. Krebs-Geborene wissen noch, was dir vor Jahren wichtig war, und sie merken, wenn etwas nicht stimmt, bevor du es sagst. Auf Distanz reagieren sie empfindlich, auch wenn sie es selten zeigen.',
    ],
    chart:
      'Das Sternzeichen Krebs steht in jedem Geburtshoroskop. Das Haus, in das es fällt, zeigt, wo du Zuhause, Nähe und Schutz suchst. Die Sonne im Krebs macht Zugehörigkeit zu einem Lebensthema, der Mond im Krebs steht im eigenen Zeichen und fühlt besonders deutlich, der Aszendent im Krebs wirkt behutsam und beobachtend.',
  },
  leo: {
    intro: [
      'Der Löwe steht im Hochsommer, in den heißesten Wochen des Jahres. Die Tradition liest das Zeichen als Wärme, Ausdruck und Großzügigkeit: als den Wunsch, etwas von sich zu zeigen und anderen dabei Mut zu machen.',
      'In einem Geburtshoroskop zeigt der Löwe, wo du gesehen werden willst. Dort gestaltest du gern, spielst, übernimmst Verantwortung und hinterlässt eine erkennbare Handschrift.',
    ],
    character: [
      'Der Löwe ist ein fixes Feuerzeichen, sein Herrscher ist die Sonne. Menschen mit starker Löwe-Betonung treten herzlich und selbstbewusst auf, loben gern und stehen zu dem, was sie lieben. Die Treue des Zeichens ist beständig: ein gleichmäßiges Feuer, kein Strohfeuer.',
      'Die helle Seite ist Großzügigkeit: Der Löwe belebt eine Runde, feiert die Erfolge anderer und gibt Rückhalt. Die Aufgabe liegt darin, den eigenen Wert nicht vom Beifall abhängig zu machen. Stolz schützt manchmal etwas Empfindliches, und das darf man wissen.',
    ],
    love: [
      'In der Liebe will der Löwe gewählt werden, und zwar mit Freude. Zuneigung zeigt er offen, er plant Überraschungen und macht aus einem gewöhnlichen Abend einen Anlass. Gleichgültigkeit trifft ihn härter als Streit: Aufmerksamkeit ist für ihn die Sprache der Zuneigung.',
      'In Freundschaften ist er großzügig und verlässlich. Er lädt ein, stellt Menschen einander vor, verteidigt alle, die ihm wichtig sind, und freut sich ehrlich mit. Was er dafür braucht, ist Gegenseitigkeit: Wärme, die ankommt und erwidert wird.',
    ],
    chart:
      'Der Löwe zeigt in deinem Geburtshoroskop, wo du gestalten, spielen und etwas Eigenes zeigen willst. Die Sonne im Löwen steht im eigenen Zeichen und strahlt von innen, der Mond im Löwen braucht Anerkennung und Herzlichkeit, der Aszendent im Löwen fällt auf, sobald er den Raum betritt.',
  },
  virgo: {
    intro: [
      'Das Sternzeichen Jungfrau fällt in die Erntezeit am Ende des Sommers. Die Tradition verbindet es mit Sorgfalt, Unterscheidungsvermögen und praktischer Hilfe: mit dem Blick dafür, was brauchbar ist und was noch verbessert werden kann.',
      'In einem Geburtshoroskop zeigt das Zeichen, wo du genau hinsiehst. Dort willst du verstehen, ordnen und nützlich sein, und dort bist du mit dir selbst oft strenger als mit allen anderen.',
    ],
    character: [
      'Das Sternzeichen Jungfrau ist ein veränderliches Erdzeichen, sein Herrscher ist Merkur. Jungfrau-Geborene beobachten genau, denken in Abläufen und bemerken den Fehler im Detail, den sonst niemand sieht. Hilfe leisten sie am liebsten praktisch, indem sie reparieren, sortieren, erinnern und erledigen.',
      'Die helle Seite des Zeichens ist Sorgfalt, die anderen das Leben leichter macht. Die Aufgabe liegt darin, den eigenen Anspruch nicht mit dem eigenen Wert zu verwechseln. Ein Fehler ist ein Hinweis und kein Urteil über die ganze Person.',
    ],
    love: [
      'In der Liebe zeigen Jungfrau-Geborene Zuneigung durch Aufmerksamkeit. Wie du deinen Kaffee trinkst und welchen Termin du vergessen hättest, haben sie längst im Kopf. Große Worte fallen ihnen schwerer als verlässliche Taten, und Vertrauen entsteht dort, wo Zusagen eingehalten werden.',
      'In Freundschaften ist das Zeichen die Person, die beim Umzug hilft und danach die Kartons beschriftet. Jungfrau-Geborene hören genau zu, geben ehrliche Rückmeldung und bleiben, wenn es schwierig wird. Was ihnen guttut, sind Menschen, die Hilfe auch erwidern und nicht nur annehmen.',
    ],
    chart:
      'Das Sternzeichen Jungfrau steht in jedem Geburtshoroskop. Das Haus, in das es fällt, zeigt, wo du ordnen, verbessern und gebraucht werden willst. Die Sonne in der Jungfrau macht Sorgfalt zum Kern der Person, der Mond in der Jungfrau beruhigt sich durch Ordnung und Nützlichkeit, der Aszendent in der Jungfrau wirkt aufmerksam, zurückhaltend und genau.',
  },
  libra: {
    intro: [
      'Das Sternzeichen Waage beginnt mit der Tagundnachtgleiche im Herbst, wenn Tag und Nacht gleich lang sind. Die Tradition verbindet es mit Ausgleich, Begegnung und Gerechtigkeit: mit der Frage, wie zwei Seiten zu ihrem Recht kommen.',
      'In einem Geburtshoroskop zeigt das Zeichen, wo du ein Gegenüber brauchst. Dort suchst du Zusammenarbeit, gute Form und gerechte Lösungen, und dort fällt es dir manchmal schwer, dich festzulegen.',
    ],
    character: [
      'Das Sternzeichen Waage ist ein kardinales Luftzeichen, sein Herrscher ist Venus. Waage-Geborene haben ein feines Gespür für Stimmungen, gute Umgangsformen und einen Blick für das, was zusammenpasst. Kardinal heißt dabei: Das Zeichen ergreift die Initiative, nur eben über Beziehungen, Gespräche und Vereinbarungen.',
      'Die helle Seite des Zeichens ist Vermittlung: beide Seiten hören, den richtigen Ton finden, eine Lösung suchen, mit der alle leben können. Die Aufgabe liegt darin, die eigene Meinung nicht dem Frieden zu opfern. Harmonie, die auf Schweigen beruht, hält selten lange.',
    ],
    love: [
      'In der Liebe suchen Waage-Geborene Partnerschaft im wörtlichen Sinn: ein Gegenüber auf Augenhöhe, Aufmerksamkeit, Stil und Gespräche, in denen beide vorkommen. Das Zeichen denkt im Wir und bemüht sich um das Schöne im Alltag. Offener Streit fällt ihm schwer, deshalb hilft es, Unstimmigkeiten früh und freundlich anzusprechen.',
      'In Freundschaften bringt das Zeichen Menschen zusammen und sorgt dafür, dass sich niemand übergangen fühlt. Waage-Geborene sind aufmerksame Gesellschaft, hilfreich bei Geschmacksfragen und zuverlässig gerecht. Was ihnen guttut, sind Menschen, die auch ihre Meinung hören wollen und nicht nur ihre Zustimmung.',
    ],
    chart:
      'Das Sternzeichen Waage steht in jedem Geburtshoroskop. Das Haus, in das es fällt, zeigt, wo du Ausgleich, Zusammenarbeit und Schönheit suchst. Die Sonne in der Waage macht Begegnung zum Lebensthema, der Mond in der Waage beruhigt sich in friedlicher Umgebung, der Aszendent in der Waage wirkt freundlich, gepflegt und entgegenkommend.',
  },
  scorpio: {
    intro: [
      'Der Skorpion steht mitten im Herbst, wenn das Jahr nach innen geht. Die Tradition liest das Zeichen als Tiefe, Bindung und Verwandlung: als Bereitschaft, unter die Oberfläche zu schauen und bei dem zu bleiben, was man dort findet.',
      'In einem Geburtshoroskop zeigt der Skorpion, wo du es ganz genau wissen willst. Dort gibst du dich mit halben Antworten nicht zufrieden, bindest dich stark und vertraust erst, wenn jemand deine Prüfung bestanden hat.',
    ],
    character: [
      'Der Skorpion ist ein fixes Wasserzeichen. Als Herrscher gilt in der Tradition Mars, in der modernen Astrologie Pluto. Menschen mit starker Skorpion-Betonung wirken ruhig und gesammelt, beobachten genau und sagen wenig über sich. Was sie beginnen, verfolgen sie mit einer Ausdauer, die andere überrascht.',
      'Die helle Seite ist Tiefe: Der Skorpion hält schwierige Wahrheiten aus, steht eine Krise durch und bleibt loyal, wenn es ungemütlich wird. Die Aufgabe liegt im Loslassen. Kontrolle fühlt sich nach Schutz an, verhindert aber oft genau die Nähe, die gesucht wird.',
    ],
    love: [
      'In der Liebe will der Skorpion alles oder nichts. Er sucht Ehrlichkeit, unbedingtes Vertrauen und ein Gegenüber, das auch die schwierigen Seiten sehen kann. Oberflächliches langweilt ihn. Wer ihm nahekommt, erlebt eine Bindung von großer Tiefe und die Erwartung, dass Vertrauliches vertraulich bleibt.',
      'In Freundschaften hat er wenige, dafür sehr enge Verbindungen. Er merkt sich, was du ihm anvertraut hast, und steht in schweren Zeiten zuverlässig an deiner Seite. Ein Vertrauensbruch wiegt für ihn schwer, und Verzeihen braucht Zeit.',
    ],
    chart:
      'Der Skorpion zeigt in deinem Geburtshoroskop, wo du Tiefe, Bindung und Wahrheit suchst. Die Sonne im Skorpion macht Gründlichkeit zum Kern der Person, der Mond im Skorpion fühlt stark und zeigt wenig, der Aszendent im Skorpion wirkt gesammelt und beobachtend.',
  },
  sagittarius: {
    intro: [
      'Der Schütze steht am Ende des Herbstes, kurz vor der Wintersonnenwende. Die Tradition liest das Zeichen als Weite, Sinnsuche und Aufrichtigkeit: als den Blick zum Horizont und die Frage, wofür das alles gut ist.',
      'In einem Geburtshoroskop zeigt der Schütze, wo du Freiheit brauchst. Dort willst du lernen, reisen, weiterdenken und offen sagen dürfen, was du für wahr hältst.',
    ],
    character: [
      'Der Schütze ist ein veränderliches Feuerzeichen, sein Herrscher ist Jupiter. Menschen mit starker Schütze-Betonung sind zuversichtlich, direkt und schwer festzuhalten. Gern stellen sie die große Frage, lachen viel und erzählen gut. Ein Leben ohne Aussicht auf etwas Neues wird ihnen schnell zu eng.',
      'Die helle Seite ist Zuversicht: Der Schütze traut sich und anderen etwas zu und findet auch in einer verfahrenen Lage eine Perspektive. Die Aufgabe liegt im Bleiben. Nicht jede Grenze ist ein Gefängnis, und manche Wahrheit braucht außer Ehrlichkeit auch Takt.',
    ],
    love: [
      'In der Liebe braucht der Schütze Raum. Er sucht ein Gegenüber, das mitkommt, mitlacht und mitdenkt, und er reagiert empfindlich auf Kontrolle. Ehrlichkeit steht für ihn über Diplomatie. Bindung gelingt ihm am besten, wenn sie sich wie ein gemeinsamer Aufbruch anfühlt und nicht wie ein Zaun.',
      'In Freundschaften ist er großzügig, begeisterungsfähig und für fast jeden Plan zu haben. Er meldet sich nach Monaten, als wäre kein Tag vergangen, und meint es herzlich. Was er braucht, sind Menschen, die seine Offenheit nicht übel nehmen und ihm ebenso offen antworten.',
    ],
    chart:
      'Der Schütze zeigt in deinem Geburtshoroskop, wo du Weite, Sinn und Bewegung suchst. Die Sonne im Schützen macht die Suche zum Kern der Person, der Mond im Schützen braucht Luft und Aussicht, der Aszendent im Schützen wirkt offen, direkt und immer ein wenig unterwegs.',
  },
  capricorn: {
    intro: [
      'Der Steinbock beginnt mit der Wintersonnenwende, dem kürzesten Tag des Jahres. Die Tradition liest das Zeichen als Ausdauer, Verantwortung und Struktur: als die Fähigkeit, mit wenig auszukommen und trotzdem Schritt für Schritt etwas aufzubauen.',
      'In einem Geburtshoroskop zeigt der Steinbock, wo du es ernst meinst. Dort übernimmst du Verantwortung, denkst in langen Zeiträumen und misst dich an dem, was am Ende steht.',
    ],
    character: [
      'Der Steinbock ist ein kardinales Erdzeichen, sein Herrscher ist Saturn. Menschen mit starker Steinbock-Betonung wirken besonnen, zuverlässig und oft älter, als sie sind. Geplant wird gründlich, Zusagen werden eingehalten, und dazu kommt ein trockener Humor, der erst beim zweiten Hinhören auffällt.',
      'Die helle Seite ist Verlässlichkeit: Der Steinbock trägt, was er zugesagt hat, und bleibt dran, wenn andere aufgeben. Die Aufgabe liegt darin, Freude nicht auf später zu verschieben. Wer immer erst oben ankommen will, übersieht leicht, dass der Weg selbst das Leben ist.',
    ],
    love: [
      'In der Liebe ist der Steinbock zurückhaltend und meint es ernst. Zuneigung zeigt er durch Verlässlichkeit, durch Zeit, die er sich nimmt, und durch praktische Unterstützung. Große Gefühlsausbrüche sind seine Sache nicht. Wer ihm Zeit lässt, findet hinter der Reserve viel Wärme und einen Menschen, der bleibt.',
      'In Freundschaften ist er die Person, die man um drei Uhr nachts anrufen kann. Er hat wenige, dafür lange Verbindungen und nimmt eine Verabredung so ernst wie eine berufliche Zusage. Was ihm guttut, sind Menschen, die ihn zum Lachen bringen und nichts von ihm erwarten.',
    ],
    chart:
      'Der Steinbock zeigt in deinem Geburtshoroskop, wo du Verantwortung, Ausdauer und ein Vorhaben auf lange Sicht suchst. Die Sonne im Steinbock macht das Aufbauen zum Kern der Person, der Mond im Steinbock hält Gefühle zurück und braucht Verlässlichkeit, der Aszendent im Steinbock wirkt ruhig, gefasst und fähig.',
  },
  aquarius: {
    intro: [
      'Der Wassermann steht mitten im Winter, wenn die Luft klar und der Blick weit ist. Die Tradition liest das Zeichen als Unabhängigkeit, Gemeinschaft und eigene Ideen: als den Blick von außen auf das Ganze und die Frage, wie es besser gehen könnte.',
      'In einem Geburtshoroskop zeigt der Wassermann, wo du deinen eigenen Weg gehst. Dort denkst du anders als erwartet, hältst an deinen Überzeugungen fest und suchst Menschen, die deine Vorstellungen teilen.',
    ],
    character: [
      'Der Wassermann ist ein fixes Luftzeichen. Als Herrscher gilt in der Tradition Saturn, in der modernen Astrologie Uranus. Menschen mit starker Wassermann-Betonung sind freundlich, eigenständig und schwer in eine Schublade zu stecken. Fix bedeutet dabei Standfestigkeit: Eine einmal gefasste Überzeugung geben sie nicht so schnell auf.',
      'Die helle Seite ist der freie Blick: Der Wassermann sieht Muster, stellt Gewohntes infrage und denkt an die Gruppe, wo andere nur an sich denken. Die Aufgabe liegt in der Nähe. Abstand hilft beim Denken, aber eine Beziehung braucht mehr als eine kluge Theorie.',
    ],
    love: [
      'In der Liebe sucht der Wassermann zuerst Freundschaft. Er braucht geistigen Austausch, Eigenständigkeit und ein Gegenüber, das ihn nicht verändern will. Zuneigung zeigt er auf eigene, manchmal unerwartete Weise. Gefühle spricht er ungern auf Kommando aus, er steht aber verlässlich zu dem, wofür er sich entschieden hat.',
      'In Freundschaften ist er in seinem Element. Er kennt sehr verschiedene Menschen, behandelt alle gleich und bleibt über Jahre verbunden, auch mit langen Pausen. Was er braucht, sind Menschen, die seine Eigenheiten mögen und seinen Rückzug nicht persönlich nehmen.',
    ],
    chart:
      'Der Wassermann zeigt in deinem Geburtshoroskop, wo du unabhängig denken und etwas für eine Gemeinschaft tun willst. Die Sonne im Wassermann macht Eigenständigkeit zum Kern der Person, der Mond im Wassermann braucht Freiraum und Freundschaft, der Aszendent im Wassermann wirkt freundlich, wach und ein wenig auf Abstand.',
  },
  pisces: {
    intro: [
      'Die Fische schließen den Tierkreis. Das Zeichen steht am Ende des Winters, kurz bevor mit der Tagundnachtgleiche im Frühling ein neuer Kreis beginnt. Die Tradition verbindet es mit Mitgefühl, Vorstellungskraft und einem feinen Sinn für das, was nicht ausgesprochen wird.',
      'In einem Geburtshoroskop zeigen die Fische, wo deine Grenzen durchlässig sind. Dort nimmst du Stimmungen auf, träumst, vertraust und brauchst immer wieder Zeit, um zu dir zurückzufinden.',
    ],
    character: [
      'Die Fische sind ein veränderliches Wasserzeichen. Als Herrscher gilt in der Tradition Jupiter, in der modernen Astrologie Neptun. Menschen mit starker Fische-Betonung sind einfühlsam, fantasievoll und schwer auf eine Rolle festzulegen. Was in einem Raum unausgesprochen bleibt, spüren sie oft als Erste, und im Zuhören sind sie großzügig.',
      'Die helle Seite ist Mitgefühl: Die Fische verzeihen, trösten, stellen sich etwas Besseres vor und geben dem Unsichtbaren eine Form, etwa in Musik, Bildern oder Geschichten. Die Aufgabe liegt in der Grenze. Wer alles mitfühlt, muss lernen zu unterscheiden, was zu ihm gehört und was nicht.',
    ],
    love: [
      'In der Liebe suchen die Fische Verbundenheit, die über Worte hinausgeht. Zärtlichkeit, gemeinsame Stille, Musik und ein Gegenüber, das Feinfühligkeit nicht belächelt, bedeuten ihnen viel. Die Hingabe des Zeichens ist groß. Umso wichtiger ist es, dass die eigenen Wünsche dabei nicht verschwinden.',
      'In Freundschaften sind die Fische die Menschen, bei denen man nichts erklären muss. Zuhören können sie, ohne zu urteilen, und oft erinnern sie sich an das Gefühl hinter einer Geschichte genauer als an die Fakten. Was ihnen guttut, sind Menschen, die ihre Hilfsbereitschaft nicht ausnutzen und auch einmal nach ihnen fragen.',
    ],
    chart:
      'Die Fische zeigen in deinem Geburtshoroskop, wo du mitfühlst, träumst und loslässt. Die Sonne in den Fischen macht Einfühlung zum Kern der Person, der Mond in den Fischen nimmt Stimmungen auf wie ein Schwamm, der Aszendent in den Fischen wirkt weich, wandelbar und schwer zu greifen.',
  },
};

/**
 * The deeper sections. Every field is one complete German sentence, so the
 * builder joins whole sentences and never has to decline a fragment.
 */
interface Profile {
  /** What is noticed first. */
  first: string;
  gift: string;
  challenge: string;
  closeness: string;
  /** Names the three signs the tradition reads as the easier matches. Stands on its own in the FAQ. */
  ease: string;
  /** Names the squares and the opposition. */
  tension: string;
  work: string;
  purpose: string;
  /** Starts with "Die Sonne " and the sign. */
  sun: string;
  /** Starts with "Der Mond " and the sign. */
  moon: string;
  /** Starts with "Der Aszendent " and the sign: the sentence a rising-sign page can quote. */
  rising: string;
  venus: string;
  mars: string;
  house: string;
  /** How the shadow shows in practice. */
  pattern: string;
  growth: string;
  balance: string;
  privateTruth: string;
  contrast: string;
  lesson: string;
}

const PROFILES: Record<string, Profile> = {
  aries: {
    first: 'Zuerst fällt das Tempo auf: Der Widder antwortet schnell, geht voran und wartet ungern auf einen Plan, der erst noch reifen muss.',
    gift: 'Seine Stärke liegt darin, in Bewegung zu bringen, worüber andere noch nachdenken, und aus einer Möglichkeit eine Handlung zu machen.',
    challenge: 'Schwierig wird es, wenn Eile mit Rechthaben verwechselt wird oder ein Vorhaben liegen bleibt, sobald es nicht mehr neu ist.',
    closeness: 'Für Nähe braucht der Widder ein klares Ja, Raum für Spiel, Ehrlichkeit und ein Gegenüber, das seinen Schwung nicht bremsen will.',
    ease: 'Mit den Sternzeichen Löwe, Schütze und Zwillinge entsteht oft schnell ein gemeinsames Tempo, und die Begeisterung trägt beide Seiten.',
    tension: 'Die Sternzeichen Krebs, Steinbock und Waage erinnern eher an Pausen, Rücksicht und Verhandlung.',
    work: 'Bei der Arbeit blüht der Widder auf, wenn er etwas anstoßen, Dringendes klären, sich offen messen und einen Weg frei machen kann.',
    purpose: 'Seine Richtung findet er, wenn er lernt, anzufangen, ohne sich zu verausgaben, zu führen, ohne Druck zu machen, und Aufgaben zu wählen, die dieses Feuer verdienen.',
    sun: 'Die Sonne im Widder beschreibt einen Menschen, der sich im Handeln erkennt und auflebt, sobald es etwas zu beginnen gibt.',
    moon: 'Der Mond im Widder zeigt schnelle Gefühlsreaktionen, denen ein ehrlicher Ausdruck und Bewegung guttun.',
    rising: 'Der Aszendent im Widder prägt den ersten Eindruck: eine direkte, tatkräftige Art, als wäre der erste Schritt schon getan.',
    venus: 'Venus im Widder liebt, indem sie den ersten Schritt macht, offen sagt, was sie möchte, und einen ehrlichen Funken einer lauen Unklarheit vorzieht.',
    mars: 'Mars im Widder steht in seinem Domizil: sichtbares Handeln, offener Wettbewerb und wenig Geduld für Umwege.',
    house: 'Das Haus, in dem der Widder in deinem Horoskop steht, zeigt den Bereich, in dem dir Eigenständigkeit, schnelle Entscheidungen und das Recht auf einen Versuch besonders wichtig sind.',
    pattern: 'Beim Widder heißt das oft: erst handeln und dann fragen, auch dort, wo eine Frage genügt hätte.',
    growth: 'Hilfreich ist für den Widder, so weit langsamer zu werden, dass er andere hört, Wichtiges zu Ende zu bringen und nicht jede Verzögerung als Niederlage zu nehmen.',
    balance: 'Als Ausgleich eignen sich Bewegung, eine Pause nach der Anstrengung und ein Ventil für Ärger, das niemanden trifft.',
    privateTruth: 'Der Widder will nicht immer gewinnen. Oft will er vor allem spüren, dass er lebendig ist und etwas versuchen darf.',
    contrast: 'Er kann mutig sein und trotzdem Zuspruch brauchen, unabhängig wirken und sich doch nach Zugehörigkeit sehnen.',
    lesson: 'Der Widder kann lernen, seine Kraft einzuteilen: beginnen, dranbleiben und abschließen, statt nur anzufangen.',
  },
  taurus: {
    first: 'Zuerst fällt die Ruhe auf: Der Stier lässt sich Zeit, spricht bedacht und bleibt bei dem, was er einmal für gut befunden hat.',
    gift: 'Seine Stärke liegt darin, das Leben bewohnbar zu machen: Gewohnheiten, Dinge und Beziehungen behandelt er mit Geduld und Sorgfalt.',
    challenge: 'Schwierig wird es, wenn er zu lange dort bleibt, wo nichts mehr gedeiht, nur weil das Vertraute verlässlicher wirkt als das Neue.',
    closeness: 'Für Nähe braucht der Stier Treue, Berührung, Beständigkeit und Zuwendung, die im Alltag sichtbar wird.',
    ease: 'Mit den Sternzeichen Jungfrau, Steinbock und Krebs fällt vieles leichter, weil dort das Bedürfnis nach Vertrauen und eigenem Tempo oft verstanden wird.',
    tension: 'Die Sternzeichen Löwe, Wassermann und Skorpion bringen eher Stolz, Unruhe und Intensität mit und verlangen mehr Beweglichkeit.',
    work: 'Bei der Arbeit blüht der Stier auf, wenn er etwas Greifbares schaffen, Abläufe am Laufen halten und mit Sinn für Qualität verbessern kann, was schon da ist.',
    purpose: 'Seine Richtung findet er, wenn er Beständigkeit nicht als Stillstand versteht, sondern als festen Boden, von dem aus er Veränderungen selbst wählen kann.',
    sun: 'Die Sonne im Stier beschreibt einen Menschen, der Zeit, Sinnlichkeit und Klarheit über die eigenen Werte braucht.',
    moon: 'Der Mond im Stier steht in seiner Erhöhung: Gefühle beruhigen sich durch Verlässlichkeit, Berührung, Rhythmus und wiederholte Zeichen von Vertrauen.',
    rising: 'Der Aszendent im Stier prägt den ersten Eindruck: eine ruhige, gefestigte Art, die sich von äußerem Druck kaum bewegen lässt.',
    venus: 'Venus im Stier steht in ihrem Domizil: sinnliche, geduldige Zuneigung mit einem genauen Gedächtnis für das, was Freude macht.',
    mars: 'Mars im Stier handelt beständig: Der Antrieb kommt langsam in Gang und hält dann lange die gewählte Richtung.',
    house: 'Das Haus, in dem der Stier in deinem Horoskop steht, zeigt den Bereich, in dem du inneren Halt, einfache Freuden und Entscheidungen mit langer Haltbarkeit brauchst.',
    pattern: 'Beim Stier heißt das oft: festhalten, weil Festhalten sich vertraut anfühlt, auch wenn die Sache selbst längst etwas anderes braucht.',
    growth: 'Hilfreich ist für den Stier, loszulassen, bevor aus Standfestigkeit Sturheit wird, und Treue von Gewohnheit zu unterscheiden.',
    balance: 'Als Ausgleich eignen sich regelmäßiger Schlaf, gutes Essen, Zeit in der Natur und weniger Druck, sofort antworten zu müssen.',
    privateTruth: 'Der Stier hält nicht aus Prinzip fest. Oft schützt er etwas, das er erst nach und nach lieben gelernt hat.',
    contrast: 'Er kann unerschütterlich wirken und trotzdem Zuspruch brauchen, bequem erscheinen und dabei sehr ausdauernd arbeiten.',
    lesson: 'Der Stier kann lernen, Veränderung als Teil von Beständigkeit zu sehen: Was bleiben soll, braucht ab und zu eine neue Form.',
  },
  gemini: {
    first: 'Zuerst fällt die Wachheit auf: Die Zwillinge fragen nach, wechseln mühelos das Thema und haben zu fast allem eine zweite Sichtweise.',
    gift: 'Die Stärke des Zeichens liegt darin, Menschen, Ideen und Fakten zu verbinden und einer Frage schnell eine neue Seite abzugewinnen.',
    challenge: 'Schwierig wird es, wenn alles so schnell weitergeht, dass ein wichtiges Thema nie zu gründlichem Wissen werden kann.',
    closeness: 'Für Nähe brauchen die Zwillinge Gespräch, Humor, geistige Freiheit und eine Verbindung, in der Neugier nicht bestraft wird.',
    ease: 'Mit den Sternzeichen Waage, Wassermann und Widder kommt der Austausch oft von allein in Gang, und beide Seiten fühlen sich angeregt.',
    tension: 'Die Sternzeichen Jungfrau, Fische und Schütze fordern eher heraus, weil dort Genauigkeit, Gefühl und Überzeugung mehr zählen als die schnelle Antwort.',
    work: 'Bei der Arbeit blühen die Zwillinge auf, wenn sie vermitteln, erklären, schreiben, recherchieren und Zusammenhänge sichtbar machen können.',
    purpose: 'Die Richtung des Zeichens liegt darin, aus Information brauchbare Sprache zu machen und die Freude an einer guten Frage zu behalten.',
    sun: 'Die Sonne in den Zwillingen beschreibt einen Menschen, der durch Lernen, Vergleichen und Benennen reift und die eigene Meinung ändern darf.',
    moon: 'Der Mond in den Zwillingen zeigt Gefühle, die klarer werden, wenn man sie ausspricht, aufschreibt oder bei einem Spaziergang sortiert.',
    rising: 'Der Aszendent in den Zwillingen prägt den ersten Eindruck: eine leichte, wache und gesprächige Art, die schnell erfasst, was im Raum geschieht.',
    venus: 'Venus in den Zwillingen verliebt sich über den Kopf: durch Spiel, Nachrichten, gemeinsame Anspielungen und Lachen.',
    mars: 'Mars in den Zwillingen handelt beweglich und mit Worten: Er diskutiert, probiert aus und merkt schnell, wenn die Anregung fehlt.',
    house: 'Das Haus, in dem die Zwillinge in deinem Horoskop stehen, zeigt den Bereich, in dem du Abwechslung, Sprache, Austausch und Raum zum Ausprobieren brauchst.',
    pattern: 'Bei den Zwillingen heißt das oft: weiterreden, das Thema wechseln oder einen Scherz machen, sobald ein Gespräch zu persönlich wird.',
    growth: 'Hilfreich ist für die Zwillinge, in einem schwierigen Gespräch zu bleiben, die eigene Aufmerksamkeit zu schützen und Verletzlichkeit nicht hinter Schlagfertigkeit zu verstecken.',
    balance: 'Als Ausgleich eignen sich Spaziergänge, ruhiges Atmen, weniger Bildschirm am Abend und Zeit, in der der Kopf nichts leisten muss.',
    privateTruth: 'Die Zwillinge ändern ihre Meinung nicht aus Gleichgültigkeit. Manchmal sehen sie zu viele Seiten, um so zu tun, als gäbe es nur eine Antwort.',
    contrast: 'Das Zeichen kann leicht wirken und trotzdem gründlich nachdenken, viel reden und dabei Wesentliches für sich behalten.',
    lesson: 'Die Zwillinge können lernen, dass Tiefe keine Enge ist: Wer bei einem Thema bleibt, verliert keine Freiheit, sondern bekommt festen Boden.',
  },
  cancer: {
    first: 'Zuerst fällt die Behutsamkeit auf: Krebs-Geborene beobachten einen Raum, bevor sie sich zeigen, und spüren schnell, welche Stimmung in der Runde herrscht.',
    gift: 'Die Stärke des Zeichens liegt darin, Geborgenheit zu schaffen, sich zu erinnern und Bedürfnisse zu bemerken, bevor jemand sie ausspricht.',
    challenge: 'Schwierig wird es, wenn Krebs-Geborene erwarten, dass andere ihre Enttäuschung erraten, oder sich verschließen, wo eine klare Bitte geholfen hätte.',
    closeness: 'Für Nähe braucht das Zeichen verlässliche Zärtlichkeit, gemeinsame Erinnerungen, Gegenseitigkeit im Gefühl und einen Ort, an den man zurückkehren kann.',
    ease: 'Mit den Sternzeichen Skorpion, Fische und Stier fällt vieles leichter, weil dort Tiefe und das Bedürfnis nach Vertrauen oft verstanden werden.',
    tension: 'Die Sternzeichen Widder, Waage und Steinbock zeigen eher den Wert von Eigenständigkeit, Verhandlung und Struktur.',
    work: 'Bei der Arbeit blühen Krebs-Geborene auf, wenn sie betreuen, bewahren, eine gute Umgebung schaffen und andere unterstützen können.',
    purpose: 'Die Richtung des Zeichens liegt darin, Feinfühligkeit mit Klarheit zu verbinden und für andere da zu sein, ohne aus dem eigenen Leben zu verschwinden.',
    sun: 'Die Sonne im Krebs beschreibt einen Menschen, dessen Leben sich um Zugehörigkeit, Erinnerung und das Bewahren von Wichtigem ordnet.',
    moon: 'Der Mond im Krebs steht in seinem Domizil: ein besonders deutlicher Gefühlsrhythmus, der Geborgenheit sucht, ohne Gefühle verstecken zu müssen.',
    rising: 'Der Aszendent im Krebs prägt den ersten Eindruck: eine beobachtende, feinfühlige Art, die zunächst verschlossen wirken kann und dann sehr warm wird.',
    venus: 'Venus im Krebs liebt fürsorglich und aufmerksam und möchte für zwei Menschen einen geschützten, privaten Raum schaffen.',
    mars: 'Mars im Krebs handelt schützend: Er tritt für Nahestehende ein, auch wenn er dem offenen Streit zunächst ausweicht.',
    house: 'Das Haus, in dem das Zeichen in deinem Horoskop steht, zeigt den Bereich, in dem du Zuhause, Nähe, Fürsorge und eine ehrliche Verbindung zu deinen Wurzeln suchst.',
    pattern: 'Im Sternzeichen Krebs heißt das oft: schweigen und sich zurücknehmen, wo ein offener Satz die Lage geklärt hätte.',
    growth: 'Hilfreich ist für Krebs-Geborene, Bedürfnisse auszusprechen, bevor Groll entsteht, Hilfe anzunehmen und nicht jeden Abstand als Ablehnung zu lesen.',
    balance: 'Als Ausgleich eignen sich einfache Mahlzeiten, Ruhe, Zeit am Wasser, vertraute Gewohnheiten zu Hause und klare Grenzen gegenüber der Unruhe anderer.',
    privateTruth: 'Krebs-Geborene sind nicht unbedingt zerbrechlich. Eher nehmen sie viel auf und wählen deshalb sorgfältig, wen sie nah an sich heranlassen.',
    contrast: 'Das Zeichen kann weich wirken und zugleich sehr zäh sein, Schutz suchen und selbst der Mensch sein, bei dem andere Schutz finden.',
    lesson: 'Krebs-Geborene können lernen, dass eine ausgesprochene Bitte die Nähe nicht kleiner macht, sondern erst möglich.',
  },
  leo: {
    first: 'Zuerst fällt die Wärme auf: Der Löwe begrüßt herzlich, hält Blickkontakt und gibt einer Runde das Gefühl, dass gerade etwas Besonderes stattfindet.',
    gift: 'Seine Stärke liegt darin, zu beleben, zu ermutigen, zu feiern und anderen zu helfen, das eigene Licht zu sehen.',
    challenge: 'Schwierig wird es, wenn er zu sehr von Anerkennung abhängt oder Stolz für notwendigen Schutz hält.',
    closeness: 'Für Nähe braucht der Löwe das Gefühl, mit Freude gewählt zu werden, dazu Spiel, echte Aufmerksamkeit und einen großzügigen Austausch von Wärme.',
    ease: 'Mit den Sternzeichen Widder, Schütze und Waage fällt vieles leichter, weil dort Freude, Feuer und Gesprächslust geteilt werden.',
    tension: 'Die Sternzeichen Stier, Skorpion und Wassermann lehren eher Geduld, Tiefe und die Fähigkeit, einen Schritt zurückzutreten.',
    work: 'Bei der Arbeit blüht der Löwe auf, wenn er führen, auftreten, unterrichten, andere begeistern und eine lebendige Vorstellung vom Ganzen hochhalten kann.',
    purpose: 'Seine Richtung findet er, wenn er aus der eigenen Mitte gestaltet und nicht für ständige Bestätigung von außen.',
    sun: 'Die Sonne im Löwen steht in ihrem Domizil: sichtbare Lebendigkeit, Freude am eigenen Werk und der Wunsch, ganz anwesend zu sein.',
    moon: 'Der Mond im Löwen zeigt Gefühle, die Anerkennung, Wärme und einen Ort brauchen, an dem Herzlichkeit nicht als übertrieben gilt.',
    rising: 'Der Aszendent im Löwen prägt den ersten Eindruck: eine ausdrucksstarke, einnehmende Art, die man so schnell nicht übersieht.',
    venus: 'Venus im Löwen liebt sichtbar, romantisch und großzügig und versteht es, sich selbst und den Menschen an ihrer Seite zu feiern.',
    mars: 'Mars im Löwen handelt stolz und treu: Er verteidigt, was er liebt, und sucht eine Aufgabe, die den Einsatz verdient.',
    house: 'Das Haus, in dem der Löwe in deinem Horoskop steht, zeigt den Bereich, in dem du gestalten, spielen, führen und eine erkennbare Handschrift hinterlassen willst.',
    pattern: 'Beim Löwen heißt das oft: lauter werden oder sich beleidigt zurückziehen, wenn die erhoffte Anerkennung ausbleibt.',
    growth: 'Hilfreich ist für den Löwen, zuzuhören, auch wenn er nicht im Mittelpunkt steht, offen um Wärme zu bitten und die Bühne zu teilen.',
    balance: 'Als Ausgleich eignen sich Sonnenlicht, Bewegung, die Freude macht, Spiel, eigenes Gestalten und Pausen von der Pflicht, immer zu strahlen.',
    privateTruth: 'Der Löwe braucht nicht nur Aufmerksamkeit. Ihm ist wichtig, dass die Wärme, die er großzügig gibt, auch wirklich ankommt.',
    contrast: 'Er kann strahlen und trotzdem an sich zweifeln, den Ton angeben und sich zugleich wünschen, dass jemand einfach nach ihm fragt.',
    lesson: 'Der Löwe kann lernen, dass sein Wert nicht vom Applaus abhängt: Was er gestaltet, zählt auch dann, wenn niemand zusieht.',
  },
  virgo: {
    first: 'Zuerst fällt die Genauigkeit auf: Jungfrau-Geborene hören zu, stellen die Frage, an die niemand gedacht hat, und sehen, was noch fehlt.',
    gift: 'Die Stärke des Zeichens liegt darin, Dinge zu ordnen, zu verbessern und so zu helfen, dass sich im Alltag wirklich etwas ändert.',
    challenge: 'Schwierig wird es, wenn aus Sorgfalt Dauerkritik wird oder das eigene Tun nie gut genug erscheint.',
    closeness: 'Für Nähe braucht das Zeichen Verlässlichkeit, Respekt, kleine aufmerksame Gesten und das Gefühl, nicht perfekt sein zu müssen.',
    ease: 'Mit den Sternzeichen Stier, Steinbock und Krebs fällt vieles leichter, weil dort Beständigkeit, Ernsthaftigkeit und Fürsorge geschätzt werden.',
    tension: 'Die Sternzeichen Zwillinge, Schütze und Fische fordern eher heraus, weil sie Tempo, große Entwürfe und Unschärfe mitbringen.',
    work: 'Bei der Arbeit blühen Jungfrau-Geborene auf, wenn sie prüfen, ordnen, verbessern, ein Handwerk verfeinern und anderen den Alltag erleichtern können.',
    purpose: 'Die Richtung des Zeichens liegt darin, nützlich zu sein, ohne sich aufzureiben, und Genauigkeit in den Dienst von etwas Lebendigem zu stellen.',
    sun: 'Die Sonne in der Jungfrau beschreibt einen Menschen, der sich durch Sorgfalt, Können und sinnvolle Arbeit ausdrückt.',
    moon: 'Der Mond in der Jungfrau zeigt Gefühle, die sich durch Ordnung, überschaubare Aufgaben und das Erleben von Nützlichkeit beruhigen.',
    rising: 'Der Aszendent in der Jungfrau prägt den ersten Eindruck: eine aufmerksame, zurückhaltende Art, die erst beobachtet und dann genau das Passende beiträgt.',
    venus: 'Venus in der Jungfrau zeigt Zuneigung durch Taten, Verlässlichkeit und ein waches Auge für das, was dem anderen Menschen den Tag leichter macht.',
    mars: 'Mars in der Jungfrau handelt genau und ausdauernd: Die Tatkraft fließt in sorgfältige Arbeit und in die Lösung des konkreten Problems.',
    house: 'Das Haus, in dem das Zeichen in deinem Horoskop steht, zeigt den Bereich, in dem du ordnen, verbessern, lernen und zuverlässig gebraucht werden willst.',
    pattern: 'Im Sternzeichen Jungfrau heißt das oft: nachbessern und kontrollieren, bis aus Sorgfalt Anspannung geworden ist.',
    growth: 'Hilfreich ist für Jungfrau-Geborene, das Gute gelten zu lassen, auch wenn es nicht vollkommen ist, um Hilfe zu bitten und nicht aus jedem Fehler ein Urteil über sich zu machen.',
    balance: 'Als Ausgleich eignen sich feste Pausen, Arbeit mit den Händen, Zeit im Grünen und ein Feierabend, der auch dann beginnt, wenn noch nicht alles erledigt ist.',
    privateTruth: 'Jungfrau-Geborene kritisieren nicht aus Kälte. Oft sehen sie schlicht, wie etwas besser sein könnte, und wünschen sich, dass du es damit leichter hast.',
    contrast: 'Das Zeichen kann nüchtern wirken und zugleich sehr fürsorglich sein, bescheiden auftreten und dabei hohe Ansprüche an sich selbst haben.',
    lesson: 'Jungfrau-Geborene können lernen, dass gut genug oft genau richtig ist und dass Ruhe nicht verdient werden muss.',
  },
  libra: {
    first: 'Zuerst fällt die Umgänglichkeit auf: Waage-Geborene finden den richtigen Ton, stellen eine Verbindung her und achten darauf, dass alle zu Wort kommen.',
    gift: 'Die Stärke des Zeichens liegt darin, zu vermitteln, Gegensätze ins Gespräch zu bringen und gewöhnlichen Dingen eine schöne Form zu geben.',
    challenge: 'Schwierig wird es, wenn das eigene Schweigen Harmonie genannt wird oder eine Entscheidung so lange offen bleibt, bis andere sie treffen.',
    closeness: 'Für Nähe braucht das Zeichen Gegenseitigkeit, Höflichkeit im Kleinen, gemeinsame Gespräche und ein Gegenüber, das Unterschiede aushält.',
    ease: 'Mit den Sternzeichen Zwillinge, Wassermann und Löwe fällt vieles leichter, weil dort Austausch, Ideen und Herzlichkeit zu Hause sind.',
    tension: 'Die Sternzeichen Krebs, Steinbock und Widder fordern eher heraus, weil sie Gefühl, Pflicht und Direktheit über den guten Ton stellen.',
    work: 'Bei der Arbeit blühen Waage-Geborene auf, wenn sie beraten, gestalten, verhandeln, zwischen Parteien vermitteln und für gerechte Abläufe sorgen können.',
    purpose: 'Die Richtung des Zeichens liegt in der Erfahrung, dass echter Frieden manchmal mit einem unbequemen Satz zur rechten Zeit beginnt.',
    sun: 'Die Sonne in der Waage beschreibt einen Menschen, der in der Begegnung mit anderen zu sich findet und Gerechtigkeit zum eigenen Maßstab macht.',
    moon: 'Der Mond in der Waage zeigt Gefühle, die Ruhe, eine schöne Umgebung und ein friedliches Miteinander brauchen.',
    rising: 'Der Aszendent in der Waage prägt den ersten Eindruck: eine freundliche, ausgleichende Art, die anderen gern einen Schritt entgegenkommt.',
    venus: 'Venus in der Waage steht in ihrem Domizil: Zuneigung zeigt sich in Aufmerksamkeit, gutem Stil und dem Wunsch, wirklich zu zweit zu sein.',
    mars: 'Mars in der Waage handelt über Absprachen: Die Tatkraft sucht Verbündete und setzt sich am liebsten für etwas ein, das gerecht ist.',
    house: 'Das Haus, in dem das Zeichen in deinem Horoskop steht, zeigt den Bereich, in dem du Ausgleich, Zusammenarbeit, Schönheit und gerechte Vereinbarungen suchst.',
    pattern: 'Im Sternzeichen Waage heißt das oft: zustimmen, um den Frieden zu wahren, und den eigenen Wunsch erst viel später bemerken.',
    growth: 'Hilfreich ist für Waage-Geborene, die eigene Meinung zu sagen, bevor sie alle anderen kennen, Entscheidungen in angemessener Zeit zu treffen und Schweigen nicht Harmonie zu nennen.',
    balance: 'Als Ausgleich eignen sich eine schöne Umgebung, Musik, Zeit allein nach viel Gesellschaft und kleine Entscheidungen, die du ganz für dich triffst.',
    privateTruth: 'Waage-Geborene sind nicht aus Schwäche unentschlossen. Oft sehen sie tatsächlich, dass beide Seiten gute Gründe haben.',
    contrast: 'Das Zeichen kann sanft auftreten und dabei sehr bestimmt sein, um Ausgleich bemüht wirken und innerlich längst wissen, was es will.',
    lesson: 'Waage-Geborene können lernen, dass eine klare Position eine Beziehung nicht beendet, sondern ehrlicher macht.',
  },
  scorpio: {
    first: 'Zuerst fällt die Zurückhaltung auf: Der Skorpion beobachtet, bevor er spricht, und sagt beim ersten Treffen wenig über sich.',
    gift: 'Seine Stärke liegt darin, unter die Oberfläche zu schauen, Schwieriges auszuhalten und zu dem zu stehen, woran er sich gebunden hat.',
    challenge: 'Schwierig wird es, wenn Kontrolle an die Stelle von Vertrauen tritt oder eine alte Enttäuschung länger festgehalten wird, als sie nützt.',
    closeness: 'Für Nähe braucht der Skorpion Ehrlichkeit, Verschwiegenheit, Tiefe im Gespräch und die Erfahrung, dass Verletzlichkeit nicht ausgenutzt wird.',
    ease: 'Mit den Sternzeichen Krebs, Fische und Jungfrau fällt vieles leichter, weil dort Gefühlstiefe und Verlässlichkeit zusammenkommen.',
    tension: 'Die Sternzeichen Löwe, Wassermann und Stier fordern eher heraus, weil dort eigener Stolz, Abstand und Beharrlichkeit auf einen ebenso festen Willen treffen.',
    work: 'Bei der Arbeit blüht der Skorpion auf, wenn er forschen, einer Sache auf den Grund gehen, in schwierigen Lagen den Überblick behalten und etwas von Grund auf erneuern kann.',
    purpose: 'Seine Richtung findet er, wenn er Wahrheit verlangt, ohne Verletzlichkeit zu bestrafen, und seine Kraft für Erneuerung statt für Kontrolle einsetzt.',
    sun: 'Die Sonne im Skorpion beschreibt einen Menschen, der gründlich lebt, sich stark bindet und Veränderungen ganz durchläuft.',
    moon: 'Der Mond im Skorpion zeigt starke Gefühle, die selten gezeigt werden und Vertrauen brauchen, um sich zu öffnen.',
    rising: 'Der Aszendent im Skorpion prägt den ersten Eindruck: eine ruhige, gesammelte Art, die mehr wahrnimmt, als sie preisgibt.',
    venus: 'Venus im Skorpion liebt ungeteilt und tief und erwartet eine Bindung, in der nichts Wichtiges verschwiegen wird.',
    mars: 'Mars im Skorpion steht nach der Tradition in seinem Domizil: ausdauernde, gesammelte Tatkraft, die ein Vorhaben still und beharrlich zu Ende führt.',
    house: 'Das Haus, in dem der Skorpion in deinem Horoskop steht, zeigt den Bereich, in dem du Tiefe, Bindung, Ehrlichkeit und die Bereitschaft zur Veränderung brauchst.',
    pattern: 'Beim Skorpion heißt das oft: prüfen, schweigen und die Fäden in der Hand behalten, auch wenn Vertrauen die bessere Antwort wäre.',
    growth: 'Hilfreich ist für den Skorpion, um Wahrheit zu bitten, ohne Verletzlichkeit zu bestrafen, loszulassen, was vorbei ist, und Vertrauen als Entscheidung zu üben.',
    balance: 'Als Ausgleich eignen sich Zeit für dich, Wasser, Bewegung, die den Kopf frei macht, und ein Mensch, dem du ohne Vorbehalt etwas erzählen kannst.',
    privateTruth: 'Der Skorpion ist nicht aus Härte misstrauisch. Oft hat er früh gelernt, wie verletzlich Vertrauen macht.',
    contrast: 'Er kann unnahbar wirken und zugleich sehr treu sein, wenig von sich zeigen und doch stärker fühlen als die meisten in der Runde.',
    lesson: 'Der Skorpion kann lernen, dass Loslassen kein Verlust an Stärke ist: Was er freigibt, muss er nicht länger bewachen.',
  },
  sagittarius: {
    first: 'Zuerst fällt die Offenheit auf: Der Schütze kommt schnell ins Gespräch, sagt, was er denkt, und hat meist schon den nächsten Plan im Kopf.',
    gift: 'Seine Stärke liegt darin, Zuversicht zu verbreiten, den größeren Zusammenhang zu sehen und anderen Freude an einem Aufbruch zu machen.',
    challenge: 'Schwierig wird es, wenn jede Verpflichtung wie ein Käfig wirkt oder Ehrlichkeit ohne Rücksicht ausgesprochen wird.',
    closeness: 'Für Nähe braucht der Schütze Freiheit, Humor, ehrliche Worte und ein Gegenüber, das eigene Wege geht und trotzdem wiederkommt.',
    ease: 'Mit den Sternzeichen Widder, Löwe und Wassermann fällt vieles leichter, weil dort Schwung, Großzügigkeit und Unabhängigkeit geteilt werden.',
    tension: 'Die Sternzeichen Jungfrau, Fische und Zwillinge fordern eher heraus, weil sie nach Einzelheiten, Zwischentönen und Gegenargumenten fragen.',
    work: 'Bei der Arbeit blüht der Schütze auf, wenn er lehren, reisen, überzeugen, Neues erschließen und einer Sache einen Sinn geben kann.',
    purpose: 'Seine Richtung findet er, wenn er Freiheit und Verbindlichkeit zusammenbringt und eine Überzeugung so lebt, dass sie auch im Alltag trägt.',
    sun: 'Die Sonne im Schützen beschreibt einen Menschen, der Sinn sucht, den Horizont erweitern will und andere mit seiner Zuversicht mitreißt.',
    moon: 'Der Mond im Schützen zeigt Gefühle, die Bewegung, Weite und Ehrlichkeit brauchen und sich in Enge schnell unwohl fühlen.',
    rising: 'Der Aszendent im Schützen prägt den ersten Eindruck: eine offene, zuversichtliche Art, die schnell Vertrauen fasst und gern weiterzieht.',
    venus: 'Venus im Schützen liebt großzügig, braucht Freiheit und sucht eine Verbindung, die sich wie eine gemeinsame Reise anfühlt.',
    mars: 'Mars im Schützen handelt begeistert und geradeheraus: Die Tatkraft folgt einer Überzeugung und braucht ein Vorhaben mit Weite.',
    house: 'Das Haus, in dem der Schütze in deinem Horoskop steht, zeigt den Bereich, in dem du Weite, Sinn, Bewegung und das Recht auf eine eigene Überzeugung brauchst.',
    pattern: 'Beim Schützen heißt das oft: aufbrechen, sobald es eng wird, und eine unbequeme Wahrheit ohne Vorwarnung aussprechen.',
    growth: 'Hilfreich ist für den Schützen, zu bleiben, wenn es mühsam wird, Zusagen einzuhalten, Ehrlichkeit mit Takt zu verbinden und nicht aus jeder Grenze ein Gefängnis zu machen.',
    balance: 'Als Ausgleich eignen sich weite Wege zu Fuß, frische Luft, ein gutes Buch über ein fremdes Land und Tage ohne festen Plan.',
    privateTruth: 'Der Schütze läuft nicht vor Nähe davon. Oft sucht er einen Ort, an dem er bleiben kann, ohne sich eingesperrt zu fühlen.',
    contrast: 'Er kann sorglos wirken und zugleich sehr ernsthaft nach Sinn suchen, unabhängig auftreten und sich doch einen festen Ort wünschen.',
    lesson: 'Der Schütze kann lernen, dass eine Zusage die Freiheit nicht beendet: Wer bleibt, hat sich ebenfalls für etwas entschieden.',
  },
  capricorn: {
    first: 'Zuerst fällt die Besonnenheit auf: Der Steinbock spricht überlegt, hält sich im Hintergrund und wirkt, als hätte er den Ablauf bereits durchdacht.',
    gift: 'Seine Stärke liegt darin, Verantwortung zu tragen, auf lange Sicht zu planen und ein Vorhaben auch bei Gegenwind zu Ende zu führen.',
    challenge: 'Schwierig wird es, wenn Leistung zum einzigen Maßstab wird oder Gefühle so lange aufgeschoben werden, bis keine Zeit mehr für sie bleibt.',
    closeness: 'Für Nähe braucht der Steinbock Verlässlichkeit, Respekt, Geduld und die Erlaubnis, auch einmal nichts leisten zu müssen.',
    ease: 'Mit den Sternzeichen Stier, Jungfrau und Skorpion fällt vieles leichter, weil dort Beständigkeit, Sorgfalt und Ernsthaftigkeit geteilt werden.',
    tension: 'Die Sternzeichen Widder, Waage und Krebs fordern eher heraus, weil sie Tempo, Rücksicht auf andere und Gefühl in jede Planung bringen.',
    work: 'Bei der Arbeit blüht der Steinbock auf, wenn er Strukturen aufbauen, Verantwortung übernehmen, langfristig planen und an einer anspruchsvollen Aufgabe reifen kann.',
    purpose: 'Seine Richtung findet er, wenn er Ehrgeiz mit Menschlichkeit verbindet und Freude nicht auf das Ende des Aufstiegs verschiebt.',
    sun: 'Die Sonne im Steinbock beschreibt einen Menschen, der sich über Verantwortung, Ausdauer und das Erreichte ausdrückt.',
    moon: 'Der Mond im Steinbock zeigt Gefühle, die zurückhaltend bleiben und durch Verlässlichkeit, klare Absprachen und sinnvolle Aufgaben zur Ruhe kommen.',
    rising: 'Der Aszendent im Steinbock prägt den ersten Eindruck: eine gefasste, ernsthafte Art, die Vertrauen weckt und mit den Jahren lockerer wird.',
    venus: 'Venus im Steinbock liebt treu und zurückhaltend und zeigt Zuneigung durch Beständigkeit und praktische Unterstützung.',
    mars: 'Mars im Steinbock steht in seiner Erhöhung: disziplinierte, ausdauernde Tatkraft, die sich ihre Kräfte einteilt und ein fernes Ziel erreicht.',
    house: 'Das Haus, in dem der Steinbock in deinem Horoskop steht, zeigt den Bereich, in dem du Verantwortung, Struktur, Geduld und ein Vorhaben auf lange Sicht brauchst.',
    pattern: 'Beim Steinbock heißt das oft: weiterarbeiten und durchhalten, auch wenn eine Pause oder eine Bitte um Hilfe längst angebracht wäre.',
    growth: 'Hilfreich ist für den Steinbock, Ruhe einzuplanen wie eine Verpflichtung, Hilfe anzunehmen, Gefühle zu zeigen und die Freude nicht ans Ende des Weges zu stellen.',
    balance: 'Als Ausgleich eignen sich ausreichend Schlaf, feste Grenzen für die Arbeit, Humor, Zeit in den Bergen oder im Wald und Stunden, in denen nichts entstehen muss.',
    privateTruth: 'Der Steinbock ist nicht kalt. Oft trägt er so viel Verantwortung, dass für das Zeigen von Gefühlen kaum Raum bleibt.',
    contrast: 'Er kann streng wirken und zugleich sehr fürsorglich sein, alles im Griff haben und sich doch wünschen, dass ihm jemand etwas abnimmt.',
    lesson: 'Der Steinbock kann lernen, dass er nicht erst etwas erreichen muss, um Zuneigung zu verdienen.',
  },
  aquarius: {
    first: 'Zuerst fällt die Eigenständigkeit auf: Der Wassermann ist freundlich zu allen, hört interessiert zu und hält dabei einen Schritt Abstand.',
    gift: 'Seine Stärke liegt darin, das Ganze von außen zu sehen, Gewohntes infrage zu stellen und Menschen für eine gemeinsame Idee zusammenzubringen.',
    challenge: 'Schwierig wird es, wenn Abstand zur Gewohnheit wird oder eine Überzeugung wichtiger ist als der Mensch, der gerade gegenübersitzt.',
    closeness: 'Für Nähe braucht der Wassermann Freundschaft, geistigen Austausch, Freiraum und die Gewissheit, so bleiben zu dürfen, wie er ist.',
    ease: 'Mit den Sternzeichen Zwillinge, Waage und Schütze fällt vieles leichter, weil dort Ideen, Gespräch und Unabhängigkeit geschätzt werden.',
    tension: 'Die Sternzeichen Stier, Skorpion und Löwe fordern eher heraus, weil sie Beständigkeit, Gefühlstiefe und persönliche Wärme einfordern.',
    work: 'Bei der Arbeit blüht der Wassermann auf, wenn er forschen, erfinden, Abläufe neu denken und mit einer Gruppe an einer gemeinsamen Sache arbeiten kann.',
    purpose: 'Seine Richtung findet er, wenn er seine Ideen in den Dienst wirklicher Menschen stellt und nicht nur in den Dienst einer brillanten Theorie.',
    sun: 'Die Sonne im Wassermann beschreibt einen Menschen, der eigenständig denkt, Gleichheit schätzt und seinen Platz in einer Gemeinschaft sucht.',
    moon: 'Der Mond im Wassermann zeigt Gefühle, die Freiraum brauchen und sich im freundschaftlichen Gespräch leichter zeigen als unter Druck.',
    rising: 'Der Aszendent im Wassermann prägt den ersten Eindruck: eine freundliche, eigenwillige Art, die allen offen begegnet und sich nicht vereinnahmen lässt.',
    venus: 'Venus im Wassermann liebt freundschaftlich und unkonventionell und braucht eine Verbindung, die beiden Luft lässt.',
    mars: 'Mars im Wassermann handelt aus Überzeugung: Die Tatkraft setzt sich für eine Idee ein und arbeitet am liebsten gemeinsam mit anderen.',
    house: 'Das Haus, in dem der Wassermann in deinem Horoskop steht, zeigt den Bereich, in dem du Unabhängigkeit, neue Ideen, Freundschaft und Gleichberechtigung brauchst.',
    pattern: 'Beim Wassermann heißt das oft: sachlich werden und auf Abstand gehen, sobald ein Gefühl zu nah kommt.',
    growth: 'Hilfreich ist für den Wassermann, Gefühle zu benennen und nicht nur zu erklären, im Gespräch zu bleiben, wenn es persönlich wird, und Nähe nicht als Einschränkung zu lesen.',
    balance: 'Als Ausgleich eignen sich Zeit ohne Nachrichten, frische Luft, Treffen mit vertrauten Menschen und Beschäftigungen, die keinem Zweck dienen.',
    privateTruth: 'Der Wassermann ist nicht gleichgültig. Oft liegt ihm so viel an den Menschen, dass er lieber an einer besseren Lösung für alle arbeitet, als über Gefühle zu reden.',
    contrast: 'Er kann kühl wirken und zugleich sehr loyal sein, die Gruppe suchen und trotzdem viel Zeit für sich brauchen.',
    lesson: 'Der Wassermann kann lernen, dass Nähe die eigene Freiheit nicht aufhebt: Wer sich zeigt, bleibt trotzdem unabhängig.',
  },
  pisces: {
    first: 'Zuerst fällt die Weichheit auf: Die Fische hören zu, passen sich der Stimmung an und wirken, als hätten sie zu allem einen stillen Zugang.',
    gift: 'Die Stärke des Zeichens liegt darin, mitzufühlen, zu verzeihen, sich etwas vorzustellen und dem schwer Sagbaren eine Form zu geben.',
    challenge: 'Schwierig wird es, wenn die Fische sich in den Bedürfnissen anderer auflösen oder einer Lage ausweichen, die vor allem eine klare Grenze braucht.',
    closeness: 'Für Nähe brauchen die Fische Zärtlichkeit, Einfühlung, gemeinsame Stille und eine Verbindung, in der Feinfühligkeit nicht belächelt wird.',
    ease: 'Mit den Sternzeichen Krebs, Skorpion und Steinbock fällt vieles leichter, weil dort Gefühlstiefe verstanden wird und jemand hilft, den Dingen eine Form zu geben.',
    tension: 'Die Sternzeichen Zwillinge, Schütze und Jungfrau fordern eher heraus, weil sie nach Worten, Überzeugungen und Ordnung fragen, wo die Fische lieber spüren.',
    work: 'Bei der Arbeit blühen die Fische auf, wenn sie gestalten, begleiten, schreiben, musizieren, Bilder deuten und zwischen verschiedenen Welten vermitteln können.',
    purpose: 'Die Richtung des Zeichens liegt in der Erfahrung, dass Mitgefühl mit Grenzen Mitgefühl bleibt und meist länger hält.',
    sun: 'Die Sonne in den Fischen beschreibt einen Menschen, der Anregung für die Fantasie, Hingabe und eine lebendige Verbindung zur eigenen Vorstellungskraft braucht.',
    moon: 'Der Mond in den Fischen zeigt durchlässige Gefühle, die Stimmungen, Träume und Stille aufnehmen und danach Zeit brauchen, um zu sich zurückzukehren.',
    rising: 'Der Aszendent in den Fischen prägt den ersten Eindruck: eine weiche, wandelbare Art, in der andere leicht das sehen, was sie sehen möchten.',
    venus: 'Venus in den Fischen steht in ihrer Erhöhung: hingebungsvolle, romantische Zuneigung mit dem Wunsch nach Verbundenheit und gemeinsamer Schönheit.',
    mars: 'Mars in den Fischen handelt auf Umwegen und aus dem Gefühl heraus: Die Tatkraft kommt in Gang, sobald etwas innerlich Sinn ergibt.',
    house: 'Das Haus, in dem die Fische in deinem Horoskop stehen, zeigt den Bereich, in dem Grenzen weicher werden und Träume, Vertrauen, Kunst, Abschied oder Mitgefühl Raum bekommen.',
    pattern: 'Bei den Fischen heißt das oft: nachgeben, ausweichen oder sich wegträumen, wo ein freundliches Nein gereicht hätte.',
    growth: 'Hilfreich ist für die Fische, Nein zu sagen, bevor sie verschwinden, einer Begabung eine feste Form zu geben und niemanden zu retten, der sich nicht verändern will.',
    balance: 'Als Ausgleich eignen sich Schlaf, Zeit am Wasser, Musik, behutsames Alleinsein und klare Grenzen gegenüber Menschen, die viel fordern.',
    privateTruth: 'Die Fische sind nicht unbedingt weltfremd. Manchmal nehmen sie eine Schicht der Wirklichkeit wahr, die andere übergehen.',
    contrast: 'Das Zeichen kann nachgiebig wirken und zugleich erstaunlich zäh sein, sich anpassen und innerlich doch ganz bei sich bleiben.',
    lesson: 'Die Fische können lernen, dass eine Grenze kein Mangel an Liebe ist: Wer sich schützt, kann länger für andere da sein.',
  },
};

/** German drops the final -e in the compound: "Erdzeichen", not "Erdezeichen". */
const ELEMENT_SIGN: Record<Grammar['element'], string> = { Feuer: 'Feuerzeichen', Erde: 'Erdzeichen', Luft: 'Luftzeichen', Wasser: 'Wasserzeichen' };

const capitalize = (text: string) => text.charAt(0).toLocaleUpperCase('de-DE') + text.slice(1);

function buildGuide(slug: string, g: Grammar, seed: Seed, p: Profile): GermanGuide {
  // "Der Widder" in headings; "Sternzeichen Krebs" where the bare word is an everyday one.
  const head = g.sternzeichen ? `Sternzeichen ${g.name}` : capitalize(g.nom);
  const nom = g.sternzeichen ? `das Sternzeichen ${g.name}` : g.nom;
  const gen = g.sternzeichen ? `des Sternzeichens ${g.name}` : g.gen;
  const inSign = g.sternzeichen ? `im Sternzeichen ${g.name}` : g.inSign;
  // "Das Sternzeichen Krebs" is singular; only the bare plural names take a plural verb.
  const plural = g.plural && !g.sternzeichen;

  const sections: GermanGuide['sections'] = [
    { heading: `Sternzeichen ${g.name}: Charakter und Eigenschaften`, body: [...seed.character] },
    { heading: `${head} in der Liebe`, body: [...seed.love] },
    { heading: `${head} in deinem Geburtshoroskop`, body: [seed.chart] },
    {
      heading: `${head} im Alltag`,
      body: [
        `${p.first} Je nach dem übrigen Horoskop zeigt sich das leise oder deutlich, die Aufmerksamkeit kehrt aber oft zu derselben Grundhaltung zurück.`,
        `${p.gift} Wo nichts bewiesen werden muss, wird diese Fähigkeit großzügiger, genauer und für andere leichter anzunehmen.`,
        `${p.challenge} Wer das Zeichen als Werkzeug liest und nicht als Etikett, kann eine lebendige Fähigkeit leichter von einem alten Schutzreflex unterscheiden.`,
      ],
    },
    {
      heading: `${head}: Beziehungen und Vertrauen`,
      body: [
        `${p.closeness} Fehlt das, kann eine Beziehung von außen stimmig aussehen und sich von innen trotzdem leer anfühlen.`,
        `${p.ease} ${p.tension} Solche Verbindungen sind kein Fehler, sie brauchen nur mehr Klarheit, Aufmerksamkeit und Gespräch.`,
        'Das Sonnenzeichen ist nur der Anfang. Mond, Venus, Mars, Aszendent, Häuser und Aspekte zeigen, wie zwei Geburtshoroskope tatsächlich zusammenspielen. Darum sagt der Vergleich zweier vollständiger Horoskope mehr als jede Liste passender Zeichen.',
      ],
    },
    {
      heading: `${head}: Arbeit und Richtung`,
      body: [
        `${p.work} Gemeint ist kein bestimmter Beruf, sondern eine Art, an jede Aufgabe heranzugehen.`,
        `${p.purpose} Das kann mit einer einfachen Entscheidung beginnen, die du so oft wiederholst, bis sie zu deinem Alltag gehört.`,
        'Ein fester Rhythmus, ein Vorhaben oder eine gute Gewohnheit helfen, solange sie dem wirklichen Alltag dienen. Dem Zeichen sollen sie eine Form geben und es nicht in eine Karikatur seiner selbst sperren.',
      ],
    },
    {
      heading: `Sonne, Mond und Aszendent ${inSign}`,
      risingProfile: true,
      body: [
        `${p.sun} ${p.moon} ${p.rising}`,
        `${p.venus} ${p.mars} Solche Stellungen erklären manchmal, warum sich jemand im üblichen Porträt des eigenen Sonnenzeichens nicht wiederfindet.`,
        `${p.house} Ein vollständiges Geburtshoroskop mit Geburtszeit und Geburtsort zeigt, ob es dabei um dein Auftreten, deine Beziehungen, deine Arbeit, deine Familie oder dein Innenleben geht.`,
        `Die Sonne steht meist vom ${g.dates} ${inSign}, sie wechselt das Zeichen aber nicht jedes Jahr zur selben Stunde. Nahe an einer Zeichengrenze gibt nur die Berechnung mit deinen Geburtsdaten eine verlässliche Antwort.`,
      ],
    },
    {
      heading: `${head}: Schatten und Entwicklung`,
      body: [
        `Die Schattenseite eines Zeichens ist kein moralischer Makel. Oft ist sie eine Strategie, die einmal geholfen hat und inzwischen von allein anspringt. ${p.pattern}`,
        `${p.growth} Es geht nicht darum, den Impuls des Zeichens zu leugnen, sondern ihm eine bewusstere und haltbarere Form zu geben.`,
        `${p.balance} Astrologie hilft am meisten dort, wo sie bei kleinen, konkreten Entscheidungen ankommt.`,
      ],
    },
    {
      heading: `Was ${nom} selten laut ${plural ? 'sagen' : 'sagt'}`,
      body: [
        `${p.privateTruth} Diese leise Wahrheit sagt oft mehr als die bekannten Klischees.`,
        `${p.contrast} Ein vollständiges Geburtshoroskop lässt Platz für solche Mischungen, ohne sie in ein Etikett zu pressen.`,
        `Dieser Text ist ein Einstieg. Wenn du wissen willst, was ${nom} in deinem Leben ${plural ? 'bedeuten' : 'bedeutet'}, sieh nach, wo das Zeichen in deinem Geburtshoroskop steht, welche Planeten dort stehen und welche Aspekte sie bilden. Das Zeichen liefert das Vokabular, das Geburtshoroskop bildet den Satz.`,
      ],
    },
  ];

  const faq: GermanGuide['faq'] = [
    { q: `Von wann bis wann geht das Sternzeichen ${g.name}?`, a: `Meist vom ${g.dates}. ${EDGE_COPY}` },
    { q: `Welches Element hat das Sternzeichen ${g.name}?`, a: `${g.element}. Das Sternzeichen ${g.name} ist ein ${g.modality} ${ELEMENT_SIGN[g.element]}. Herrscher des Zeichens ist ${g.ruler}.` },
    { q: `Wer passt zum Sternzeichen ${g.name}?`, a: `${p.ease} Für eine tragfähige Aussage über zwei Menschen lohnt sich der Vergleich beider Geburtshoroskope.` },
    {
      q: `Was bedeutet es, wenn mehrere Planeten ${inSign} stehen?`,
      a: 'Dann sprechen mehrere Planeten oder wichtige Punkte deines Horoskops die Sprache dieses Zeichens. Häuser und Aspekte zeigen, in welchem Lebensbereich und auf welche Weise sich diese Betonung ausdrückt.',
    },
    {
      q: `Was ist, wenn ich mich in der Beschreibung ${gen} nicht wiederfinde?`,
      a: 'Das ist normal. Aszendent, Mond, weitere Planeten, Häuser und enge Aspekte verändern deutlich, wie sich ein Sonnenzeichen zeigt. Sieh dir zuerst dein vollständiges Geburtshoroskop an.',
    },
    { q: `Was ${plural ? 'können' : 'kann'} ${nom} lernen?`, a: `${p.lesson} So bleibt die Stärke des Zeichens erreichbar, ohne zur automatischen Abwehr zu werden.` },
  ];

  return {
    sign: slug,
    title: `Sternzeichen ${g.name}: Datum, Eigenschaften und Bedeutung`,
    description: `Sternzeichen ${g.name} (${g.dates}): Eigenschaften, Liebe, Stärken und die Bedeutung des Zeichens in deinem Geburtshoroskop.`,
    intro: [...seed.intro],
    sections,
    faq,
  };
}

export const DE_GUIDES: Record<string, GermanGuide> = Object.fromEntries(
  Object.entries(GRAMMAR).map(([slug, grammar]) => {
    const seed = SEEDS[slug];
    const profile = PROFILES[slug];
    if (!seed || !profile) throw new Error(`Der deutsche Text für ${slug} ist unvollständig`);
    return [slug, buildGuide(slug, grammar, seed, profile)];
  }),
);

export function germanGuideFor(sign: Sign): GermanGuide {
  const guide = DE_GUIDES[sign.slug];
  if (!guide) throw new Error(`Kein deutscher Text für ${sign.slug}`);
  return guide;
}
