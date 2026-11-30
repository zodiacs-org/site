import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { UNDER_13_SENTENCE, birthDateRefusalText } from '../birth-date-policy';
import { dueDateRefusal, occasionCardHref, occasionCardRefusal, readDueLink, readOccasionLink } from './links';

/**
 * The occasion pages' links hold no birth detail and no name: the card's own
 * link keeps the day, time, zone and two-decimal coordinates of an occasion
 * that is not a birth occasion; an older link's names, place name and
 * birthday date leave the address bar; and a birthday (or a due date) that has
 * come less than 13 years ago gets the site's under-13 refusal and no card.
 */

// Values that cannot be mistaken for anything else, as src/lib/privacy/no-birth-upload.test.ts uses them.
const BIRTH = { date: '1987-03-14', time: '04:27', zone: 'Asia/Almaty', lat: '43.2567', lon: '76.9286', place: 'Zzyzx Canary', names: 'Qwertina & Zolvar' };
const FLORENCE = { name: 'Florence', admin1: 'Tuscany', country: 'Italy', lat: 43.7696, lon: 11.2558, tz: 'Europe/Rome', pop: 0 };
const NOW = new Date('2026-11-29T12:00:00Z');

/** The address a page shows after reading its link: the replacement, or the address it opened with. */
const shownAddress = (where: { pathname: string; search: string; hash: string }, replaceWith: string | null) =>
  replaceWith ?? `${where.pathname}${where.search}${where.hash}`;

function expectNoBirthDetails(label: string, value: string) {
  const decoded = decodeURIComponent(value.replaceAll('+', ' '));
  for (const needle of [BIRTH.date, BIRTH.time, BIRTH.zone, BIRTH.lat, BIRTH.lon, BIRTH.place, 'Qwertina', 'Zolvar', 'Zzyzx', '43.7696', '11.2558']) {
    expect(decoded, `${label} keeps ${needle}`).not.toContain(needle);
  }
  expect(decoded, `${label} keeps a names or place key`).not.toMatch(/[#&](?:n|place)=/u);
}

describe('the occasion card’s own link', () => {
  it('keeps the day, time, zone and two-decimal coordinates, never the names or the place’s name', () => {
    const shown = { occasion: 'wedding', names: BIRTH.names, date: '2027-06-12', time: '19:00', city: FLORENCE };
    const href = occasionCardHref(shown);
    expect(href).toBe('/occasions/#o=wedding&d=2027-06-12&t=19%3A00&tz=Europe%2FRome&lat=43.77&lon=11.26');
    expectNoBirthDetails('wedding link', href!);
    expect(occasionCardHref({ ...shown, time: '', city: null })).toBe('/occasions/#o=wedding&d=2027-06-12');
  });

  it('gives a birthday, a baby and a coming of age no link at all', () => {
    for (const occasion of ['birthday', 'baby', 'coming-of-age']) {
      expect(occasionCardHref({ occasion, date: BIRTH.date, time: BIRTH.time, city: { ...FLORENCE, tz: BIRTH.zone } }), occasion).toBeNull();
    }
  });
});

describe('an occasion link the page opens with', () => {
  const where = (hash: string, search = '') => ({ pathname: '/occasions/', search, hash });

  it('drops the names, the place’s name and the extra decimals of an older wedding link from the address bar', () => {
    const opened = where(`#o=wedding&d=2027-06-12&n=${encodeURIComponent(BIRTH.names)}&t=19%3A00&tz=Europe%2FRome&lat=43.7696&lon=11.2558&place=${encodeURIComponent(BIRTH.place)}`, '?ref=assistant');
    const read = readOccasionLink(opened);
    expect(read.hidden).toBe(false);
    expect(read.replaceWith).toBe('/occasions/?ref=assistant#o=wedding&d=2027-06-12&t=19%3A00&tz=Europe%2FRome&lat=43.77&lon=11.26');
    expectNoBirthDetails('scrubbed wedding address', read.replaceWith!);
    // The card is made from what the link the rule writes keeps, so reopening that link makes the same card.
    expect(read.card).toEqual({
      occasion: 'wedding', date: '2027-06-12', time: '19:00',
      city: { name: '43.77° N, 11.26° E', admin1: '', country: '', lat: 43.77, lon: 11.26, tz: 'Europe/Rome', pop: 0 },
    });
    expect(JSON.stringify(read.card)).not.toMatch(/Qwertina|Zolvar|Zzyzx/u);
  });

  it('opens an older birthday link’s card on the device and leaves only the page in the address bar', () => {
    const opened = where(`#o=birthday&d=${BIRTH.date}&n=Qwertina&t=04%3A27&tz=Asia%2FAlmaty&lat=${BIRTH.lat}&lon=${BIRTH.lon}&place=Zzyzx+Canary`, '?ref=chatgpt');
    const read = readOccasionLink(opened);
    expect(read.replaceWith).toBe('/occasions/?ref=chatgpt');
    expectNoBirthDetails('scrubbed birthday address', shownAddress(opened, read.replaceWith));
    expect(read.card?.occasion).toBe('birthday');
    expect(read.card?.date).toBe(BIRTH.date);
    expect(JSON.stringify(read.card)).not.toMatch(/Qwertina|Zzyzx|43\.2567|76\.9286/u);
  });

  it('leaves a link the rule wrote as it is', () => {
    const hash = '#o=wedding&d=2027-06-12&t=19%3A00&tz=Europe%2FRome&lat=43.77&lon=11.26';
    expect(readOccasionLink(where(hash)).replaceWith).toBeNull();
    expect(readOccasionLink(where('#o=home&d=2027-06-12')).replaceWith).toBeNull();
  });

  it('makes no card for a baby or a coming of age and empties the address bar', () => {
    for (const occasion of ['baby', 'coming-of-age']) {
      const read = readOccasionLink(where(`#o=${occasion}&d=2020-03-14&n=Qwertina`, '?ref=assistant'));
      expect(read, occasion).toEqual({ card: null, hidden: true, replaceWith: '/occasions/?ref=assistant' });
    }
  });

  it('drops names or a place without a day, and leaves other fragments alone', () => {
    expect(readOccasionLink(where('#n=Qwertina&place=Zzyzx'))).toEqual({ card: null, hidden: false, invalid: true, replaceWith: '/occasions/' });
    expect(readOccasionLink(where(''))).toEqual({ card: null, hidden: false, replaceWith: null });
    // A saved result's link is forwarded by the page's head script (src/lib/profile/saved-result-link.ts).
    expect(readOccasionLink(where('#saved=0123456789abcdef'))).toEqual({ card: null, hidden: false, replaceWith: null });
  });

  it('reads no place from missing, blank or impossible coordinates', () => {
    for (const coordinates of ['lat=&lon=', 'lat=abc&lon=11.26', 'lat=91&lon=11.26', 'lat=43.77&lon=181', 'lat=43.77']) {
      expect(readOccasionLink(where(`#o=wedding&d=2027-06-12&tz=Europe%2FRome&${coordinates}`)).card?.city, coordinates).toBeNull();
    }
  });
});

describe('the under-13 rule for a birthday card', () => {
  const card = (date: string, tz: string | null = null, occasion = 'birthday') => ({ occasion, date, city: tz ? { tz } : null });

  it('refuses a birthday on a day less than 13 years ago, and makes one for an adult’s birth date', () => {
    expect(occasionCardRefusal(card('2019-05-03'), NOW)).toBe('under_13');
    expect(occasionCardRefusal(card('2019-05-03', 'Europe/Rome'), NOW)).toBe('under_13');
    expect(occasionCardRefusal(card(BIRTH.date), NOW)).toBeNull();
    expect(birthDateRefusalText('under_13')).toBe(UNDER_13_SENTENCE);
  });

  it('turns 13 on the earliest date anywhere (UTC-12), as the chart forms do', () => {
    // 11:59 UTC on 29 November is still 28 November at UTC-12.
    expect(occasionCardRefusal(card('2013-11-29'), new Date('2026-11-29T11:59:00Z'))).toBe('under_13');
    expect(occasionCardRefusal(card('2013-11-29'), new Date('2026-11-29T12:00:00Z'))).toBeNull();
  });

  it('makes a card for a birthday still to come, read on the place’s clock', () => {
    expect(occasionCardRefusal(card('2026-12-25'), NOW)).toBeNull();
    // Today counts as come, so a birthday today is read as a birth date.
    expect(occasionCardRefusal(card('2026-11-29', 'Europe/Rome'), NOW)).toBe('under_13');
    // 30 November is still to come in New York, has come at UTC+14, and with no place counts as come.
    expect(occasionCardRefusal(card('2026-11-30', 'America/New_York'), NOW)).toBeNull();
    expect(occasionCardRefusal(card('2026-11-30', 'Pacific/Kiritimati'), NOW)).toBe('under_13');
    expect(occasionCardRefusal(card('2026-11-30'), NOW)).toBe('under_13');
    expect(occasionCardRefusal(card('2026-11-30', 'Not/A_Zone'), NOW)).toBe('under_13');
  });

  it('refuses the hidden birth occasions too, and leaves every other occasion alone', () => {
    expect(occasionCardRefusal(card('2020-03-14', null, 'baby'), NOW)).toBe('under_13');
    expect(occasionCardRefusal(card('2020-03-14', null, 'coming-of-age'), NOW)).toBe('under_13');
    for (const occasion of ['wedding', 'anniversary', 'pet', 'graduation']) {
      expect(occasionCardRefusal(card('2020-03-14', null, occasion), NOW), occasion).toBeNull();
    }
  });
});

describe('the baby shower link and due date', () => {
  const where = (hash: string) => ({ pathname: '/occasions/baby-shower/', search: '?ref=assistant', hash });

  it('reads the due date, never the names, and empties the address bar', () => {
    const read = readDueLink(where('#due=2027-03-01&n=Qwertina'));
    expect(read).toEqual({ due: '2027-03-01', replaceWith: '/occasions/baby-shower/?ref=assistant' });
    expect(readDueLink(where('#n=Qwertina'))).toEqual({ due: null, invalid: true, replaceWith: '/occasions/baby-shower/?ref=assistant' });
    expect(readDueLink(where(''))).toEqual({ due: null, replaceWith: null });
  });

  it('drops malformed date, time or time zone fields before rewriting the address', () => {
    const occasionWhere = (hash: string) => ({ pathname: '/occasions/', search: '?ref=assistant', hash });
    expect(readOccasionLink(occasionWhere('#o=wedding&d=Alex+born+2020-05-01'))).toEqual({
      card: null,
      hidden: false,
      invalid: true,
      replaceWith: '/occasions/?ref=assistant',
    });
    const badTzAndTime = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&t=25%3A00&tz=Alex+Smith&lat=43.77&lon=11.26'));
    expect(badTzAndTime).toEqual({
      card: null,
      hidden: false,
      invalidTime: true,
      partial: { occasion: 'wedding', date: '2027-06-15', time: '', city: null },
      replaceWith: '/occasions/?ref=assistant',
    });
    const badTimeWithValidPlace = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&t=25%3A00&tz=Europe%2FRome&lat=43.7696&lon=11.2558&n=Alex&place=Florence'));
    expect(badTimeWithValidPlace).toEqual({
      card: null,
      hidden: false,
      invalidTime: true,
      partial: {
        occasion: 'wedding',
        date: '2027-06-15',
        time: '',
        city: { name: '43.77° N, 11.26° E', admin1: '', country: '', lat: 43.77, lon: 11.26, tz: 'Europe/Rome', pop: 0 },
      },
      replaceWith: '/occasions/?ref=assistant',
    });
    const badTimeBirthday = readOccasionLink(occasionWhere('#o=birthday&d=1990-06-15&t=25%3A00&tz=Europe%2FRome&lat=43.7696&lon=11.2558&n=Alex'), NOW);
    expect(badTimeBirthday).toEqual({
      card: null,
      hidden: false,
      birthdayIncomplete: true,
      replaceWith: '/occasions/?ref=assistant',
    });
    const under13TimedBirthdayWithoutPlace = readOccasionLink(occasionWhere('#o=birthday&d=2020-06-15&t=14%3A30&n=Alex'), NOW);
    expect(under13TimedBirthdayWithoutPlace).toEqual({
      card: null,
      hidden: false,
      refusal: 'under_13',
      replaceWith: '/occasions/?ref=assistant',
    });
    const badTzOnly = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&tz=Alex+Smith&lat=43.77&lon=11.26'));
    expect(badTzOnly).toEqual({
      card: { occasion: 'wedding', date: '2027-06-15', time: '', city: null },
      hidden: false,
      replaceWith: '/occasions/?ref=assistant#o=wedding&d=2027-06-15',
    });
    const unsupportedZone = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&t=14:30&tz=Mars/Olympus_Mons&lat=45.57&lon=-72.07&n=Alex'));
    expect(unsupportedZone).toEqual({
      card: null,
      hidden: false,
      unsupportedZone: true,
      partial: { occasion: 'wedding', date: '2027-06-15', time: '14:30', city: null },
      replaceWith: '/occasions/?ref=assistant',
    });
    const fixedOffsetDateOnly = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&tz=%2B05%3A30&lat=19.08&lon=72.88'));
    expect(fixedOffsetDateOnly).toEqual({
      card: null,
      hidden: false,
      unsupportedZone: true,
      partial: { occasion: 'wedding', date: '2027-06-15', time: '', city: null },
      replaceWith: '/occasions/?ref=assistant',
    });
    const fixedOffsetTimed = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&t=14%3A30&tz=%2B05%3A30&lat=19.08&lon=72.88'));
    expect(fixedOffsetTimed).toEqual({
      card: null,
      hidden: false,
      unsupportedZone: true,
      partial: { occasion: 'wedding', date: '2027-06-15', time: '14:30', city: null },
      replaceWith: '/occasions/?ref=assistant',
    });
    const fixedOffsetHourOnly = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&tz=%2B05&lat=19.08&lon=72.88'));
    expect(fixedOffsetHourOnly).toEqual({
      card: null,
      hidden: false,
      unsupportedZone: true,
      partial: { occasion: 'wedding', date: '2027-06-15', time: '', city: null },
      replaceWith: '/occasions/?ref=assistant',
    });
    const unsupportedSingleComponentDateOnly = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&tz=Jappan&lat=35.68&lon=139.77'));
    expect(unsupportedSingleComponentDateOnly).toEqual({
      card: null,
      hidden: false,
      unsupportedZone: true,
      partial: { occasion: 'wedding', date: '2027-06-15', time: '', city: null },
      replaceWith: '/occasions/?ref=assistant',
    });
    const unsupportedBirthdayZone = readOccasionLink(occasionWhere('#o=birthday&d=1990-06-15&t=14:30&tz=Mars/Olympus_Mons&lat=45.57&lon=-72.07&n=Alex'), NOW);
    expect(unsupportedBirthdayZone).toEqual({
      card: null,
      hidden: false,
      birthdayIncomplete: true,
      replaceWith: '/occasions/?ref=assistant',
    });
    const timedWithoutPlace = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&t=14%3A30'));
    expect(timedWithoutPlace).toEqual({
      card: null,
      hidden: false,
      needsPlace: true,
      partial: { occasion: 'wedding', date: '2027-06-15', time: '14:30', city: null },
      replaceWith: '/occasions/?ref=assistant',
    });
    const conflictingOccasions = readOccasionLink(occasionWhere('#o=wedding&o=birthday&d=1990-06-15'));
    expect(conflictingOccasions).toEqual({
      card: null,
      hidden: false,
      invalid: true,
      replaceWith: '/occasions/?ref=assistant',
    });
    const missingOccasion = readOccasionLink(occasionWhere(`#d=2020-03-14&t=04%3A27&tz=Asia%2FAlmaty&lat=${BIRTH.lat}&lon=${BIRTH.lon}`));
    expect(missingOccasion).toEqual({
      card: null,
      hidden: false,
      invalid: true,
      replaceWith: '/occasions/?ref=assistant',
    });
    const singleComponentAlias = readOccasionLink(occasionWhere('#o=wedding&d=2027-06-15&t=14%3A30&tz=Japan&lat=35.68&lon=139.77'));
    expect(singleComponentAlias).toEqual({
      card: {
        occasion: 'wedding',
        date: '2027-06-15',
        time: '14:30',
        city: { name: '35.68° N, 139.77° E', admin1: '', country: '', lat: 35.68, lon: 139.77, tz: 'Japan', pop: 0 },
      },
      hidden: false,
      replaceWith: null,
    });
    expect(readDueLink(where('#due=not-a-date&n=Qwertina'))).toEqual({
      due: null,
      invalid: true,
      replaceWith: '/occasions/baby-shower/?ref=assistant',
    });
  });

  it('keeps links.ts free of card.ts and the astrology engine so islands stay lazy', () => {
    const source = readFileSync(new URL('./links.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/from\s+['"]\.\/(?:card|sky|evening|due-window|milestones)['"]|@zodiacs\/engine|astronomy-engine/u);
  });

  it('refuses a due date that has come less than 13 years ago', () => {
    expect(dueDateRefusal('2027-03-01', NOW)).toBeNull();
    expect(dueDateRefusal('2026-03-01', NOW)).toBe('under_13');
    // 30 November has come at UTC+14.
    expect(dueDateRefusal('2026-11-30', NOW)).toBe('under_13');
    expect(dueDateRefusal('2026-12-01', NOW)).toBeNull();
    expect(dueDateRefusal('1990-01-01', NOW)).toBeNull();
  });
});

describe('the occasion islands', () => {
  const island = (name: string) => readFileSync(new URL(`../../islands/${name}.tsx`, import.meta.url), 'utf8');

  it('OccasionSky writes its link through the shared rule and reads no names or place name from a link', () => {
    const source = island('OccasionSky');
    expect(source).toMatch(/import \{[^}]*\boccasionCardHref\b[^}]*\breadOccasionLink\b[^}]*\} from '\.\.\/lib\/occasions\/links'/u);
    expect(source).toContain('navigator.clipboard.writeText(`${window.location.origin}${cardHref}`)');
    expect(source).not.toMatch(/params\.(?:set|get)\('(?:n|place)'|toFixed\(4\)|URLSearchParams/u);
  });

  it('OccasionSky empties the address bar before it makes a card, and refuses before the engine loads', () => {
    const source = island('OccasionSky');
    const effect = source.slice(source.indexOf('useEffect(() => {'), source.indexOf('function submit('));
    expect(effect.indexOf('history.replaceState(history.state, \'\', linked.replaceWith)')).toBeGreaterThan(0);
    expect(effect.indexOf('history.replaceState(')).toBeLessThan(effect.indexOf('void compute('));
    expect(effect).toContain("window.addEventListener('hashchange', onHashChange)");
    expect(effect).toContain("window.addEventListener('popstate', onPopState)");
    expect(effect).toContain('runIdRef.current += 1');
    expect(effect.indexOf('occasionCardRefusal(linked.card)')).toBeGreaterThan(0);
    expect(effect.indexOf('occasionCardRefusal(linked.card)')).toBeLessThan(effect.indexOf('setOccasion(linked.card.occasion)'));
    const submit = source.slice(source.indexOf('function submit('), source.indexOf('// The card\'s own link'));
    expect(submit.indexOf('occasionCardRefusal(')).toBeGreaterThan(0);
    expect(submit.indexOf('occasionCardRefusal(')).toBeLessThan(submit.indexOf('if (time && !city)'));
    const compute = source.slice(source.indexOf('async function compute('));
    expect(compute.indexOf('occasionCardRefusal(next)')).toBeGreaterThan(0);
    expect(compute.indexOf('occasionCardRefusal(next)')).toBeLessThan(compute.indexOf('await loadCard()'));
    // A birthday card offers no link to copy.
    expect(source).toContain('{cardHref && <button type="button" class="btn" onClick={copyLink}>');
  });

  it('BabyShowerSky empties the address bar, reads no names and refuses a due date before the engine loads', () => {
    const source = island('BabyShowerSky');
    expect(source).toMatch(/import \{[^}]*\bdueDateRefusal\b[^}]*\breadDueLink\b[^}]*\} from '\.\.\/lib\/occasions\/links'/u);
    expect(source).not.toMatch(/params\.get\('n'\)|URLSearchParams/u);
    const effect = source.slice(source.indexOf('useEffect(() => {'), source.indexOf('const total ='));
    expect(effect.indexOf('history.replaceState(')).toBeGreaterThan(0);
    expect(effect.indexOf('history.replaceState(')).toBeLessThan(effect.indexOf('void compute('));
    expect(effect).toContain("window.addEventListener('hashchange', onHashChange)");
    expect(effect).toContain("window.addEventListener('popstate', onPopState)");
    expect(effect).toContain('runIdRef.current += 1');
    expect(effect.indexOf('dueDateRefusal(linked.due)')).toBeGreaterThan(0);
    expect(effect.indexOf('dueDateRefusal(linked.due)')).toBeLessThan(effect.indexOf('setDue(linked.due)'));
    const compute = source.slice(source.indexOf('async function compute('));
    expect(compute.indexOf('dueDateRefusal(date)')).toBeGreaterThan(0);
    expect(compute.indexOf('dueDateRefusal(date)')).toBeLessThan(compute.indexOf('await loadWindow()'));
  });

  it('LifeMilestones empties the address bar before it reads a birth date, and refuses before the engine loads', () => {
    const source = island('LifeMilestones');
    const effect = source.slice(source.indexOf('useEffect(() => {'));
    expect(effect.indexOf('history.replaceState(')).toBeGreaterThan(0);
    expect(effect.indexOf('history.replaceState(')).toBeLessThan(effect.indexOf('setBirth(linked)'));
    const compute = source.slice(source.indexOf('async function compute('));
    expect(compute.indexOf('birthDateRefusal(next.birth)')).toBeGreaterThan(0);
    expect(compute.indexOf('birthDateRefusal(next.birth)')).toBeLessThan(compute.indexOf('await loadCard()'));
  });
});
