import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'preact-render-to-string';
import { keepCloseRoute } from './ProfileKeepClose';
import { nextLine, whenLabel } from './ProfilePeople';
import { takeCardFromLocation } from './ProfileCardInbox';
import ProfileIdentity from './ProfileIdentity';
import { chartHomeWheelInput } from './profile-home/ChartHomeWheel';
import PlacementList, { cardPlacements, chartPlacements } from '../components/PlacementList';
import ProfilePeople from './ProfilePeople';
import ProfileKeepClose from './ProfileKeepClose';
import ProfileCardInbox from './ProfileCardInbox';
import type { ChartCard } from '../lib/profile/card-link';
import type { PersonRow, UpcomingKind } from '../lib/profile/your-people';
import type { SavedChart } from '../lib/profile/schema';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const PIXEL = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

function chart(timeKnown: boolean, sun = 141.3): SavedChart {
  return {
    id: '0f6c3c7a-3a52-4d0e-9a3b-1d2e3f4a5b6c',
    name: 'Leo Sun · 1990-08-14',
    relationship: 'self',
    createdAt: '2026-09-01T00:00:00.000Z',
    updatedAt: '2026-09-01T00:00:00.000Z',
    birth: { date: '1990-08-14', time: timeKnown ? '09:30' : null, timeKnown, place: null },
    summary: {
      engineVersion: 'fixture',
      utcISO: '1990-08-14T13:30:00.000Z',
      houseSystem: 'whole',
      bodies: [
        { body: 'Sun', lon: sun, retrograde: false },
        { body: 'Moon', lon: 61.1, retrograde: false },
      ],
      angles: { asc: 133.6, mc: 40 },
      flags: [],
    },
  };
}

describe('your page header', () => {
  it('draws all three states before the browser has been read, under one headline', () => {
    const html = render(
      <ProfileIdentity
        sunSignLines={{ leo: 'Today may draw more attention to daily work.' }}
        datedSunSignLines={{ leo: 'The December 10, 2026 edition may draw more attention to daily work.' }}
        editionDate="2026-12-10"
      />,
    );
    // ProfilePrepaint marks the state on the root; the stylesheet shows it.
    expect(html.match(/<h1\b/gu)).toHaveLength(1);
    expect(html).toContain('<span class="pf-home__title-text">This is where your chart lives.</span>');
    for (const state of ['none', 'sun', 'chart']) {
      expect(html).toContain(`data-pf-body="${state}"`);
      expect(html).toContain(`data-pf-rows="${state}"`);
    }
    // The twelve signs are links a guide's profile hook would also make.
    expect(html.match(/href="\/profile\/\?sun=[a-z]+"/gu)).toHaveLength(12);
    // Without a browser there is no edition day to trust: the line is dated.
    expect(html).toContain('>The December 10, 2026 edition may draw more attention to daily work.</span>');
    // Nothing that belongs to a chart marked as yours before one is read.
    expect(html).not.toContain('data-card-share-toggle');
    expect(html).not.toContain('data-today-lead');
    // No control that would do nothing yet: "Edit" and the photo disc become
    // buttons once the profile is read, so waiting for one waits for that.
    expect(html).not.toContain('aria-label="Edit profile"');
    expect(html).not.toMatch(/<button[^>]*aria-label="(?:Add|Change) profile photo"/u);
    // "Not your sign?" holds its place under the Sun ring, a button only
    // once a kept sign has been read.
    expect(html).toContain('<span class="pf-quiet pf-home__change" aria-hidden="true">Not your sign?</span>');
    expect(html).not.toMatch(/<button[^>]*>Not your sign\?<\/button>/u);
  });

  it('holds its place while the page and its fonts arrive', () => {
    const css = readFileSync(new URL('../styles/profile-home-states.css', import.meta.url), 'utf8');
    const rule = (selector: string) => css.slice(css.indexOf(`\n${selector} {`)).split('}')[0];
    // The photo disc and Edit stand against the right edge: their full size is there before the word is.
    expect(rule('.pf-home__me')).toMatch(/min-width: calc\(52px \+ 1\.65rem\);\s+min-height: 44px;/u);
    // A ch is narrower in the fallback face, so a width in ch wraps to another line until the site's own face is in.
    expect(rule('.pf-page--home .pf-home__lede')).toMatch(/max-width: [\d.]+rem;/u);
    expect(css).toMatch(/@media \(max-width: 400px\) \{\s+\.pf-page--home \[data-pf-body='sun'\] \.pf-home__lede \{ max-width: 21\.5rem; \}/u);
  });

  it('draws only what a saved chart settles on the wheel', () => {
    const known = chartHomeWheelInput(chart(true));
    expect(known.bodies.map((row) => row.body)).toEqual(['Sun', 'Moon']);
    expect(known.asc).toBe(133.6);
    expect(known.cusps?.[0]).toBe(120);
    const unknown = chartHomeWheelInput(chart(false));
    // With no birth time the date does not settle the Moon, the angles or the houses.
    expect(unknown.bodies.map((row) => row.body)).toEqual(['Sun']);
    expect([unknown.asc, unknown.mc, unknown.cusps]).toEqual([null, null, null]);
  });

  it('states Sun, Moon and rising only as far as the chart settles them', () => {
    expect(chartPlacements(chart(true)).map((row) => `${row.label} ${row.name}`)).toEqual([
      'Sun Leo', 'Moon Gemini', 'Rising Leo',
    ]);
    expect(chartPlacements(chart(false)).map((row) => row.label)).toEqual(['Sun']);
    expect(chartPlacements(chart(false, 120.3))).toEqual([]);
  });

  it('reads a received card by the same rule', () => {
    const received = (timeKnown: boolean): ChartCard => ({
      chart: {
        bodies: [{ body: 'Sun', lon: 141.3 }, { body: 'Moon', lon: 61.1 }],
        angles: timeKnown ? { asc: 133.6, mc: 40 } : null,
        houseSystem: 'whole',
        engineVersion: 'fixture',
      },
      label: 'Maya',
      timeKnown,
    });
    expect(cardPlacements(received(true)).map((row) => `${row.label} ${row.name}`)).toEqual([
      'Sun Leo', 'Moon Gemini', 'Rising Leo',
    ]);
    expect(cardPlacements(received(false)).map((row) => row.label)).toEqual(['Sun']);
    // A card's rising is good to the whole degree, so its title says no more.
    const html = render(<PlacementList placements={cardPlacements(received(true))} linked={false} />);
    expect(html).toContain('title="13° Leo"');
    expect(html).toContain('title="21°18′ Leo"');
  });

  it('lists placements in the homepage grammar: mono labels beside sign chips', () => {
    const html = render(<PlacementList placements={chartPlacements(chart(true))} />);
    expect(html).toContain('<dl class="pf-three">');
    expect(html).toContain('<dt class="mono--label">Sun</dt>');
    expect(html).toContain('href="/leo/"');
    expect(html).toContain('href="/gemini/"');
    expect(html.match(/class="chip"/gu)).toHaveLength(3);

    const unlinked = render(<PlacementList placements={chartPlacements(chart(true))} linked={false} />);
    expect(unlinked).not.toContain('href=');
    expect(render(<PlacementList placements={[]} />)).toBe('');
  });
});

describe('your people', () => {
  const person = (days: number, kind: UpcomingKind, name = 'Maya'): PersonRow => ({
    key: 'k',
    kind: 'saved',
    id: 'id',
    name,
    personalName: name || null,
    sunHue: null,
    next: { kind, at: new Date(2026, 9, 12), days },
  });

  it('says when, in plain words', () => {
    expect(whenLabel(0)).toBe('today');
    expect(whenLabel(1)).toBe('tomorrow');
    expect(whenLabel(18)).toBe('in 18 days');
  });

  it('distinguishes a birthday from a Sun return', () => {
    expect(nextLine(person(18, 'birthday'))).toBe('Birthday Oct 12');
    expect(nextLine(person(18, 'sun-return'))).toBe('Sun returns Oct 12');
  });

  it('renders nothing on the server, where there is no one to list yet', () => {
    expect(render(<ProfilePeople />)).toBe('');
    expect(render(<ProfileKeepClose />)).toBe('');
    expect(render(<ProfileCardInbox />)).toBe('');
  });
});

describe('keeping the page close', () => {
  it('offers the browser install when it can, else the right instruction', () => {
    expect(keepCloseRoute(WINDOWS, true)).toBe('install');
    expect(keepCloseRoute(IPHONE, false)).toBe('ios');
    expect(keepCloseRoute(PIXEL, false)).toBe('android');
    expect(keepCloseRoute(MAC, false)).toBe('desktop-mac');
    expect(keepCloseRoute(WINDOWS, false)).toBe('desktop');
  });
});

describe('a card arriving', () => {
  it('reads the card once and takes it out of the address bar', () => {
    const replaceState = vi.fn();
    const arrival = takeCardFromLocation(
      { hash: '#card=c1.bad', pathname: '/profile/', search: '' },
      { replaceState },
    );
    expect(arrival).toEqual({ state: 'invalid' });
    expect(replaceState).toHaveBeenCalledWith(null, '', '/profile/');
  });

  it('leaves any other fragment alone', () => {
    const replaceState = vi.fn();
    expect(takeCardFromLocation({ hash: '#saved-charts', pathname: '/profile/', search: '' }, { replaceState }))
      .toEqual({ state: 'none' });
    expect(replaceState).not.toHaveBeenCalled();
  });
});
