import { mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import { build } from 'astro';
import { describe, expect, it, vi } from 'vitest';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

async function source(path: string): Promise<string> {
  return readFile(resolve(root, path), 'utf8');
}

describe('public legal identity', () => {
  it('associates Zodiacs.org with Zodiacs LLC across public trust surfaces', async () => {
    const [about, terms, privacy, homepage] = await Promise.all([
      source('src/pages/about/index.astro'),
      source('src/pages/terms/index.astro'),
      source('src/pages/privacy/index.astro'),
      source('src/pages/index.astro'),
    ]);

    expect(about).toContain('official website of <strong>Zodiacs LLC</strong>');
    expect(about).toContain('New Mexico limited liability company formed on August 11, 2026');
    expect(about).toContain("legalName: 'Zodiacs LLC'");
    expect(about).toContain("foundingDate: '2026-08-11'");
    expect(terms).toContain('<strong>Zodiacs LLC</strong>, a New Mexico limited liability company');
    expect(terms).toContain('Operator and applicable law');
    expect(terms).toContain('the operator of Zodiacs.org');
    expect(terms).not.toContain("operator's legal identity and a chosen governing jurisdiction");
    expect(privacy).toContain('<h2>Who operates this site</h2>');
    expect(privacy).toContain('Zodiacs LLC is the');
    expect(privacy).toContain('controller for that information');
    expect(homepage).toContain('Zodiacs.org is owned and operated by <a href="/about/">Zodiacs LLC</a>');
    expect(homepage).toContain("legalName: 'Zodiacs LLC'");
    expect(homepage).toContain("foundingDate: '2026-08-11'");
  });

  it('gives the support page the approved mailbox, the policy links and no form', async () => {
    const support = await source('src/pages/support/index.astro');
    expect(support).toContain('mailto:admin@zodiacs.org');
    expect(support.match(/mailto:[^"']+/gu)!.every((link) => link === 'mailto:admin@zodiacs.org')).toBe(true);
    for (const link of [
      '/privacy/', '/privacy/#ai-integrations', '/app/privacy/', '/terms/', '/developers/ai/', '/developers/support/',
      '/corrections/', '/methodology/', '/developers/', '/.well-known/security.txt', '/apps/chatgpt/',
    ]) expect(support).toContain(`href="${link}"`);
    expect(support).not.toMatch(/<form\b|<input\b/u);
    expect(support).not.toMatch(/[–—]/u);
    expect(support).toContain("const updated = '10 December 2026'");
    expect(support).toContain("const modifiedAt = '2026-12-10T00:00:00.000Z'");
  });

  it('answers the common questions about Zodiacs in ChatGPT on the support page', async () => {
    // As one line, so a phrase can be held across the template's line breaks.
    const support = (await source('src/pages/support/index.astro')).replace(/\s+/gu, ' ');
    expect(support).toContain('<a href="#chatgpt">');
    expect(support).toContain('<h3 id="chatgpt">Using Zodiacs in ChatGPT</h3>');
    expect(support).toContain('without a Zodiacs account or a sign-in');
    // Two adults: a friend, family or a colleague reads communication, with a question when neither is a famous person;
    // the overall score is for two adult partners, the default.
    expect(support).toContain('For two adults, say who the other person is to you: a friend, family or a colleague.');
    expect(support).toContain('Zodiacs then reads how the two of you tend to communicate and, when neither is a famous person, gives you a question to ask each other.');
    expect(support).toContain('The overall score out of 100, with attraction and long-term stability, is only for two adults comparing as partners.');
    expect(support).toContain('If you do not say, Zodiacs reads you as partners.');
    expect(support).toContain('Name your city or time zone');
    expect(support).toContain('Whether a card shows depends on your ChatGPT version and device.');
    // A reply usually carries a zodiacs.org link, not always (the /apps/chatgpt/ FAQ says usually).
    expect(support).toContain('start a new chat, or open a zodiacs.org link in the reply, if there is one.');
    expect(support).not.toContain('open the zodiacs.org link');
    expect(support).toContain('does not store or log them');
    expect(support).toContain('never carry a birth year, a birth time, a birthplace or the names you give');
    expect(support).toContain('not directed at children under 13 and gives no reading for a named child under 13');
  });

  it('keeps support form-free when the privacy footer offers email signup', async () => {
    const fixture = await mkdtemp(resolve(root, '.support-test-'));
    try {
      vi.stubEnv('DAILY_EMAIL_ENABLED', '0');
      vi.stubEnv('STANDALONE_WEEKLY_EMAIL_ENABLED', '1');
      vi.stubEnv('EMAIL_PROVIDER', 'buttondown');
      vi.stubEnv('BUTTONDOWN_API_KEY', 'test-only');
      await mkdir(resolve(fixture, 'src/pages'), { recursive: true });
      for (const path of ['content', 'content.config.ts', 'pages/support', 'pages/privacy']) {
        await symlink(resolve(root, 'src', path), resolve(fixture, 'src', path));
      }
      await build({ root: fixture, configFile: false, site: 'https://zodiacs.org', integrations: [mdx(), preact()], logLevel: 'error' });
      const rendered = (page: string) => readFile(resolve(fixture, 'dist', page, 'index.html'), 'utf8');
      expect(await rendered('privacy')).toMatch(/<form\b[^>]*data-placement="footer"/i);
      expect(await rendered('support')).not.toMatch(/<form\b/i);
    } finally {
      vi.unstubAllEnvs();
      await rm(fixture, { recursive: true, force: true });
    }
  }, 120_000);

  it('dates the changed legal pages to the public release date', async () => {
    const [about, terms, privacy] = await Promise.all([
      source('src/pages/about/index.astro'),
      source('src/pages/terms/index.astro'),
      source('src/pages/privacy/index.astro'),
    ]);

    // Terms and privacy were revised for the owner's approved Guide and
    // paste-address-only notices on 3 October. About changed on 16 October
    // (the design sweep: its page-name label removed, dash punctuation), and on
    // 19 November, when its contact section linked the support page.
    // Privacy changed again on 5 October, when the compute API it describes
    // gained the elections endpoint, and on 9 October, when it named the host's
    // 30-day request-log retention for the hosted MCP server, and on 14 October,
    // when it named the ?ref= on links from the Zodiacs app and the wording its
    // 0.5.0 tools switch on, and on 4 November, when its assistant paragraphs
    // said what the app's links carry, and on 5 November, when they said it
    // exactly: a birth year, a birth time, a birthplace or the names you give,
    // and on 6 November, when it named Gemini alongside ChatGPT and Claude,
    // and on 7 November, when a birthday became the one occasion it lists with no card link,
    // and on 13 November, when it said the account export includes saved pages and Living Chart moments,
    // and on 20 November, when it named the no-birth-time script and the pages that load Plausible, renamed
    // its assistant section and, with the terms, dropped the Registry wallet and purchase disclosures,
    // and on 28 November, when the owner accepted Vercel Web Analytics (GROWTH-2026-09-01),
    // and on 7 December, when it described the five anonymous funnel counts (ZOD-428).
    // Both changed on 7 December, when they gained the 2027 almanac's payment wording (Stripe as its
    // payment processor, the one-time price, delivery and refunds). Both changed on 16 December
    // to keep the disclosures available while sales are paused.
    // The privacy page changed again on 8 December, when it described the almanac's January edition and its
    // calendar file, shown in every build, and on 10 December, when it gained the owner-approved sentence on the
    // two signs this browser remembers: the one picked on Today and the one of the last guide read.
    expect(about).toContain("dateModified: '2026-11-19T00:00:00.000Z'");
    expect(terms).toContain("const updated = '16 December 2026'");
    expect(terms).toContain("const modifiedAt = '2026-12-16T00:00:00.000Z'");
    expect(privacy).toContain('<h2 id="ai-integrations">The Zodiacs app</h2>');
    expect(privacy).not.toContain('AI integration candidates');
    expect(privacy).toContain("const updated = '16 December 2026'");
    expect(privacy).toContain("const modifiedAt = '2026-12-16T00:00:00.000Z'");
  });
});
