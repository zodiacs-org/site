/**
 * The German daily reading (R1, held, ZOD-538). Like ./daily-fr-it.ts and
 * ./daily-ru.ts it mirrors dailyReadingForLocale in
 * src/lib/i18n/daily-reading.ts line for line: the same events first (at
 * most two), the Moon's house when no event took it, then Mercury, Venus,
 * Mars and the Sun into unused houses up to four lines, with the same
 * templateIds, scopes and evidenceRefs, so a German line answers to the same
 * receipts as its English twin. Only the words are German, written from the
 * facts and not translated.
 *
 * The wording follows docs/i18n/staging/de/COPY-DECK.md: "du", the Sun and
 * the Moon with their article, "wird rückläufig" and "wird direktläufig",
 * "wechselt in", a decimal comma, "Uhr" after a time, no long dash. A house
 * is "dein drittes Haus", never "3. Haus": a figure and a full stop inside a
 * sentence read as its end.
 *
 * Every "heute" a line says is dated by the German rules in
 * src/lib/edition-freshness.ts once the edition is no longer current: "am
 * 14. Dezember 2026" stands exactly where "heute" stood, which German word
 * order allows. The adjective "heutig" is never used, so the rules can date
 * every form.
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
import { signBySlug } from '../signs';
import {
  HOUSE_ORDINAL_DATIVE_DE,
  HOUSE_ORDINAL_NEUTER_DE,
  HOUSE_THEME_DE,
  PLANET_DE,
  aspectShorthandDe,
  aspectStatementDe,
  bodySubjectDe,
  signNameDe,
} from './de-terms';

type LineContext = { date: string; sunSign: string };

/** "12,3": one decimal with the German comma (Intl de-DE), the same digits toFixed(1) gives. */
const degree = (value: number) => value.toFixed(1).replace('.', ',');
const utcTime = (at: string) => `${at.slice(11, 16)} Uhr UTC`;
const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const planet = (body: string) => PLANET_DE[body] ?? body;

/** The same receipts the English renderer attaches, so a German line answers to identical evidence. */
function solarHouseProvenance(sourceFactId: string, context: LineContext, house: number) {
  return {
    scope: 'solar-house' as const,
    evidenceRefs: [sourceFactId, dailyHouseFactId(context.date, context.sunSign, sourceFactId, house)],
  };
}

/** What each body does to the house it stands in; every verb takes "dein drittes Haus" as its object. */
const PLANET_VERB: Record<string, string> = {
  Moon: 'Der Mond zieht heute durch',
  Sun: 'Die Sonne durchläuft',
  Mercury: 'Merkur belebt',
  Venus: 'Venus wärmt',
  Mars: 'Mars befeuert',
  Jupiter: 'Jupiter weitet',
  Saturn: 'Saturn prüft',
  Uranus: 'Uranus erschüttert',
  Neptune: 'Neptun verschleiert',
  Pluto: 'Pluto verwandelt langsam',
};

function houseLine(body: DailyBody, house: number, context: LineContext): DailyLine {
  const name = planet(body.body);
  const rx = body.retrograde ? ' ℞' : '';
  return {
    text: `${PLANET_VERB[body.body] ?? `${name} durchläuft`} dein ${HOUSE_ORDINAL_NEUTER_DE[house]} Haus: ${HOUSE_THEME_DE[house]}.`,
    receipt: `${name} ${degree(body.degree)}° ${signNameDe(body.sign)}${rx} · Haus ${house}`,
    house,
    body: body.body,
    hue: signBySlug(body.sign).hue,
    templateId: 'body-house.v1',
    ...solarHouseProvenance(dailyBodyFactId(context.date, body), context, house),
  };
}

function eventLine(event: DailyEvent, sunSign: string, date: string): DailyLine | null {
  if (event.kind === 'ingress' && event.planet && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const slow = event.planet === 'Saturn' || event.planet === 'Pluto';
    return {
      text: `${cap(bodySubjectDe(event.planet))} wechselt heute in dein ${HOUSE_ORDINAL_NEUTER_DE[house]} Haus und lenkt den Blick ${slow ? 'für lange Zeit ' : ''}auf diese Themen: ${HOUSE_THEME_DE[house]}.`,
      receipt: `${planet(event.planet)} → 0° ${signNameDe(event.sign)} · ${utcTime(event.at)}`,
      body: event.planet,
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'ingress-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'lunation' && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const name = event.type === 'new' ? 'Neumond' : 'Vollmond';
    const meaning = event.type === 'new' ? 'schlägt ein neues Kapitel auf' : 'bringt etwas zum Abschluss';
    return {
      text: `Der ${name} in deinem ${HOUSE_ORDINAL_DATIVE_DE[house]} Haus ${meaning}: ${HOUSE_THEME_DE[house]}.`,
      receipt: `${name} ${degree(event.degree ?? 0)}° ${signNameDe(event.sign)} · ${utcTime(event.at)}`,
      body: 'Moon',
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'lunation-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'station' && event.planet && event.sign) {
    const house = solarHouse(event.sign, sunSign);
    const name = planet(event.planet);
    const retrograde = event.type === 'retrograde';
    return {
      text: retrograde
        ? `${name} wird in deinem ${HOUSE_ORDINAL_DATIVE_DE[house]} Haus rückläufig: Zeit für einen zweiten Blick auf ${HOUSE_THEME_DE[house]}.`
        : `${name} wird in deinem ${HOUSE_ORDINAL_DATIVE_DE[house]} Haus wieder direktläufig: Jetzt kommt Bewegung in ${HOUSE_THEME_DE[house]}.`,
      receipt: `${name}: Stillstand, wird ${retrograde ? 'rückläufig' : 'direktläufig'}, ${degree(event.degree ?? 0)}° ${signNameDe(event.sign)} · ${utcTime(event.at)}`,
      body: event.planet,
      hue: signBySlug(event.sign).hue,
      house,
      templateId: 'station-house.v1',
      ...solarHouseProvenance(dailyEventFactId(date, event), { date, sunSign }, house),
    };
  }
  if (event.kind === 'aspect' && event.a && event.b && event.type) {
    return {
      text: `${cap(aspectStatementDe(event.a, event.type, event.b))}: Der Aspekt wird heute exakt. Er betrifft alle, und der Beleg nennt die Uhrzeit.`,
      receipt: `${aspectShorthandDe(event.a, event.type, event.b)} · exakt um ${utcTime(event.at)}`,
      body: event.a,
      templateId: 'aspect-collective.v1',
      scope: 'collective',
      evidenceRefs: [dailyEventFactId(date, event)],
    };
  }
  return null;
}

/** The selection, as dailyReadingForLocale makes it. */
export function dailyReadingDe(sunSign: string, daily: Daily): DailyReading {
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

  return { headline: lines[0]?.text ?? 'Ein ruhiger Himmel heute.', lines };
}
