import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { computeCalculatorReceipt, computePhoneReceipt, warmPhoneCalculator } from './calculator-receipt';

const input = { utc: new Date('1990-10-28T06:30:00Z'), latitude: 40.71, longitude: -74.01,
  houseSystem: 'whole' as const, timeKnown: true, flags: ['dst-fold' as const] };
const local = { date: '1990-10-28', time: '01:30', timeZone: 'America/New_York', offsetMinutes: -300,
  fold: 'later' as const, reference: 'supplied-instant' as const };
let worker: FakeWorker;
class FakeWorker {
  constructor() { worker = this; }
  onmessage!: (event: { data: unknown }) => void;
  onerror!: (event: Event) => void;
  postMessage = vi.fn();
  terminate = vi.fn();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('Worker', FakeWorker);
  warmPhoneCalculator();
});
afterEach(() => {
  window.dispatchEvent(new Event('pagehide'));
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('starts at most one empty worker and keeps a slow start off the critical path', async () => {
  const first = worker;
  warmPhoneCalculator();
  expect(worker).toBe(first);
  expect(await computePhoneReceipt(input, local)).toEqual(computeCalculatorReceipt(input, local));
  expect(worker.postMessage).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('pagehide'));
  expect(worker.terminate).toHaveBeenCalledOnce();
});

it('sends only calculator arguments after readiness and releases the worker immediately after one result', async () => {
  worker.onmessage({ data: 'ready' });
  const result = computeCalculatorReceipt(input, local);
  const pending = computePhoneReceipt(input, local);
  expect(worker.postMessage).toHaveBeenCalledWith([input, local]);
  worker.onmessage({ data: { ok: true, result } });
  expect(await pending).toBe(result);
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(vi.getTimerCount()).toBe(0);
});

it('tolerates an unavailable worker and clears an unused one', async () => {
  vi.advanceTimersByTime(90_000);
  expect(worker.terminate).toHaveBeenCalledOnce();
  vi.stubGlobal('Worker', class { constructor() { throw Error('unavailable'); } });
  warmPhoneCalculator();
  expect(await computePhoneReceipt(input, local)).toEqual(computeCalculatorReceipt(input, local));
});

it.each(['timeout', 'calculation', 'worker'])('disposes on %s without silently calculating again', async (failure) => {
  worker.onmessage({ data: 'ready' });
  const pending = computePhoneReceipt(input, local);
  if (failure === 'timeout') vi.advanceTimersByTime(8_000);
  else if (failure === 'worker') worker.onerror(new Event('error'));
  else worker.onmessage({ data: { ok: false } });
  await expect(pending).rejects.toThrow('Unable to prepare a portable chart.');
  expect(worker.terminate).toHaveBeenCalledOnce();
  expect(worker.postMessage).toHaveBeenCalledOnce();
});
