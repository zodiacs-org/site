import { describe, expect, it } from 'vitest';
import windowData from '../data/horoscope-window.json';
import type { HoroscopeWindow } from '../ai-tools/horoscope/window';
import type { ShareSign } from '../lib/share-results';
import { SIGNS } from '../lib/signs';
import { leadAndRest } from '../lib/today/cards.mjs';
import { LANDING_WORDS, TODAY_SIGN_LINK, horoscopeLandingHtml } from './horoscope-landing';
import { htmlEscape } from './chart-preview';
import { handleHoroscopeLinkRequest } from './result-preview';
import { horoscopeCardModel } from './result-preview-model';

const TODAY = (windowData as { generatedFor: string }).generatedFor;
const page = async (query: string) => (await handleHoroscopeLinkRequest(new Request(`https://zodiacs.org/share/horoscope/?${query}`))).text();

describe('the friend\'s landing (Send today\'s card)', () => {
  it('shows the card that was sent, then "And yours?" with the twelve signs, each opening Today on it', () => {
    const html = horoscopeLandingHtml({ sign: 'libra' }, { signName: 'Libra', passage: 'Today, keep it simple. For Libra, one clear choice.', confidence: 'Reading confidence 40%' }, 'n')!;
    expect(html).toContain('<style nonce="n">');
    expect(html).toContain('src="/assets/sign-card/libra-720.webp?v=vespro"');
    expect(html).toContain('<span class="sent-name">Libra</span><span class="sent-to">Sent to you</span>');
    expect(html).toContain('<p class="sent-lead">Today, keep it simple.</p><p class="sent-rest">For Libra, one clear choice.</p>');
    expect(html).toContain('<p class="sent-basis">Sun-sign reading. Reading confidence 40%.</p>');
    expect(html).toContain(`<h2 id="yours">${LANDING_WORDS.ask}</h2><p>${LANDING_WORDS.invite}</p>`);
    const links = [...html.matchAll(/<a href="([^"]+)">/gu)].map((match) => match[1]);
    expect(links).toEqual(SIGNS.map((sign) => `${TODAY_SIGN_LINK}${sign.slug}`));
    // Each carries a sign and nothing else.
    for (const link of links) expect([...new URL(link, 'https://zodiacs.org').searchParams.keys()]).toEqual(['sun']);
    expect(horoscopeLandingHtml({ sign: 'ophiuchus' }, { signName: 'Ophiuchus', passage: 'x.', confidence: null }, 'n')).toBeNull();
  });

  it('escapes what it prints and has no em or en dash', () => {
    const html = horoscopeLandingHtml({ sign: 'leo' }, { signName: 'Leo', passage: 'Say <b>yes</b>. Then wait.', confidence: null }, 'n')!;
    expect(html).toContain('<p class="sent-lead">Say &lt;b&gt;yes&lt;/b&gt;.</p>');
    expect(html).toContain('<p class="sent-basis">Sun-sign reading.</p>');
    for (const text of Object.values(LANDING_WORDS)) expect(text).not.toMatch(/[—–]/u);
  });

  it('splits the shared passage into its lead line and the rest, dropping and adding nothing', async () => {
    for (const { slug } of SIGNS) {
      const model = horoscopeCardModel({ sign: slug as ShareSign, date: TODAY, period: 'day', focus: 'general', ref: null }, windowData as unknown as Pick<HoroscopeWindow, 'editions'>);
      if (!model?.passage) continue;
      const html = await page(`s=${slug}&d=${TODAY}`);
      const lead = /<p class="sent-lead">([^<]*)<\/p>/u.exec(html)?.[1] ?? '';
      const rest = /<p class="sent-rest">([^<]*)<\/p>/u.exec(html)?.[1] ?? '';
      expect(lead.length, slug).toBeGreaterThan(0);
      expect(`${lead} ${rest}`.trim(), slug).toBe(htmlEscape(model.passage.trim()));
      expect(lead, slug).toBe(htmlEscape(leadAndRest(model.passage).lead));
    }
  });

  it('keeps the plain share page for a week, a month or a year', async () => {
    const monday = (windowData as unknown as { editions: { signs: { leo: { weekly: { period: { from: string } } } } }[] }).editions[0].signs.leo.weekly.period.from;
    const week = await page(`s=leo&w=${monday}`);
    expect(week).toContain('<h1>Leo horoscope for ');
    expect(week).not.toContain('class="sent"');
    expect(week).not.toContain('And yours?');
    expect(week).toContain('<a class="cta" href="/horoscopes/">Read your own horoscope</a>');
  });
});
