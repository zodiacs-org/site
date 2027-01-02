import { afterEach, describe, expect, it, vi } from 'vitest';

// email_subscribed is counted only once the server has accepted the sign-up
// (docs/ANALYTICS.md). This drives the real submit handler on a minimal form.

type Handler = (event: unknown) => unknown;

function setup(respond: () => Promise<{ ok: boolean }>) {
  const handlers: Record<string, Handler> = {};
  const element = (extra: Record<string, unknown> = {}) => ({ textContent: '', dataset: {}, ...extra });
  const button = element({ disabled: false, dataset: { label: 'Sign up', busyLabel: 'Sending' } });
  const status = element();
  const email = element({ validity: { valid: true }, value: 'visitor@example.com', reportValidity: () => true, focus: () => {} });
  const parts: Record<string, unknown> = {
    'button[type="submit"]': button,
    '[data-email-status]': status,
    'input[name="email"]': email,
    'input[name="sign"]:checked': null,
    '[data-success-copy]': element({ textContent: 'Check your inbox.' }),
    '[data-error-copy]': element({ textContent: 'Try again.' }),
  };
  const form = {
    action: '/api/email/subscribe',
    dataset: { placement: 'horoscopes' } as Record<string, string>,
    isConnected: true,
    addEventListener: (type: string, handler: Handler) => { handlers[type] = handler; },
    querySelector: (selector: string) => parts[selector] ?? null,
    querySelectorAll: () => [],
    closest: () => null,
    reportValidity: () => true,
    reset: vi.fn(),
  };
  const track = vi.fn();
  vi.stubGlobal('window', { zodiacsAnalytics: { track }, addEventListener: () => {} });
  vi.stubGlobal('document', {
    querySelectorAll: (selector: string) => (selector === '[data-email-capture]' ? [form] : []),
  });
  vi.stubGlobal('FormData', class { [Symbol.iterator]() { return [][Symbol.iterator](); } });
  const fetch = vi.fn(respond);
  vi.stubGlobal('fetch', fetch);
  return {
    track,
    fetch,
    status,
    submit: () => handlers.submit({ preventDefault: () => {} }) as Promise<void>,
  };
}

async function load() {
  vi.resetModules();
  const { enhanceEmailCapture } = await import('./capture-enhancement.js');
  enhanceEmailCapture();
}

describe('email_subscribed', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fires once with the placement after the server accepts the sign-up', async () => {
    const page = setup(async () => ({ ok: true }));
    await load();
    await page.submit();
    expect(page.fetch).toHaveBeenCalledTimes(1);
    expect(page.track).toHaveBeenCalledTimes(1);
    expect(page.track).toHaveBeenCalledWith('email_subscribed', { placement: 'horoscopes' });
    expect(page.status.textContent).toBe('Check your inbox.');
  });

  it('does not fire when the server refuses the sign-up', async () => {
    const page = setup(async () => ({ ok: false }));
    await load();
    await page.submit();
    expect(page.fetch).toHaveBeenCalledTimes(1);
    expect(page.track).not.toHaveBeenCalled();
    expect(page.status.textContent).toBe('Try again.');
  });

  it('does not fire when the request fails', async () => {
    const page = setup(async () => { throw new TypeError('offline'); });
    await load();
    await page.submit();
    expect(page.track).not.toHaveBeenCalled();
    expect(page.status.textContent).toBe('Try again.');
  });

  it('never sends the email address', async () => {
    const page = setup(async () => ({ ok: true }));
    await load();
    await page.submit();
    expect(JSON.stringify(page.track.mock.calls)).not.toContain('visitor@example.com');
  });
});

// The daily email's sign is chosen for the reader only from their own chart:
// someone else's chart, or one opened from a link, leaves it unselected.
describe('the sign a chart chooses for the daily email', () => {
  function surfaceAfter(detail: Record<string, unknown>) {
    const listeners: Record<string, Handler> = {};
    const radios = ['', 'gemini', 'leo'].map((value) => ({
      value, checked: value === '', defaultChecked: value === '', dataset: { signName: value ? value[0].toUpperCase() + value.slice(1) : '' },
    }));
    const title = { textContent: 'Your daily horoscope', dataset: { defaultTitle: 'Your daily horoscope', personalTitle: 'Your {sign} day ahead' } };
    const summary = { hidden: true, dataset: { summaryTemplate: 'Using your Sun sign: {sign}' } };
    const summaryCopy = { textContent: '' };
    const chooser = { hidden: false };
    const change = { setAttribute: vi.fn() };
    const parts: Record<string, unknown> = {
      '[data-email-title]': title,
      '[data-email-sign-summary]': summary,
      '[data-email-sign-summary-copy]': summaryCopy,
      '[data-email-signs]': chooser,
      '[data-email-sign-change]': change,
    };
    const surface = {
      dataset: {} as Record<string, string>,
      hidden: true,
      querySelector: (selector: string) => parts[selector] ?? null,
      querySelectorAll: (selector: string) => (selector === 'input[name="sign"]' ? radios : []),
    };
    vi.stubGlobal('window', { addEventListener: (type: string, handler: Handler) => { listeners[type] = handler; } });
    vi.stubGlobal('document', {
      querySelectorAll: (selector: string) => (selector === '[data-reveal-on-chart="true"]' ? [surface] : []),
      documentElement: { hasAttribute: () => false },
    });
    return { surface, radios, title, summaryCopy, fire: () => listeners['zodiacs:chart-computed']({ detail }) };
  }

  async function reveal(detail: Record<string, unknown>) {
    const page = surfaceAfter(detail);
    vi.resetModules();
    const { enhanceEmailCapture } = await import('./capture-enhancement.js');
    enhanceEmailCapture();
    page.fire();
    return page;
  }

  it("preselects the reader's own Sun sign", async () => {
    const page = await reveal({ mode: 'full', sunSign: 'gemini', owner: 'self', contextId: 1 });
    expect(page.radios.find((radio) => radio.checked)?.value).toBe('gemini');
    expect(page.surface.dataset.personalizedSign).toBe('true');
    expect(page.title.textContent).toBe('Your Gemini day ahead');
    expect(page.summaryCopy.textContent).toBe('Using your Sun sign: Gemini');
  });

  it.each(['other', 'shared', undefined])('leaves the sign unselected for a chart owned by %s', async (owner) => {
    const page = await reveal({ mode: 'full', sunSign: 'gemini', owner, contextId: 1 });
    expect(page.radios.find((radio) => radio.checked)?.value).toBe('');
    expect(page.surface.dataset.personalizedSign).toBeUndefined();
    expect(page.title.textContent).toBe('Your daily horoscope');
    expect(page.summaryCopy.textContent).not.toContain('Gemini');
    expect(page.surface.hidden).toBe(false);
  });
});
