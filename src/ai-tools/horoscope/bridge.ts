/**
 * The horoscope panel's link to its host. MCP Apps first (ui/initialize,
 * tool results, tools/call, ui/message); ChatGPT's window.openai globals when
 * present. Nothing is stored; the panel only reads results, asks for another
 * sign, and sends a starter question the person taps as their own message.
 */
export interface PanelToolResult {
  structuredContent?: unknown;
  _meta?: Record<string, unknown>;
  content?: { type: string; text?: string }[];
}

interface OpenAiGlobals {
  toolOutput?: unknown;
  toolResponseMetadata?: Record<string, unknown>;
  theme?: string;
  callTool?: (name: string, args: Record<string, unknown>) => Promise<PanelToolResult & { meta?: Record<string, unknown> }>;
  sendFollowUpMessage?: (message: { prompt: string }) => Promise<void> | void;
}

import { reportSizeChanges } from '../fit-height';
import { openLinksThroughHost } from '../open-links';

const openai = () => (window as unknown as { openai?: OpenAiGlobals }).openai;
const HOST_TIMEOUT_MS = 10_000;

export class HoroscopeBridge {
  private pending = new Map<string, { resolve: (value: any) => void; reject: (reason: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private serial = 0;
  private targetOrigin = '*';
  private ready = false;
  private serverTools = false;
  private stopSizing: () => void = () => {};
  private stopLinks: () => void = () => {};
  private listener = (event: MessageEvent) => {
    if (event.source !== window.parent || event.data?.jsonrpc !== '2.0') return;
    if (this.targetOrigin !== '*' && event.origin !== this.targetOrigin) return;
    const message = event.data;
    if (message.method === 'ui/notifications/tool-result') { this.onResult(message.params ?? {}); return; }
    if (message.method === 'ui/notifications/host-context-changed') { this.onTheme(message.params?.theme); return; }
    const request = this.pending.get(message.id);
    if (!request) return;
    if (message.id === 'zodiacs-horoscopes-1' && message.result && event.origin !== 'null') this.targetOrigin = event.origin;
    clearTimeout(request.timer);
    this.pending.delete(message.id);
    if (message.error) request.reject(new Error('The assistant could not open that reading.'));
    else request.resolve(message.result);
  };
  // On connect, read everything; after that, act only on what an update says changed.
  // ChatGPT sends updates for resizes and theme changes too, and replaying the
  // turn's first result then would undo a sign the person picked here.
  private globals = (event?: Event) => {
    const host = openai();
    if (!host) return;
    const changed = event ? (event as CustomEvent<{ globals?: OpenAiGlobals }>).detail?.globals : host;
    if (!changed) return;
    if (changed.toolOutput !== undefined || changed.toolResponseMetadata !== undefined) {
      this.onResult({ structuredContent: changed.toolOutput, _meta: changed.toolResponseMetadata });
    }
    if (changed.theme) this.onTheme(changed.theme);
  };

  constructor(private onResult: (result: PanelToolResult) => void, private onTheme: (theme: unknown) => void) {}

  connect() {
    this.globals();
    window.addEventListener('openai:set_globals', this.globals);
    if (window.parent === window) return;
    window.addEventListener('message', this.listener);
    this.request('ui/initialize', {
      protocolVersion: '2026-01-26',
      appInfo: { name: 'Zodiacs Horoscopes', version: '0.4.0' },
      appCapabilities: { availableDisplayModes: ['inline', 'fullscreen'] },
    }).then((result) => {
      this.ready = true;
      this.serverTools = !!result?.hostCapabilities?.serverTools;
      this.onTheme(result?.hostContext?.theme);
      window.parent.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/initialized' }, this.targetOrigin);
      // ChatGPT (window.openai) keeps the panel exactly as OpenAI reviewed it; it has its own bridge.
      if (!openai()) {
        this.stopSizing = reportSizeChanges((message) => window.parent.postMessage(message, this.targetOrigin));
        if (result?.hostCapabilities?.openLinks) this.stopLinks = openLinksThroughHost((url) => this.request('ui/open-link', { url }));
      }
    }).catch(() => {});
  }

  /**
   * Sends a starter question to the conversation as the person's own message: ChatGPT's sendFollowUpMessage first,
   * then MCP Apps' ui/message. A refusal or timeout lets the panel offer the words to copy.
   */
  async sendPrompt(text: string): Promise<'sent' | 'unavailable'> {
    const host = openai();
    if (typeof host?.sendFollowUpMessage === 'function') {
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        await Promise.race([
          host.sendFollowUpMessage({ prompt: text }),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('The assistant did not respond.')), HOST_TIMEOUT_MS); }),
        ]);
        return 'sent';
      } finally { clearTimeout(timer); }
    }
    if (!this.ready) return 'unavailable';
    const result = await this.request('ui/message', { role: 'user', content: [{ type: 'text', text }] });
    return result && !result.isError ? 'sent' : 'unavailable';
  }

  /** True when this host lets the panel ask for another sign itself. */
  canCall(): boolean {
    return typeof openai()?.callTool === 'function' || (this.ready && this.serverTools);
  }

  async callTool(args: Record<string, unknown>): Promise<PanelToolResult> {
    const host = openai();
    if (typeof host?.callTool === 'function') {
      const result = await host.callTool('get_horoscope', args);
      return { ...result, _meta: result?._meta ?? result?.meta };
    }
    if (!this.ready) throw new Error('This panel is not connected to an assistant.');
    return this.request('tools/call', { name: 'get_horoscope', arguments: args });
  }

  private request(method: string, params: unknown): Promise<any> {
    const id = `zodiacs-horoscopes-${++this.serial}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('The assistant did not respond. Try again.')); }, HOST_TIMEOUT_MS);
      this.pending.set(id, { resolve, reject, timer });
      window.parent.postMessage({ jsonrpc: '2.0', id, method, params }, this.targetOrigin);
    });
  }

  dispose() {
    window.removeEventListener('message', this.listener);
    window.removeEventListener('openai:set_globals', this.globals);
    this.stopSizing();
    this.stopLinks();
    for (const request of this.pending.values()) { clearTimeout(request.timer); request.reject(new Error('The panel closed.')); }
    this.pending.clear();
  }
}
