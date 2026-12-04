import { describe, expect, it } from 'vitest';
import { executeAiTool, moonPhaseReason, offeredTools, type AiDependencies } from './tools';
import { CONFIDENCE_MEANING, confidenceSentence, explainPolicyRefusal, goodDaysPolicyRefusal, softenMinorServer } from './server-tone';
import { skippedTimeNote } from './clock-notes';
import { longDates, polishTransitLine } from './transit-words';
import { moonSignWords, periodWords } from './features/good-days';
import { suggestPeople } from './features/people';
import { MINOR_NOTE } from './features/reading-guards';
import { HOROSCOPE_DISCLOSURE } from './horoscope/reading';
import { loadPlaceTable } from './features/place-table';
import { NO_MEDICAL_TIMING } from '../lib/good-days/goals';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import { addDays, type HoroscopeWindow } from './horoscope/window';
import { distinctDailyReading } from './horoscope-variety';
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
  const LOVE_SECOND = /^Venus is still bringing .+ into the relationship foreground, so carry the last conversation forward rather than starting it over\. For [A-Z][a-z]+, [^.]+\.$/u;
  const loveLater = (moonAt: string) => new RegExp(`^The Moon has moved on to ${moonAt}, but Venus keeps .+ in the relationship foreground for another day, so build on what is already understood rather than asking for it again\\. For [A-Z][a-z]+, [^.]+\\.$`, 'u');

  it('gives each career day its own Moon and never opens two love days of a week alike', async () => {
    for (const sign of SIGNS) {
      const career = await read('get_horoscope_period', { sign, period: 'week', focus: 'career' });
      // The week holds the centre date and at least one of the days either side of it.
      expect(career.focusReadings.length, sign).toBeGreaterThanOrEqual(2);
      const days = career.focusReadings.map((day: { paragraphs: { text: string }[] }) => day.paragraphs.map((paragraph) => paragraph.text).join(' '));
      expect(new Set(days).size, sign).toBe(days.length);
      for (const day of career.focusReadings) {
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

  it('opens three days running with the same Venus paragraph three ways, naming only the day\'s own Moon', () => {
    // Every day of the window opens with its centre's Venus paragraph, as when Venus stays in one sign all three days.
    const sameVenus: HoroscopeWindow = {
      ...window,
      editions: window.editions.map((edition) => ({
        ...edition,
        signs: Object.fromEntries(Object.entries(edition.signs).map(([sign, readings]) => [sign, {
          ...readings,
          love: { ...readings.love, status: 'publishable', passages: [loveOf(window, centre, sign).passages[0], ...readings.love.passages.slice(1)] },
        }])) as typeof edition.signs,
      })),
    };
    const moon = window.evidence[`fact:${dates[2]}:body:moon:1200z`];
    const moonAt = `${Math.floor(moon.degree!)}° ${moon.sign!.charAt(0).toUpperCase()}${moon.sign!.slice(1)}`;
    for (const sign of SIGNS) {
      const openings = dates.map((date) => openingOn(sameVenus, date, sign));
      expect(new Set(openings).size, sign).toBe(3);
      expect(openings[0], sign).toBe(loveOf(window, centre, sign).passages[0].text);
      expect(openings[1], sign).toMatch(LOVE_SECOND);
      expect(openings[2], sign).toMatch(loveLater(moonAt));
      expect(openings.join(' '), sign).not.toMatch(DASH);
    }
  });

  it('names each later day\'s own Moon, so no two days of a longer run open alike', () => {
    const opening = loveOf(window, centre, 'leo').passages[0].text;
    const moons: [string, number][] = [['aries', 3.4], ['aries', 16.2], ['aries', 29.0], ['taurus', 11.5], ['taurus', 24.8]];
    const days = moons.map((_, index) => addDays(centre, index));
    const longRun = {
      ...window,
      editions: days.map((anchorDate) => ({ anchorDate, signs: { leo: { love: { status: 'publishable', passages: [{ text: opening, evidenceRefs: [] }] } } } })),
      evidence: Object.fromEntries(days.map((date, index) => [`fact:${date}:body:moon:1200z`, { sign: moons[index][0], degree: moons[index][1] }])),
    } as unknown as HoroscopeWindow;
    const openings = days.map((date) => distinctDailyReading(longRun, 'leo', 'love', date, [{ text: opening }])[0].text);
    expect(new Set(openings).size).toBe(5);
    expect(openings[0]).toBe(opening);
    expect(openings[1]).toMatch(LOVE_SECOND);
    expect(openings.slice(2).map((text) => /^The Moon has moved on to (\d+° [A-Z][a-z]+), /u.exec(text)?.[1])).toEqual(['29° Aries', '11° Taurus', '24° Taurus']);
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
