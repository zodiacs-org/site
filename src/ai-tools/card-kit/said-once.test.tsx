import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { h, type FunctionComponent } from 'preact';
import { render } from 'preact-render-to-string';
import { executeAiTool } from '../tools';
import { loadPlaceTable } from '../features/place-table';
import type { AiToolName } from '../contracts';
import { NumerologyCard, RetrogradeCard, SkyFactCard, YearScoreCard } from '../features-panel/views';
import { Birthday, ChartTwins, Compatibility, FamousChart, Milestones, Occasion, SkyCalendar } from '../occasions-panel/views';
import { ChineseZodiac, Explainer, HoroscopePeriod, NatalChart, PersonalTransits } from '../readings-panel/views';
import committedWindow from '../../data/horoscope-window.json';
import committedMonths from '../../data/horoscope-months.json';
import committedProgram from '../../data/horoscope-program.json';

/**
 * Each line said once (0.7.4): on a card's first screen (everything outside its fold) the title is never said again
 * as the verdict, and no two lines of 20 characters or more say the same thing. The cards are the ones the browser
 * QA renders (tests/ai-cards-qa.ts), on the same answers; the horoscope panel's two are checked there.
 */
const NOW = new Date('2026-10-17T12:00:00Z');
const ALL_ON = {
  occasions: true, coverage: true, personal: true, yearScore: true, numerology: true, placeTable: async () => loadPlaceTable(), now: () => NOW,
  horoscopeWindow: async () => committedWindow as never, horoscopeMonths: async () => committedMonths, horoscopeProgram: async () => committedProgram as never,
};
const OCCASIONS = { occasions: true, now: () => NOW };
const ana = { name: 'Ana', birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 };
const luis = { name: 'Luis', birthDate: '1992-08-10', time: '21:15', zone: 'America/Mexico_City', latitude: 19.4326, longitude: -99.1332 };
type Fixture = [string, FunctionComponent<any>, AiToolName, Record<string, unknown>, object];
const FIXTURES: Fixture[] = [
  ['chart-comparison', Compatibility, 'get_compatibility', { a: ana, b: luis }, OCCASIONS],
  ['chart-comparison-long-names', Compatibility, 'get_compatibility', { a: { ...ana, name: 'Maximilien Robespierre' }, b: { name: 'Wilhelmina Featherstonehaugh', birthDate: '1992-08-10' } }, OCCASIONS],
  ['chart-comparison-famous', Compatibility, 'get_compatibility', { a: { name: 'Sam', birthDate: '1994-02-01' }, b: { famous: 'Frida Kahlo' } }, OCCASIONS],
  ['chart-comparison-friends', Compatibility, 'get_compatibility', { a: ana, b: luis, relationship: 'friends' }, OCCASIONS],
  ['chart-comparison-family', Compatibility, 'get_compatibility', { a: ana, b: { famous: 'Frida Kahlo' }, relationship: 'family' }, OCCASIONS],
  ['wedding', Occasion, 'get_occasion_sky', { occasion: 'wedding', date: '2027-06-12', time: '17:00', zone: 'Europe/Rome', latitude: 43.7696, longitude: 11.2558, place: 'Florence, Italy', names: 'Ana & Luis' }, OCCASIONS],
  ['wedding-best-days', Occasion, 'get_occasion_sky', { occasion: 'wedding', searchFrom: '2027-06-01', searchTo: '2027-06-30', zone: 'Europe/Rome', latitude: 43.7696, longitude: 11.2558, place: 'Florence, Italy' }, OCCASIONS],
  ['birthday', Birthday, 'get_birthday', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' }, OCCASIONS],
  ['birthday-cusp', Birthday, 'get_birthday', { date: '03-20' }, OCCASIONS],
  ['chart-twins', ChartTwins, 'find_chart_twins', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid' }, OCCASIONS],
  ['famous-chart', FamousChart, 'get_famous_chart', { name: 'Frida Kahlo' }, OCCASIONS],
  ['milestones', Milestones, 'get_life_milestones', { birthDate: '1997-03-15' }, OCCASIONS],
  ['sky-calendar', SkyCalendar, 'get_sky_calendar', {}, OCCASIONS],
  ['sky-fact-mercury', SkyFactCard, 'check_sky_fact', { kind: 'retrograde', body: 'Mercury', instant: '2026-12-07T14:00:00Z' }, ALL_ON],
  ['sky-fact-venus', SkyFactCard, 'check_sky_fact', { kind: 'retrograde', body: 'Venus', instant: '2026-12-07T14:00:00Z' }, ALL_ON],
  ['sky-fact-full-moon', SkyFactCard, 'check_sky_fact', { kind: 'phase', phase: 'full', date: '2026-12-24', zone: 'Asia/Bangkok' }, ALL_ON],
  ['sky-fact-sign', SkyFactCard, 'check_sky_fact', { kind: 'sign', body: 'Sun', sign: 'sagittarius', instant: '2026-12-07T14:00:00Z' }, ALL_ON],
  ['retrogrades', RetrogradeCard, 'get_retrograde_for_me', { birthDate: '1990-05-03' }, ALL_ON],
  ['retrogrades-mercury', RetrogradeCard, 'get_retrograde_for_me', { birthDate: '1990-05-03', planets: ['Mercury'] }, ALL_ON],
  ['year-score', YearScoreCard, 'get_year_score', { birthDate: '1990-05-03' }, ALL_ON],
  ['numerology', NumerologyCard, 'get_numerology', { birthDate: '1990-05-03' }, ALL_ON],
  ['natal', NatalChart, 'get_natal_chart', { birthDate: '1990-05-03', time: '08:30', zone: 'Europe/Madrid', latitude: 40.4168, longitude: -3.7038 }, ALL_ON],
  ['horoscope-period', HoroscopePeriod, 'get_horoscope_period', { sign: 'leo', period: 'month' }, ALL_ON],
  ['chinese-zodiac', ChineseZodiac, 'get_chinese_zodiac', { birthDate: '1990-05-03' }, ALL_ON],
  ['explainer', Explainer, 'explain_astrology', { topic: 'mercury retrograde' }, ALL_ON],
  ['personal-transits', PersonalTransits, 'get_personal_transits', { birthDate: '1990-05-03' }, ALL_ON],
];

/** The card's markup without its fold: what shows before anything is opened. */
function firstScreen(html: string): string {
  const start = html.indexOf('<details class="fold"');
  if (start < 0) return html;
  const tags = /<details\b|<\/details>/gu;
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0] === '</details>' ? -1 : 1;
    if (depth === 0) return html.slice(0, start) + html.slice(match.index + match[0].length);
  }
  return html.slice(0, start);
}
const text = (markup: string) => markup.replace(/<[^>]+>/gu, ' ').replace(/&#x27;|&#39;/gu, "'").replace(/&amp;/gu, '&').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** The lines a reader takes in at a glance: the title, verdict, summary, lead, sky alert, meta lines, next steps and fine print. */
function lines(html: string) {
  const shown = firstScreen(html);
  const pick = (pattern: RegExp) => [...shown.matchAll(pattern)].map((match) => text(match[1]));
  return {
    title: pick(/<h1[^>]*>([\s\S]*?)<\/h1>/gu)[0] ?? '',
    verdict: pick(/<p class="verdict">([\s\S]*?)<\/p>/gu)[0] ?? '',
    all: [
      ...pick(/<h1[^>]*>([\s\S]*?)<\/h1>/gu),
      ...pick(/<p class="(?:verdict|summary|lead|sky-alert|meta|fine)">([\s\S]*?)<\/p>/gu),
      ...pick(/<button[^>]*class="next-chip"[^>]*>([\s\S]*?)<\/button>/gu),
    ],
  };
}

const globals = globalThis as unknown as Record<string, unknown>;
beforeAll(() => {
  // The pictures and discs the built panels carry, as URLs here.
  const art = new Proxy({}, { get: (_target, key) => (typeof key === 'string' ? `https://zodiacs.org/assets/card-art/photo/${key}-1200.webp` : undefined) });
  const icons = new Proxy({}, { get: (_target, key) => (typeof key === 'string' ? `data:image/webp;base64,${key}` : undefined) });
  Object.assign(globals, { CARD_ART: art, FEATURES_ICONS: icons, OCCASIONS_ICONS: icons, READINGS_ICONS: icons });
});
afterAll(() => { for (const key of ['CARD_ART', 'FEATURES_ICONS', 'OCCASIONS_ICONS', 'READINGS_ICONS']) delete globals[key]; });

describe("each line said once on a card's first screen (0.7.4)", () => {
  it.each(FIXTURES)('%s', async (_name, Card, tool, args, dependencies) => {
    const result = await executeAiTool(tool, args, dependencies as never);
    if (!result.ok) throw new Error(JSON.stringify(result));
    const html = render(h(Card, { data: result.data, links: result.links }));
    const { title, verdict, all } = lines(html);
    expect(title.length).toBeGreaterThan(0);
    expect(verdict, 'the title said again as the verdict').not.toBe(title);
    const long = all.filter((line) => line.length >= 20);
    expect(long.filter((line, index) => long.indexOf(line) !== index), 'a line said twice').toEqual([]);
    // At most three one-tap next steps, each short.
    const chips = [...firstScreen(html).matchAll(/class="next-chip"[^>]*>([^<]*)</gu)].map((match) => match[1]);
    expect(chips.length).toBeLessThanOrEqual(3);
    for (const chip of chips) expect(chip.length, chip).toBeLessThanOrEqual(60);
  });
});
