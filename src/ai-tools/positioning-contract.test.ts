import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { starterGuide, starterPromptEntries, starterPrompts, welcomeLines } from './answer-delight';

/**
 * The ZOD-449 positioning contract for the Sky listing and the hosted welcome, as Dias approved the words on 7 December
 * 2026: a subtitle of at most 30 characters that leads with what a person can do, the three starter prompts, and an
 * About in plain English that names the Year Ahead Score out of 10, the compatibility score out of 100 and the Reading
 * confidence label. No copy here has an em or en dash, a coin or market pitch, a credit naming what wrote or powers it,
 * or a survey percentage. The pages of the site have their own checks.
 */
const ZOD_449_PROMPTS = ['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', 'Can my friend and I compare our charts and find something to talk about?'];

const read = (path: string) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8'));

const DASH = /[\u2013\u2014]/u;
/** A coin, token or market pitch, or a mystical promise (the site's voice rules). */
const PITCH = /\b(?:crypto(?:currenc(?:y|ies))?|tokens?|blockchain|nfts?|bitcoin|ethereum|wallets?|coins?|stock market|market timing|buy the dip|unlock your destiny|written in the stars|the universe wants|protect your energy)\b/iu;
/** A credit for the software behind the words ("powered by", "AI-generated", a language model). */
const CREDIT = /\b(?:powered|generated|written|answered|created)\s+by\b|\bAI[\s-]*(?:powered|generated|written)\b|\b(?:large\s+)?language\s+models?\b|\bLLMs?\b/iu;
/** A survey share given as a claim; a Reading confidence label that happens to read 63% is not one. */
const SURVEY = /\b63\s*(?:%|percent\b|per cent\b)/iu;
/** Words a newcomer would need explained, kept out of the About's opening line. */
const JARGON = /\b(?:nakshatras?|electional|ephemeris|ephemerides|synastry|sidereal|DE440|JPL|Placidus|MCP|UTC)\b/iu;
/** What a person can do, said first. */
const ACTION = /^(?:Check|Compare|Find|Plan|See|Read|Ask|Explore)\b/u;

function plain(copy: string, where: string) {
  expect(copy.trim().length, where).toBeGreaterThan(0);
  expect(copy, where).not.toMatch(DASH);
  expect(copy, where).not.toMatch(PITCH);
  expect(copy, where).not.toMatch(CREDIT);
  expect(copy.replace(/Reading confidence\s+63\s*%/giu, ''), where).not.toMatch(SURVEY);
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/u).filter(Boolean);

describe('ZOD-449 Sky listing', () => {
  const listing = read('plugins/zodiacs-sky/plugin.json');
  const ui = listing.extensions['com.openai'].interface;
  const interfaceManifest = read('plugins/zodiacs-sky/.codex-plugin/plugin.json');
  const marketplaceManifest = read('plugins/zodiacs-sky/.claude-plugin/plugin.json');
  const submission = read('integrations/chatgpt/chatgpt-app-submission.json');

  it('says the same words in every manifest and in the app submission', () => {
    for (const key of ['displayName', 'shortDescription', 'longDescription', 'capabilities', 'defaultPrompt']) expect(interfaceManifest.interface[key], key).toEqual(ui[key]);
    expect(interfaceManifest.description).toBe(listing.description);
    expect(marketplaceManifest.description).toBe(listing.description);
    expect(marketplaceManifest.displayName).toBe(ui.displayName);
    expect(submission.app_info.display_name).toBe(ui.displayName);
    expect(submission.app_info.subtitle).toBe(ui.shortDescription);
    expect(submission.app_info.description).toBe(ui.longDescription);
  });

  it('keeps every field of the listing plain', () => {
    for (const [where, copy] of [
      ['description', listing.description], ['subtitle', ui.shortDescription], ['About', ui.longDescription],
      ...ui.capabilities.map((capability: string) => ['capability', capability]), ...ui.defaultPrompt.map((prompt: string) => ['starter prompt', prompt]),
      ['release notes', listing.extensions['com.openai'].publication.release_notes],
      ['submission subtitle', submission.app_info.subtitle], ['submission description', submission.app_info.description],
    ] as [string, string][]) plain(copy, where);
  });

  it('leads with what a person can do, in a subtitle of at most 30 characters', () => {
    expect(ui.shortDescription.length).toBeLessThanOrEqual(30);
    for (const sentence of sentences(ui.shortDescription)) expect(sentence, 'subtitle').toMatch(ACTION);
    expect(listing.description).toMatch(ACTION);
    expect(ui.longDescription).toMatch(ACTION);
  });

  it('offers the three ZOD-449 starter prompts, which the hosted server offers with the birth date tools on', () => {
    expect(ui.defaultPrompt).toEqual(ZOD_449_PROMPTS);
    expect(interfaceManifest.interface.defaultPrompt).toEqual(ZOD_449_PROMPTS);
    for (const horoscope of [true, false]) expect(starterPrompts({ horoscope, birthTools: true })).toEqual(ZOD_449_PROMPTS);
  });

  it('names the two scores and the Reading confidence label in a plain About', () => {
    const about: string = ui.longDescription;
    expect(about).toContain('Year Ahead Score out of 10');
    expect(about).toContain('compatibility score out of 100');
    expect(about).toContain('Reading confidence');
    expect(about.split('\n')[0]).not.toMatch(JARGON);
    // No tool names: the About speaks to a person, not to an assistant.
    expect(about).not.toMatch(/\b[a-z]+_[a-z_]+\b/u);
  });
});

describe('ZOD-449 hosted welcome', () => {
  it.each([true, false].flatMap(horoscope => [true, false].flatMap(yearScore => [true, false].map(birthTools => ({ horoscope, yearScore, birthTools })))))(
    'offers only what the server offers, in plain words: %o', offers => {
      const starters = starterPrompts(offers);
      const welcome = welcomeLines(offers);
      const guide = starterGuide(offers);
      const where = JSON.stringify(offers);
      for (const copy of [...starters, ...starterPromptEntries(offers).flatMap(entry => [entry.title, entry.description]), welcome, guide]) plain(copy, where);
      expect(new Set(starters).size).toBe(3);
      expect(welcome).toMatch(/^Welcome to Zodiacs\. /u);
      expect(welcome.slice('Welcome to Zodiacs. '.length)).toMatch(ACTION);
      const said = `${starters.join(' ')} ${welcome} ${guide}`;
      if (offers.birthTools) expect(starters).toEqual(ZOD_449_PROMPTS);
      else expect(said).not.toMatch(/famous people|chart twins|compare/iu);
      if (!offers.horoscope) expect(said).not.toMatch(/horoscope/iu);
      if (!offers.yearScore) expect(said).not.toMatch(/year ahead score/iu);
    },
  );
});
