import { afterEach, describe, expect, it, vi } from 'vitest';
import { HoroscopeBridge } from './bridge';

/** A window the bridge can talk to: its own parent (standalone), or a parent that answers MCP Apps requests. */
function fakeWindow(options: { openai?: Record<string, unknown>; host?: (message: any, reply: (data: unknown) => void) => void } = {}) {
  const self = new EventTarget() as EventTarget & Record<string, unknown>;
  const parent = options.host ? { postMessage: (message: any) => options.host!(message, (data) => self.dispatchEvent(Object.assign(new Event('message'), { data, source: parent, origin: 'https://host.test' }))) } : self;
  Object.assign(self, { parent, openai: options.openai, postMessage: () => {} });
  return self;
}

afterEach(() => { vi.unstubAllGlobals(); });

describe('the horoscope panel\'s starter questions (0.7.2)', () => {
  it('go through ChatGPT\'s sendFollowUpMessage first, as the person\'s own message', async () => {
    const sendFollowUpMessage = vi.fn(async () => {});
    vi.stubGlobal('window', fakeWindow({ openai: { sendFollowUpMessage } }));
    const bridge = new HoroscopeBridge(() => {}, () => {});
    await expect(bridge.sendPrompt('Build my birth chart')).resolves.toBe('sent');
    expect(sendFollowUpMessage).toHaveBeenCalledWith({ prompt: 'Build my birth chart' });
  });

  it('go through MCP Apps\' ui/message once the host has answered ui/initialize', async () => {
    const sent: any[] = [];
    vi.stubGlobal('window', fakeWindow({ host: (message, reply) => {
      sent.push(message);
      if (message.id !== undefined) reply({ jsonrpc: '2.0', id: message.id, result: message.method === 'ui/initialize' ? { hostCapabilities: {} } : {} });
    } }));
    const bridge = new HoroscopeBridge(() => {}, () => {});
    bridge.connect();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await expect(bridge.sendPrompt('Which famous people share my Sun or Moon sign?')).resolves.toBe('sent');
    expect(sent.find((message) => message.method === 'ui/message')?.params).toEqual({ role: 'user', content: [{ type: 'text', text: 'Which famous people share my Sun or Moon sign?' }] });
    bridge.dispose();
  });

  it('say so, and never throw, when the panel is open with no host to send to', async () => {
    vi.stubGlobal('window', fakeWindow());
    const bridge = new HoroscopeBridge(() => {}, () => {});
    bridge.connect();
    await expect(bridge.sendPrompt('Is Mercury retrograde right now?')).resolves.toBe('unavailable');
  });

  it('reject when the host refuses ui/message, so the panel offers the words to copy', async () => {
    vi.stubGlobal('window', fakeWindow({ host: (message, reply) => {
      if (message.method === 'ui/initialize') reply({ jsonrpc: '2.0', id: message.id, result: { hostCapabilities: {} } });
      else if (message.id !== undefined) reply({ jsonrpc: '2.0', id: message.id, error: { code: -32601, message: 'Not supported' } });
    } }));
    const bridge = new HoroscopeBridge(() => {}, () => {});
    bridge.connect();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await expect(bridge.sendPrompt('Build my birth chart')).rejects.toThrow();
    bridge.dispose();
  });

  it('uses the copy fallback when the host reports an MCP Apps message error inside a result', async () => {
    vi.stubGlobal('window', fakeWindow({ host: (message, reply) => {
      if (message.id !== undefined) reply({ jsonrpc: '2.0', id: message.id, result: message.method === 'ui/message' ? { isError: true } : {} });
    } }));
    const bridge = new HoroscopeBridge(() => {}, () => {});
    bridge.connect();
    await Promise.resolve();
    await expect(bridge.sendPrompt('Build my birth chart')).resolves.toBe('unavailable');
    bridge.dispose();
  });
});
