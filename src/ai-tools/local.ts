/** Developer companion: public-sky tools plus the existing local chart tools.
 * Stdio only. No listener, outbound requests, persistence or argument logging.
 */
// First: the local server calculates on JPL DE440 (src/lib/engine/server-de440.mjs), as the hosted runtime does.
import '../lib/engine/server-de440.mjs';
import { Transform } from 'node:stream';
import { StdioServerTransport, serveStdio } from '@modelcontextprotocol/server/stdio';
import { LIMITS } from '../mcp/bounds';
import { CAPABILITIES_INPUT, COMPARE_INPUT, NATAL_INPUT, PRIVACY, calculateNatalChart, compareCalculationRecords, describeLocalChartCapabilities, type ToolOutcome } from '../mcp/tools';
import { AI_RESULT_SCHEMA, AI_VERSION, READ_ONLY } from './contracts';
import { describeDe440Tools } from './de440-contract';
import { loadPlaceTable } from './features/place-table';
import { createAiServer } from './server';
import { normaliseToolCall, offeredTools, type AiDependencies } from './tools';
import { sanitizeProtocolMessage } from './sanitize';

function respond(run: () => ToolOutcome) {
  try {
    const result = run();
    return result.ok ? { content: [{ type: 'text' as const, text: JSON.stringify(result.value) }], structuredContent: result.value }
      : { isError: true, content: [{ type: 'text' as const, text: result.refusal }] };
  } catch {
    return { isError: true, content: [{ type: 'text' as const, text: 'The local calculation could not complete. No partial result is returned.' }] };
  }
}

// What this server registers: the public-sky tools createAiServer offers on these dependencies (no horoscope window and
// no switches) and the three local chart tools below. A call to any other tool name is not read (normaliseLine).
const DEPENDENCIES: AiDependencies = { placeTable: async () => loadPlaceTable() };
const OFFERED: ReadonlySet<string> = new Set([...offeredTools(DEPENDENCIES), 'get_local_chart_capabilities', 'calculate_natal_chart', 'compare_calculation_records']);

function build() {
  const server = createAiServer(DEPENDENCIES);
  server.registerTool('get_local_chart_capabilities', { description: `Local natal and comparison conventions, bounds and privacy. ${PRIVACY.assistant}`, inputSchema: CAPABILITIES_INPUT, annotations: READ_ONLY }, () => respond(() => {
    const outcome = describeLocalChartCapabilities();
    return outcome.ok ? { ok: true, value: { ...outcome.value, adapter: { name: 'zodiacs-developer', version: AI_VERSION, releaseStatus: 'unpublished-candidate', transport: 'stdio' } } } : outcome;
  }));
  server.registerTool('calculate_natal_chart', { description: `Calculate one natal chart locally; request output: record for an exportable receipt. Do not invent a birth time or place. ${PRIVACY.assistant}`, inputSchema: NATAL_INPUT, annotations: READ_ONLY }, args => respond(() => calculateNatalChart(args)));
  server.registerTool('compare_calculation_records', { description: `Compare two record strings locally. Pass the record field from calculate_natal_chart with output: record. Do not pass paths or URLs. Preserve evidence levels. ${PRIVACY.assistant}`, inputSchema: COMPARE_INPUT, annotations: READ_ONLY }, args => respond(() => compareCalculationRecords(args)));
  return server;
}

// What people write is read in the form each tool's schema takes before the SDK checks it (./friendly-input.ts):
// "June 15, 1990", "2:30 PM", "Leo". A value with no single reading keeps its sentence until the reply comes back.
const friendlyRefusals = new Map<string | number, { tool: string; message: string }>();
function normaliseLine(line: Buffer): Buffer {
  try {
    const message = JSON.parse(line.toString('utf8')) as { jsonrpc?: unknown; method?: unknown; id?: unknown; params?: { name?: unknown; arguments?: unknown } };
    // Only a call to a tool this server offers is read. Any other name reaches the SDK as sent and gets its unknown-tool
    // error, as before 0.7.2, never a format hint or a refusal for a tool this server does not have.
    if (typeof message.params?.name !== 'string' || !OFFERED.has(message.params.name)) return line;
    // The SDK's arguments record drops an own __proto__ before a local tool's strict schema runs.
    // All local tools reject this extra field. Refuse it at the stdio boundary without echoing it.
    const args = message.params?.arguments;
    if (message.jsonrpc === '2.0' && message.method === 'tools/call' && (typeof message.id === 'string' || typeof message.id === 'number')
      && args && typeof args === 'object' && Object.hasOwn(args, '__proto__')) {
      safeOutput.write(JSON.stringify({ jsonrpc: '2.0', id: message.id, error: { code: -32602, message: 'Invalid tool arguments.' } }) + '\n');
      return Buffer.alloc(0);
    }
    const friendly = normaliseToolCall(message);
    if (friendly.refusal && (typeof message.id === 'string' || typeof message.id === 'number') && typeof message.params?.name === 'string') {
      friendlyRefusals.set(message.id, { tool: message.params.name, message: friendly.refusal });
    }
    return friendly.changed ? Buffer.from(`${JSON.stringify(message)}\n`) : line;
  } catch { return line; }
}

/** The structured refusal for a reply the SDK's schema check refused, when the request held a value with no single reading. */
function friendlyRefusalFor(message: { id?: unknown; error?: unknown; result?: { isError?: boolean; structuredContent?: unknown } }) {
  if (typeof message.id !== 'string' && typeof message.id !== 'number') return undefined;
  const held = friendlyRefusals.get(message.id);
  friendlyRefusals.delete(message.id);
  if (!held || !(message.error || (message.result?.isError && !message.result.structuredContent))) return undefined;
  return { schema: AI_RESULT_SCHEMA, ok: false as const, tool: held.tool, error: { code: 'invalid-arguments', message: held.message } };
}

// Hold complete lines; discard oversized input and recover at the next newline.
let pending: Buffer[] = [], size = 0, dropping = false;
const gate = new Transform({ transform(chunk: Buffer, _encoding, done) {
  let start = 0;
  while (start < chunk.length) {
    const newline = chunk.indexOf(10, start);
    const end = newline < 0 ? chunk.length : newline + 1;
    const part = chunk.subarray(start, end); start = end;
    if (dropping) { if (newline >= 0) dropping = false; continue; }
    if (size + part.length > LIMITS.requestBytes) { pending = []; size = 0; dropping = newline < 0; continue; }
    pending.push(part); size += part.length;
    if (newline >= 0) { this.push(normaliseLine(Buffer.concat(pending, size))); pending = []; size = 0; }
  }
  done();
}, flush(done) { if (size) this.push(Buffer.concat(pending, size)); done(); } });
process.stdin.pipe(gate);
let output = '';
const safeOutput = new Transform({ transform(chunk, _encoding, done) {
  output += chunk.toString('utf8');
  let newline: number;
  while ((newline = output.indexOf('\n')) >= 0) {
    const line = output.slice(0, newline); output = output.slice(newline + 1);
    try {
      const parsed = JSON.parse(line);
      const friendly = friendlyRefusalFor(parsed);
      const message = (friendly ? { jsonrpc: parsed.jsonrpc, id: parsed.id, result: { isError: true, content: [{ type: 'text', text: JSON.stringify(friendly) }], structuredContent: friendly } } : sanitizeProtocolMessage(parsed)) as { result?: { tools?: unknown } };
      // The local server calculates on JPL DE440, as the hosted one does, so its tool list advertises the same result schema and sign change times.
      describeDe440Tools(message.result);
      this.push(JSON.stringify(message) + '\n');
    }
    catch { /* Never send non-protocol diagnostics on stdout. */ }
  }
  done();
} });
safeOutput.pipe(process.stdout);
const handle = serveStdio(build, { transport: new StdioServerTransport(gate, safeOutput, { maxBufferSize: LIMITS.requestBytes + 4096 }), onerror: () => {} });
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.once(signal, () => { void handle.close().then(() => process.exit(0), () => process.exit(1)); });
