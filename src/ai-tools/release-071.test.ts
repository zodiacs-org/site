import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import { readFileSync } from 'node:fs';
import { createAiNodeHandler } from './http';
import { AI_VERSION, STUDIO_URI, WIDGET_URI } from './contracts';
import { EXAMPLE } from './studio/model';
import { loadPlaceTable } from './features/place-table';
import { WIDGET_HTML } from '../../integrations/generated/sky-calendar.mjs';
import { STUDIO_HTML } from '../../integrations/generated/chart-studio.mjs';
import committedWindow from '../data/horoscope-window.json';
import committedMonths from '../data/horoscope-months.json';
import committedProgram from '../data/horoscope-program.json';
import type { HoroscopeWindow } from './horoscope/window';
import type { HoroscopeProgram } from '../lib/horoscope-program-types';

const window = async () => committedWindow as HoroscopeWindow;
const months = async () => committedMonths;
const program = async () => committedProgram as unknown as HoroscopeProgram;
const placeTable = async () => loadPlaceTable();

describe('Zodiacs 0.7.1 Store launcher, panels, and bundled skill', () => {
  let server: Server;
  let endpoint: string;

  beforeAll(async () => {
    const allowedHosts: string[] = [];
    const handle = createAiNodeHandler({
      de440: true,
      env: {
        ZODIACS_MCP_ENABLED: '1',
        ZODIACS_OCCASIONS_ENABLED: '1',
        ZODIACS_COVERAGE_ENABLED: '1',
        ZODIACS_YEAR_SCORE_ENABLED: '1',
        ZODIACS_SOLAR_RETURN_ENABLED: '1',
        ZODIACS_NUMEROLOGY_ENABLED: '1',
        ZODIACS_GOOD_DAYS_ENABLED: '1',
        ZODIACS_PERSONAL_TOOLS_ENABLED: '1',
      },
      allowedHosts,
      rateLimit: async () => 'allowed',
      atomicQuota: async () => 'allowed',
      countUsage: async () => undefined,
      dependencies: { horoscopeWindow: window, horoscopeMonths: months, horoscopeProgram: program, placeTable },
    });
    server = createServer((req, res) => { void handle(req, res); });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const host = `127.0.0.1:${(server.address() as { port: number }).port}`;
    allowedHosts.push(host);
    endpoint = `http://${host}/mcp`;
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  async function rpc(method: string, params: unknown) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', 'MCP-Protocol-Version': '2025-06-18' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
    });
    const text = await response.text();
    return JSON.parse(response.headers.get('content-type')?.includes('text/event-stream') ? text.split('\n').find((line) => line.startsWith('data: '))!.slice(6) : text);
  }

  it('makes get_horoscope the sole global Store launcher across all 27 DE440 tools', async () => {
    expect(AI_VERSION).toBe('0.7.1');
    expect(WIDGET_URI).toBe('ui://zodiacs/sky-events-v6.html');
    expect(STUDIO_URI).toBe('ui://zodiacs/chart-studio-v7.html');

    const tools = (await rpc('tools/list', {})).result.tools as {
      name: string;
      inputSchema?: { properties?: Record<string, unknown>; additionalProperties?: boolean };
      _meta?: { 'openai/ui'?: { entrypoints?: { type: string }[] }; ui?: { resourceUri?: string } };
    }[];
    expect(tools).toHaveLength(27);

    const globalTools = tools.filter((tool) => tool._meta?.['openai/ui']?.entrypoints?.some((entry) => entry.type === 'global'));
    expect(globalTools.map((tool) => tool.name)).toEqual(['get_horoscope']);

    for (const tool of tools) {
      if (tool._meta?.['openai/ui']?.entrypoints && tool.name !== 'get_horoscope') {
        expect(tool._meta['openai/ui'].entrypoints, tool.name).toEqual([{ type: 'thread' }]);
      }
    }

    // The sole global entrypoint accepts {} cleanly and opens the interactive sign picker.
    const launch = (await rpc('tools/call', { name: 'get_horoscope', arguments: {} })).result;
    expect(launch.isError).toBe(false);
    expect(launch.structuredContent).toMatchObject({ ok: true, tool: 'get_horoscope', data: { status: 'choose-sign' } });

    // Chart Studio keeps its zero-PII empty-only input schema and uses chart-studio-v7.
    const studio = tools.find((tool) => tool.name === 'open_chart_studio')!;
    expect(studio.inputSchema?.properties).toEqual({});
    expect(studio.inputSchema?.additionalProperties).toBe(false);
    expect(studio._meta?.ui?.resourceUri).toBe('ui://zodiacs/chart-studio-v7.html');
  });

  it('ships sky-events-v6 with ?ref=chatgpt/?ref=assistant link support and standalone defaults', () => {
    expect(WIDGET_HTML).toContain("url.searchParams.get('ref') === 'chatgpt'");
    expect(WIDGET_HTML).toContain("url.searchParams.get('ref') === 'assistant'");
    expect(WIDGET_HTML).toContain('https://zodiacs.org/horoscopes/');
    expect(WIDGET_HTML).toContain('https://zodiacs.org/birth-chart/');
    expect(WIDGET_HTML).toContain('maybeAutoLoad');
  });

  it('ships chart-studio-v7 with whole-sign default, engine 3.0.0, and 44px header/footer links', () => {
    expect(EXAMPLE.houseSystem).toBe('whole');
    expect(STUDIO_HTML).toContain('3.0.0');
    expect(STUDIO_HTML).toContain('.studio-header a{display:inline-flex;align-items:center;min-width:44px;min-height:44px');
    expect(STUDIO_HTML).toContain('.studio-footer a{display:inline-flex;align-items:center;justify-content:center;min-width:44px;min-height:44px');
  });

  it('covers all 27 live tools cleanly in the bundled explore-the-sky skill without dashes', async () => {
    const tools = (await rpc('tools/list', {})).result.tools as { name: string }[];
    const skill = readFileSync(new URL('../../plugins/zodiacs-sky/skills/explore-the-sky/SKILL.md', import.meta.url), 'utf8');
    for (const { name } of tools) {
      expect(skill, `SKILL.md mentions ${name}`).toContain(`\`${name}\``);
    }
    expect(skill).not.toMatch(/[–—]/u);
    expect(skill).toContain('separate tradition');
  });
});
