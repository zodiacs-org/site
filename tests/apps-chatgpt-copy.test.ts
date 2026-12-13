// /apps/chatgpt/ and the /apps/ hub's ChatGPT row (ZOD-446): the words, the live listing links, the pictures and the share card.
// It lives outside src/pages/, where a .ts file is a route and the voice rules' phrase scan would read its own assertions.
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import captures from '../src/data/apps-chatgpt-showcase-images.json';
import { ART_CARD_MAX_BYTES, artPageCard, artPageCardAlt, artPageCardSpec } from '../src/lib/og-art-cards.mjs';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../src/pages/apps/chatgpt/index.astro');
const hub = read('../src/pages/apps/index.astro');
const record = read('../docs/platform/zodiacs-ai/CHATGPT-LISTING.md');
const LISTING = 'https://chatgpt.com/plugins/plugin_asdk_app_6ad073182c5c8191ac05ef000b65058c';
const DASHES = new RegExp(`[${String.fromCharCode(0x2013)}${String.fromCharCode(0x2014)}]`, 'u');
const count = (text: string, part: string) => text.split(part).length - 1;

type Picture = { file: string; width: number; height: number; bytes: number; sha256: string };
type Capture = Picture & { name: string; preview?: Picture; hero?: Picture; synthetic: boolean; noBrowserErrors: boolean; noOverflow: boolean };
const images = captures.images as Capture[];
const folder = new URL('../public/assets/ai/showcase/20261211/', import.meta.url);

describe('/apps/chatgpt/ copy', () => {
  it('has no en or em dash in the page, the hub, the pictures\' record or the listing record', () => {
    for (const [name, text] of [['page', page], ['hub', hub], ['pictures', JSON.stringify(captures)], ['record', record]]) expect(DASHES.test(text), name).toBe(false);
  });

  it('opens the live listing from the hero button and the first step on the page, and from the ChatGPT row on the hub', () => {
    expect(count(page, LISTING)).toBe(1);
    expect(page).toContain(`const listing = '${LISTING}';`);
    expect(count(page, 'href={listing}')).toBe(2);
    expect(page).toContain('installUrl: listing');
    expect(count(hub, LISTING)).toBe(1);
    expect(hub).toContain(`<a class="textlink" href="${LISTING}" target="_blank" rel="noopener">Open Zodiacs in ChatGPT`);
  });

  it('says the app is live without naming a version in the approval, and keeps Claude in review', () => {
    expect(page).toContain('<dd>Live in ChatGPT</dd>');
    expect(page).toContain('Yes. OpenAI approved the Zodiacs app and it is published in ChatGPT’s directory, by Zodiacs LLC.');
    // 0.7.5 is named once, for the panels the pictures were captured from; the hub names no version.
    expect(count(page, '0.7.5')).toBe(1);
    expect(page).toContain('These are captures of the real Zodiacs panels at version 0.7.5.');
    expect(page).not.toContain('0.7.3');
    expect(hub).not.toMatch(/0\.7\.[35]/u);
    expect(page).not.toMatch(/in review|awaiting OpenAI/iu);
    expect(page).toContain('The Claude directory listing is awaiting Anthropic’s review.');
    expect(hub).toContain('<div><dt>ChatGPT</dt><dd>Live in ChatGPT</dd></div>');
    expect(hub).toContain('<div><dt>Claude</dt><dd>Directory listing in review</dd></div>');
    expect(hub).toContain('Approved by OpenAI and published in ChatGPT’s directory.');
    expect(hub).not.toMatch(/awaiting OpenAI|Directory listings are currently in review/u);
  });

  it('records the 0.7.5 update as live, as the listing and the server showed it on 10 December 2026', () => {
    expect(record).toContain('Status: **Published**');
    expect(record).toContain("| Live version | 0.7.5, published in ChatGPT's directory, verified on 10 December 2026 |");
    expect(record).toContain('| Server | https://zodiacs.org/mcp, reporting 0.7.5 with 27 tools on 10 December 2026 |');
    expect(record).toContain("version 0.7.5 published in ChatGPT's directory, with the same three starter\nprompts");
    // The earlier live versions keep their dates.
    expect(record).toContain('saw "Version 0.7.3", the subtitle\n"Check the sky. Compare charts." and the three starter prompts below.');
    expect(record).toContain('Dias published the 0.7.0 package, approved by OpenAI, on\n3 December 2026');
    expect(record).toContain('(`RESUBMISSION-0.6.0.md`, 2 December 2026)');
    expect(record).not.toMatch(/\| In review \||is in review|awaiting OpenAI/u);
    // The hero names the moment its card was checked, and that ChatGPT shows that card now 0.7.5 is live.
    expect(page).toContain("const heroCaption = 'A real Zodiacs card, as ChatGPT shows it. Checked at 14:00 UTC on 11 December 2026.';");
  });

  it('records that the pictures are captures of the live 0.7.5 panels, checked against the server on 11 December 2026', () => {
    const paragraph = record.slice(record.indexOf('## What the pages say'), record.indexOf('When a later update is approved'));
    expect(paragraph.replace(/\s+/gu, ' ')).toContain('The four card pictures on `/apps/chatgpt/` are captures of the live 0.7.5 panels (`tests/apps-chatgpt-showcase-capture.ts`, checked byte for byte against `https://zodiacs.org/mcp` on 11 December 2026), and the page names 0.7.5 once, for them.');
    expect(count(paragraph, '0.7.5')).toBe(2);
    expect(paragraph.replace(/\s+/gu, ' ')).toContain('"A real Zodiacs card, as ChatGPT shows it", checked at 14:00 UTC on 11 December 2026.');
    expect(paragraph.replace(/\s+/gu, ' ')).toContain('The earlier captures of the 0.7.3 panels, taken on 8 December 2026, stay published in their own folder.');
    expect(captures.version).toBe('0.7.5');
    expect(captures.clock).toBe('2026-12-11T14:00:00.000Z');
    expect(new Set(images.map((image) => (image as unknown as { resourceUri: string }).resourceUri))).toEqual(new Set(['ui://zodiacs/features-v6.html', 'ui://zodiacs/occasions-v13.html']));
  });

  it('shows two friends compared, and says what partners get instead (docs/positioning/sky.md)', () => {
    expect(page).toContain("title: 'Two friends, and one question to ask each other.'");
    expect(page).toContain("description: 'Say friend, family or colleague and the reading stays on communication: how the two of you tend to interact, a communication score and one question to ask each other. Two adults who ask as partners get the overall score out of 100, attraction and long-term stability. Each comparison carries a Reading confidence label that says how specific the details were.'");
    expect(page).toContain("prompt: 'Use Zodiacs to compare my chart with my friend Mateo’s and find something to talk about. I’m Lucía, born 14 May 1994 at 9:15 in Seville, Spain. Mateo was born 4 August 1991, time unknown.', promptId: 'prompt-compare', copyLabel: 'Copy the two charts prompt'");
    // The alt text quotes the friends card: communication alone, and no overall score, verdict, attraction or stability.
    const alt = page.match(/\{ id: 'compare'.*alt: '([^']+)'/u)?.[1] ?? '';
    expect(alt).toContain('Lucía and Mateo as friends');
    expect(alt).toContain('“Communication 55 out of 100”, Reading confidence 60%');
    expect(alt).toContain('“When one of you wants to move fast, what does the other need first?”');
    expect(alt).not.toMatch(/attraction|stability|good match|score ring/iu);
  });

  it('links the Questions section to the support page\'s ChatGPT answers, keeping the six structured questions', () => {
    expect(count(page, 'href="/support/#chatgpt"')).toBe(1);
    expect(page).toContain('</dl>\n      <p class="cg-faq__more"><a class="textlink" href="/support/#chatgpt">Read more answers on the support page <span class="arr" aria-hidden="true">→</span></a></p>');
    expect(read('../src/pages/support/index.astro')).toContain('<h3 id="chatgpt">Using Zodiacs in ChatGPT</h3>');
    expect([...page.matchAll(/^ {2}\{ q: '/gmu)]).toHaveLength(6);
  });

  it('says what Zodiacs adds to a general chat reply, with no claim about what ChatGPT lacks', () => {
    expect(page).toContain('<p class="cg-lede">Ask about today’s sky, your birth chart, or two charts side by side. Zodiacs calculates planetary positions for the moment you ask, returns a reading or card you can check, and stores none of your birth details. No account needed.</p>');
    expect(page).toContain('<p class="kicker">Why add it</p><h2 id="contrast-title">Calculated on demand,<br /> not summarized.</h2><p>ChatGPT writes the conversation; Zodiacs supplies the astronomical calculation behind it, with the exact numbers and method one tap away.</p>');
    expect(page).toContain('<span>You ask</span><span>A general chat reply</span><span>With Zodiacs</span>');
    const rows = [
      ['Is Mercury retrograde right now?', 'May summarize recent articles or give a rough date range.', 'Exact yes or no for the minute you ask, Mercury’s sign and degree, and the exact minute its next retrograde begins. The fold names the engine, ephemeris, and a receipt.'],
      ['What is my Moon sign? I don’t know my birth time.', 'Can give one sign without checking whether the Moon changed signs that day.', 'Checks the full calendar day. If the Moon changed signs, it names both signs, says birth time decides, and reads only what the date supports.'],
      ['Are we compatible?', 'General sign-to-sign advice.', 'For friends, family or colleagues: how the two tend to interact, a communication score and one question to ask each other. For two adults comparing as partners: a score out of 100 from the closest contacts between both charts, with attraction and long-term stability. Each comes with a Reading confidence label showing how specific the details were.'],
    ];
    for (const [question, general, zodiacs] of rows) expect(page).toContain(`{ question: '${question}', general: '${general}', zodiacs: '${zodiacs}' }`);
    expect(page).toContain('<dt>How was that calculated?</dt><dd><p class="cg-contrast__who">A general chat reply</p><p>No calculation record to verify.</p></dd><dd><p class="cg-contrast__who">With Zodiacs</p><p>Positions come from JPL’s DE440 ephemeris through @zodiacs/engine, with the <a href="/methodology/">methodology page</a> one tap away and a receipt in the sky fact card’s fold.</p></dd>');
    expect(count(page, 'A general chat reply')).toBe(3);
    expect(page).not.toMatch(/from memory|remembers|recalled|no clock/iu);
    expect(page).toContain("const description = 'Zodiacs is live in ChatGPT. Ask if Mercury is retrograde, who shares your signs or how two charts compare. Calculated on demand, no account needed.';");
  });

  it('keeps the voice rules and the consumer boundary', () => {
    for (const text of [page, hub]) {
      expect(text).not.toMatch(/\bvibes\b|\bmush\b|\bproperly\b|shows its work|like a human/iu);
      expect(text).not.toMatch(/\bcrypto\w*|\btokens?\b|\bmarkets?\b|\bwallets?\b/iu);
    }
    // No price on the page while checkout is off (docs/positioning/site.md), structured data included.
    expect(page).not.toMatch(/\bprice\b|priceCurrency|offers:/u);
  });
});

describe('/apps/chatgpt/ share card', () => {
  it('shares its own art card (owner-directed, 2026-12-08), a 1200 x 630 JPEG under the art cards\' budget', async () => {
    expect(page).toContain("image={artPageCard('chatgpt')} imageAlt={artPageCardAlt('chatgpt')}");
    expect(page).toContain("import { artPageCard, artPageCardAlt } from '../../../lib/og-art-cards.mjs';");
    expect(artPageCard('chatgpt')).toBe('/assets/og/v8/tool/chatgpt.jpg');
    const bytes = readFileSync(new URL(`../public${artPageCard('chatgpt')}`, import.meta.url));
    expect(bytes.length).toBeLessThanOrEqual(ART_CARD_MAX_BYTES);
    const { format, width, height } = await sharp(bytes).metadata();
    expect({ format, width, height }).toEqual({ format: 'jpeg', width: 1200, height: 630 });
  });

  it('says what the card shows in one plain alt text, with the card\'s own words and no dash', () => {
    const spec = artPageCardSpec('chatgpt');
    expect(spec.kicker).toBe('Live in ChatGPT');
    expect(spec.title).toEqual(['What’s really in', 'your birth sky?']);
    expect(spec.line).toBe('Check Mercury retrograde, find famous chart twins, or compare two charts. Calculated live, no account.');
    expect(artPageCardAlt('chatgpt')).toBe('Live in ChatGPT: what’s really in your birth sky? Check Mercury retrograde, find famous chart twins, or compare two charts. Calculated live, no account. The Zodiacs app’s logo, the twelve zodiac signs in pastel circles, beside Mercury’s cratered, sunlit horizon under the golden loop of its retrograde path.');
    for (const words of [spec.kicker, ...spec.title, spec.line, spec.alt]) expect(DASHES.test(words), words).toBe(false);
  });
});

describe('/apps/chatgpt/ pictures', () => {
  const pictures = images.flatMap((image) => [image, image.preview, image.hero].filter((picture): picture is Picture => !!picture));

  it('records each picture on disk with its bytes and digest', () => {
    expect(images.map((image) => image.name)).toEqual(['sky-fact-mercury', 'chart-twins', 'comparison', 'year-score']);
    expect(pictures).toHaveLength(8);
    for (const picture of pictures) {
      const path = new URL(picture.file, folder);
      expect(statSync(path).size, picture.file).toBe(picture.bytes);
      expect(createHash('sha256').update(readFileSync(path)).digest('hex'), picture.file).toBe(picture.sha256);
    }
    for (const image of images) {
      expect(image.synthetic && image.noBrowserErrors && image.noOverflow, image.name).toBe(true);
      expect(image.width, image.name).toBe(750);
    }
  });

  it('keeps every picture within its byte budget, and the page within 520 KB', () => {
    const hero = images.find((image) => image.name === 'sky-fact-mercury')!.hero!;
    expect(hero.bytes).toBeLessThanOrEqual(90_000);
    // 4:5, as the frame the page gives it.
    expect(Math.abs(hero.width / hero.height - 0.8)).toBeLessThan(0.005);
    const previews = images.flatMap((image) => (image.preview ? [image.preview] : []));
    expect(previews).toHaveLength(3);
    for (const preview of previews) {
      expect(preview.bytes, preview.file).toBeLessThanOrEqual(110_000);
      expect(Math.abs(preview.width / preview.height - 0.8), preview.file).toBeLessThan(0.005);
    }
    for (const image of images) expect(image.bytes, image.file).toBeLessThanOrEqual(160_000);
    // The page shows the hero (twice, one file) and three previews; the full cards open only when asked for.
    expect(hero.bytes + previews.reduce((sum, preview) => sum + preview.bytes, 0)).toBeLessThanOrEqual(520_000);
  });

  it('names only recorded pictures on the page', () => {
    const named = [...page.matchAll(/image\('([a-z-]+)'(?:, '(preview|hero)')?\)/gu)].map(([, name, variant]) => [name, variant]);
    expect(named.length).toBeGreaterThanOrEqual(8);
    for (const [name, variant] of named) {
      const image = images.find((entry) => entry.name === name);
      expect(image, name).toBeDefined();
      if (variant) expect(image![variant as 'preview' | 'hero'], `${name} ${variant}`).toBeDefined();
    }
    expect(page).toContain("const assetRoot = '/assets/ai/showcase/20261211/';");
  });
});
