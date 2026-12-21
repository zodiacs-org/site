import { describe, expect, it, vi } from 'vitest';
import { createModuleLoader, keepEarlyEntry, loadModule, ModuleLoadError } from './module-load';

describe('optional calculation module loading', () => {
  it.each(['synchronous', 'asynchronous'])('classifies a %s import failure and preserves its cause', async (mode) => {
    const cause = new TypeError('Network unavailable');
    await expect(loadModule(() => {
      if (mode === 'synchronous') throw cause;
      return Promise.reject(cause);
    })).rejects.toMatchObject({ name: 'ModuleLoadError', cause });
  });

  it('does not reclassify an error raised by a successfully loaded calculation', async () => {
    const calculate = () => { throw new RangeError('Invalid birth date'); };
    const module = await loadModule(async () => ({ calculate }));
    expect(() => module.calculate()).toThrow(RangeError);
    expect(() => module.calculate()).not.toThrow(ModuleLoadError);
  });

  it('lets an observed focus warm-up fail before a later return scan succeeds', async () => {
    const result = { saturnReturns: vi.fn() };
    const importer = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(result);
    const load = createModuleLoader(importer);
    void load();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(await load()).toBe(result);
    expect(await load()).toBe(result);
    expect(importer).toHaveBeenCalledTimes(2);
  });
});

describe('an entry made before its form has loaded', () => {
  const heard = (state: object, hydrating = true) => {
    const events: string[] = [];
    keepEarlyEntry({
      ...state,
      closest: (selector: string) => (hydrating && selector === '[ssr]' ? {} : null),
      dispatchEvent: (event: Event) => events.push(event.type),
    } as unknown as HTMLElement);
    return events;
  };
  const text = { type: 'text', value: '', defaultValue: '', checked: false, defaultChecked: false };
  // A checkbox without a value of its own answers "on", and its default is empty.
  const box = { ...text, type: 'checkbox', value: 'on' };

  it('passes typed text to the field, and nothing from a field still as the server drew it', () => {
    expect(heard({ ...text, value: 'Juno' })).toEqual(['input']);
    expect(heard(text)).toEqual([]);
    expect(heard({ ...text, value: '1990-04-05', defaultValue: '1990-04-05' })).toEqual([]);
  });

  it('passes on only a box the visitor has changed', () => {
    expect(heard({ ...box, checked: true })).toEqual(['change']);
    expect(heard({ ...box, defaultChecked: true })).toEqual(['change']);
    expect(heard(box)).toEqual([]);
    expect(heard({ ...box, checked: true, defaultChecked: true })).toEqual([]);
  });

  it("passes on a list's choice, unless it is the one the server drew", () => {
    const options = [{ defaultSelected: true }, { defaultSelected: false }];
    expect(heard({ type: 'select-one', value: 'placidus', options, selectedIndex: 1 })).toEqual(['change']);
    expect(heard({ type: 'select-one', value: 'whole', options, selectedIndex: 0 })).toEqual([]);
  });

  it('leaves alone a field mounted after hydration, and one being removed', () => {
    expect(heard({ ...text, value: 'Juno' }, false)).toEqual([]);
    expect(heard({ ...box, checked: true }, false)).toEqual([]);
    expect(() => keepEarlyEntry(null)).not.toThrow();
  });
});
