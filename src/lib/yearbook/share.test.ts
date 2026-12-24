import { describe, expect, it } from 'vitest';
import { DAY_CONFIDENCES, readingConfidenceText } from '../../ai-tools/reading-confidence';
import { SHARE_REFS } from '../share-results';
import { ALMANAC_WORDS } from './copy';
import {
  YEARBOOK_COVER_PACE_COUNTS,
  YEARBOOK_COVER_SHARE_IMAGE_PATH,
  YEARBOOK_COVER_SHARE_KEYS,
  YEARBOOK_COVER_SHARE_PATH,
  YEARBOOK_COVER_SHARE_STORY_PATH,
  parseYearbookCoverShare,
  wholePace,
  yearbookCover,
  yearbookCoverBasis,
  yearbookCoverCleanQuery,
  yearbookCoverQuery,
  yearbookCoverShare,
  yearbookCoverShareText,
  yearbookCoverShareUrl,
  yearbookCoverSignsLine,
} from './share';

const ORIGIN = 'https://zodiacs.org';
const DASHES = /[‒–—―]/u;
const params = (query: string) => new URLSearchParams(query);
/** A year of paces as the island holds them once the full year is open. */
const YEAR = [6.6, 7.8, 6.1, 4.9, 5.5, 7.2, 8.4, 9.3, 6.8, 2.7, 5.6, 7.1];
const YEAR_PACES = '7,8,6,5,6,7,8,9,7,3,6,7';
/** The January edition: January's pace alone. */
const JANUARY = [6.5, ...Array<null>(11).fill(null)];
const TIMED = { sun: 'leo', moon: 'scorpio', rising: 'libra' } as const;
const UNTIMED = { sun: 'capricorn', moon: null, rising: null };
/** What a reader typed or saved, which no link, card or line may carry. */
const FORBIDDEN = ['1998', '03-20', '06:00', 'London', 'Europe', '51.5', '-0.12', 'Test Person', 'For Sam', 'Z27G', 'dedication', 'name='];

describe('the cover card link’s shape', () => {
  it('is a share page, two pictures and seven keys, none of them a birth detail', () => {
    expect(YEARBOOK_COVER_SHARE_PATH).toBe('/share/2027-almanac/');
    expect(YEARBOOK_COVER_SHARE_IMAGE_PATH).toBe('/api/og/almanac-cover');
    // The same cover as a story picture, from the same query.
    expect(YEARBOOK_COVER_SHARE_STORY_PATH).toBe('/api/og/almanac-cover-story');
    expect(YEARBOOK_COVER_SHARE_KEYS).toEqual(['s', 'm', 'r', 'v', 'p', 'c', 'ref']);
    expect(Object.isFrozen(YEARBOOK_COVER_SHARE_KEYS)).toBe(true);
    expect(YEARBOOK_COVER_PACE_COUNTS).toEqual([1, 12]);
    // The reading's confidence is a dated chart's: a birth date, or a date with a birth time and place.
    expect(DAY_CONFIDENCES).toEqual([55, 70]);
  });
});

describe('the cover an almanac gives', () => {
  it('rounds the year score as the cover prints it and each pace to a whole number from 0 to 10', () => {
    expect(yearbookCover({ signs: TIMED, score: 6.64, confidence: 70, paces: YEAR })).toEqual({
      sun: 'leo', moon: 'scorpio', rising: 'libra', score: 6.6, paces: [7, 8, 6, 5, 6, 7, 8, 9, 7, 3, 6, 7], confidence: 70,
    });
    expect(yearbookCover({ signs: TIMED, score: 9.96, confidence: 70, paces: YEAR })!.score).toBe(10);
    expect([-0.4, 0, 0.49, 0.5, 9.49, 9.5, 10, 10.6].map(wholePace)).toEqual([0, 0, 0, 1, 9, 10, 10, 10]);
  });

  it('carries January’s pace alone for the January edition, and all twelve only when the edition holds all twelve', () => {
    expect(yearbookCover({ signs: UNTIMED, score: 4.2, confidence: 55, paces: JANUARY })).toEqual({ sun: 'capricorn', moon: null, rising: null, score: 4.2, paces: [7], confidence: 55 });
    // A year with a month still missing is read as January's alone.
    const partial = [...YEAR];
    partial[5] = null as unknown as number;
    expect(yearbookCover({ signs: TIMED, score: 6.6, confidence: 70, paces: partial })!.paces).toEqual([7]);
    expect(yearbookCover({ signs: TIMED, score: 6.6, confidence: 70, paces: YEAR.slice(0, 11) })!.paces).toEqual([7]);
  });

  it('keeps a Moon only with a settled Sun, and a rising sign only with the Moon, as the big three’s link does', () => {
    expect(yearbookCover({ signs: { sun: null, moon: 'scorpio', rising: 'libra' }, score: 5, confidence: 70, paces: JANUARY })).toMatchObject({ sun: null, moon: null, rising: null });
    expect(yearbookCover({ signs: { sun: 'leo', moon: null, rising: 'libra' }, score: 5, confidence: 70, paces: JANUARY })).toMatchObject({ sun: 'leo', moon: null, rising: null });
    expect(yearbookCover({ signs: { sun: 'Leo', moon: 'scorpio', rising: null }, score: 5, confidence: 70, paces: JANUARY })).toMatchObject({ sun: null, moon: null });
    expect(yearbookCover({ signs: { sun: 'ophiuchus', moon: null, rising: null }, score: 5, confidence: 55, paces: JANUARY })!.sun).toBeNull();
  });

  it('keeps the reading’s confidence, 55 or 70, and gives a settled rising sign only at 70', () => {
    expect(yearbookCover({ signs: TIMED, score: 6.6, confidence: 70, paces: YEAR })!.confidence).toBe(70);
    expect(yearbookCover({ signs: UNTIMED, score: 4.2, confidence: 55, paces: JANUARY })!.confidence).toBe(55);
    // A Moon alone does not need the place, so it stands at either.
    expect(yearbookCover({ signs: { sun: 'leo', moon: 'scorpio', rising: null }, score: 6.6, confidence: 55, paces: JANUARY })).toMatchObject({ moon: 'scorpio', confidence: 55 });
    // A rising sign takes a birth time and place, which read at 70.
    expect(yearbookCover({ signs: TIMED, score: 6.6, confidence: 55, paces: YEAR })).toBeNull();
    for (const confidence of [40, 45, 60, 75, 95, 0, 70.5, Number.NaN, undefined as unknown as number, '70' as unknown as number]) {
      expect(yearbookCover({ signs: UNTIMED, score: 4.2, confidence, paces: JANUARY }), String(confidence)).toBeNull();
    }
  });

  it('gives no cover without a score in range or January’s pace', () => {
    for (const score of [Number.NaN, -0.1, 10.05, Number.POSITIVE_INFINITY]) expect(yearbookCover({ signs: TIMED, score, confidence: 70, paces: YEAR }), String(score)).toBeNull();
    expect(yearbookCover({ signs: TIMED, score: 6, confidence: 70, paces: [null, ...YEAR.slice(1)] })).toBeNull();
    expect(yearbookCover({ signs: TIMED, score: 6, confidence: 70, paces: [] })).toBeNull();
  });
});

describe('the cover card link', () => {
  it('carries the signs the chart settles, the score, the paces and the reading’s confidence, and nothing else', () => {
    const year = yearbookCover({ signs: TIMED, score: 6.6, confidence: 70, paces: YEAR });
    expect(yearbookCoverShareUrl(ORIGIN, year)).toBe(`${ORIGIN}/share/2027-almanac/?s=leo&m=scorpio&r=libra&v=6.6&p=${YEAR_PACES}&c=70`);
    const january = yearbookCover({ signs: UNTIMED, score: 4.2, confidence: 55, paces: JANUARY });
    expect(yearbookCoverShareUrl(ORIGIN, january)).toBe(`${ORIGIN}/share/2027-almanac/?s=capricorn&v=4.2&p=7&c=55`);
    expect(yearbookCoverShareUrl(ORIGIN, yearbookCover({ signs: UNTIMED, score: 10, confidence: 55, paces: [0.2] }))).toBe(`${ORIGIN}/share/2027-almanac/?s=capricorn&v=10.0&p=0&c=55`);
    // No settled Sun, no link: the card is still drawn, and its page is the almanac's.
    expect(yearbookCoverShareUrl(ORIGIN, yearbookCover({ signs: { sun: null, moon: null, rising: null }, score: 4, confidence: 55, paces: JANUARY }))).toBeNull();
    expect(yearbookCoverShareUrl(ORIGIN, null)).toBeNull();
    expect(yearbookCoverShare(null)).toBeNull();
  });

  it('never carries a birth detail, a name or the cover line, whatever the almanac hands it', () => {
    const smuggled = {
      signs: { ...TIMED, name: 'Test Person' },
      score: 6.6,
      confidence: 70,
      paces: YEAR,
      name: 'Test Person',
      dedication: 'For Sam',
      birth: { date: '1998-03-20', time: '06:00', zone: 'Europe/London', latitude: 51.5, longitude: -0.12 },
      giftCode: 'Z27G-ABCD-EFGH-JKMN-PQRS',
    };
    const cover = yearbookCover(smuggled as Parameters<typeof yearbookCover>[0])!;
    expect(Object.keys(cover).sort()).toEqual(['confidence', 'moon', 'paces', 'rising', 'score', 'sun']);
    const url = yearbookCoverShareUrl(ORIGIN, cover)!;
    for (const word of FORBIDDEN) expect(url, word).not.toContain(word);
    expect([...new URL(url).searchParams.keys()].every((key) => YEARBOOK_COVER_SHARE_KEYS.includes(key))).toBe(true);
    // The only digits are the score, the paces and the confidence.
    expect(new URL(url).search.replace(/v=\d{1,2}\.\d|p=[\d,]+|c=\d+/gu, '')).not.toMatch(/\d/u);
  });

  it('reads back exactly what it wrote, with a ref word only when asked', () => {
    for (const source of [
      { signs: TIMED, score: 6.6, confidence: 70, paces: YEAR },
      { signs: UNTIMED, score: 0, confidence: 55, paces: JANUARY },
      { signs: { sun: 'aries', moon: 'cancer', rising: null }, score: 8.1, confidence: 55, paces: [10] },
      { signs: { sun: 'aries', moon: 'cancer', rising: null }, score: 8.1, confidence: 70, paces: [10] },
    ]) {
      const share = yearbookCoverShare(yearbookCover(source))!;
      expect(parseYearbookCoverShare(new URL(yearbookCoverShareUrl(ORIGIN, share)!).searchParams)).toEqual(share);
      expect(parseYearbookCoverShare(params(yearbookCoverQuery({ ...share, ref: 'card' }, true)))).toEqual({ ...share, ref: 'card' });
      expect(yearbookCoverQuery({ ...share, ref: 'card' })).not.toContain('ref=');
      expect(yearbookCoverQuery({ ...share, ref: 'card' }, true)).toMatch(new RegExp(`&c=${source.confidence}&ref=card$`, 'u'));
    }
  });
});

describe('reading a cover card link', () => {
  it('takes one pace or twelve, each a whole number from 0 to 10', () => {
    for (let pace = 0; pace <= 10; pace += 1) expect(parseYearbookCoverShare(params(`s=leo&v=5.0&p=${pace}&c=55`))!.paces).toEqual([pace]);
    expect(parseYearbookCoverShare(params(`s=leo&v=5.0&p=${YEAR_PACES}&c=55`))!.paces).toEqual([7, 8, 6, 5, 6, 7, 8, 9, 7, 3, 6, 7]);
    // The commas read the same written plainly or encoded.
    expect(parseYearbookCoverShare(params(`s=leo&v=5.0&p=${YEAR_PACES.replaceAll(',', '%2C')}&c=55`))!.paces).toHaveLength(12);
    expect(parseYearbookCoverShare(params('s=leo&v=5.0&p=10,10,10,10,10,10,10,10,10,10,10,0&c=55'))!.paces.at(-1)).toBe(0);
  });

  it('takes the Sun alone, the Sun and Moon, or all three, and any listed ref word', () => {
    expect(parseYearbookCoverShare(params('s=leo&v=6.6&p=7&c=55'))).toEqual({ sun: 'leo', moon: null, rising: null, score: 6.6, paces: [7], confidence: 55, ref: null });
    expect(parseYearbookCoverShare(params('s=leo&m=scorpio&v=6.6&p=7&c=70'))).toMatchObject({ moon: 'scorpio', rising: null, confidence: 70 });
    expect(parseYearbookCoverShare(params('ref=chatgpt&c=70&p=7&v=0.0&r=libra&m=scorpio&s=leo'))).toEqual({ sun: 'leo', moon: 'scorpio', rising: 'libra', score: 0, paces: [7], confidence: 70, ref: 'chatgpt' });
    for (const ref of SHARE_REFS) expect(parseYearbookCoverShare(params(`s=leo&v=6.6&p=7&c=55&ref=${ref}`))!.ref).toBe(ref);
    expect(parseYearbookCoverShare(params('s=leo&v=10.0&p=10&c=70'))!.score).toBe(10);
  });

  it('takes the reading’s confidence as 55 or 70 alone, a Moon at either, and a rising sign only at 70', () => {
    expect(parseYearbookCoverShare(params('s=leo&v=6.6&p=7&c=55'))!.confidence).toBe(55);
    expect(parseYearbookCoverShare(params('s=leo&v=6.6&p=7&c=70'))!.confidence).toBe(70);
    expect(parseYearbookCoverShare(params('s=leo&m=scorpio&v=6.6&p=7&c=55'))).toMatchObject({ moon: 'scorpio', rising: null, confidence: 55 });
    expect(parseYearbookCoverShare(params('s=leo&m=scorpio&r=libra&v=6.6&p=7&c=70'))).toMatchObject({ rising: 'libra', confidence: 70 });
    // A rising sign takes a birth time and place, which read at 70.
    expect(parseYearbookCoverShare(params('s=leo&m=scorpio&r=libra&v=6.6&p=7&c=55'))).toBeNull();
    // Without its confidence a reading is not a cover.
    expect(parseYearbookCoverShare(params('s=leo&m=scorpio&r=libra&v=6.6&p=7'))).toBeNull();
    expect(parseYearbookCoverShare(params('s=leo&v=6.6&p=7'))).toBeNull();
    for (const confidence of ['', '40', '45', '60', '75', '95', '99', '0', '100', '070', '055', '70.0', '7e1', '+70', ' 70', '70 ', '70%', 'seventy', '55,70']) {
      expect(parseYearbookCoverShare(params(`s=leo&v=6.6&p=7&c=${encodeURIComponent(confidence)}`)), confidence).toBeNull();
    }
  });

  it('refuses a birth detail, a name, a place or any key it does not know', () => {
    for (const extra of ['d=1998-03-20', 'date=1998-03-20', 't=06:00', 'time=06:00', 'lat=51.5', 'lon=-0.12', 'place=London', 'tz=Europe%2FLondon', 'n=Sam', 'name=Test+Person', 'dedication=For+Sam', 'g=Z27G-ABCD-EFGH-JKMN-PQRS', 'gift=Z27G', 'code=Z27S', 'y=1998', 'conf=70', 'confidence=70', 'C=70', 'fbclid=IwAR0', 'utm_source=share', 'S=leo']) {
      expect(parseYearbookCoverShare(params(`s=leo&m=scorpio&r=libra&v=6.6&p=7&c=70&${extra}`)), extra).toBeNull();
    }
  });

  it('refuses a key given twice, or a missing Sun, score, pace or confidence', () => {
    for (const query of [
      's=leo&s=leo&v=6.6&p=7&c=70', 's=leo&v=6.6&v=6.6&p=7&c=70', 's=leo&v=6.6&p=7&p=7&c=70', 's=leo&m=scorpio&m=scorpio&v=6.6&p=7&c=70',
      's=leo&v=6.6&p=7&c=70&c=70', 's=leo&v=6.6&p=7&c=55&c=70', 's=leo&v=6.6&p=7&c=70&ref=card&ref=card',
      'v=6.6&p=7&c=70', 's=leo&p=7&c=70', 's=leo&v=6.6&c=70', 's=leo&v=6.6&p=7', 'm=scorpio&v=6.6&p=7&c=70', '',
    ]) {
      expect(parseYearbookCoverShare(params(query)), query).toBeNull();
    }
  });

  it('refuses a sign off the twelve, and a rising sign without the Moon', () => {
    for (const query of ['s=Leo&v=6.6&p=7&c=70', 's=ophiuchus&v=6.6&p=7&c=70', 's=leo&m=moon&v=6.6&p=7&c=70', 's=leo&m=scorpio&r=asc&v=6.6&p=7&c=70', 's=leo&r=libra&v=6.6&p=7&c=70', 's=&v=6.6&p=7&c=70']) {
      expect(parseYearbookCoverShare(params(query)), query).toBeNull();
    }
  });

  it('refuses a score that is not 0.0 to 10.0 with one decimal', () => {
    for (const score of ['6', '6.65', '6.', '.6', '06.6', '10.1', '11.0', '-1.0', '6,6', ' 6.6', '6.6 ', '1e1', 'NaN', '']) {
      expect(parseYearbookCoverShare(params(`s=leo&v=${encodeURIComponent(score)}&p=7&c=70`)), score).toBeNull();
    }
  });

  it('refuses paces that are not one or twelve whole numbers from 0 to 10', () => {
    const eleven = YEAR_PACES.split(',').slice(0, 11).join(',');
    for (const paces of ['11', '07', '-1', '1.5', '7,8', eleven, `${YEAR_PACES},7`, `${YEAR_PACES},`, `,${YEAR_PACES}`, YEAR_PACES.replace(',', ',,'), YEAR_PACES.replaceAll(',', ' '), YEAR_PACES.replaceAll(',', ', '), YEAR_PACES.replace('7', '70'), 'a', '']) {
      expect(parseYearbookCoverShare(params(`s=leo&v=6.6&p=${encodeURIComponent(paces)}&c=70`)), paces).toBeNull();
    }
  });

  it('refuses a ref word off the list', () => {
    for (const ref of ['', 'direct', 'tiktok', 'CARD', 'card ', 'chatgpt,card']) expect(parseYearbookCoverShare(params(`s=leo&v=6.6&p=7&c=70&ref=${encodeURIComponent(ref)}`)), ref).toBeNull();
  });
});

describe('the share page’s own address', () => {
  it('keeps the share’s keys in their order and clears everything else, a birth date and an app’s keys included', () => {
    expect(yearbookCoverCleanQuery(params(`fbclid=IwAR0&p=${YEAR_PACES}&c=70&d=1998-03-20&v=6.6&s=leo&name=Test+Person&m=scorpio&r=libra&ref=card`)))
      .toBe(`s=leo&m=scorpio&r=libra&v=6.6&p=${YEAR_PACES}&c=70&ref=card`);
    expect(yearbookCoverCleanQuery(params('c=55&s=leo&v=6.6&p=7'))).toBe('s=leo&v=6.6&p=7&c=55');
  });

  it('is nothing for a repeated key or a query that is not a share', () => {
    for (const query of ['s=leo&s=virgo&v=6.6&p=7&c=70', 's=leo&v=6.6&p=7&c=70&c=55', 's=leo&v=6.6&p=7&c=70&ref=tiktok', 's=leo&v=66&p=7&c=70', 's=leo&v=6.6&p=7', 's=leo&v=6.6&p=7&c=40', 's=leo&m=scorpio&r=libra&v=6.6&p=7&c=55', 'd=1998-03-20', '']) {
      expect(yearbookCoverCleanQuery(params(query)), query).toBe('');
    }
  });
});

describe('the cover card’s words', () => {
  it('print the signs line as the cover does', () => {
    expect(yearbookCoverSignsLine({ sun: 'leo', moon: 'scorpio', rising: 'libra' })).toBe('Sun in Leo · Moon in Scorpio · Libra rising');
    expect(yearbookCoverSignsLine({ sun: 'leo', moon: 'scorpio', rising: null })).toBe('Sun in Leo · Moon in Scorpio');
    expect(yearbookCoverSignsLine({ sun: 'leo', moon: null, rising: null })).toBe('Sun in Leo');
    expect(yearbookCoverSignsLine({ sun: 'leo', moon: null, rising: 'libra' })).toBe('Sun in Leo');
    expect(yearbookCoverSignsLine({ sun: null, moon: 'scorpio', rising: 'libra' })).toBe('');
    expect(yearbookCoverSignsLine(TIMED)).toBe(ALMANAC_WORDS.coverSigns(TIMED));
  });

  it('print the basis with the reading’s confidence label from the one rule, and nothing about the score or the tier', () => {
    expect(yearbookCoverBasis(70)).toBe('Slow planets across 2027 · Reading confidence 70%');
    expect(yearbookCoverBasis(55)).toBe('Slow planets across 2027 · Reading confidence 55%');
    for (const confidence of DAY_CONFIDENCES) {
      const basis = yearbookCoverBasis(confidence);
      expect(basis).toBe(ALMANAC_WORDS.shareBasis(readingConfidenceText(confidence)));
      expect(basis.endsWith(`Reading confidence ${confidence}%`)).toBe(true);
      expect(basis).not.toMatch(DASHES);
      expect(basis).not.toMatch(/\bof 10\b|\byear score\b|\bsupportive\b|\bbalanced\b|\bpressure\b/iu);
    }
  });

  it('share the score and its tier in plain words, with no price, dash or birth detail', () => {
    expect(yearbookCoverShareText({ score: 6.6 })).toBe('My 2027 almanac: 6.6 of 10, a supportive year');
    expect(yearbookCoverShareText({ score: 10 })).toBe('My 2027 almanac: 10.0 of 10, a wide open year');
    expect(yearbookCoverShareText({ score: 1.4 })).toBe('My 2027 almanac: 1.4 of 10, a year of heavy pressure');
    expect(ALMANAC_WORDS.shareTitle).toBe('Share your 2027 cover');
    expect(ALMANAC_WORDS.shareLede).toBe('A cover card of your 2027 score, sky emblem and signs, ready to post or send. It shows no name, dedication or birth details.');
    const words = [ALMANAC_WORDS.shareTitle, ALMANAC_WORDS.shareLede, ALMANAC_WORDS.shareImageKicker, ALMANAC_WORDS.shareImageTitle, ...[0, 2.5, 4, 6.6, 9].map((score) => yearbookCoverShareText({ score })), ...DAY_CONFIDENCES.map((confidence) => yearbookCoverBasis(confidence))];
    for (const text of words) {
      expect(text, text).not.toMatch(DASHES);
      expect(text, text).not.toMatch(/\$|\bcheckout\b|\bstripe\b|\bunlock|\bpreview\b|\bfull almanac\b|\bgift\b/iu);
    }
  });
});
