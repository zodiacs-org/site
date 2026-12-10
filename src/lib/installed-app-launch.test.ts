import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { INSTALLED_APP_TODAY_PATH, INSTALLED_LAUNCH_SCRIPT } from './installed-app-launch.mjs';

interface Load {
  iosStandalone?: boolean;
  displayStandalone?: boolean;
  pathname?: string;
  search?: string;
  hash?: string;
  historyLength?: number;
  referrer?: string;
  navigationType?: string | null;
  matchMediaThrows?: boolean;
}

/** Runs the shipped script against one page load and returns where it sent the page, if anywhere. */
function launch(load: Load = {}): string | null {
  let replacedWith: string | null = null;
  const navigationType = load.navigationType === undefined ? 'navigate' : load.navigationType;
  runInNewContext(INSTALLED_LAUNCH_SCRIPT, {
    navigator: load.iosStandalone === undefined ? {} : { standalone: load.iosStandalone },
    window: {
      matchMedia: (query: string) => {
        if (load.matchMediaThrows) throw new Error('matchMedia unavailable');
        return { matches: query === '(display-mode: standalone)' && load.displayStandalone === true };
      },
    },
    location: {
      pathname: load.pathname ?? '/',
      search: load.search ?? '',
      hash: load.hash ?? '',
      replace: (url: string) => { replacedWith = url; },
    },
    history: { length: load.historyLength ?? 1 },
    document: { referrer: load.referrer ?? '' },
    performance: {
      getEntriesByType: (type: string) => (type === 'navigation' && navigationType !== null
        ? [{ type: navigationType }]
        : []),
    },
  });
  return replacedWith;
}

describe('installed app launch on the homepage', () => {
  it('sends the launch of an app added to an iPhone Home Screen to Today', () => {
    expect(launch({ iosStandalone: true })).toBe('/today/');
  });

  it('sends the launch of an app installed from Chrome or Edge to Today', () => {
    expect(launch({ displayStandalone: true })).toBe('/today/');
  });

  it('goes to the start address the manifest now names', () => {
    const manifest = JSON.parse(readFileSync(resolve('public/site.webmanifest'), 'utf8'));
    expect(INSTALLED_APP_TODAY_PATH).toBe(manifest.start_url);
  });

  it('leaves an ordinary browser tab on the homepage', () => {
    expect(launch()).toBeNull();
    expect(launch({ iosStandalone: false, displayStandalone: false })).toBeNull();
  });

  it('leaves the homepage alone when the app reaches it from inside, such as the logo', () => {
    expect(launch({ iosStandalone: true, referrer: 'https://zodiacs.org/today/', historyLength: 2 })).toBeNull();
    expect(launch({ iosStandalone: true, referrer: 'https://zodiacs.org/today/' })).toBeNull();
    expect(launch({ iosStandalone: true, historyLength: 2 })).toBeNull();
  });

  it('leaves a reload or a step back or forward on the homepage', () => {
    expect(launch({ iosStandalone: true, navigationType: 'reload' })).toBeNull();
    expect(launch({ iosStandalone: true, navigationType: 'back_forward' })).toBeNull();
  });

  it('still opens Today where the browser reports no navigation entry', () => {
    expect(launch({ iosStandalone: true, navigationType: null })).toBe('/today/');
  });

  it('leaves any other address alone', () => {
    expect(launch({ iosStandalone: true, search: '?ref=card' })).toBeNull();
    expect(launch({ iosStandalone: true, hash: '#registry' })).toBeNull();
    expect(launch({ iosStandalone: true, pathname: '/es/' })).toBeNull();
  });

  it('stays on the homepage when the browser cannot answer the display question', () => {
    expect(launch({ matchMediaThrows: true })).toBeNull();
  });
});
