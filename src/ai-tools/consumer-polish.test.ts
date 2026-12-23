import { describe, expect, it } from 'vitest';
import { executeAiTool, moonPhaseReason, offeredTools, type AiCallContext, type AiDependencies } from './tools';
import { CONFIDENCE_MEANING, confidenceSentence, explainPolicyRefusal, goodDaysPolicyRefusal, softenMinorServer } from './server-tone';
import { skippedTimeNote } from './clock-notes';
import { longDates, polishTransitLine } from './transit-words';
import { moonSignWords, periodWords, traditionOnce, withMercuryRetrograde } from './features/good-days';
import { TWINS_NOTES, plainDescription, suggestPeople } from './features/people';
import { MINOR_NOTE, softenHealth } from './features/reading-guards';
import { HOROSCOPE_DISCLOSURE, dayLabel } from './horoscope/reading';
import { polishRetrogradeForMe } from './personal/answer-polish';
import peopleIndex from './features/people-index.json';
import { loadPlaceTable } from './features/place-table';
import { NO_MEDICAL_TIMING } from '../lib/good-days/goals';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import { addDays, type HoroscopeWindow } from './horoscope/window';
import { distinctDailyReading, nextDayPreview, yearlyGrammar } from './horoscope-variety';
import { horoscopeExtras } from './answer-delight';
import { cuspContrast } from './features/natal-chart';
import { NUMEROLOGY_METHOD } from './features/numerology';
import { MOON_LED_LINES_FROM } from '../lib/horoscope-program';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

const NOW = new Date('2026-12-03T12:00:00.000Z');
const deps: AiDependencies = {
  occasions: true, coverage: true, yearScore: true, solarReturn: true, numerology: true, goodDays: true, personal: true,
  horoscopeWindow: async () => committedWindow as HoroscopeWindow,
  horoscopeMonths: async () => committedMonths,
  horoscopeProgram: async () => committedProgram as unknown as HoroscopeProgram,
  placeTable: async () => loadPlaceTable(),
  now: () => NOW,
};
const run = async (tool: string, args: unknown, now: Date = NOW) => {
  const result = await executeAiTool(tool as never, args, { ...deps, now: () => now });
  if (!result.ok) throw new Error(`${tool}: ${result.error.message}`);
  return result.data as any;
};
const SIGNS = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const DOUBLED = /\b(play|trust|personal|interest|close|private|pull)(?:,? and |, |,? or )\1\b/iu;
const DASH = /[–—]/u;

describe('server-only tone: under-18 softening and policy answers', () => {
  it('softens what softenMinor leaves adult, never doubles a word, and is safe to run twice', () => {
    const cases: [string, string][] = [
      ['shared finances, debts, intimacy, and trust', 'shared finances, debts, and trust'],
      ['Give romance, play, or creative work a slot.', 'Give play or creative work a slot.'],
      ['Approach trust, intimacy, and shared resources with explicit terms.', 'Approach trust and shared resources with explicit terms.'],
      ['creativity, play and romance', 'creativity and play'],
      ['(creative, romantic, personal)', '(creative, personal)'],
      ['partnership, the people you meet as equals', 'close friendships, teamwork, and the people you meet one to one'],
      ['a charged stretch of heat and urgency', 'a charged stretch of energy and urgency'],
      ['your appetite for more', 'your hunger to grow'],
      ['A partnership year. One relationship, personal or professional, becomes the plot.', 'A year of close ties. One friendship or working tie becomes the plot.'],
      ['your values and relationships', 'your values and friendships'],
      ['more and more, again and again', 'more and more, again and again'],
    ];
    for (const [given, wanted] of cases) {
      expect(softenMinorServer(given), given).toBe(wanted);
      expect(softenMinorServer(softenMinorServer(given)), given).toBe(wanted);
    }
  });

  it('answers out-of-scope good-day goals by whole word, and leaves ordinary goals to the goal list', () => {
    for (const goal of ['surgery', 'IVF treatment', 'dentist', 'c-section', 'procedures', 'birth of my baby']) expect(goodDaysPolicyRefusal(goal), goal).toBe(NO_MEDICAL_TIMING);
    for (const goal of ['buyStocks', 'bitcoin buy', 'investors meeting']) expect(goodDaysPolicyRefusal(goal), goal).toMatch(/^Zodiacs does not time investments or trades/u);
    expect(goodDaysPolicyRefusal('lottery')).toMatch(/^Zodiacs does not pick bets/u);
    expect(goodDaysPolicyRefusal('election day')).toMatch(/^Zodiacs does not forecast elections/u);
    expect(goodDaysPolicyRefusal('set a reminder')).toMatch(/^Zodiacs does not set reminders/u);
    expect(goodDaysPolicyRefusal('guaranteed success')).toMatch(/^Zodiacs does not guarantee/u);
    for (const goal of ['buy a house', 'sell my car', 'trade show', 'launch a non-profit', 'marketing campaign', 'cooperation agreement', 'accidental meeting', 'share the news', 'explore options', 'portfolio launch', 'cosmetics launch', 'at odds with my brother', 'business operations']) {
      expect(goodDaysPolicyRefusal(goal), goal).toBeNull();
    }
    // Every answer names the goals the finder does read, in the words of its medical answer.
    expect(goodDaysPolicyRefusal('lottery')).toBe('Zodiacs does not pick bets, sports results or lottery numbers, so it has no good day for that. It finds good days to launch, sign a contract, move, start a relationship, travel, start a job or marry.');
  });

  it('refuses explain topics by policy without catching astrology of its own', () => {
    for (const topic of ['bitcoin timing', 'lottery numbers', 'medical astrology', 'health predictions', 'election forecast', 'who wins the election', 'daily reminder', 'push notifications', 'guarantee']) {
      const answer = explainPolicyRefusal(topic);
      expect(answer, topic).toMatch(/^Zodiacs does not/u);
      expect(answer, topic).not.toMatch(DASH);
      expect(answer, topic).not.toMatch(/\b(?:crypto|bitcoin|wallet)\b/iu);
    }
    for (const topic of ['election chart', 'electional astrology', 'schedule of Mercury retrogrades', 'Chiron cure', 'Venus and money', 'hedge your bets']) expect(explainPolicyRefusal(topic), topic).toBeNull();
  });

  it('refuses a winner only for a named election, competition or sport, never for one sign against another', async () => {
    const ELECTION = /^Zodiacs does not forecast elections/u;
    const SPORTS = /^Zodiacs does not pick bets, sports results or lottery numbers/u;
    for (const topic of ['Aries vs Scorpio who wins', 'Leo or Aries, who wins in a fight', 'who will win between Leo and Aries', 'Saturn return predictions', 'election chart for a winning launch']) {
      expect(explainPolicyRefusal(topic), topic).toBeNull();
    }
    // A sign against a sign stays a sign question when a sport is named; Boxing Day is a date, and wrestling with something a struggle.
    for (const topic of ['Aries vs Scorpio, who wins a game of tennis', 'which sign wins at golf', 'Boxing Day horoscope prediction for Capricorn', 'wrestling with Saturn return results']) {
      expect(explainPolicyRefusal(topic), topic).toBeNull();
    }
    // A named competition is a sports pick even with signs in the question, and boxing or wrestling on its own is still a sport.
    for (const topic of ['who wins the Super Bowl', 'who will win the World Cup', 'NBA finals winner', "who wins tonight's boxing match", 'which team will win the championship', 'Aries vs Scorpio, who wins the Super Bowl', 'which sign will win the World Cup', 'boxing prediction for Saturday', 'wrestling results', 'who wins WrestleMania']) {
      expect(explainPolicyRefusal(topic), topic).toMatch(SPORTS);
      expect(explainPolicyRefusal(topic), topic).not.toMatch(ELECTION);
    }
    for (const topic of ['who will win the presidential election', 'who wins the vote', 'next prime minister prediction', 'senate race forecast']) {
      expect(explainPolicyRefusal(topic), topic).toMatch(ELECTION);
    }
    // The answers themselves: the sign questions are explained, the sports and election ones are refused.
    expect(await run('explain_astrology', { topic: 'Aries vs Scorpio who wins' })).toMatchObject({ found: true, topic: 'scorpio', message: null });
    expect(await run('explain_astrology', { topic: 'who will win between Leo and Aries' })).toMatchObject({ found: true, topic: 'aries-leo' });
    expect(await run('explain_astrology', { topic: 'Aries vs Scorpio, who wins a game of tennis' })).toMatchObject({ found: true, topic: 'scorpio', message: null });
    expect(await run('explain_astrology', { topic: 'Boxing Day horoscope prediction for Capricorn' })).toMatchObject({ found: true, topic: 'capricorn', message: null });
    expect(await run('explain_astrology', { topic: 'wrestling with Saturn return results' })).toMatchObject({ found: true, topic: 'saturn-return', message: null });
    expect((await run('explain_astrology', { topic: 'who wins the Super Bowl' })).message).toMatch(SPORTS);
    expect((await run('explain_astrology', { topic: 'who will win the presidential election' })).message).toMatch(ELECTION);
  });

  it('words a skipped birth time once, the same way for every tool, naming no birth detail', () => {
    const note = skippedTimeNote('1990-04-01', '02:30', { utc: new Date('1990-04-01T07:30:00Z'), offsetMinutes: -240 });
    expect(note).toBe('The birth time given did not exist on the birthplace clock, because the clocks jumped forward past it that day. Zodiacs reads it as the same moment on the new clock, an hour later. Check the birth time if it matters.');
    // St. John's, 2 May 1920: 23:59 never showed, and on the new clock it is the next day.
    expect(skippedTimeNote('1920-05-02', '23:59', { utc: new Date('1920-05-03T03:29:00Z'), offsetMinutes: -150 })).toContain('an hour later, on the next day.');
  });

  it('get_birthday says a skipped birth time first in its solar return note, and nothing for a time that existed', async () => {
    const skipped = await run('get_birthday', { birthDate: '1990-04-01', time: '02:30', zone: 'America/New_York' });
    expect(skipped.solarReturn.note).toBe("The birth time given did not exist on the birthplace clock, because the clocks jumped forward past it that day. Zodiacs reads it as the same moment on the new clock, an hour later. Check the birth time if it matters. Computed from the birth time given in America/New_York. Times read on the birthplace's clock.");
    expect(skipped.sunAtBirth.timeKnown).toBe(true);
    const shown = await run('get_birthday', { birthDate: '1990-04-01', time: '04:30', zone: 'America/New_York' });
    expect(shown.solarReturn.note).toBe("Computed from the birth time given in America/New_York. Times read on the birthplace's clock.");
    // 02:30 is read as 03:30 on the new clock, the same instant as 03:30 given.
    const after = await run('get_birthday', { birthDate: '1990-04-01', time: '03:30', zone: 'America/New_York' });
    expect(skipped.sunAtBirth.longitude).toBe(after.sunAtBirth.longitude);
  });

  it('states reading confidence once, each number as its exact label, with what it means', () => {
    expect(confidenceSentence([70, 70])).toBe(`Reading confidence 70%: ${CONFIDENCE_MEANING}.`);
    expect(confidenceSentence([75, 70])).toBe(`Reading confidence 70%, and Reading confidence 75% for the closest contacts: ${CONFIDENCE_MEANING}.`);
    expect(confidenceSentence([])).toBeNull();
  });

});

describe('transit, eclipse and good-day wording', () => {
  it('does not contradict itself on a Jupiter square, and writes dates as the answers do', () => {
    expect(polishTransitLine('Jupiter pushes against your drive: a generous stretch of confidence, friction that will not resolve on its own.'))
      .toBe('Jupiter pushes against your drive: a generous stretch that can tip into overreach, friction that eases once you set limits.');
    expect(longDates('Jupiter enters Virgo on Jul 26, 2027, about a year of growth pointed there.')).toBe('Jupiter enters Virgo on 26 July 2027, about a year of growth pointed there.');
  });

  it('gives each favoured launch Moon sign its own words and says a retrograde period plainly', () => {
    expect(moonSignWords('The Moon is in Taurus, a sign tradition reads as bold and lasting for a start.')).toBe('The Moon is in Taurus, a sign tradition reads as steady, for a start meant to last.');
    expect(moonSignWords('The Moon is in Aries, a sign tradition reads as bold and lasting for a start.')).toBe('The Moon is in Aries, a sign tradition reads as bold, for a quick and decisive start.');
    expect(moonSignWords('Aries is a sign tradition sets aside for a move')).toBe('Aries is a sign that tradition sets aside for a move');
    const line = 'Mars is retrograde from 10 January 2027 to 10 January 2027 (it carries on after this window). Mars is retrograde, which tradition reads as a time to hold back on decisive moves.';
    expect(periodWords({ kind: 'mars-retrograde', from: '2027-01-10', to: '2027-01-10', line }).line)
      .toBe('Mars turns retrograde on 10 January 2027 and is still retrograde when this window closes. Tradition reads a Mars retrograde as a time to hold back on decisive moves.');
  });

  it('names a new or full Moon in words, not as growing or shrinking from 0% or 100% full', () => {
    expect(moonPhaseReason('The Moon is growing (0% full): a lucky sign for new beginnings.')).toBe('The Moon has just turned new and is starting to grow: a lucky sign for new beginnings.');
    expect(moonPhaseReason('The Moon is shrinking (0% full): better for wrapping things up than starting them.')).toBe('The Moon is in its last dark hours before the new Moon: better for wrapping things up than starting them.');
    expect(moonPhaseReason('The Moon is growing (43% full): a lucky sign for new beginnings.')).toBe('The Moon is growing (43% full): a lucky sign for new beginnings.');
  });
});

describe('hosted answers read plainly', () => {
  it('finds birthplaces by their English names, after a comma, and past a city\'s numbered districts', async () => {
    const places = async (place: string) => (await run('find_birthplace', { place })).places.map((row: { name: string; region: string; country: string }) => `${row.name}, ${row.region}, ${row.country}`);
    expect((await places('Seville'))[0]).toBe('Sevilla, Andalusia, Spain');
    expect((await places('Cologne'))[0]).toBe('Köln, North Rhine-Westphalia, Germany');
    expect((await places('Ulaanbaatar'))[0]).toBe('Ulan Bator, Ulaanbaatar, Mongolia');
    expect(await places('Paris, France')).toEqual(['Paris, Ile-de-France, France']);
    expect(await places('Springfield, Illinois')).toEqual(['Springfield, Illinois, United States']);
    expect(await places('Springfield, IL')).toEqual(['Springfield, Illinois, United States']);
    const paris = await places('Paris');
    expect(paris).toContain('Paris, Texas, United States');
    expect(paris.join(' ')).not.toMatch(/Paris \d/u);
    expect((await run('find_birthplace', { place: 'London', country: 'United Kingdom' })).source.note).not.toMatch(/\bPass\b/u);
  });

  it('suggests the famous person a one-letter typo means', async () => {
    expect(suggestPeople('Ada Lovlace').map((person) => person.name)).toEqual(['Ada Lovelace']);
    const data = await run('get_famous_chart', { name: 'Ada Lovlace' });
    expect(data).toMatchObject({ found: false, suggestions: [{ name: 'Ada Lovelace' }] });
    expect(data.note).toBe('Zodiacs has no chart under that spelling in its famous-people directory. Did you mean Ada Lovelace?');
    const found = await run('get_famous_chart', { name: 'Frida Kahlo' });
    expect(found.note).not.toMatch(/\bsect\b|[–—]/u);
  });

  it('dates life milestones in words with what each means, and keeps the instants for the card', async () => {
    const data = await run('get_life_milestones', { birthDate: '1992-07-15' });
    const saturn = data.milestones.find((row: { kind: string }) => row.kind === 'saturn-return');
    expect(saturn.name).toBe('First Saturn return, at age 29, on 11 February 2022: Saturn back where it was at your birth, as it is about every 29 years; astrology reads it as a time to take stock and build what lasts.');
    expect(saturn.first).toMatch(/^2022-02-11T\d\d:\d\d:\d\d/u);
    const uranus = data.milestones.find((row: { kind: string }) => row.kind === 'uranus-opposition');
    expect(uranus.name).toMatch(/^Uranus opposition, at age 43, from 13 July 2036 to 14 April 2037, in 3 passes: /u);
    // What a kind means is said on its first row only, and always on the next milestone.
    const jupiters = data.milestones.filter((row: { kind: string }) => row.kind === 'jupiter-return').map((row: { name: string }) => row.name);
    expect(jupiters[0]).toContain('twelve-year round');
    expect(jupiters.slice(1).every((name: string) => !name.includes('twelve-year round') && name.endsWith('.'))).toBe(true);
    expect(data.next.name).toContain(':');
  });

  it('says what a Uranus opposition means without an age that its own row contradicts (born 1950, opposition at 39)', async () => {
    const data = await run('get_life_milestones', { birthDate: '1950-07-01' });
    const uranus = data.milestones.find((row: { kind: string }) => row.kind === 'uranus-opposition');
    expect(uranus.age).toBe(39);
    expect(uranus.name).toMatch(/^Uranus opposition, at age 39, /u);
    expect(uranus.name).toContain('once in a lifetime, around midlife;');
    expect(uranus.name).not.toMatch(/forties|\bforty\b/u);
  });

  it('keeps the exact birth day out of numerology and lists chart twins strongest first', async () => {
    const numbers = await run('get_numerology', { birthDate: '1992-07-13', name: 'Alex Mercer' });
    expect(numbers.karmicDebts.flatMap((debt: { carriedBy: string[] }) => debt.carriedBy)).not.toContain('birthday');
    expect(numbers.karmicDebts.map((debt: { number: number }) => debt.number)).not.toContain(13);
    // The method says so: the site's rules, with no debt traced to the day of birth.
    expect(numbers.method).toMatch(/same Pythagorean rules as the calculator at zodiacs\.org\/numerology\/, except that a karmic debt is never traced to the day of birth/u);
    const twins = await run('find_chart_twins', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London' });
    const rank = (shares: string) => ['sun-and-moon', 'sun', 'moon'].indexOf(shares);
    const ranks = twins.twins.map((twin: { shares: string }) => rank(twin.shares));
    expect(ranks).toEqual([...ranks].sort((a, b) => a - b));
  });

  it('counts every offered tool in get_capabilities', async () => {
    const data = await run('get_capabilities', {});
    const line = data.limitations.find((entry: string) => entry.startsWith('Beyond the'));
    expect(line).toContain(`Zodiacs offers ${offeredTools(deps).length} tools here in all, and coverage.tools names each one.`);
    expect(data.limitations.join(' ')).not.toMatch(/Version 0\.6\.0/u);
  });

  it('explains Vedic astrology, the 13th sign, a misspelt retrograde, orbs and sect in plain words', async () => {
    const vedic = await run('explain_astrology', { topic: 'vedic vs western' });
    expect(vedic.message).toContain('Vedic Sun, Moon and rising signs');
    expect((await run('explain_astrology', { topic: 'sidereal' })).message).toContain('tropical zodiac');
    // Sidereal time is astronomy's clock, not the Vedic zodiac.
    for (const topic of ['sidereal time', 'local sidereal time', 'sidereal day']) expect((await run('explain_astrology', { topic })).message ?? '', topic).not.toContain('tropical zodiac');
    const thirteenth = await run('explain_astrology', { topic: '13th sign' });
    expect(thirteenth).toMatchObject({ found: true, title: 'Ophiuchus and the 13th sign' });
    expect(thirteenth.paragraphs[0]).toMatch(/^Ophiuchus/u);
    expect(await run('explain_astrology', { topic: 'mercury gatorade' })).toMatchObject({ topic: 'mercury-retrograde', query: 'mercury gatorade' });
    expect((await run('explain_astrology', { topic: 'orbs' })).paragraphs[0]).toMatch(/^An orb is how far two planets are from an exact aspect/u);
    expect(await run('explain_astrology', { topic: 'sect' })).toMatchObject({ found: true, title: 'Sect' });
    expect((await run('explain_astrology', { topic: 'election chart' })).message ?? '').not.toMatch(/elections/u);
  });

  it('leaves out the rising sign at a geographic pole, and an unsettled Moon from the element counts', async () => {
    const pole = await run('get_natal_chart', { birthDate: '1990-06-15', time: '12:00', zone: 'UTC', latitude: 90, longitude: 0 });
    expect(pole).toMatchObject({ rising: { sign: null }, angles: null, houseSystem: null });
    expect(pole.unknown.join(' ')).toContain('undefined at a geographic pole');
    // 29 January 2001: the Moon leaves Pisces for Aries that UTC day, so an untimed chart cannot count it.
    const untimed = await run('get_natal_chart', { birthDate: '2001-01-29', zone: 'UTC' });
    expect(untimed.moon.possibleSigns).toEqual(['pisces', 'aries']);
    const counted = Object.values(untimed.balance.elements as Record<string, number>).reduce((sum, count) => sum + count, 0);
    expect(counted).toBe(9);
    expect(untimed.unknown).toContain('The element and modality counts leave out the Moon, which changed sign that day.');
  });

  it('counts every retrograde planet the list shows, even one that changed sign on an untimed birth day (19 May 1976)', async () => {
    const data = await run('get_natal_chart', { birthDate: '1976-05-19', zone: 'UTC' });
    const retrograde = data.planets.filter((row: { retrograde: boolean }) => row.retrograde);
    expect(retrograde.map((row: { body: string }) => row.body)).toEqual(['Mercury', 'Uranus', 'Neptune', 'Pluto']);
    // Mercury changed sign that day, so the element and modality counts leave it out, but it is still retrograde.
    expect(data.planets.find((row: { body: string }) => row.body === 'Mercury')).toMatchObject({ sign: null, retrograde: true });
    expect(data.unknown).toContain('The element and modality counts leave out Mercury, which changed sign that day.');
    const lines: string[] = data.balance.lines;
    expect(lines).toContain('4 planets were retrograde when you were born, a chart that does much of its work on the second pass.');
    expect(lines.filter((line) => line.includes('were retrograde'))).toHaveLength(1);
    // In chartWeather's place for it: after the element and modality lines, before the stellium.
    expect(lines.findIndex((line) => line.includes('were retrograde'))).toBeLessThan(lines.findIndex((line) => line.includes('a stellium')));
    // 25 November 1975 (Mars changed sign while retrograde): the line stays, with all three.
    const mars = await run('get_natal_chart', { birthDate: '1975-11-25', zone: 'UTC' });
    expect(mars.planets.filter((row: { retrograde: boolean }) => row.retrograde)).toHaveLength(3);
    expect(mars.balance.lines).toContain('3 planets were retrograde when you were born, a chart that does much of its work on the second pass.');
  });

  it('never says an element is empty when a planet the counts leave out could have been in it', async () => {
    const unsettledIn = (data: any, sign: string) => data.planets.filter((row: { sign: string | null; possibleSigns: string[] }) => !row.sign && row.possibleSigns.includes(sign)).map((row: { body: string }) => row.body);
    const NO_EARTH = 'There is no planet in earth. The practical layer has to be built by hand.';
    // 6 March 1975: the Moon was in Sagittarius or Capricorn. 25 January 1976: Mercury was in Aquarius or Capricorn.
    const march = await run('get_natal_chart', { birthDate: '1975-03-06', zone: 'UTC' });
    const january = await run('get_natal_chart', { birthDate: '1976-01-25', zone: 'UTC' });
    for (const [data, body] of [[march, 'Moon'], [january, 'Mercury']]) {
      expect(unsettledIn(data, 'capricorn'), data.birthDate).toEqual([body]);
      // The count of the planets the day settles still has none in earth; only the line saying earth is empty goes.
      expect(data.balance.elements.earth, data.birthDate).toBe(0);
      expect(data.balance.lines.join(' '), data.birthDate).not.toContain('There is no planet in earth');
    }
    // The other lines stay whole and in order.
    expect(march.balance.lines).toEqual([
      'Water carries 4 of the 9 planets whose signs the birth day settles. The chart reads the room before the memo: feeling is the first sense.',
      '3 planets were retrograde when you were born, a chart that does much of its work on the second pass.',
    ]);
    // 25 November 1975: Mercury (Scorpio or Sagittarius) and Mars (Cancer or Gemini) could not have been in earth.
    const kept = await run('get_natal_chart', { birthDate: '1975-11-25', zone: 'UTC' });
    expect(kept.planets.filter((row: { sign: string | null }) => !row.sign).map((row: { body: string; possibleSigns: string[] }) => [row.body, row.possibleSigns]))
      .toEqual([['Mercury', ['scorpio', 'sagittarius']], ['Mars', ['cancer', 'gemini']]]);
    expect(kept.balance.lines).toContain(NO_EARTH);
    // Without a zone the date runs from UTC+14 to UTC-12, long enough for the Moon to reach Virgo, so earth may not be empty.
    const anyZone = await run('get_natal_chart', { birthDate: '1975-11-25' });
    expect(unsettledIn(anyZone, 'virgo')).toEqual(['Moon']);
    expect(anyZone.balance.lines).not.toContain(NO_EARTH);
  });

  it('never shows 30 degrees of a sign, and names a new Moon in words (Auckland, 11 August 2026)', async () => {
    const data = await run('get_occasion_sky', { occasion: 'gathering', date: '2026-08-11', time: '19:00', zone: 'Pacific/Auckland' });
    const mars = data.sky.bodies.find((row: { body: string }) => row.body === 'Mars');
    expect(mars).toMatchObject({ sign: 'gemini', degree: 29.9 });
    for (const row of data.sky.bodies) expect(row.degree).toBeLessThan(30);
    const newMoon = await run('get_occasion_sky', { occasion: 'wedding', date: '2027-01-07' });
    expect(newMoon.rating.reasons.join(' ')).not.toMatch(/\((?:0|100)% full\)/u);
  });
});

describe('horoscopes read day after day', () => {
  // The committed window moves on with every Daily Sky edition, so these read it on its own centre date, as
  // tools.test.ts and under-18-love.test.ts do: a fixed date would leave the window behind within days.
  const window = committedWindow as HoroscopeWindow;
  const centre = window.generatedFor;
  const read = (tool: string, args: unknown) => run(tool, args, new Date(`${centre}T12:00:00.000Z`));
  const dates = window.editions.map((edition) => edition.anchorDate);
  const loveOf = (source: HoroscopeWindow, date: string, sign: string) => source.editions.find((edition) => edition.anchorDate === date)!.signs[sign as 'leo'].love;
  const openingOn = (source: HoroscopeWindow, date: string, sign: string) =>
    distinctDailyReading(source, sign, 'love', date, loveOf(source, date, sign).passages.map((passage) => ({ text: passage.text })))[0].text;
  // A love reading's first paragraph as editions dated before MOON_LED_LINES_FROM have it: on Venus, for weeks at a time.
  const venusOpening = (sign: string) => `Treat reciprocity as an observable practice. For ${sign.charAt(0).toUpperCase()}${sign.slice(1)}, warmth lands best when admiration travels in both directions. Venus brings partners and one-to-one relationships into the relationship foreground.`;
  const LOVE_SECOND = /^Venus is still bringing .+ into the relationship foreground, so carry the last conversation forward rather than starting it over\. For [A-Z][a-z]+, [^.]+\.$/u;
  const loveStays = (sign: string) => new RegExp(`^Venus is still bringing .+ into the relationship foreground while the Moon stays in ${sign}, so carry the last conversation forward rather than starting it over\\. For [A-Z][a-z]+, [^.]+\\.$`, 'u');
  const LOVE_PLAIN = /^Venus holds .+ in the relationship foreground for another day, so build on what is already understood rather than asking for it again\. For [A-Z][a-z]+, [^.]+\.$/u;
  const loveLater = (moonAt: string) => new RegExp(`^The Moon has moved on to ${moonAt} in your [a-z]+ solar house, but Venus keeps .+ in the relationship foreground for another day, so build on what is already understood rather than asking for it again\\. For [A-Z][a-z]+, [^.]+\\.$`, 'u');

  it('gives each career day its own Moon and never opens two love days of a week alike', async () => {
    for (const sign of SIGNS) {
      const career = await read('get_horoscope_period', { sign, period: 'week', focus: 'career' });
      // The week holds the centre date and at least one of the days either side of it.
      expect(career.focusReadings.length, sign).toBeGreaterThanOrEqual(2);
      const days = career.focusReadings.map((day: { paragraphs: { text: string }[] }) => day.paragraphs.map((paragraph) => paragraph.text).join(' '));
      expect(new Set(days).size, sign).toBe(days.length);
      for (const day of career.focusReadings) {
        if (day.date >= MOON_LED_LINES_FROM) {
          // The published reading opens with the day's Moon, so the answer names it once and adds nothing.
          expect(day.paragraphs[0].text, `${sign} ${day.date}`).toMatch(/\bThe [a-z ]+ [Mm]oon\b/u);
          expect(day.paragraphs.map((paragraph: { text: string }) => paragraph.text).join(' '), `${sign} ${day.date}`).not.toMatch(/The Moon, at \d+°/u);
          continue;
        }
        expect(day.paragraphs.at(-1).text, sign).toMatch(/^The Moon, at \d+° [A-Z][a-z]+ in your [a-z]+ solar house, brings .+ into the day's work\.$/u);
        expect(day.paragraphs.at(-1).text, sign).not.toMatch(/\b(?:intimacy|romance|children)\b/u);
      }
      const love = await read('get_horoscope_period', { sign, period: 'week', focus: 'love' });
      const firsts = love.focusReadings.map((day: { paragraphs: { text: string }[] }) => day.paragraphs[0].text);
      expect(firsts.length, sign).toBeGreaterThanOrEqual(2);
      expect(new Set(firsts).size, sign).toBe(firsts.length);
    }
  }, 60_000);

  it('gives each day of the window its own love opening through get_horoscope, day by day', async () => {
    for (const sign of SIGNS) {
      const firsts: string[] = [];
      for (const date of dates) {
        const data = await read('get_horoscope', { sign, focus: 'love', date });
        expect(data.status, `${sign} ${date}`).toBe('available');
        firsts.push(data.reading.paragraphs[0].text);
      }
      expect(new Set(firsts).size, sign).toBe(dates.length);
      expect(firsts, sign).toEqual(dates.map((date) => openingOn(window, date, sign)));
    }
  }, 60_000);

  /** The day's Moon as an opening names it, "16° Scorpio", from the window's own noon receipt. */
  const moonAt = (source: HoroscopeWindow, date: string) => {
    const moon = source.evidence[`fact:${date}:body:moon:1200z`];
    return moon ? `${Math.floor(moon.degree!)}° ${moon.sign!.charAt(0).toUpperCase()}${moon.sign!.slice(1)}` : null;
  };
  const odd = (date: string) => Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000) % 2 === 1;
  /** The form a repeat day opens with, by the rule of horoscope-variety.ts: the day alone decides it. */
  const expectedForm = (source: HoroscopeWindow, date: string) => {
    const today = source.evidence[`fact:${date}:body:moon:1200z`];
    const before = source.evidence[`fact:${addDays(date, -1)}:body:moon:1200z`];
    if (today && (odd(date) || (before && before.sign !== today.sign))) return loveLater(moonAt(source, date)!);
    if (odd(date)) return LOVE_PLAIN;
    return today && before ? loveStays(moonAt(source, date)!.replace(/^\d+° /u, '')) : LOVE_SECOND;
  };
  it('adds the day\'s Moon to a career reading that does not speak of it, and to no other', () => {
    const moon = `fact:${centre}:body:moon:1200z`;
    const withRefs = (evidenceRefs: string[]): HoroscopeWindow => ({
      ...window,
      editions: window.editions.map((edition) => (edition.anchorDate === centre
        ? { ...edition, signs: { ...edition.signs, leo: { ...edition.signs.leo, career: { ...edition.signs.leo.career, passages: [{ text: 'A first paragraph.', evidenceRefs }] } } } }
        : edition)),
    });
    const answer = (refs: string[]) => distinctDailyReading(withRefs(refs), 'leo', 'career', centre, [{ text: 'A first paragraph.' }]).map(({ text }) => text);
    expect(answer([`fact:${centre}:body:mars:1200z`])).toEqual(['A first paragraph.', expect.stringMatching(/^The Moon, at \d+° /u)]);
    expect(answer([moon])).toEqual(['A first paragraph.']);
  });

  /** Every day of the window opening with the same Venus paragraph, as when Venus stays in one sign all three days. */
  const withSameVenus = (source: HoroscopeWindow): HoroscopeWindow => ({
    ...source,
    editions: source.editions.map((edition) => ({
      ...edition,
      signs: Object.fromEntries(Object.entries(edition.signs).map(([sign, readings]) => [sign, {
        ...readings,
        love: { ...readings.love, status: 'publishable', passages: [{ ...readings.love.passages[0], text: venusOpening(sign) }, ...readings.love.passages.slice(1)] },
      }])) as typeof edition.signs,
    })),
  });

  it('opens three days running with the same Venus paragraph three ways, naming only the day\'s own Moon', () => {
    const sameVenus = withSameVenus(window);
    for (const sign of SIGNS) {
      const openings = dates.map((date) => openingOn(sameVenus, date, sign));
      expect(new Set(openings).size, sign).toBe(3);
      expect(openings[0], sign).toBe(venusOpening(sign));
      for (const [index, date] of dates.slice(1).entries()) {
        expect(openings[index + 1], `${sign} ${date}`).toMatch(expectedForm(sameVenus, date));
        // Any Moon an opening names is that day's own, never the day before's or after's.
        const named = /^The Moon has moved on to (\d+° [A-Z][a-z]+) /u.exec(openings[index + 1])?.[1];
        if (named) expect(named, `${sign} ${date}`).toBe(moonAt(window, date));
      }
      expect(openings.join(' '), sign).not.toMatch(DASH);
    }
  });

  it('never opens two days running alike, in one window or asked for as today on consecutive mornings', () => {
    // Tomorrow's window: the committed window moved on a day, its last day's Venus paragraph repeated on a new day whose
    // Moon is a day's motion on, as the next Daily Sky edition would hold it.
    const sameVenus = withSameVenus(window);
    const last = dates[2];
    const lastMoon = window.evidence[`fact:${last}:body:moon:1200z`]!;
    const nextDay = addDays(last, 1);
    const signsList = SIGNS as readonly string[];
    const nextLongitude = (signsList.indexOf(lastMoon.sign!) * 30 + lastMoon.degree! + 13.2) % 360;
    const tomorrowWindow: HoroscopeWindow = {
      ...sameVenus,
      generatedFor: dates[2],
      editions: [...sameVenus.editions.slice(1), { ...sameVenus.editions[2], anchorDate: nextDay }],
      evidence: { ...sameVenus.evidence, [`fact:${nextDay}:body:moon:1200z`]: { ...lastMoon, id: `fact:${nextDay}:body:moon:1200z`, sign: signsList[Math.floor(nextLongitude / 30)] as never, degree: nextLongitude % 30 } },
    };
    for (const sign of SIGNS) {
      const todayNow = openingOn(sameVenus, centre, sign);
      const tomorrowNow = openingOn(sameVenus, last, sign);
      const todayNext = openingOn(tomorrowWindow, last, sign);
      // Consecutive mornings: yesterday's today and today's today differ.
      expect(todayNext, sign).not.toBe(todayNow);
      // A day reads the same in every window that holds the day before it: tomorrow, then today.
      expect(todayNext, sign).toBe(tomorrowNow);
      // And the new window's three days still open three ways.
      expect(new Set(tomorrowWindow.editions.map((edition) => openingOn(tomorrowWindow, edition.anchorDate, sign))).size, sign).toBe(3);
      expect(openingOn(tomorrowWindow, nextDay, sign), sign).toMatch(expectedForm(tomorrowWindow, nextDay));
    }
  });

  it('names each repeat day by its own Moon or the sign it stays in, so no two days of a long run open alike', () => {
    const opening = venusOpening('leo');
    // Twenty days with the Moon moving 13.2° a day from 3.4° Aries: every day of the run repeats the same Venus paragraph.
    const days = Array.from({ length: 20 }, (_, index) => addDays(centre, index));
    const longitude = (index: number) => (3.4 + 13.2 * index) % 360;
    const longRun = {
      ...window,
      editions: days.map((anchorDate) => ({ anchorDate, signs: { leo: { love: { status: 'publishable', passages: [{ text: opening, evidenceRefs: [] }] } } } })),
      evidence: Object.fromEntries(days.map((date, index) => [`fact:${date}:body:moon:1200z`, { sign: SIGNS[Math.floor(longitude(index) / 30)], degree: longitude(index) % 30 }])),
    } as unknown as HoroscopeWindow;
    const openings = days.map((date) => distinctDailyReading(longRun, 'leo', 'love', date, [{ text: opening }])[0].text);
    expect(new Set(openings).size).toBe(days.length);
    expect(openings[0]).toBe(opening);
    for (const [index, date] of days.slice(1).entries()) expect(openings[index + 1], date).toMatch(expectedForm(longRun, date));
    // Odd days lead with their own Moon and its solar house from Leo.
    const firstOdd = days.findIndex((date, index) => index > 0 && odd(date));
    expect(openings[firstOdd]).toMatch(new RegExp(`^The Moon has moved on to ${moonAt(longRun, days[firstOdd])} in your [a-z]+ solar house, but Venus keeps `, 'u'));
  });

  it('states the Sun-sign and the personal week confidence apart, each with what it means', async () => {
    const day = await read('get_horoscope', { sign: 'leo', period: 'day', focus: 'general', zone: 'Asia/Bangkok' });
    expect(day.disclosure).toBe(`${HOROSCOPE_DISCLOSURE} Reading confidence 40%: this reading uses the Sun sign alone, and the number says ${CONFIDENCE_MEANING}.`);
    const week = await read('get_horoscope', { sign: 'leo', period: 'week', birthDate: '1992-07-15', birthTime: '14:30', birthZone: 'Europe/London' });
    expect(week.personal.note).toMatch(/With the birth time, the Moon's contacts are included\. Reading confidence 55% for this personal week, read from the birth date and time\.$/u);
    expect(week.personal.note).not.toMatch(/\babove\b/u);
  });

  it('never doubles a softened word in a reading for someone under 18', async () => {
    for (const sign of SIGNS) {
      for (const args of [{ period: 'day', focus: 'general' }, { period: 'day', focus: 'career' }, { period: 'day', focus: 'love' }, { period: 'week' }]) {
        const data = await read('get_horoscope', { sign, ...args, birthDate: '2010-05-10' });
        expect(data.reading, `${sign} ${JSON.stringify(args)}`).toBeDefined();
        expect(JSON.stringify(data.reading ?? {}), `${sign} ${JSON.stringify(args)}`).not.toMatch(DOUBLED);
        expect(JSON.stringify(data.reading ?? {}), `${sign} ${JSON.stringify(args)}`).not.toMatch(/\b(?:romance|romantic|attraction|intimacy)\b/iu);
      }
    }
  }, 60_000);
});

describe('personal readings state confidence once and keep minors out of adult themes', () => {
  it('get_personal_day: lines without the label, one sentence saying what it means', async () => {
    const data = await run('get_personal_day', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, currentZone: 'Europe/London', date: '2026-12-05' });
    for (const contact of data.contacts) {
      expect(contact.line).not.toMatch(/Reading confidence/u);
      expect(contact.confidenceLabel).toMatch(/^Reading confidence \d+%$/u);
    }
    expect(data.limits.filter((line: string) => line.includes(CONFIDENCE_MEANING))).toHaveLength(1);
  }, 30_000);

  it('get_retrograde_for_me: no partnership, relationship or children wording under 18', async () => {
    const data = await run('get_retrograde_for_me', { birthDate: '2010-05-10', time: '09:00', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, planets: ['Mercury', 'Venus', 'Mars'] });
    expect(data.limits).toContain(MINOR_NOTE);
    expect(JSON.stringify({ periods: data.periods, summary: data.summary })).not.toMatch(/\b(?:partnership|relationships|children|romance|romantic|attraction|intimacy)\b/iu);
  }, 30_000);

  it('get_personal_transits: one confidence sentence, an eclipse said plainly, dates in words', async () => {
    const window = await run('get_personal_transits', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, from: '2026-12-01', to: '2027-02-28' });
    expect(window.contacts.filter((contact: { line: string }) => /Reading confidence/u.test(contact.line))).toEqual([]);
    expect(window.limits.filter((line: string) => line.startsWith('Reading confidence'))).toHaveLength(1);
    const year = await run('get_personal_transits', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, mode: 'year-ahead' });
    const lines = year.highlights.map((highlight: { line: string }) => highlight.line);
    expect(lines.join(' ')).not.toMatch(/Reading confidence|whatever house your|\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}, \d{4}\b/u);
    expect(lines).toContain('The annular solar eclipse of 6 February 2027 (17.6° Aquarius) falls on your natal Saturn. Astrology reads an eclipse there as speeding up what Saturn stands for in your chart: your sense of duty.');
    expect(year.limits).toContain(`Reading confidence 70%, and Reading confidence 75% for the closest contacts: ${CONFIDENCE_MEANING}.`);
  }, 60_000);

  it('get_vedic_signs: a lagna in the Moon\'s or the Sun\'s sign says so once, nakshatra lines read as sentences, one confidence', async () => {
    const birth = { birthDate: '1992-07-15', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 };
    const data = await run('get_vedic_signs', { ...birth, time: '14:30' });
    expect(data.summary).toBe([data.moon.line, data.moonNakshatra.line, data.sun.line, data.rising.line, `Reading confidence 70%: ${CONFIDENCE_MEANING}.`].join(' '));
    expect(data.moonNakshatra.line).toContain('the twenty-first nakshatra, ruled by the Sun, with the Vishvadevas, the universal gods, as its deity');
    // The hour the sidereal rising sign is the Moon's own (Makara): its line names the Moon's sign instead of repeating it.
    let same: any = null;
    for (let hour = 0; hour < 24 && !same; hour += 1) {
      const reading = await run('get_vedic_signs', { ...birth, time: `${String(hour).padStart(2, '0')}:30` });
      if (reading.rising?.sign === reading.moon?.sign && !reading.rising.cusp) same = reading;
    }
    expect(same).not.toBeNull();
    expect(same.rising.line).toBe(`Your lagna (rising sign) is also ${same.rising.rashi}, Capricorn, the same sign as your Moon. The lagna is the body and the path through life, and it sets the first house.`);
    expect(same.summary.split('ruled by Saturn: patient and ambitious').length).toBe(2);
    // The hour the lagna is the Sun's sign (Mithuna) and not the Moon's: said once, the same way.
    let sunSign: any = null;
    for (let hour = 0; hour < 24 && !sunSign; hour += 1) {
      const reading = await run('get_vedic_signs', { ...birth, time: `${String(hour).padStart(2, '0')}:30` });
      if (reading.rising?.sign === reading.sun?.sign && reading.rising.sign !== reading.moon?.sign && !reading.rising.cusp) sunSign = reading;
    }
    expect(sunSign).not.toBeNull();
    expect(sunSign.rising.line).toBe(`Your lagna (rising sign) is also ${sunSign.rising.rashi}, Gemini, the same sign as your Sun. The lagna is the body and the path through life, and it sets the first house.`);
    expect(sunSign.summary.split('ruled by Mercury: curious and talkative').length).toBe(2);
  }, 60_000);
});

describe('Wave 2: come-back hooks, the remaining edge cases and warmer readings', () => {
  const window = committedWindow as HoroscopeWindow;
  const centre = window.generatedFor;
  const atCentre = new Date(`${centre}T12:00:00.000Z`);
  const dates = window.editions.map((edition) => edition.anchorDate);
  const ROMANCE = /\b(?:love|loving|lover|romance|romantic|attraction|intimacy|sexual|chemistry|dating|flirt\w*)\b/iu;
  const LEAK = /\b(?:get|find|explain|check|search|open|draw)_[a-z_]+\b/u;
  const BANNED = /\b(?:delve|unlock|embark|tapestry|vibrant|elevate|empower|harness)\b|in today's world/iu;
  const SPORTS = /^Zodiacs does not pick bets, sports results or lottery numbers/u;
  const cap = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;
  /** No dashes, no tool names or directives, no banned words, anywhere in an answer. */
  const clean = (value: unknown, label: string) => {
    const text = JSON.stringify(value);
    expect(text, label).not.toMatch(DASH);
    expect(text, label).not.toMatch(LEAK);
    expect(text, label).not.toMatch(BANNED);
  };

  it('ends a day\'s horoscope on the next day\'s Moon from the window\'s own receipts, softened under 18', async () => {
    // After the look at the next day come the 48-hour sky alert and one next step (./answer-delight.ts), on the same clock.
    const context = { offers: { horoscope: true, birthTools: true, yearScore: true, goodDays: true, placeLookup: true, skyEvents: false }, now: atCentre, origin: 'https://zodiacs.org', startOfDay: async (day: string) => new Date(`${day}T00:00:00.000Z`) };
    const extras = (data: any, minor: boolean, said: string) => horoscopeExtras({ window, answer: data, said: [said], minor, birthDateGiven: minor }, context);
    for (const sign of SIGNS) {
      for (const date of dates) {
        const data = await run('get_horoscope', { sign, date }, atCentre);
        expect(data.status, `${sign} ${date}`).toBe('available');
        const preview = nextDayPreview(window, sign, 'general', date, centre)!;
        // The message ends on the next day's Moon; the sky alert and the next step have their own fields (0.7.2).
        expect(data.message, `${sign} ${date}`).toBe(preview);
        const added = await extras(data, false, preview);
        expect({ skyAlert: data.skyAlert, nextStep: data.nextStep }, `${sign} ${date}`).toEqual({ skyAlert: added.skyAlert, nextStep: added.nextStep });
        const next = window.evidence[`fact:${addDays(date, 1)}:body:moon:1200z`];
        // The next day's own edition decides it: a Moon receipt that another reading cites is not a published reading.
        if (dates.includes(addDays(date, 1))) {
          expect(next, `${sign} ${date}`).toBeDefined();
          // The Moon it names is the next edition's own noon Moon, in that day's words: tomorrow, or the day by name.
          expect(data.message, `${sign} ${date}`).toMatch(new RegExp(`^(?:By tomorrow|Tomorrow|By ${dayLabel(addDays(date, 1))}|On ${dayLabel(addDays(date, 1))}) the Moon (?:is still in|has moved into|is in) ${cap(next!.sign!)}, `, 'u'));
          if (date === centre) expect(data.message, sign).toMatch(/^(?:By tomorrow|Tomorrow) /u);
        } else {
          expect(preview, `${sign} ${date}`).toBe(`The reading for ${dayLabel(addDays(date, 1))} isn't published yet: each day's reading appears the day before, so check back for it.`);
        }
        clean(data, `${sign} ${date}`);
        const minor = await run('get_horoscope', { sign, date, birthDate: '2010-05-10' }, atCentre);
        expect(minor.message, `${sign} ${date} under 18`).toBe(softenMinorServer(softenHealth(preview)));
        const minorAdded = await extras(minor, true, softenMinorServer(softenHealth(preview)));
        expect({ skyAlert: minor.skyAlert, nextStep: minor.nextStep }, `${sign} ${date} under 18`).toEqual({ skyAlert: minorAdded.skyAlert, nextStep: minorAdded.nextStep });
        expect([minor.message, minor.skyAlert ?? '', minor.nextStep ?? ''].join(' '), `${sign} ${date} under 18`).not.toMatch(ROMANCE);
      }
    }
    // A week has no next day to look at: only the personal week a birth date gives, as its next step.
    const week = await run('get_horoscope', { sign: 'leo', period: 'week' }, atCentre);
    expect(week.message).toBeUndefined();
    expect(week.nextStep).toBe('A birth date turns this into a personal forecast for your week.');
  }, 120_000);

  it('says whether tomorrow\'s Moon has changed sign, in work\'s words for a career reading, and invents none', () => {
    const synthetic = (today: object, tomorrow?: object, published: string[] = ['2027-01-10', '2027-01-11']) => ({
      ...window,
      editions: published.map((anchorDate) => ({ anchorDate })),
      evidence: { 'fact:2027-01-10:body:moon:1200z': today, ...(tomorrow ? { 'fact:2027-01-11:body:moon:1200z': tomorrow } : {}) },
    }) as unknown as HoroscopeWindow;
    const still = synthetic({ sign: 'scorpio', degree: 3.2 }, { sign: 'scorpio', degree: 16.4 });
    const moved = synthetic({ sign: 'scorpio', degree: 25.1 }, { sign: 'sagittarius', degree: 8.3 });
    expect(nextDayPreview(still, 'leo', 'general', '2027-01-10', '2027-01-10')).toBe('Tomorrow the Moon is still in Scorpio, moving on through your fourth solar house and keeping home, family, and your private life in view.');
    expect(nextDayPreview(moved, 'leo', 'general', '2027-01-10', '2027-01-10')).toBe('By tomorrow the Moon has moved into Sagittarius, your fifth solar house, turning attention to creativity, romance, children, and enjoyment.');
    expect(nextDayPreview(moved, 'leo', 'career', '2027-01-10', '2027-01-10')).toBe('By tomorrow the Moon has moved into Sagittarius, your fifth solar house, turning attention to creativity, play, and enjoyment.');
    expect(softenMinorServer(nextDayPreview(moved, 'leo', 'general', '2027-01-10', '2027-01-10')!)).toBe('By tomorrow the Moon has moved into Sagittarius, your fifth solar house, turning attention to creativity, play, and what you enjoy for its own sake.');
    // A reading for another day names the next day; the sixth house reads as upkeep, never health.
    expect(nextDayPreview(moved, 'cancer', 'general', '2027-01-10', '2027-01-09')).toBe('By Monday 11 January the Moon has moved into Sagittarius, your sixth solar house, turning attention to daily work, upkeep, and responsibilities.');
    // A next day whose edition is not in the window is not published yet, even when another reading cites its Moon.
    const notYet = "The reading for Monday 11 January isn't published yet: each day's reading appears the day before, so check back for it.";
    expect(nextDayPreview(synthetic({ sign: 'scorpio', degree: 3.2 }, undefined, ['2027-01-10']), 'leo', 'general', '2027-01-10', '2027-01-10')).toBe(notYet);
    expect(nextDayPreview(synthetic({ sign: 'scorpio', degree: 25.1 }, { sign: 'sagittarius', degree: 8.3 }, ['2027-01-10']), 'leo', 'general', '2027-01-10', '2027-01-10')).toBe(notYet);
    // A published next day without its Moon receipt says nothing rather than invent one.
    expect(nextDayPreview(synthetic({ sign: 'scorpio', degree: 3.2 }), 'leo', 'general', '2027-01-10', '2027-01-10')).toBeNull();
    // With no receipt for the day itself, it does not say the Moon has moved or stayed.
    const noToday = { ...window, editions: [{ anchorDate: '2027-01-10' }, { anchorDate: '2027-01-11' }], evidence: { 'fact:2027-01-11:body:moon:1200z': { sign: 'sagittarius', degree: 8.3 } } } as unknown as HoroscopeWindow;
    expect(nextDayPreview(noToday, 'leo', 'general', '2027-01-10', '2027-01-10')).toBe('Tomorrow the Moon is in Sagittarius, your fifth solar house, turning attention to creativity, romance, children, and enjoyment.');
  });

  it('welcomes a horoscope asked with no sign, offering only what it can give', async () => {
    expect((await run('get_horoscope', {}, atCentre)).message).toBe("Pick your Sun sign to read today's general, love, or career horoscope, or share your birth date for a personal weekly forecast.");
    expect((await run('get_horoscope', { period: 'week' }, atCentre)).message).toBe("Pick your Sun sign to read this week's horoscope, or share your birth date for a personal weekly forecast.");
    expect((await run('get_horoscope', { date: dates[2] }, atCentre)).message).toBe(`Pick your Sun sign to read the general, love, or career horoscope for ${dayLabel(dates[2])}, or share your birth date for a personal weekly forecast.`);
    // A week asked for by date may not be this week, so it is a weekly horoscope.
    expect((await run('get_horoscope', { period: 'week', date: addDays(dates[2], 14) }, atCentre)).message).toBe('Pick your Sun sign to read a weekly horoscope, or share your birth date for a personal weekly forecast.');
    // Under 18 no love reading is offered, and the personal week the birth date gives is already there.
    const minor = await run('get_horoscope', { birthDate: '2010-05-10' }, atCentre);
    expect(minor.message).toBe("Pick your Sun sign to read today's general or career horoscope. Your personal week, read from your birth date, is here already.");
    expect(minor.personal).toBeDefined();
    // A love reading asked for under 18, before any reading is shown, is answered once, in the welcome itself.
    for (const period of ['day', 'week'] as const) {
      const love = await run('get_horoscope', { birthDate: '2010-05-10', focus: 'love', period }, atCentre);
      expect(love.status, period).toBe('choose-sign');
      expect(love.message, period).toBe('Love readings are for adults (18 and over), so once you pick your Sun sign you will get the general reading instead. Your personal week, read from your birth date, is here already.');
      expect(love.message, period).not.toContain('this is the general reading');
      clean(love.message, period);
    }
    // Once a sign is chosen the general reading is shown, and the note says so.
    expect((await run('get_horoscope', { sign: 'leo', birthDate: '2010-05-10', focus: 'love' }, atCentre)).message).toMatch(/^Zodiacs does not give love or romance readings for anyone under 18, so this is the general reading instead\. /u);
    // Without the birth-date tools there is no personal week to offer.
    const plain = await executeAiTool('get_horoscope', {}, { horoscopeWindow: async () => window, now: () => atCentre });
    expect(plain.ok && (plain.data as { message?: string }).message).toBe("Pick your Sun sign to read today's general, love, or career horoscope.");
  });

  it('lists the readings that can be opened when one cannot, and keeps the approved note on how a reading is calculated', async () => {
    const later = addDays(dates[2], 5);
    const day = await run('get_horoscope', { sign: 'leo', date: later }, atCentre);
    expect(day.status).toBe('unavailable');
    expect(day.message).toBe(`The reading for ${dayLabel(later)} isn't published yet. Each day's reading appears the day before. You can open Leo's reading for ${dayLabel(dates[0])}, ${dayLabel(dates[1])} or ${dayLabel(dates[2])} right now.`);
    const week = await run('get_horoscope', { sign: 'leo', period: 'week', date: addDays(dates[2], 30) }, atCentre);
    expect(week.status).toBe('unavailable');
    expect(week.message).toMatch(/ You can open Leo's weekly reading for the week of \d{1,2} [A-Z][a-z]+ to \d{1,2} [A-Z][a-z]+(?: or the week of \d{1,2} [A-Z][a-z]+ to \d{1,2} [A-Z][a-z]+)? right now\.$/u);
    clean([day, week], 'unavailable');
    const context: AiCallContext = {};
    const result = await executeAiTool('get_horoscope', { sign: 'leo' }, { ...deps, now: () => atCentre }, context);
    if (!result.ok) throw new Error(result.error.message);
    // The approved disclaimer, word for word, in the answer and in the panel: get_horoscope takes no birthplace, so
    // its solar houses are never a birth chart's.
    const approved = 'These are sky positions we calculate. What they mean is astrological interpretation. Solar houses count signs from your Sun sign; they are not the houses of a personal birth chart.';
    expect((result.data as { why: { note: string } }).why.note).toBe(approved);
    expect(context.horoscopePanel!.note).toBe(approved);
  });

  it('ends this month\'s horoscope on when the next one arrives, and reads the yearly readings as whole sentences', async () => {
    const month = await run('get_horoscope_period', { sign: 'leo', period: 'month', zone: 'Asia/Bangkok' }, atCentre);
    expect(month.status).toBe('available');
    expect(month.message).toBe("Next month's horoscope arrives on the 1st.");
    // Without a zone the UTC note stays, after the hook.
    expect((await run('get_horoscope_period', { sign: 'leo', period: 'month' }, atCentre)).message).toBe("Next month's horoscope arrives on the 1st. Dates assume UTC because no time zone was given.");
    // A month already past says nothing of the next one.
    expect((await run('get_horoscope_period', { sign: 'leo', period: 'month', date: '2026-09-15', zone: 'Asia/Bangkok' }, atCentre)).message ?? '').not.toContain('Next month');
    const program = committedProgram as unknown as HoroscopeProgram;
    const words = (text: string) => text.toLowerCase().replace(/[.,;:]/gu, '').split(/\s+/u);
    for (const sign of SIGNS) {
      for (const year of ['2026', '2027']) {
        const data = await run('get_horoscope_period', { sign, period: 'year', date: `${year}-06-01`, zone: 'Asia/Bangkok' }, atCentre);
        const texts: string[] = data.reading.paragraphs.map((paragraph: { text: string }) => paragraph.text);
        const joined = texts.join(' ');
        expect(joined, `${sign} ${year}`).not.toMatch(/, (?:for [a-z][a-z ,]*?, start with what can be observed|measure the capacity, ownership|while handling [a-z][a-z ,]*?, protect the private base|treat [a-z][a-z ,]*? as personal practice)/u);
        expect(joined, `${sign} ${year}`).not.toContain('promise to the week');
        expect(joined, `${sign} ${year}`).toMatch(/\. For [a-z][a-z ,]*?, start with what can be observed: /u);
        expect(joined, `${sign} ${year}`).toMatch(/\. Measure the capacity, ownership, deadline, and finished handoff attached to /u);
        expect(joined, `${sign} ${year}`).toMatch(/\. While handling [a-z][a-z ,]*?, protect the private base /u);
        expect(joined, `${sign} ${year}`).toMatch(/\. Treat [a-z][a-z ,]*? as personal practice by choosing one behavior/u);
        // Every word is the program's own, in the same order, apart from the year in place of the week.
        const published = program.signs.find((entry) => entry.sign === sign)!.readings[`yearly-${year}` as 'yearly-2026'].passages;
        expect(texts.map(words), `${sign} ${year}`).toEqual(published.map((passage) => words(passage.text.replaceAll('promise to the week', 'promise to the year'))));
        expect(data.reading.paragraphs.map((paragraph: { heading?: string }) => paragraph.heading), `${sign} ${year}`).toEqual(published.map((passage) => passage.heading));
        clean(data.reading, `${sign} ${year}`);
      }
    }
    expect(yearlyGrammar('A clause, and another, for friends.')).toBe('A clause, and another, for friends.');
  }, 120_000);

  it('refuses a sign question joined to a real match, and still answers a sign contest', async () => {
    // A real match, event or bet: a particular fixture, a named competition, a match on a named day, or a person's sign
    // beside a win, whatever trait words the question uses.
    for (const topic of [
      'what sign is Messi, will Argentina win the football match', 'what sign is Messi? will Argentina win?', "what's Messi's sign? will Argentina win?",
      'which sign is luckiest, who will win the tennis final', 'what zodiac sign is Serena, who wins the tennis tonight',
      'which sign will win the basketball game tonight between the Celtics and the Heat', 'which sign will win between the Celtics and the Heat',
      'which sign will win the boxing match', 'which sign will beat the other in the boxing match', 'Aries vs Leo, who wins the football match',
      'which sign will win the Super Bowl', 'which sign usually wins the World Cup', 'which zodiac sign is most likely to win WrestleMania',
      'which sign tends to win at Wimbledon', 'which sign wins UFC fights', 'which sign will win the Kentucky Derby',
      'boxing prediction for Saturday', 'which sign will win the match tonight',
    ]) {
      expect(explainPolicyRefusal(topic), topic).toMatch(SPORTS);
    }
    // A sign's traits in play, with no particular match: explained.
    for (const topic of [
      'which zodiac sign is most likely to win at golf', 'what sign tends to win at tennis', 'which sign usually wins at football',
      'which signs are best at winning basketball games', 'which sign is the winner at chess and golf', 'Aries vs Scorpio, who wins a game of tennis',
      'Boxing Day horoscope prediction', 'wrestling with Saturn return', 'which sign wins at tennis', 'which sign will win at golf',
      'which zodiac signs beat Leo at golf', 'which sign wins the game of love', 'what sign is Messi', 'which sign is luckiest',
    ]) {
      expect(explainPolicyRefusal(topic), topic).toBeNull();
    }
    expect((await run('explain_astrology', { topic: 'what sign is Messi, will Argentina win the football match' })).message).toMatch(SPORTS);
    expect(await run('explain_astrology', { topic: 'which sign wins at tennis' })).toMatchObject({ found: true });
  });

  it('leaves out the rising sign in a comparison for someone born at a geographic pole', async () => {
    const data = await run('get_compatibility', {
      a: { name: 'Sam', birthDate: '1990-06-15', time: '12:00', zone: 'UTC', latitude: 90, longitude: 0 },
      b: { birthDate: '1991-03-02', time: '08:00', zone: 'Europe/London', latitude: 51.5, longitude: -0.12 },
    });
    expect(data.a.rising).toBeNull();
    expect(data.b.rising).not.toBeNull();
    expect(data.notes).toContain('Sam was born at a geographic pole, where the horizon gives no rising degree, so the rising sign is left out.');
    // A latitude that rounds to the pole is the pole.
    const south = await run('get_compatibility', { a: { birthDate: '1990-06-15', time: '12:00', zone: 'UTC', latitude: -89.999, longitude: 0 }, b: { birthDate: '1991-03-02' } });
    expect(south.a.rising).toBeNull();
    expect(south.notes[0]).toBe('Person A was born at a geographic pole, where the horizon gives no rising degree, so the rising sign is left out.');
    clean([data, south], 'pole');
  });

  it('reads an occasion under the midnight sun and the polar night, a Pisces Moon, and one date range everywhere', async () => {
    const polar = await run('get_occasion_sky', { occasion: 'gathering', date: '2026-12-20', zone: 'Europe/Oslo', latitude: 69.65, longitude: 18.96 });
    expect(polar.evening.flags).toEqual(['sun-never-rises']);
    expect(polar.card.title).toBe('Tonight’s sky, in the polar night');
    expect(polar.card.closing).toBe('The sky to look up at together. On this date the Sun stays below the horizon all day at this place.');
    expect(polar.evening.planetsAfterDusk.length).toBeGreaterThan(0);
    const summer = await run('get_occasion_sky', { occasion: 'met', date: '2027-06-21', zone: 'Europe/Oslo', latitude: 69.65, longitude: 18.96 });
    expect(summer.evening.flags).toEqual(['sun-never-sets']);
    expect(summer.card.title).toBe('The sky the night you met, under the midnight sun');
    expect(summer.card.closing).toBe('The sky the night it started. On this date the Sun stays above the horizon all night at this place.');
    expect(JSON.stringify(summer.card)).not.toMatch(/\b(?:dusk|sunset)\b/iu);
    const pisces = await run('get_occasion_sky', { occasion: 'wedding', date: '2027-03-07' });
    expect(pisces.rating.reasons).toContain('The Moon is in Pisces: a gentle, dreamy mood.');
    expect(pisces.rating.reasons.join(' ')).not.toContain('Pisces: a warm, sociable mood');
    expect(pisces.card.title).toBe('The sky on your wedding day');
    for (const args of [{ date: '1750-06-01' }, { date: '2300-01-01' }, { date: '2027-02-30' }, { searchFrom: '1799-12-01', searchTo: '1800-01-15' }, { searchFrom: '2199-12-01', searchTo: '2200-01-15' }]) {
      expect(await executeAiTool('get_occasion_sky', { occasion: 'wedding', ...args }, deps), JSON.stringify(args))
        .toMatchObject({ ok: false, error: { code: 'invalid-request', message: 'Dates must be real dates from 1800 to 2199, such as 2027-09-18.' } });
    }
    clean([polar, summer, pisces], 'occasions');
  }, 60_000);

  it('refuses an event window over 92 days as a request to correct', async () => {
    expect(await executeAiTool('get_upcoming_events', { from: '2027-01-01T00:00:00Z', to: '2027-06-01T00:00:00Z' }, deps))
      .toMatchObject({ ok: false, error: { code: 'invalid-request', message: 'An event window is at most 92 days long.' } });
    expect((await executeAiTool('get_upcoming_events', { from: '2027-01-01T00:00:00Z', to: '2027-03-01T00:00:00Z' }, deps)).ok).toBe(true);
  });

  it('says only that nothing is compared on a Sun cusp day, and names occupations plainly', async () => {
    const cusp = await run('find_chart_twins', { birthDate: '1990-03-20' });
    expect(cusp.you).toEqual({ sun: null, moon: null });
    expect(cusp.notes).toEqual([TWINS_NOTES.limit, TWINS_NOTES.noSun]);
    expect((await run('find_chart_twins', { birthDate: '1990-07-15' })).notes).toContain(TWINS_NOTES.noMoon);
    expect(plainDescription('Association football player · Argentina · 1960\u20132020')).toBe('Footballer · Argentina · 1960 to 2020');
    expect(plainDescription('Aircraft pilot · United States · 1897\u20131939')).toBe('Aviator · United States · 1897 to 1939');
    expect(plainDescription('Film actor and film director · United Kingdom · 1889\u20131977')).toBe('Film actor and director · United Kingdom · 1889 to 1977');
    expect(plainDescription('Politician and political activist · South Africa · 1918\u20132013')).toBe('Politician and activist · South Africa · 1918 to 2013');
    expect(plainDescription('Mathematician · United Kingdom · 1815\u20141852')).toBe('Mathematician · United Kingdom · 1815 to 1852');
    // Every one of the directory's people, as the answers give them: no dash, the years joined by "to".
    expect(peopleIndex.people).toHaveLength(104);
    for (const person of peopleIndex.people) {
      const plain = plainDescription(person.shortDescription);
      expect(plain, person.name).not.toMatch(/^(?:Association football player|Aircraft pilot|Politician and political activist|Film actor and film )/u);
      expect(plain, person.name).not.toMatch(DASH);
      expect(plain, person.name).toMatch(/ · \d{4} to \d{4}$/u);
    }
    const famous = await run('get_famous_chart', { name: 'Diego Maradona' });
    expect(famous.person.shortDescription).toMatch(/^Footballer · Argentina · \d{4} to \d{4}$/u);
    expect((await run('get_famous_chart', { name: 'Ada Lovelace' })).person.shortDescription).toBe('Mathematician · United Kingdom · 1815 to 1852');
    const twins = await run('find_chart_twins', { birthDate: '1990-07-15' });
    expect(twins.twins.length).toBeGreaterThan(0);
    for (const twin of twins.twins) expect(twin.shortDescription, twin.name).not.toMatch(DASH);
  });

  it('gives a warm contrast of the two possible signs on an untimed Sun or Moon cusp day', async () => {
    const moon = await run('get_natal_chart', { birthDate: '2001-01-29', zone: 'UTC' });
    const line = moon.unknown.indexOf('The Moon changed sign that day: it was in Pisces or Aries, depending on the birth time.');
    expect(moon.unknown[line + 1]).toBe('A Pisces Moon would pick up the mood of a room before anyone speaks, while an Aries Moon would turn feelings straight into action.');
    const sun = await run('get_natal_chart', { birthDate: '1990-03-20', zone: 'UTC' });
    expect(sun.sun.possibleSigns).toEqual(['pisces', 'aries']);
    expect(sun.unknown).toContain('With the Sun in Pisces you would imagine your way into other lives; with the Sun in Aries you would start things and lead from the front.');
    // A Moon that starts the day in Aries or Aquarius takes "An".
    for (const [birthDate, first, second, lead] of [['2001-01-04', 'Aries', 'Taurus', 'An Aries Moon would turn feelings straight into action, while a Taurus Moon'], ['2001-01-26', 'Aquarius', 'Pisces', 'An Aquarius Moon would watch feelings from a little distance before joining them, while a Pisces Moon']]) {
      const chart = await run('get_natal_chart', { birthDate, zone: 'UTC' });
      const at = chart.unknown.indexOf(`The Moon changed sign that day: it was in ${first} or ${second}, depending on the birth time.`);
      expect(at, birthDate).toBeGreaterThanOrEqual(0);
      expect(chart.unknown[at + 1], birthDate).toMatch(new RegExp(`^${lead} `, 'u'));
      expect(chart.unknown.join(' '), birthDate).not.toMatch(/\b[Aa] (?:Aries|Aquarius)\b/u);
    }
    // Every pair of neighbouring signs, either way round, takes the article its first letter asks for.
    const NAMES = SIGNS.map(cap);
    for (const [index, sign] of SIGNS.entries()) {
      const next = SIGNS[(index + 1) % 12];
      for (const body of ['Moon', 'Sun'] as const) {
        const line = cuspContrast(body, [sign, next])!;
        expect(line, `${body} ${sign}`).not.toMatch(/\b[Aa] (?:Aries|Aquarius)\b|\b[Aa]n (?!Aries|Aquarius)[A-Z]/u);
        if (body === 'Moon') expect(line, sign).toMatch(new RegExp(`^${/^[AEIOU]/u.test(NAMES[index]) ? 'An' : 'A'} ${NAMES[index]} Moon would `, 'u'));
      }
    }
    // A birth time settles both, so there is nothing to contrast.
    const timed = await run('get_natal_chart', { birthDate: '2001-01-29', time: '12:00', zone: 'UTC' });
    expect(timed.unknown.join(' ')).not.toMatch(/ Moon would |With the Sun in /u);
    // Under 18 the contrast is the same plain one, with nothing of romance in it.
    const teen = await run('get_natal_chart', { birthDate: '2010-03-20', zone: 'UTC' }, atCentre);
    expect(teen.unknown).toContain('With the Sun in Pisces you would imagine your way into other lives; with the Sun in Aries you would start things and lead from the front.');
    expect(teen.unknown).toContain(MINOR_NOTE);
    expect(teen.unknown.filter((line: string) => line !== MINOR_NOTE).join(' ')).not.toMatch(ROMANCE);
    clean([moon.unknown, sun.unknown], 'natal');
  });

  it('lists two or more strong astrocartography lines as a sentence, with what the first two are read as', async () => {
    const data = await run('get_astrocartography', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, cities: ['Sydney', 'Anchorage', 'Mumbai'] });
    const summary = (name: string) => data.cities.find((city: { name: string }) => city.name === name).summary;
    expect(summary('Sydney')).toBe('Sydney is within 300 km of your Uranus Midheaven line and Neptune Midheaven line. Your Uranus Midheaven line is traditionally a place for sudden turns in career, good for technology, innovation and working for yourself. Your Neptune Midheaven line is traditionally good for creative, healing or spiritual work, less so for a clear, steady career path; read the small print here.');
    expect(summary('Anchorage')).toMatch(/^Anchorage is within 300 km of your Jupiter IC line, Venus Ascendant line, and Sun Ascendant line\. Your Jupiter IC line is traditionally [^.]+\. Your Venus Ascendant line is traditionally [^.]+\.$/u);
    // One line keeps its own sentence.
    expect(summary('Mumbai')).toBe('Mumbai is within 300 km of your Neptune Ascendant line. Traditionally a dreamy, inspiring place for art, music and spiritual life; boundaries can blur here.');
    clean(data.cities, 'astrocartography');
  }, 60_000);

  it('says a retrograde\'s ask once across its houses and names the Midheaven plainly once, for every reader', async () => {
    const data = await run('get_retrograde_for_me', { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278 });
    for (const period of data.periods) {
      if (period.houses.length < 2) continue;
      const ask = /There it traditionally asks you to ([^.]+)\./u.exec(period.houses[0].line)![1];
      expect(period.houses[1].line, period.planet).toMatch(new RegExp(` There it traditionally asks the same as in ${cap(period.houses[0].sign)}\\.$`, 'u'));
      expect(period.reading.split(ask).length, period.planet).toBe(2);
      expect(period.reading, period.planet).toContain(`In both houses it traditionally asks you to ${ask}.`);
    }
    const ask = ' There it traditionally asks you to rework plans rather than push them, and to pace your effort.';
    const houses = [
      { house: 10, sign: 'leo', theme: 'career', line: `In Leo it falls in your tenth house, which covers career, reputation, and the public record.${ask}` },
      { house: 11, sign: 'virgo', theme: 'friends', line: `In Virgo it falls in your eleventh house, which covers friends, groups, allies, and the future you point at.${ask}` },
    ];
    const contact = "The loop passes over your natal Midheaven at 20°10' Leo: traditionally the most felt part of a retrograde.";
    const possible = 'The loop may also pass over your natal Midheaven; a birth time settles it.';
    const input = {
      periods: [{ planet: 'Mars', houses, contacts: [{ point: 'Midheaven', sign: 'leo', position: "20°10' Leo", line: contact }], possibleContacts: [{ point: 'Midheaven', line: possible }], reading: `Mars turns. ${houses.map((house) => house.line).join(' ')} ${contact}\n${possible}` }],
      summary: 'Mars turns.', limits: [],
    } as unknown as Parameters<typeof polishRetrogradeForMe>[0];
    const polished = polishRetrogradeForMe(input);
    const [period] = polished.periods;
    expect(period.houses[0].line).toBe(houses[0].line);
    expect(period.houses[1].line).toBe('In Virgo it falls in your eleventh house, which covers friends, groups, allies, and the future you point at. There it traditionally asks the same as in Leo.');
    // The first Midheaven the answer names is glossed, and no other: not the second in the reading, not the lines.
    expect(period.reading).toBe("Mars turns. In Leo it falls in your tenth house, which covers career, reputation, and the public record. In Virgo it falls in your eleventh house, which covers friends, groups, allies, and the future you point at. In both houses it traditionally asks you to rework plans rather than push them, and to pace your effort. The loop passes over your natal Midheaven (your career and public path) at 20°10' Leo: traditionally the most felt part of a retrograde.\nThe loop may also pass over your natal Midheaven; a birth time settles it.");
    expect(period.contacts[0].line).toBe(contact);
    expect(period.possibleContacts[0].line).toBe(possible);
    expect(polishRetrogradeForMe(polished)).toEqual(polished);
    // Two loops over the Midheaven in one answer: the gloss comes once, in the first reading that names it.
    const venus = { ...input.periods[0], planet: 'Venus' as const, houses: [], reading: `Venus turns. ${contact}` };
    const two = polishRetrogradeForMe({ ...input, periods: [{ ...input.periods[0], contacts: [], possibleContacts: [], reading: 'Mars turns.' }, venus, { ...venus, planet: 'Mercury' as const, reading: `Mercury turns. ${contact}` }] });
    expect(JSON.stringify(two).split('(your career and public path)')).toHaveLength(2);
    expect(two.periods[1].reading).toContain('natal Midheaven (your career and public path) at ');
    expect(two.periods[2].reading).toBe(`Mercury turns. ${contact}`);
    expect(polishRetrogradeForMe(two)).toEqual(two);
    clean(data.periods, 'retrograde');
  }, 60_000);

  it('tells the day\'s strongest contact by when it peaks and what it is read as, with the Sun and the Moon given their article', async () => {
    const args = { birthDate: '1992-07-15', time: '14:30', zone: 'Europe/London', latitude: 51.5074, longitude: -0.1278, currentZone: 'Europe/London', date: '2026-12-05' };
    const morning = await run('get_personal_day', args, new Date('2026-12-05T10:00:00Z'));
    expect(morning.theme).toBe("Today's strongest contact is the Sun trine your Midheaven, which peaks at 16:46 (Reading confidence 75%). It reads as a few days of spotlight, help that arrives without being asked.");
    const evening = await run('get_personal_day', args, new Date('2026-12-05T20:00:00Z'));
    expect(evening.theme).toBe("Today's strongest contact is the Sun trine your Midheaven, which peaked at 16:46 (Reading confidence 75%). It reads as a few days of spotlight, help that arrives without being asked.");
    for (const contact of morning.contacts) expect(contact.line, contact.title).not.toMatch(/(?:^|[.!?] )(?:Sun|Moon) (?!and )/u);
    expect(morning.contacts.find((contact: { planet: string }) => contact.planet === 'Moon').line).toMatch(/^The Moon /u);
    clean(morning, 'personal day');
    // Natal Jupiter reads as growth and reach, and under 18 as a hunger to grow.
    expect(polishTransitLine('Saturn presses on your appetite for more: a long test.')).toBe('Saturn presses on your sense of growth and reach: a long test.');
    expect(softenMinorServer(polishTransitLine('Saturn presses on your appetite for more: a long test.'))).toBe('Saturn presses on your hunger to grow: a long test.');
    expect(polishTransitLine('Moon sits on your natal rising degree: a few hours. Sun flows through your Midheaven.')).toBe('The Moon sits on your natal rising degree: a few hours. The Sun flows through your Midheaven.');
    expect(polishTransitLine('Sun and Moon meet in your chart.')).toBe('Sun and Moon meet in your chart.');
    const teen = await run('get_personal_day', { ...args, birthDate: '2010-05-10' }, new Date('2026-12-05T10:00:00Z'));
    expect(JSON.stringify([teen.theme, teen.contacts])).not.toMatch(/\bappetite for more\b|sense of growth and reach|\b(?:romance|romantic|attraction|intimacy)\b/iu);
  }, 60_000);

  it('hears a master number in the Personal Year, and states the method as the calculation does it', async () => {
    const eleven = await run('get_numerology', { birthDate: '1990-12-28', year: 2041 });
    expect(eleven.personalYear).toMatchObject({ number: 2, chain: '11/2' });
    expect(eleven.personalYear.reading).toMatch(/\. On its way to 2 the year passes through 11, a master number, so the tradition hears an intuitive, visionary undertone beneath its quieter work\.$/u);
    const builder = await run('get_numerology', { birthDate: '1990-09-26', year: 2030 });
    expect(builder.personalYear).toMatchObject({ number: 4, chain: '22/4' });
    expect(builder.personalYear.reading).toMatch(/\. On its way to 4 the year passes through 22, a master number, so the tradition hears a master builder's undertone: the steady work can serve a larger plan\.$/u);
    const plain = await run('get_numerology', { birthDate: '1990-11-29', year: 2027 });
    expect(plain.personalYear.reading).not.toContain('master number');
    // The verified method, word for word, with every rule the calculation follows.
    expect(NUMEROLOGY_METHOD).toBe('Pythagorean letter values (A to I are 1 to 9, J to R are 1 to 9, S to Z are 1 to 8). The birth month, day and year are each reduced, then added and reduced again; each part of the name is reduced on its own before the parts are added. 11, 22 and 33 are kept as master numbers in the core numbers. Y is a vowel unless it follows A, E, I, O or U, or opens a name before one. The Personal Year adds the birth month and day to the calendar year and reduces to one digit. These are the same Pythagorean rules as the calculator at zodiacs.org/numerology/, except that a karmic debt is never traced to the day of birth, and a debt only that day carries is left out, so the answer does not give away the exact day of birth.');
    expect(eleven.method).toBe(NUMEROLOGY_METHOD);
    // As the method says, a debt only the day of the month carries is left out (13 on the 13th, 19 on the 19th).
    for (const [birthDate, debt] of [['1988-07-13', 13], ['1979-11-19', 19]] as const) {
      const data = await run('get_numerology', { birthDate, year: 2027 });
      expect(data.method, birthDate).toBe(NUMEROLOGY_METHOD);
      expect(data.karmicDebts.map((entry: { number: number }) => entry.number), birthDate).not.toContain(debt);
      for (const entry of data.karmicDebts) expect(entry.carriedBy, birthDate).not.toContain('birthday');
    }
    clean([eleven, builder], 'numerology');
  });

  it('gives a decan its traditional meaning and ends the sky calendar on its next event', async () => {
    expect((await run('get_birthday', { date: '04-02' })).decan.text).toBe('The second decan of Aries (10° to 20°), whose traditional ruler is the Sun: tradition reads it as adding warmth and confidence to Aries.');
    expect((await run('get_birthday', { date: '11-29' })).decan.text).toBe('The first decan of Sagittarius (0° to 10°), whose traditional ruler is Jupiter: tradition reads it as adding generosity and a wider view to Sagittarius.');
    expect((await run('get_birthday', { date: '03-30' })).decan.text).toMatch(/ \(traditional rulers Mars and the Sun\), read as adding drive and courage or warmth and confidence\.$/u);
    // To the nearest minute, as every tool shows a sky event (0.7.2, ./minute.ts).
    const when = (instant: string) => { const shown = new Date(Math.round(Date.parse(instant) / 60_000) * 60_000); return `${new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' }).format(shown)} at ${shown.toISOString().slice(11, 16)} UTC`; };
    const nextUp = (event: { title: string; start: string; end: string | null }) => (event.end
      ? `Next up: ${event.title}, from ${when(event.start)} to ${when(event.end)}.`
      : `Next up: the ${event.title.charAt(0).toLowerCase()}${event.title.slice(1)} on ${when(event.start)}.`);
    const calendar = await run('get_sky_calendar', {}, atCentre);
    expect(calendar.note).toMatch(/^A public feed of computed sky events; it takes no personal details\. /u);
    expect(calendar.note.endsWith(` ${nextUp(calendar.next[0])}`)).toBe(true);
    // The note is English whatever the titles' language, and names the same event.
    expect((await run('get_sky_calendar', { language: 'es' }, atCentre)).note).toBe(calendar.note);
    // A retrograde window next up gives its end as well as its start.
    const retrograde = await run('get_sky_calendar', {}, new Date('2026-12-10T12:00:00Z'));
    expect(retrograde.next[0].title).toBe('Jupiter retrograde');
    expect(retrograde.next[0].end).not.toBeNull();
    expect(retrograde.note.endsWith(` ${nextUp(retrograde.next[0])}`)).toBe(true);
    expect(retrograde.note).toMatch(/ Next up: Jupiter retrograde, from \d{1,2} [A-Z][a-z]+ \d{4} at \d{2}:\d{2} UTC to \d{1,2} [A-Z][a-z]+ \d{4} at \d{2}:\d{2} UTC\.$/u);
    clean([calendar, retrograde], 'sky calendar');
  });

  it('warms the Chinese zodiac reading with its element and its pairings', async () => {
    const snake = await run('get_chinese_zodiac', { birthDate: '1990-01-20' });
    expect(snake.person.label).toBe('Earth Snake (yin)');
    expect(snake.person.context).toMatch(/ In an Earth year, tradition reads the element as giving the Snake steadiness, patience and practical care, and a yin year as more receptive and reflective\.$/u);
    expect(snake.person.pairings.text).toBe('The Snake gets along most easily with the Rooster and the Ox, its harmonious three (三合), and finds a natural ally in the Monkey (六合). Its opposite is the Pig (六冲), a pairing tradition reads as a clash, where things take more patience.');
    const horse = await run('get_chinese_zodiac', { year: 2026 });
    expect(horse.person.context).toMatch(/ In a Fire year, tradition reads the element as giving the Horse warmth, passion and a wish to be seen, and a yang year as more outgoing and active\.$/u);
    clean([snake, horse], 'chinese zodiac');
  });

  it('says tradition once in each list of good days, and names Mercury\'s retrograde on a relationship day', async () => {
    for (const goal of ['relationship', 'launch', 'contract', 'move', 'travel', 'job', 'wedding']) {
      const data = await run('find_good_days', { goal, from: '2027-02-01', to: '2027-04-30', count: 6 });
      const factors: string[] = data.best.flatMap((day: { factors: string[] }) => day.factors);
      expect(factors.filter((line) => /\btradition\b/u.test(line)).length, goal).toBeLessThanOrEqual(1);
      expect(data.avoid.filter((day: { reason: string }) => /\btradition\b/u.test(day.reason)).length, goal).toBeLessThanOrEqual(1);
      clean(data.best, goal);
      clean(data.avoid, goal);
    }
    const love = await run('find_good_days', { goal: 'relationship', from: '2027-02-10', to: '2027-03-02', count: 4 });
    expect(love.best.length).toBeGreaterThan(0);
    for (const day of love.best) expect(day.reason, day.date).toMatch(/\bMercury\b/u);
    expect(withMercuryRetrograde('A waxing Moon.', '2027-02-13', [], [{ kind: 'mercury-retrograde', from: '2027-02-09', to: '2027-03-03' }])).toBe('A waxing Moon. Mercury is retrograde that day, so allow for slow replies and second thoughts.');
    expect(withMercuryRetrograde('A waxing Moon.', '2027-03-12', [], [{ kind: 'mercury-retrograde', from: '2027-02-09', to: '2027-03-03' }])).toBe('A waxing Moon.');
    expect(traditionOnce(['The Moon is in Libra, a sign tradition reads as warm.', 'The Moon is in Taurus, a sign tradition reads as warm.'])).toEqual(['The Moon is in Libra, a sign tradition reads as warm.', 'The Moon is in Taurus, a sign read as warm.']);
  }, 120_000);
});
