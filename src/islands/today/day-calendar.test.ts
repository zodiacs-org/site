import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPersonalSkyWeather, saveCalendarFile } from './day-calendar';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const [day] = buildPersonalSkyWeather(
  [{ body: 'Sun', lon: 100 }, { body: 'Moon', lon: 245 }],
  [{ date: '2026-12-03', bodies: [{ body: 'Venus', lon: 100 }] }],
).days;

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('a day of the saved-chart reading as a calendar file', () => {
  it('saves a calendar file under the day\'s own name and lets go of it', async () => {
    vi.useFakeTimers();
    const link = { href: '', download: '', hidden: false, click: vi.fn(), remove: vi.fn() };
    const append = vi.fn();
    let file: Blob | null = null;
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('document', { createElement: () => link, body: { append } });
    vi.stubGlobal('window', { setTimeout: globalThis.setTimeout });
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: (blob: Blob) => { file = blob; return 'blob:day'; }, revokeObjectURL }));

    expect(saveCalendarFile(day)).toBe(true);
    expect(link.href).toBe('blob:day');
    expect(link.download).toMatch(/2026-12-03.*\.ics$/u);
    expect(link.hidden).toBe(true);
    expect(link.click).toHaveBeenCalledOnce();
    expect(link.remove).toHaveBeenCalledOnce();
    expect(file!.type).toBe('text/calendar;charset=utf-8');
    expect(await file!.text()).toContain('BEGIN:VCALENDAR');
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(30_000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:day');
  });

  it('says so when the browser refuses', () => {
    vi.stubGlobal('URL', Object.assign(class extends URL {}, { createObjectURL: () => { throw new Error('refused'); } }));
    expect(saveCalendarFile(day)).toBe(false);
  });

  it('sends nothing, and is fetched only with the saved-chart comparison', () => {
    const source = read('./day-calendar.ts');
    for (const forbidden of ['fetch(', 'XMLHttpRequest', 'sendBeacon', 'localStorage']) expect(source, forbidden).not.toContain(forbidden);
    const brief = read('./TodayBrief.tsx');
    const page = read('../../pages/today/index.astro');
    expect(brief).toContain("hasWeatherWindow ? import('./day-calendar').catch(() => null) : null");
    expect(brief).toContain('saveCalendar={weatherModule?.saveCalendarFile}');
    expect(brief).not.toMatch(/from '\.\/day-calendar'/u);
    expect(brief.replace(/^import type .*;$/gmu, '')).not.toMatch(/from '\.\.\/\.\.\/lib\/today\/sky-weather(?:-samples)?'/u);
    expect(page).toContain('upcomingDays={upcomingDays}');
    expect(page).toContain('weatherSamples={weatherSamples}');
  });
});
