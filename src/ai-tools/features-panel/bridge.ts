/**
 * The feature cards panel's link to its host. MCP Apps first (ui/initialize
 * and tool results); ChatGPT's window.openai globals when present. Inline only:
 * displays the structured result it is given, calls no tools, stores nothing.
 */
import { reportSizeChanges } from '../fit-height';
import { openLinksThroughHost } from '../open-links';
import { LOCAL_PAGES_META, LocalLinks } from '../local-links';

export interface PanelToolResult {
  structuredContent?: unknown;
}

interface OpenAiGlobals {
  toolOutput?: unknown;
  toolResponseMetadata?: Record<string, unknown> | null;
  theme?: string;
  locale?: string;
  openExternal?: (payload: { href: string }) => Promise<unknown> | void;
}

const openai = () => (window as unknown as { openai?: OpenAiGlobals }).openai;

export class FeaturesBridge {
  private pending = new Map<string, { resolve: (value: any) => void; reject: (reason: Error) => void; timer: ReturnType<typeof setTimeout> }>();
  private serial = 0;
  private targetOrigin = '*';
  private mcpOpenLinks = false;
  private disposed = false;
  private stopSizing: () => void = () => {};
  private stopLinks: () => void = () => {};
  private localLinks = new LocalLinks();
  private stopLang: () => void = () => {};
  private applyTheme(value: unknown) {
    if (value === 'light' || value === 'dark') this.onTheme(value);
  }
  private installOpenAiLinks() {
    if (this.mcpOpenLinks) return;
    const openExternal = openai()?.openExternal;
    if (typeof openExternal !== 'function') return;
    this.stopLinks();
    this.stopLinks = openLinksThroughHost((href) => Promise.resolve().then(() => openExternal({ href })));
  }
  private listener = (event: MessageEvent) => {
    if (event.source !== window.parent || event.data?.jsonrpc !== '2.0') return;
    if (this.targetOrigin !== '*' && event.origin !== this.targetOrigin) return;
    const message = event.data;
    if (message.method === 'ui/notifications/tool-result') { this.localLinks.setPages(message.params?._meta?.[LOCAL_PAGES_META]); this.onResult(message.params ?? {}); return; }
    if (message.method === 'ui/notifications/host-context-changed') { this.applyTheme(message.params?.theme); this.localLinks.set(message.params?.locale); return; }
    const request = this.pending.get(message.id);
    if (!request) return;
    if (message.id === 'zodiacs-features-1' && message.result && event.origin !== 'null') this.targetOrigin = event.origin;
    clearTimeout(request.timer);
    this.pending.delete(message.id);
    if (message.error) request.reject(new Error('The assistant refused the request.'));
    else request.resolve(message.result);
  };
  private globals = (event?: Event) => {
    const changed = event ? (event as CustomEvent<{ globals?: OpenAiGlobals }>).detail?.globals : openai();
    if (!changed) return;
    if (changed.toolResponseMetadata) this.localLinks.setPages(changed.toolResponseMetadata[LOCAL_PAGES_META]);
    if (changed.toolOutput !== undefined) this.onResult({ structuredContent: changed.toolOutput });
    this.applyTheme(changed.theme);
    this.localLinks.set(changed.locale);
    this.installOpenAiLinks();
  };

  constructor(private onResult: (result: PanelToolResult) => void, private onTheme: (theme: 'light' | 'dark') => void) {}

  connect() {
    this.disposed = false;
    this.stopLang = this.localLinks.followDocumentLang();
    this.globals();
    window.addEventListener('openai:set_globals', this.globals);
    if (window.parent === window) return;
    window.addEventListener('message', this.listener);
    this.request('ui/initialize', {
      protocolVersion: '2026-01-26',
      appInfo: { name: 'Zodiacs Feature Cards', version: '0.1.0' },
      appCapabilities: { availableDisplayModes: ['inline'] },
    }).then((result) => {
      if (this.disposed) return;
      this.applyTheme(result?.hostContext?.theme);
      this.localLinks.set(result?.hostContext?.locale);
      window.parent.postMessage({ jsonrpc: '2.0', method: 'ui/notifications/initialized' }, this.targetOrigin);
      if (result?.hostCapabilities?.openLinks) {
        this.mcpOpenLinks = true;
        this.stopLinks();
        this.stopLinks = openLinksThroughHost((url) => this.request('ui/open-link', { url }));
      } else {
        this.installOpenAiLinks();
      }
      this.stopSizing();
      this.stopSizing = reportSizeChanges((message) => window.parent.postMessage(message, this.targetOrigin));
    }).catch(() => {});
  }

  private request(method: string, params: unknown): Promise<any> {
    const id = `zodiacs-features-${++this.serial}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error('The assistant did not respond.')); }, 10000);
      this.pending.set(id, { resolve, reject, timer });
      window.parent.postMessage({ jsonrpc: '2.0', id, method, params }, this.targetOrigin);
    });
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener('message', this.listener);
    window.removeEventListener('openai:set_globals', this.globals);
    this.mcpOpenLinks = false;
    this.stopSizing();
    this.stopLinks();
    this.stopLang();
    this.localLinks.dispose();
    for (const request of this.pending.values()) { clearTimeout(request.timer); request.reject(new Error('The panel closed.')); }
    this.pending.clear();
  }
}
