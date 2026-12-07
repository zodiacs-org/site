import { mkdir, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { resolve } from 'node:path';
import mdx from '@astrojs/mdx';
import preact from '@astrojs/preact';
import { build } from 'astro';
import { parse, type DefaultTreeAdapterTypes as Html } from 'parse5';
import { beforeAll, describe, expect, it } from 'vitest';
import ledger from '../docs/claims/ledger.json';
import { jsonLdBlocks, jsonLdNodes, sitemapEntries } from './thesis-crawl-lib.mjs';
import fixture from './fixtures/simastry-privacy.json';

const policyUrl = 'https://zodiacs.org/app/privacy/';
// The day this revision goes up; the page, its sitemap entry and this test move together.
const publicationDate = '2026-12-07';
const readableDate = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  .format(new Date(`${publicationDate}T00:00:00Z`));

function elements(node: Html.Node): Html.Element[] {
  if (!('childNodes' in node)) return [];
  const children = node.childNodes.flatMap(elements);
  return 'tagName' in node ? [node, ...children] : children;
}

function textContent(node: Html.Node): string {
  if ('value' in node) return node.value;
  return 'childNodes' in node ? node.childNodes.map(textContent).join('') : '';
}

function normalizedText(node: Html.Node) {
  return textContent(node).replace(/\s+/gu, ' ').trim();
}

function attribute(element: Html.Element, name: string) {
  return element.attrs.find((attr) => attr.name === name)?.value;
}

function hasClass(element: Html.Element, name: string) {
  return (attribute(element, 'class') ?? '').split(/\s+/u).includes(name);
}

describe('Simastry release privacy disclosures', () => {
  let html: string;
  let sitemap: string;
  let main: Html.Element;
  let prose: Html.Element;

  beforeAll(async () => {
    // Build these two actual routes with the site's content collections in a fresh directory.
    const root = await mkdtemp(resolve('.privacy-test-'));
    try {
      await mkdir(resolve(root, 'src/pages/app'), { recursive: true });
      for (const path of ['content', 'content.config.ts', 'pages/app/privacy', 'pages/sitemap.xml.ts']) {
        await symlink(resolve('src', path), resolve(root, 'src', path));
      }
      await build({ root, configFile: false, site: 'https://zodiacs.org', integrations: [mdx(), preact()], logLevel: 'error' });
      html = await readFile(resolve(root, 'dist/app/privacy/index.html'), 'utf8');
      sitemap = await readFile(resolve(root, 'dist/sitemap.xml'), 'utf8');
      main = elements(parse(html)).find((element) => element.tagName === 'main')!;
      prose = elements(main).find((element) => hasClass(element, 'prose'))!;
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  }, 120_000);

  it('carries the pinned Simastry policy block for block', () => {
    // The page keeps its own title and its own date line; every other heading, paragraph and item is Simastry's.
    const blocks = elements(prose)
      .filter((element) => /^(?:h[1-6]|p|li)$/u.test(element.tagName) && !hasClass(element, 'method-updated'))
      .map((element) => [element.tagName, normalizedText(element)]);
    expect(blocks).toEqual(fixture.policy);
  });

  it('links what the policy links, and the contact address', () => {
    const links = elements(prose)
      .filter((element) => element.tagName === 'a')
      .map((element) => [normalizedText(element), new URL(attribute(element, 'href') ?? '', policyUrl).href]);
    expect(links.filter(([, href]) => !href.startsWith('mailto:'))).toEqual(fixture.links);
    expect(links.filter(([, href]) => href.startsWith('mailto:'))).toEqual([['admin@zodiacs.org', 'mailto:admin@zodiacs.org']]);
  });

  it.each(['priv.ios-calendar', 'priv.ios-guide-first'])('%s cites the pinned Simastry revision', (id) => {
    const claim = ledger.claims.find((record) => record.id === id);
    const urls = claim?.evidence.flatMap((item) =>
      item.kind === 'external' && item.url?.startsWith(fixture.repository + '/') ? [item.url.split('#')[0]] : [],
    ) ?? [];
    const revision = `${fixture.repository}/blob/${fixture.revision}/`;
    expect(urls).toContain(revision + fixture.path);
    for (const url of urls) expect(url.startsWith(revision), url).toBe(true);
  });

  it('shows the publication date to readers and in the policy WebPage metadata', () => {
    const times = elements(main).filter((element) => element.tagName === 'time');
    expect(times.map(normalizedText)).toEqual([readableDate]);
    expect(attribute(times[0], 'datetime')).toBe(publicationDate);

    const blocks = jsonLdBlocks(html);
    expect(blocks.every((block) => !block.error)).toBe(true);
    const page = jsonLdNodes(blocks).filter((node) => node['@type'] === 'WebPage' && node.url === policyUrl);
    expect(page).toMatchObject([{ dateModified: publicationDate }]);
    // The address has been published since 26 November 2026 (#1186); this revision modifies it.
    expect(page[0]).not.toHaveProperty('datePublished');
  });

  it('lists the policy once with its publication date in the generated sitemap', () => {
    expect(sitemapEntries(sitemap, policyUrl)).toEqual([{ loc: policyUrl, lastmod: publicationDate }]);
  });

  it('uses no long dashes in the rendered policy', () => {
    expect(normalizedText(main)).not.toMatch(/[–—]/u);
  });
});
