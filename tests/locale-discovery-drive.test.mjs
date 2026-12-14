import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  DAILY_BASE_LOCALES,
  DAILY_ROUTES,
  HOME_LOCALES,
  LOCALE_COPY,
  TOOLS_LOCALES,
  dailyLocaleCodes,
  dailyRouteFailures,
} from './locale-discovery-drive.mjs';
import {
  DAILY_READING_ROUTE_LOCALES,
  ENGLISH_ONLY_COPY,
  LOCALES,
  LOCALE_META,
  availableLocalesForPath,
  renderableLocalesForPath,
  t,
} from '../src/lib/i18n';
import { signDateRange } from '../src/lib/sign-display';

const route = '/horoscopes/capricorn/';
const published = () => dailyLocaleCodes(route).map((code) => LOCALE_META[code]);
const observedSpanishSign = () => ({
  path: '/es/horoscopes/capricorn/',
  lang: 'es',
  canonical: 'https://zodiacs.org/es/horoscopes/capricorn/',
  alternates: [
    ...published().map((meta) => [meta.hreflang, `https://zodiacs.org${meta.pathPrefix}${route}`]),
    ['x-default', 'https://zodiacs.org/horoscopes/capricorn/'],
  ],
  rail: published().map((meta) => [meta.htmlLang, meta.htmlLang === 'es' ? null : `${meta.pathPrefix}${route}`]),
  current: ['es'],
  width: 390,
  viewport: 390,
});

describe('locale browser evidence failure detection', () => {
  it('accepts a reciprocal daily route regardless of DOM link ordering', () => {
    const state = observedSpanishSign();
    state.alternates.reverse();
    state.rail.reverse();
    expect(dailyRouteFailures(state, 'es', route)).toEqual([]);
  });

  it('rejects a language rail that sends the reader to the translated homepage', () => {
    const state = observedSpanishSign();
    state.rail.find(([lang]) => lang === 'pt-BR')[1] = '/pt/';
    expect(dailyRouteFailures(state, 'es', route))
      .toContain('language switch falls back or offers an unavailable edition');
  });

  it('rejects a language rail that leaves out a published edition', () => {
    const state = observedSpanishSign();
    state.rail.pop();
    expect(dailyRouteFailures(state, 'es', route))
      .toContain('language switch falls back or offers an unavailable edition');
  });

  it('rejects a successful navigation that silently changes the sign or language', () => {
    const state = observedSpanishSign();
    state.path = '/horoscopes/aries/';
    state.lang = 'en';
    expect(dailyRouteFailures(state, 'es', route))
      .toEqual(expect.arrayContaining(['navigation changed the route', 'wrong document language']));
  });

  it('rejects invented daily availability in an unreleased language and an English canonical', () => {
    const held = LOCALES.find((locale) => !dailyLocaleCodes(route).includes(locale));
    expect(held).toBeDefined();
    const state = observedSpanishSign();
    state.alternates.push([LOCALE_META[held].hreflang, `https://zodiacs.org${LOCALE_META[held].pathPrefix}${route}`]);
    state.canonical = 'https://zodiacs.org/horoscopes/capricorn/';
    expect(dailyRouteFailures(state, 'es', route))
      .toEqual(expect.arrayContaining(['wrong reciprocal alternates', 'wrong canonical']));
  });

  it('rejects ambiguous current language markers and visible horizontal overflow', () => {
    const state = observedSpanishSign();
    state.current.push('pt-BR');
    state.width = 420;
    expect(dailyRouteFailures(state, 'es', route))
      .toEqual(expect.arrayContaining(['wrong current language marker', 'horizontal overflow']));
  });
});

// The drive runs in plain Node and cannot import src/lib/i18n; these hold
// what it derives and the words it expects to the site's own record.
describe('locale discovery drive expectations', () => {
  it('reads each daily route\'s languages from the site\'s own record', () => {
    expect(DAILY_BASE_LOCALES).toEqual(DAILY_READING_ROUTE_LOCALES);
    for (const path of Object.values(DAILY_ROUTES)) {
      expect(dailyLocaleCodes(path)).toEqual(availableLocalesForPath(path));
      expect(dailyLocaleCodes(path)).toEqual(renderableLocalesForPath(path));
    }
    expect(['en', ...TOOLS_LOCALES]).toEqual(availableLocalesForPath('/tools/'));
  });

  it('has the words every language released for a daily route prints', () => {
    const daily = [...new Set(Object.values(DAILY_ROUTES).flatMap(dailyLocaleCodes))];
    for (const code of [...new Set([...daily, ...TOOLS_LOCALES, ...HOME_LOCALES])]) {
      const copy = LOCALE_COPY[code];
      expect(copy, `LOCALE_COPY has no row for ${code}`).toBeDefined();
      expect(copy.today, `LOCALE_COPY.${code}.today`).toBe(t(code, 'today').replace(/^./u, (letter) => letter.toLocaleUpperCase(code)));
      if (code === 'en') continue;
      expect(copy.englishOnly, `LOCALE_COPY.${code}.englishOnly`).toEqual({ suffix: ENGLISH_ONLY_COPY[code].suffix, aria: ENGLISH_ONLY_COPY[code].aria });
      expect(copy.english, `LOCALE_COPY.${code}.english`).toBeTruthy();
      expect(copy.englishOnly.suffix).toContain(copy.english);
      expect(copy.englishOnly.aria).toContain(copy.english);
      expect(typeof copy.tools, `LOCALE_COPY.${code}.tools`).toBe(TOOLS_LOCALES.includes(code) ? 'string' : 'undefined');
    }
    // Russian menus leave the Birthday tool out (src/components/SiteNav.astro), so its row says null.
    const nav = readFileSync(new URL('../src/components/SiteNav.astro', import.meta.url), 'utf8');
    const withoutBirthday = ['ru'].filter((code) => new RegExp(`locale === '${code}'\\s*\\?\\s*NAV_TOOLS\\.filter\\(\\(tool\\) => tool\\.href !== '/birthday/'\\)`).test(nav));
    expect(withoutBirthday).toEqual(['ru']);
    for (const code of daily) {
      const copy = LOCALE_COPY[code];
      if (withoutBirthday.includes(code)) {
        expect(copy.birthday, `LOCALE_COPY.${code}.birthday`).toBeNull();
      } else {
        expect(copy.birthday, `LOCALE_COPY.${code}.birthday`).toBe(t(code, 'birthday'));
      }
      if (code === 'en') continue;
      if (!withoutBirthday.includes(code)) expect(copy.birthday).toContain(copy.english);
      expect(copy.capricornDates, `LOCALE_COPY.${code}.capricornDates`).toBe(signDateRange('capricorn', code));
    }
  });
});
