import { describe, expect, it } from 'vitest';
import {
  GUIDE_BEGINNER_STARTERS,
  GUIDE_PAGE_STARTERS,
  followUpsFor,
  guideWelcome,
  pageStarters,
  skyGreeting,
  starterTopic,
  waitLinks,
} from './guide-conversation';

const LOCALES = ['en', 'es', 'pt', 'fr', 'it'] as const;
const DASHES = /[–—]/u;

const SKY = [
  { body: 'Sun', lon: 223, retrograde: false },
  { body: 'Moon', lon: 40, retrograde: false },
  { body: 'Mercury', lon: 230, retrograde: true },
  { body: 'Saturn', lon: 355, retrograde: true },
  { body: 'Mars', lon: 260, retrograde: false },
];

describe('Guide conversation copy', () => {
  it('offers three starters for every page group in every locale, with no dashes', () => {
    for (const locale of LOCALES) {
      for (const [topic, starters] of Object.entries(GUIDE_PAGE_STARTERS[locale])) {
        expect(starters, `${locale} ${topic}`).toHaveLength(3);
        for (const starter of starters) {
          expect(starter.trim(), `${locale} ${topic}`).toBe(starter);
          expect(starter, `${locale} ${topic}`).not.toMatch(DASHES);
        }
      }
    }
  });

  it('picks starters by the page group Guide already recognises', () => {
    expect(starterTopic('transits')).toBe('transits');
    expect(starterTopic('account')).toBe('default');
    expect(starterTopic(null)).toBe('default');
    expect(pageStarters('en', 'moon-sign')[0]).toBe('What does a Moon sign describe?');
  });

  it('greets with the Moon, the Sun and the planets retrograde right now', () => {
    expect(skyGreeting('en', SKY)).toBe(
      'The Moon is in Taurus today and the Sun is in Scorpio. Retrograde now: Mercury and Saturn. What would you like to know?',
    );
    expect(skyGreeting('en', SKY.map((body) => ({ ...body, retrograde: false }))))
      .toBe('The Moon is in Taurus today and the Sun is in Scorpio. What would you like to know?');
    for (const locale of LOCALES) {
      const line = skyGreeting(locale, SKY);
      expect(line, locale).toBeTruthy();
      expect(line, locale).not.toMatch(DASHES);
    }
    expect(skyGreeting('en', [{ body: 'Sun', lon: 1, retrograde: false }])).toBeNull();
  });

  it('asks when a retrograde ends only after an answer about retrogrades', () => {
    expect(followUpsFor('en', 'Mercury is retrograde until the 29th.')).toContain('When does it end?');
    expect(followUpsFor('en', 'The Moon describes your feelings.')).not.toContain('When does it end?');
    for (const locale of LOCALES) {
      const followUps = followUpsFor(locale, 'text');
      expect(followUps, locale).toHaveLength(3);
      for (const followUp of followUps) expect(followUp, locale).not.toMatch(DASHES);
    }
  });

  it('sends people to pages that exist in their own language while Guide is down', () => {
    expect(waitLinks('en')).toEqual({ daily: '/horoscopes/', chart: '/birth-chart/', privacy: '/privacy/' });
    expect(waitLinks('fr').daily).toBe('/fr/transits/');
    expect(waitLinks('es').daily).toBe('/es/horoscopes/');
  });
});

describe('Guide welcome by reader level', () => {
  it('leads the chart page with the reader\'s own Sun, Moon and rising at the Beginner level, without "Retrograde now"', () => {
    const offer = guideWelcome('en', 'birth-chart', 'beginner');
    expect(offer.starters[0]).toBe('What do my Sun, Moon and rising signs mean?');
    expect(offer.retrogrades).toBe(false);
    expect(skyGreeting('en', SKY, offer.retrogrades)).toBe(
      'The Moon is in Taurus today and the Sun is in Scorpio. What would you like to know?',
    );
    for (const [locale, sets] of Object.entries(GUIDE_BEGINNER_STARTERS)) {
      for (const [topic, starters] of Object.entries(sets ?? {})) {
        expect(starters, `${locale} ${topic}`).toHaveLength(3);
        for (const starter of starters) {
          expect(starter.trim(), `${locale} ${topic}`).toBe(starter);
          expect(starter, `${locale} ${topic}`).not.toMatch(DASHES);
        }
      }
    }
  });

  it('keeps the chart page\'s starters and whole greeting at Intermediate, Advanced and on a page without levels', () => {
    for (const level of ['intermediate', 'advanced', null] as const) {
      const offer = guideWelcome('en', 'birth-chart', level);
      expect(offer.starters, String(level)).toEqual(GUIDE_PAGE_STARTERS.en['birth-chart']);
      expect(offer.retrogrades, String(level)).toBe(true);
      expect(skyGreeting('en', SKY, offer.retrogrades), String(level)).toContain('Retrograde now: Mercury and Saturn.');
    }
  });

  it('changes nothing on other pages, or in languages the level switch is not in', () => {
    for (const locale of LOCALES) {
      for (const page of ['horoscopes', 'transits', 'learn', 'account', null]) {
        expect(guideWelcome(locale, page, 'beginner'), `${locale} ${page}`)
          .toEqual({ starters: pageStarters(locale, page), retrogrades: true });
      }
      if (locale === 'en') continue;
      expect(guideWelcome(locale, 'birth-chart', 'beginner'), locale)
        .toEqual({ starters: pageStarters(locale, 'birth-chart'), retrogrades: true });
    }
  });
});

describe('remembered sign in Guide questions', () => {
  it('names the sign instead of "my sign", and leaves other questions alone', async () => {
    const { withMySign, asksAboutMySign, MY_SIGN_COPY } = await import('./guide-conversation');
    expect(withMySign('en', 'What does this mean for my sign?', 'leo')).toBe('What does this mean for Leo?');
    expect(withMySign('en', 'What does this mean for my sign?', null)).toBe('What does this mean for my sign?');
    expect(withMySign('en', 'Should I read my Sun or my rising sign?', 'leo')).toBe('Should I read my Sun or my rising sign?');
    for (const locale of LOCALES) {
      const follow = followUpsFor(locale, 'text').find((prompt) => asksAboutMySign(locale, prompt));
      expect(follow, locale).toBeTruthy();
      expect(withMySign(locale, follow!, 'virgo'), locale).not.toBe(follow);
      expect(asksAboutMySign(locale, pageStarters(locale, 'horoscopes')[0]), locale).toBe(true);
      for (const value of Object.values(MY_SIGN_COPY[locale])) {
        const text = typeof value === 'function' ? value('Leo') : value;
        expect(text, locale).not.toMatch(DASHES);
      }
    }
  });
});
