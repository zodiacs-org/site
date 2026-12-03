/**
 * The French and Italian daily readings. Like ./daily-ru.ts, they mirror
 * dailyReadingForLocale in src/lib/i18n/daily-reading.ts line for line: the
 * same events first (at most two), the Moon's house when no event took it,
 * then Mercury, Venus, Mars and the Sun into unused houses up to four lines,
 * with the same templateIds, scopes and evidenceRefs, so a line answers to
 * the same receipts as its English twin. The live Spanish and Portuguese
 * readings stay in the shared module, untouched.
 *
 * They began as that module's French and Italian templates and carry the
 * fixes of the 2026-12-03 review (docs/visibility/samples/review-2026-12-03/):
 * a decimal comma in the receipts, the Sun and the Moon with their article,
 * a station that agrees with Vénus and Venere, and clearer house themes.
 *
 * The phrases the edition rules date once an edition is no longer current
 * (src/lib/edition-freshness.ts) are kept word for word: "La Lune traverse
 * aujourd’hui", "entre aujourd’hui dans ta", "devient exact aujourd’hui",
 * "Un ciel calme aujourd’hui.", "La Luna attraversa oggi" and "oggi".
 */
import {
  dailyBodyFactId,
  dailyEventFactId,
  dailyHouseFactId,
  solarHouse,
  type Daily,
  type DailyBody,
  type DailyEvent,
  type DailyLine,
  type DailyReading,
} from '../daily';
import { signBySlug, signName } from '../signs';
import { aspectLabel, planetLabel } from '../i18n/astrology';
import { labelColon, oneDecimal } from '../locale-format';

type LineContext = { date: string; sunSign: string };
type HouseLine = (body: DailyBody, house: number, context: LineContext) => DailyLine;
type EventLine = (event: DailyEvent, sunSign: string, date: string) => DailyLine | null;

/** French and Italian write a decimal comma (src/lib/locale-format.ts). */
const degreeFr = (value: number) => oneDecimal('fr', value);
const degreeIt = (value: number) => oneDecimal('it', value);
const utcTime = (at: string) => `${at.slice(11, 16)} UTC`;
const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
/** French puts a narrow no-break space before a colon, as the rest of the French site does. */
const COLON_FR = labelColon('fr');

/** The same receipts the English renderer attaches, so a localized line answers to identical evidence. */
function solarHouseProvenance(sourceFactId: string, context: LineContext, house: number) {
  return {
    scope: 'solar-house' as const,
    evidenceRefs: [sourceFactId, dailyHouseFactId(context.date, context.sunSign, sourceFactId, house)],
  };
}

// ── Français ──

const ORDINAL_FR = [
  '', 'première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième',
  'septième', 'huitième', 'neuvième', 'dixième', 'onzième', 'douzième',
];

const HOUSE_THEME_FR: Record<number, string> = {
  1: 'ton image, tes débuts et l’impression que tu donnes',
  2: 'l’argent, les possessions et ce qui t’apporte de la stabilité',
  3: 'les déplacements du quotidien, la fratrie, les messages et ton environnement proche',
  4: 'le foyer, la famille et les fondations intimes de ta vie',
  5: 'le plaisir, les histoires d’amour, les enfants et ce que tu crées par goût',
  6: 'le travail en cours, les habitudes de santé et la charge quotidienne',
  // "Les personnes qui te font face" se lisait aussi comme des adversaires.
  7: 'les relations et les personnes avec qui tu traites d’égal à égal',
  // "Ce qui s’entremêle" était vague ; l’anglais dit "trust".
  8: 'l’argent partagé, les dettes, l’intimité et la confiance',
  9: 'les voyages, les études, les croyances et la vision à long terme',
  10: 'la carrière, la réputation et ce que voit le public',
  11: 'les amitiés, les groupes et l’avenir que tu vises',
  12: 'le repos, le retrait et ce qui se passe sous la surface',
};

const PLANET_VERB_FR: Record<string, string> = {
  Moon: 'La Lune traverse aujourd’hui',
  Sun: 'Le Soleil parcourt',
  Mercury: 'Mercure active',
  Venus: 'Vénus réchauffe',
  Mars: 'Mars dynamise',
  Jupiter: 'Jupiter développe',
  Saturn: 'Saturne met à l’épreuve',
  Uranus: 'Uranus bouleverse',
  Neptune: 'Neptune brouille',
  Pluto: 'Pluton transforme lentement',
};

/** "le Soleil", "la Lune", "Mars": a body as the subject of a sentence. */
const subjectFr = (body: string) => (body === 'Sun' ? 'le Soleil' : body === 'Moon' ? 'la Lune' : planetLabel('fr', body));
const signFr = (slug: string) => signName(signBySlug(slug), 'fr');

const houseLineFr: HouseLine = (body, house, context) => {
  const planet = planetLabel('fr', body.body);
  const rx = body.retrograde ? ' ℞' : '';
  return {
    text: `${PLANET_VERB_FR[body.body] ?? `${planet} parcourt`} ta ${ORDINAL_FR[house]} maison${COLON_FR} ${HOUSE_THEME_FR[house]}.`,
    receipt: `${planet} ${degreeFr(body.degree)}° ${signFr(body.sign)}${rx} · maison ${house}`,
    house,
    body: body.body,
    hue: signBySlug(body.sign).hue,
    templateId: 'body-house.v1',
    ...solarHouseProvenance(dailyBodyFactId(context.date, body), context, house),
  };
};

const eventLineFr: EventLine = (event, sunSign, date) => {
  if (event.kind === 'ingress' && event.planet && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const planet = planetLabel('fr', event.planet);
    const focus = event.planet === 'Saturn' || event.planet === 'Pluto'
      ? 'met l’accent à long terme sur'
      : 'met l’accent sur';
    return {
      text: `${cap(subjectFr(event.planet))} entre aujourd’hui dans ta ${ORDINAL_FR[house]} maison et ${focus} ${HOUSE_THEME_FR[house]}.`,
      receipt: `${planet} → 0° ${signFr(event.sign)} · ${utcTime(event.at)}`,
      body: event.planet,
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'ingress-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'lunation' && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const name = event.type === 'new' ? 'Nouvelle Lune' : 'Pleine Lune';
    const meaning = event.type === 'new' ? 'ouvre un nouveau chapitre' : 'marque un aboutissement';
    return {
      text: `La ${name} dans ta ${ORDINAL_FR[house]} maison ${meaning}${COLON_FR} ${HOUSE_THEME_FR[house]}.`,
      receipt: `${name} ${degreeFr(event.degree ?? 0)}° ${signFr(event.sign)} · ${utcTime(event.at)}`,
      body: 'Moon',
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'lunation-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'station' && event.planet && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const planet = planetLabel('fr', event.planet);
    const retrograde = event.type === 'retrograde';
    // "Redevient direct" n’allait pas à Vénus ; "reprend un mouvement direct" va à toutes les planètes.
    const direction = retrograde ? 'devient rétrograde' : 'reprend un mouvement direct';
    // Un groupe nominal après les deux-points : "invite à revoir" y restait sans sujet.
    const meaning = retrograde ? 'le moment de revoir' : 'le moment de remettre en mouvement';
    return {
      text: `${planet} ${direction} dans ta ${ORDINAL_FR[house]} maison${COLON_FR} ${meaning} ${HOUSE_THEME_FR[house]}.`,
      receipt: `${planet}${COLON_FR} station ${retrograde ? 'rétrograde' : 'directe'}, ${degreeFr(event.degree ?? 0)}° ${signFr(event.sign)} · ${utcTime(event.at)}`,
      body: event.planet,
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'station-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'aspect' && event.a && event.b && event.type) {
    const a = planetLabel('fr', event.a);
    const b = planetLabel('fr', event.b);
    const aspect = aspectLabel('fr', event.type);
    return {
      text: `${cap(subjectFr(event.a))} et ${subjectFr(event.b)} sont en ${aspect}${COLON_FR} l’aspect devient exact aujourd’hui. Il concerne tout le monde, et le relevé en indique l’heure.`,
      receipt: `${a} ${aspect} ${b} · exact à ${utcTime(event.at)}`,
      body: event.a,
      templateId: 'aspect-collective.v1',
      scope: 'collective',
      evidenceRefs: [dailyEventFactId(date, event)],
    };
  }
  return null;
};

// ── Italiano ──

const ORDINAL_IT = [
  '', 'prima', 'seconda', 'terza', 'quarta', 'quinta', 'sesta',
  'settima', 'ottava', 'nona', 'decima', 'undicesima', 'dodicesima',
];

const HOUSE_THEME_IT: Record<number, string> = {
  1: 'la tua immagine, i tuoi inizi e l’impressione che dai',
  2: 'il denaro, i beni e ciò che ti dà stabilità',
  3: 'le commissioni, fratelli e sorelle, i messaggi e il tuo ambiente vicino',
  // "La tua quarta casa: la casa" ripeteva la parola in due sensi (come in horoscope/it.ts).
  4: 'l’ambiente domestico, la famiglia e le fondamenta private della tua vita',
  5: 'il piacere, l’amore, i figli e ciò che crei per il gusto di farlo',
  6: 'il lavoro in corso, le abitudini di salute e il carico quotidiano',
  7: 'le relazioni e le persone che hai di fronte',
  // "Ciò che si unisce" era vago; l’inglese dice "trust".
  8: 'il denaro condiviso, i debiti, l’intimità e la fiducia',
  9: 'i viaggi, lo studio, le convinzioni e la visione a lungo termine',
  10: 'la carriera, la reputazione e ciò che vede il pubblico',
  11: 'le amicizie, i gruppi e il futuro a cui punti',
  12: 'il riposo, il ritiro e ciò che accade sotto la superficie',
};

const PLANET_VERB_IT: Record<string, string> = {
  Moon: 'La Luna attraversa oggi',
  Sun: 'Il Sole attraversa',
  Mercury: 'Mercurio attiva',
  Venus: 'Venere riscalda',
  Mars: 'Marte mette in moto',
  Jupiter: 'Giove espande',
  Saturn: 'Saturno mette alla prova',
  Uranus: 'Urano scuote',
  Neptune: 'Nettuno sfuma',
  Pluto: 'Plutone trasforma lentamente',
};

/** "il Sole", "la Luna", "Marte": a body as the subject of a sentence. */
const subjectIt = (body: string) => (body === 'Sun' ? 'il Sole' : body === 'Moon' ? 'la Luna' : planetLabel('it', body));
const signIt = (slug: string) => signName(signBySlug(slug), 'it');

const houseLineIt: HouseLine = (body, house, context) => {
  const planet = planetLabel('it', body.body);
  const rx = body.retrograde ? ' ℞' : '';
  return {
    text: `${PLANET_VERB_IT[body.body] ?? `${planet} attraversa`} la tua ${ORDINAL_IT[house]} casa: ${HOUSE_THEME_IT[house]}.`,
    receipt: `${planet} ${degreeIt(body.degree)}° ${signIt(body.sign)}${rx} · casa ${house}`,
    house,
    body: body.body,
    hue: signBySlug(body.sign).hue,
    templateId: 'body-house.v1',
    ...solarHouseProvenance(dailyBodyFactId(context.date, body), context, house),
  };
};

const eventLineIt: EventLine = (event, sunSign, date) => {
  if (event.kind === 'ingress' && event.planet && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const planet = planetLabel('it', event.planet);
    const focus = event.planet === 'Saturn' || event.planet === 'Pluto'
      ? 'porta a lungo l’attenzione su questi temi'
      : 'porta l’attenzione su questi temi';
    return {
      text: `${cap(subjectIt(event.planet))} entra oggi nella tua ${ORDINAL_IT[house]} casa e ${focus}: ${HOUSE_THEME_IT[house]}.`,
      receipt: `${planet} → 0° ${signIt(event.sign)} · ${utcTime(event.at)}`,
      body: event.planet,
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'ingress-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'lunation' && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const name = event.type === 'new' ? 'Luna nuova' : 'Luna piena';
    const meaning = event.type === 'new' ? 'apre un nuovo capitolo' : 'segna un compimento';
    return {
      text: `La ${name} nella tua ${ORDINAL_IT[house]} casa ${meaning}: ${HOUSE_THEME_IT[house]}.`,
      receipt: `${name} ${degreeIt(event.degree ?? 0)}° ${signIt(event.sign)} · ${utcTime(event.at)}`,
      body: 'Moon',
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'lunation-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'station' && event.planet && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const planet = planetLabel('it', event.planet);
    const retrograde = event.type === 'retrograde';
    // Come la pagina del cielo di oggi: "riprende il moto diretto", e "retrograda" per Venere.
    const direction = retrograde
      ? `diventa ${event.planet === 'Venus' ? 'retrograda' : 'retrogrado'}`
      : 'riprende il moto diretto';
    const meaning = retrograde ? 'porta a rivedere' : 'rimette in movimento';
    return {
      text: `${planet} ${direction} nella tua ${ORDINAL_IT[house]} casa: ${meaning} ${HOUSE_THEME_IT[house]}.`,
      receipt: `${planet}: stazione ${retrograde ? 'retrograda' : 'diretta'}, ${degreeIt(event.degree ?? 0)}° ${signIt(event.sign)} · ${utcTime(event.at)}`,
      body: event.planet,
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'station-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'aspect' && event.a && event.b && event.type) {
    const a = planetLabel('it', event.a);
    const b = planetLabel('it', event.b);
    const aspect = aspectLabel('it', event.type);
    return {
      text: `${cap(subjectIt(event.a))} e ${subjectIt(event.b)} sono in ${aspect}: l’aspetto diventa esatto oggi. Riguarda tutti, e il riferimento ne indica l’ora.`,
      receipt: `${a} ${aspect} ${b} · esatto alle ${utcTime(event.at)}`,
      body: event.a,
      templateId: 'aspect-collective.v1',
      scope: 'collective',
      evidenceRefs: [dailyEventFactId(date, event)],
    };
  }
  return null;
};

// ── The selection, as dailyReadingForLocale makes it ──

function reading(sunSign: string, daily: Daily, eventLine: EventLine, houseLine: HouseLine, fallback: string): DailyReading {
  const lines: DailyLine[] = [];
  const usedHouses = new Set<number>();

  for (const event of daily.events) {
    const line = eventLine(event, sunSign, daily.date);
    if (line) {
      lines.push(line);
      if (event.sign) usedHouses.add(solarHouse(event.sign, sunSign));
    }
    if (lines.length >= 2) break;
  }

  const byName = (name: string) => daily.bodies.find((body) => body.body === name);
  const moon = byName('Moon');
  if (moon) {
    const house = solarHouse(moon.sign, sunSign);
    if (!usedHouses.has(house)) {
      lines.push(houseLine(moon, house, { date: daily.date, sunSign }));
      usedHouses.add(house);
    }
  }

  for (const name of ['Mercury', 'Venus', 'Mars', 'Sun']) {
    if (lines.length >= 4) break;
    const body = byName(name);
    if (!body) continue;
    const house = solarHouse(body.sign, sunSign);
    if (usedHouses.has(house)) continue;
    lines.push(houseLine(body, house, { date: daily.date, sunSign }));
    usedHouses.add(house);
  }

  return { headline: lines[0]?.text ?? fallback, lines };
}

export function dailyReadingFr(sunSign: string, daily: Daily): DailyReading {
  return reading(sunSign, daily, eventLineFr, houseLineFr, 'Un ciel calme aujourd’hui.');
}

export function dailyReadingIt(sunSign: string, daily: Daily): DailyReading {
  return reading(sunSign, daily, eventLineIt, houseLineIt, 'Un cielo tranquillo oggi.');
}
