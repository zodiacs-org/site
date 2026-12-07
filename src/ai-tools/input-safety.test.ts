import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createAiNodeHandler } from '../../api/_ai/runtime.mjs';
import { UNDER_13_REFUSAL, type AiToolName } from './contracts';
import { MINOR_COMPATIBILITY_REFUSAL } from './features/compatibility';
import { softenMinorPanel, HOROSCOPE_SIGNS } from './horoscope/reading';
import { nextDayPreview } from './horoscope-variety';
import { executeAiTool } from './tools';
import committedWindow from '../data/horoscope-window.json';
import type { HoroscopeWindow } from './horoscope/window';

const dependencies = {
  now: () => new Date('2026-12-04T12:00:00Z'),
  horoscopeWindow: async () => committedWindow as HoroscopeWindow,
  occasions: true, coverage: true, personal: true,
};

// Exercise the generated handler and the actual SDK validation in process, including its SSE reply.
async function hostedReply(name: AiToolName, args: Record<string, unknown>, version = '2025-06-18', meta?: Record<string, unknown>) {
  const handle = createAiNodeHandler({
    env: { ZODIACS_MCP_ENABLED: '1', ZODIACS_OCCASIONS_ENABLED: '1', ZODIACS_COVERAGE_ENABLED: '1', ZODIACS_PERSONAL_TOOLS_ENABLED: '1' },
    dependencies, rateLimit: async () => 'allowed', atomicQuota: async () => 'allowed', countUsage: async () => {},
  });
  let text = '';
  const res = { statusCode: 0, setHeader() {}, write(chunk: string) { text += chunk; }, end(chunk = '') { text += chunk; } };
  await handle({
    method: 'POST', url: '/mcp',
    headers: { host: 'zodiacs.org', 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'mcp-protocol-version': version, ...(meta ? { 'mcp-method': 'tools/call', 'mcp-name': name } : {}) },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args, _meta: meta } }),
  }, res);
  return { status: res.statusCode, message: JSON.parse(text.split('\n').find(line => line.startsWith('data: '))?.slice(6) ?? text) };
}

async function callHosted(name: AiToolName, args: Record<string, unknown>) {
  const { status, message } = await hostedReply(name, args);
  expect(status).toBe(200);
  return message.result;
}

describe('birth details across tool and SDK validation', () => {
  it.each([
    ['get_horoscope', { sign: 'invalid', zone: 'EST', birthDate: 'April 17, 2020' }, UNDER_13_REFUSAL],
    ['get_horoscope', { sign: 'invalid', zone: 'EST', birthDate: '03/04/2020' }, UNDER_13_REFUSAL],
    ['get_horoscope', { sign: 'invalid', birthDate: '2020-04-17' }, UNDER_13_REFUSAL],
    ['get_occasion_sky', { occasion: 'birthday', date: '04/05/2020' }, UNDER_13_REFUSAL],
    ['get_occasion_sky', { occasion: 'birthday', searchFrom: '04/05/2020', searchTo: '06/07/2020' }, UNDER_13_REFUSAL],
    ['get_occasion_sky', { occasion: 'birthday', searchFrom: '04/05/2020', searchTo: '2027-01-01' }, UNDER_13_REFUSAL],
    ['get_occasion_sky', { occasion: 'birthday', searchFrom: '04/05/2020' }, UNDER_13_REFUSAL],
    ['get_occasion_sky', { occasion: 'birthday', searchTo: '04/05/2020' }, UNDER_13_REFUSAL],
    ['get_compatibility', { a: { birthDate: '2010-06-15' } }, MINOR_COMPATIBILITY_REFUSAL],
    ['get_compatibility', { b: { birthDate: '15 June 2010' } }, MINOR_COMPATIBILITY_REFUSAL],
    ['get_compatibility', { b: { birthDate: '04/05/2010' } }, MINOR_COMPATIBILITY_REFUSAL],
    ['get_compatibility', { a: { birthDate: '2010-06-15' }, b: { birthDate: '2020-04-05' } }, UNDER_13_REFUSAL],
    ['get_astrocartography', { zone: 'EST' }, 'birthDate is required.'],
    ['get_natal_chart', { zone: 'EST' }, 'birthDate is required.'],
  ] as const)('gives the first applicable birth-date refusal for %s', async (name, args, message) => {
    const direct = await executeAiTool(name, args, dependencies);
    expect(direct).toMatchObject({ ok: false, tool: name, error: { code: 'invalid-request', message } });
    const hosted = await callHosted(name, args);
    expect(hosted.isError).toBe(true);
    expect(hosted.structuredContent).toEqual(direct);
    expect(hosted.content).toEqual([{ type: 'text', text: JSON.stringify(direct) }]);
  });

  it('gives the teen sign picker only a boolean as its age metadata', async () => {
    const picker = await callHosted('get_horoscope', { birthDate: '2010-06-15', birthTime: '08:15', birthZone: 'Asia/Tokyo', focus: 'love' });
    expect(picker.structuredContent.data).toMatchObject({ status: 'choose-sign', focus: 'general' });
    expect(picker._meta).toMatchObject({ 'zodiacs/horoscopePickerMinor': true });
    expect(picker._meta).not.toHaveProperty('zodiacs/horoscope');
    expect(JSON.stringify(picker._meta)).not.toMatch(/birthDate|birthTime|birthZone|2010-06-15|08:15|Asia\/Tokyo/);
    const adult = await callHosted('get_horoscope', { birthDate: '1990-06-15', focus: 'love' });
    expect(adult._meta['zodiacs/horoscopePickerMinor']).toBe(false);
    const dated = await callHosted('get_horoscope', { date: '2026-12-05' });
    expect(dated._meta).toMatchObject({ 'zodiacs/horoscopePickerMinor': false, 'zodiacs/horoscopePickerRequest': { date: '2026-12-05' } });
    expect(picker._meta['zodiacs/horoscopePickerRequest']).not.toHaveProperty('date');
  });

  it.each([
    { date: '04/05/2027' }, // both dates in the future
    { date: '05/12/2026' }, // one interpretation is still to come on the card clock
    { date: '01/12/2013' }, // both interpretations are already 13
    { date: '05/12/2013' }, // one interpretation is younger than 13
    { date: '04/05/20' }, // two possible centuries
    { searchFrom: '04/06/2027', searchTo: '07/08/2027' },
  ])('keeps the format hint for an unsettled or future birthday plan', async fields => {
    const args = { occasion: 'birthday', zone: 'America/Los_Angeles', ...fields };
    const direct = await executeAiTool('get_occasion_sky', args, dependencies);
    expect(direct).toMatchObject({ ok: false, error: { code: 'invalid-arguments', message: expect.stringContaining('YYYY-MM-DD') } });
    expect((await callHosted('get_occasion_sky', args)).structuredContent).toEqual(direct);
  });

  it('checks ambiguous birthday dates and window starts on the card clock', async () => {
    const now = () => new Date('2026-12-04T04:00:00Z');
    for (const fields of [{ date: '04/12/2026' }, { searchFrom: '04/12/2026', searchTo: '2027-01-01' }]) {
      const call = (zone: string) => executeAiTool('get_occasion_sky', { occasion: 'birthday', zone, ...fields }, { ...dependencies, now });
      expect(await call('Europe/London')).toMatchObject({ error: { message: UNDER_13_REFUSAL } });
      expect(await call('America/Los_Angeles')).toMatchObject({ error: { message: expect.stringContaining('YYYY-MM-DD') } });
    }
  });

  it.each([
    ['2021-01-01', undefined, -32000],
    ['2026-07-28', undefined, -32602],
    ['2099-01-01', { 'io.modelcontextprotocol/protocolVersion': '2099-01-01', 'io.modelcontextprotocol/clientCapabilities': {}, 'io.modelcontextprotocol/clientInfo': { name: 'fixture', version: '1' } }, -32022],
  ] as const)('keeps the SDK protocol error for %s even with invalid tool arguments', async (version, meta, code) => {
    const baseline = await hostedReply('get_horoscope', {}, version, meta);
    const refused = await hostedReply('get_horoscope', { birthDate: '04/05/2020' }, version, meta);
    expect(baseline.status).toBe(400);
    expect(baseline.message.error.code).toBe(code);
    expect(refused).toEqual(baseline);
    expect(refused.message).not.toHaveProperty('result');
    if (code === -32022) expect(refused.message.error.data.supported).toContain('2026-07-28');
  });

  it('gives a direct teen panel and a softened sign-switch panel the same readings and preview', async () => {
    const window = committedWindow as HoroscopeWindow;
    const date = window.generatedFor;
    const sign = HOROSCOPE_SIGNS.find(sign => nextDayPreview(window, sign, 'general', date, date)?.includes('partners and one-to-one relationships'));
    expect(sign).toBeDefined();
    const requested = { sign, date, zone: 'UTC' };
    const direct = await callHosted('get_horoscope', { ...requested, birthDate: '2010-06-15' });
    const followUp = await callHosted('get_horoscope', requested);
    const softened = softenMinorPanel(followUp._meta['zodiacs/horoscope']);
    expect(softened.extras?.preview).toContain('close friends and one-to-one connections');
    expect(softened).toEqual(direct._meta['zodiacs/horoscope']);
  });

  it('refuses an extra own key alongside a sign that needs normalization', async () => {
    const args = JSON.parse('{"sign":"LEO","__proto__":null}');
    const hosted = await callHosted('get_horoscope', args);
    expect(hosted.isError).toBe(true);
    expect(JSON.stringify(hosted)).not.toContain('__proto__');
  });
});

it('preserves strict validation at the developer stdio boundary too', () => {
  const params = { name: 'check_sky_fact', arguments: JSON.parse('{"kind":"Phase","phase":"full","date":"October 1, 2026","__proto__":null}') };
  const lines = [
    { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'fixture', version: '1' } } },
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 2, method: 'tools/call', params },
    { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: params.name, arguments: { kind: 'Phase', phase: 'full', date: 'October 1, 2026' } } },
  ];
  const entry = fileURLToPath(new URL('../../plugins/zodiacs-developer/mcp/server.mjs', import.meta.url));
  const run = spawnSync(process.execPath, [entry], { input: lines.map(line => JSON.stringify(line)).join('\n') + '\n', encoding: 'utf8', timeout: 10_000 });
  expect(run.status).toBe(0);
  const replies = run.stdout.trim().split('\n').map(line => JSON.parse(line));
  const refused = replies.find(reply => reply.id === 2);
  expect(refused.error.code).toBe(-32602);
  expect(JSON.stringify(refused)).not.toContain('__proto__');
  expect(replies.find(reply => reply.id === 3).result.structuredContent.ok).toBe(true);
});
