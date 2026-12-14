import { describe, expect, it } from 'vitest';
import { breadcrumbCanonicalErrors } from './breadcrumb-canonical-checks.mjs';

const canonicalOf = new Map([
  ['/', 'https://zodiacs.org/'],
  ['/es/', 'https://zodiacs.org/es/'],
  ['/es/tools/', 'https://zodiacs.org/es/tools/'],
  ['/tools/', 'https://zodiacs.org/tools/'],
  // A share page that declares the page it stands for.
  ['/c/abc/', 'https://zodiacs.org/compatibility/'],
]);
const item = (target, position = 1, label = 'es/tools/index.html') => ({ label, position, target });

describe('breadcrumb items are the canonical URLs of the pages they name (ZOD-497)', () => {
  it('passes canonical items, fragments into a page, other hosts and paths with no built page', () => {
    expect(breadcrumbCanonicalErrors([
      item('https://zodiacs.org/es/'),
      item('https://zodiacs.org/es/tools/', 2),
      item('https://zodiacs.org/', 1, 'tools/index.html'),
      item('https://zodiacs.org/tools/#calculators', 2, 'tools/index.html'),
      item('https://example.org/es'),
      item('https://zodiacs.org/app/'),
      item('https://zodiacs.org/api/v1/index.json'),
    ], canonicalOf)).toEqual([]);
  });

  it('fails a language home without its trailing slash', () => {
    expect(breadcrumbCanonicalErrors([item('https://zodiacs.org/es')], canonicalOf)).toEqual([
      'es/tools/index.html: breadcrumb 1 item https://zodiacs.org/es names /es/, whose canonical URL is https://zodiacs.org/es/',
    ]);
  });

  it('fails any page named by another URL than its canonical', () => {
    expect(breadcrumbCanonicalErrors([
      item('https://zodiacs.org/es/tools', 2),
      item('https://zodiacs.org/es/tools/?ref=crumb', 2),
      item('https://zodiacs.org/c/abc/', 3),
    ], canonicalOf)).toEqual([
      'es/tools/index.html: breadcrumb 2 item https://zodiacs.org/es/tools names /es/tools/, whose canonical URL is https://zodiacs.org/es/tools/',
      'es/tools/index.html: breadcrumb 2 item https://zodiacs.org/es/tools/?ref=crumb names /es/tools/, whose canonical URL is https://zodiacs.org/es/tools/',
      'es/tools/index.html: breadcrumb 3 item https://zodiacs.org/c/abc/ names /c/abc/, whose canonical URL is https://zodiacs.org/compatibility/',
    ]);
  });

  it('leaves an item that is not a URL to the other checks', () => {
    expect(breadcrumbCanonicalErrors([item(undefined), item('/es/'), item('')], canonicalOf)).toEqual([]);
  });
});
