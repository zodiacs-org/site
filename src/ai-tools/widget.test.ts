import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';
import { renderSkyCalendar } from './widget';

class ElementStub extends EventTarget {
  textContent = '';
  value = '';
  children: ElementStub[] = [];
  replaceChildren(...items: ElementStub[]) { this.children = items; }
  append(...items: ElementStub[]) { this.children.push(...items); }
}

function widget() {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-04T12:00:00Z'));
  const elements = new Map<string, ElementStub>();
  const element = (id: string) => {
    if (!elements.has(id)) elements.set(id, new ElementStub());
    return elements.get(id)!;
  };
  const postMessage = vi.fn();
  const parent = { postMessage };
  const window = Object.assign(new EventTarget(), { parent });
  const document = {
    getElementById: element, createElement: () => new ElementStub(), createTextNode: (text: string) => text,
    documentElement: { style: {}, getBoundingClientRect: () => ({ height: 400 }) },
  };
  const script = renderSkyCalendar({}).match(/<script>([\s\S]*?)<\/script>/)![1];
  runInNewContext(script, { window, document, Date, setTimeout, clearTimeout, URL });
  function deliver(message: object) {
    window.dispatchEvent(Object.assign(new Event('message'), { source: parent, data: { jsonrpc: '2.0', ...message } }));
  }
  deliver({ id: 'zodiacs-ui-init', result: { hostCapabilities: { serverTools: {} } } });
  return { element, deliver, calls: () => postMessage.mock.calls.map(([message]) => message).filter(m => m.method === 'tools/call') };
}

const success = { tool: 'get_upcoming_events', ok: true, data: {
  from: '2026-11-30T00:00:00Z', to: '2026-12-07T00:00:00Z', zone: 'UTC',
  events: [{ kind: 'lunation', type: 'new', sign: 'leo', at: '2026-12-04T10:00:00Z' }],
} };
const refusal = { tool: 'get_upcoming_events', ok: false, error: { message: 'Choose a shorter date range.' } };
const notification = (output: unknown) => ({ method: 'ui/notifications/tool-result', params: { structuredContent: output } });

afterEach(() => vi.useRealTimers());

it('keeps a refusal and its links when the time zone changes after a successful event list', async () => {
  const { deliver, element, calls } = widget();
  deliver(notification(success));
  expect(element('events').children).toHaveLength(1);
  deliver(notification(refusal));
  element('zone').value = 'Europe/London';
  element('zone').dispatchEvent(new Event('change'));
  expect(element('status').textContent).toBe(refusal.error.message);
  expect(element('events').children).toHaveLength(0);
  expect(element('keep').children).toHaveLength(0);
  expect(element('links').children.map(link => link.textContent)).toContain('Sky calendar');
  await vi.advanceTimersByTimeAsync(1000);
  expect(calls()).toHaveLength(0);
});

it('skips the standalone call when host input arrives before the timer', async () => {
  const { deliver, calls } = widget();
  await vi.advanceTimersByTimeAsync(599);
  deliver({ method: 'ui/notifications/tool-input-partial', params: { arguments: {} } });
  await vi.advanceTimersByTimeAsync(2000);
  expect(calls()).toHaveLength(0);
});

it('drops the pending standalone result when the host announces its tool call after the timer', async () => {
  const { deliver, calls, element } = widget();
  await vi.advanceTimersByTimeAsync(601);
  expect(calls()).toHaveLength(1);
  deliver({ method: 'ui/notifications/tool-input', params: { arguments: {} } });
  deliver({ id: calls()[0].id, result: { structuredContent: success } });
  await vi.advanceTimersByTimeAsync(0);
  expect(element('events').children).toHaveLength(0);
  deliver(notification(refusal));
  expect(element('status').textContent).toBe(refusal.error.message);
  expect(calls()).toHaveLength(1);
});

it.each(['notification', 'manual', 'automatic'] as const)('decodes text-only refusals in a %s response', async path => {
  const { deliver, calls, element } = widget();
  const result = { content: [{ type: 'text', text: JSON.stringify(refusal) }] };
  if (path === 'notification') deliver({ method: 'ui/notifications/tool-result', params: result });
  else {
    if (path === 'manual') {
      deliver({ method: 'ui/notifications/tool-result', params: success });
      expect(element('events').children).toHaveLength(1);
      element('calendar').dispatchEvent(new Event('submit'));
    } else await vi.advanceTimersByTimeAsync(601);
    expect(calls()).toHaveLength(1);
    deliver({ id: calls()[0].id, result });
  }
  await vi.advanceTimersByTimeAsync(0);
  expect(element('status').textContent).toBe(refusal.error.message);
  expect(element('events').children).toHaveLength(0);
});
