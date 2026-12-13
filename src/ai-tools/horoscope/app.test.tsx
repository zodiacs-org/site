import { options, type VNode } from 'preact';
import { renderToString } from 'preact-render-to-string';
import { afterEach, expect, it, vi } from 'vitest';
import { UNDER_13_REFUSAL } from '../child-refusal';
import { HOROSCOPE_DISCLOSURE, softenMinorPanel, type HoroscopePanelData, type PanelReading } from './reading';

const harness = vi.hoisted(() => ({
  app: null as (() => VNode) | null,
  cursor: 0,
  slots: [] as unknown[],
  mounted: false,
  mountEffects: [] as Array<() => void | (() => void)>,
  cleanups: [] as Array<() => void>,
}));

vi.mock('preact', async (importOriginal) => ({
  ...await importOriginal<typeof import('preact')>(),
  render: (app: VNode) => { harness.app = app.type as () => VNode; },
}));

vi.mock('preact/hooks', () => ({
  useMemo: (compute: () => unknown) => compute(),
  useRef: (initial: unknown) => {
    const slot = harness.cursor++;
    return harness.slots[slot] ??= { current: initial };
  },
  useState: (initial: unknown) => {
    const slot = harness.cursor++;
    if (!(slot in harness.slots)) harness.slots[slot] = initial;
    return [harness.slots[slot], (next: unknown) => {
      harness.slots[slot] = typeof next === 'function' ? next(harness.slots[slot]) : next;
    }];
  },
  useEffect: (effect: () => void | (() => void)) => {
    if (!harness.mounted) harness.mountEffects.push(effect);
  },
}));

function markup() {
  harness.cursor = 0;
  return renderToString(harness.app!());
}

afterEach(() => {
  for (const cleanup of harness.cleanups.splice(0)) cleanup();
  harness.slots = [];
  harness.mounted = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

async function mount(host: Record<string, unknown>) {
  const window = new EventTarget();
  Object.assign(window, { parent: window, openai: host });
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', { getElementById: () => ({}), documentElement: { dataset: {} } });
  vi.stubGlobal('HOROSCOPE_SIGN_TABLE', [{ slug: 'leo', name: 'Leo', dates: 'July to August' }]);
  vi.stubGlobal('HOROSCOPE_ICONS', {});
  vi.stubGlobal('CARD_ART', {});
  await import('./app');
  markup();
  // Run the mount effects once so subsequent host updates use the original subscription.
  harness.mounted = true;
  for (const effect of harness.mountEffects.splice(0)) {
    const cleanup = effect();
    if (cleanup) harness.cleanups.push(cleanup);
  }

  return window;
}

const date = '2026-11-20';
const reading: PanelReading = {
  status: 'available', paragraphs: [{ text: 'Make time to reflect.' }], facts: [], houses: [],
  from: date, through: date, shareUrl: null,
};
const panel: HoroscopePanelData = {
  sign: 'leo', signName: 'Leo', requested: { period: 'day', focus: 'general', date, zone: 'UTC' },
  days: [{ date, focuses: { general: reading, love: reading, career: reading } }], weeks: [],
  note: '', disclosure: HOROSCOPE_DISCLOSURE,
};

it('keeps the minor reading disclosure when the host sends another sign without the minor flag', async () => {
  const host = { toolOutput: {}, toolResponseMetadata: {} };
  const window = await mount(host);
  function deliver(data: HoroscopePanelData, disclosure: string) {
    host.toolOutput = { ok: true, tool: 'get_horoscope', data: { status: 'available', disclosure } };
    host.toolResponseMetadata = { 'zodiacs/horoscope': data };
    window.dispatchEvent(new CustomEvent('openai:set_globals', { detail: { globals: host } }));
  }

  const disclosure = `${HOROSCOPE_DISCLOSURE} Reading confidence 40%. General and career readings only.`;
  deliver(softenMinorPanel(panel), disclosure);
  expect(markup()).toContain(`<p class="fine">${disclosure}</p>`);

  const nextDisclosure = `${HOROSCOPE_DISCLOSURE} Reading confidence 40%.`;
  deliver({ ...panel, sign: 'virgo', signName: 'Virgo' }, nextDisclosure);
  const updated = markup();
  expect(updated).toContain('>Virgo</h1>');
  expect(updated).toContain(`<p class="fine">${disclosure}</p>`);
});

// Capture the handlers on the actual rendered buttons and rerender between user actions.
function buttons() {
  const found: { html: string; props: { onClick(): void | Promise<void>; disabled?: boolean } }[] = [];
  const original = options.vnode;
  try {
    options.vnode = vnode => {
      original?.(vnode);
      if (vnode.type === 'button') {
        const button = vnode as VNode<typeof found[number]['props']>;
        found.push({ html: renderToString(button), props: button.props });
      }
    };
    markup();
  } finally { options.vnode = original; }
  return found;
}

it('softens the sign-only follow-up before a teen can open the Love tab', async () => {
  const fullPanel = {
    ...panel,
    days: [{ date, focuses: { general: reading, career: reading, love: { ...reading, paragraphs: [{ text: 'Adult Love fixture.' }] } } }],
  };
  const callTool = vi.fn(async () => ({ _meta: { 'zodiacs/horoscope': fullPanel } }));
  await mount({
    toolOutput: { ok: true, tool: 'get_horoscope', data: { status: 'choose-sign', focus: 'general' } },
    toolResponseMetadata: { 'zodiacs/horoscopePickerMinor': true }, callTool,
  });
  await buttons().find(button => button.html.includes('>Leo<'))!.props.onClick();
  expect(callTool.mock.calls).toEqual([['get_horoscope', { sign: 'leo', focus: 'general', period: 'day', zone: expect.any(String) }]]);
  expect(markup()).toContain('Make time to reflect.');
  await buttons().find(button => button.html.includes('>Love<'))!.props.onClick();
  expect(markup()).toContain("no love reading");
  expect(markup()).not.toContain('Adult Love fixture.');
});

it('keeps an unavailable weekly request on its date even with a stale available week in metadata', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-04T12:00:00Z'));
  const callTool = vi.fn(async () => ({}));
  await mount({
    callTool,
    toolOutput: { ok: true, tool: 'get_horoscope', data: { status: 'unavailable' } },
    toolResponseMetadata: { 'zodiacs/horoscope': {
      ...panel, requested: { period: 'week', date: '2028-02-29', zone: 'UTC', focus: 'general' },
      weeks: [{ ...reading, from: '2026-11-30', through: '2026-12-06' }],
    } },
  });
  expect(markup()).toContain('29 February');
  expect(markup()).toContain('no weekly reading');
  expect(markup()).not.toMatch(/Make time to reflect|Copy reading|30 November to 6 December/);
  await buttons().find(button => button.html.includes('>Change sign<'))!.props.onClick();
  await buttons().find(button => button.html.includes('>Leo<'))!.props.onClick();
  expect(callTool.mock.calls).toEqual([['get_horoscope', { sign: 'leo', period: 'week', date: '2028-02-29', focus: 'general', zone: 'UTC' }]]);
});

it('restores the chips and offers the prompt to copy when ChatGPT never settles', async () => {
  vi.useFakeTimers();
  const writeText = vi.fn(async () => {});
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  const sendFollowUpMessage = vi.fn((_message: { prompt: string }) => new Promise<void>(() => {}));
  await mount({ toolOutput: { ok: true, tool: 'get_horoscope', data: { status: 'choose-sign' } }, sendFollowUpMessage });
  const chips = () => buttons().filter(button => button.html.includes('try-chip'));
  const pending = chips()[0].props.onClick();
  expect(chips().every(chip => chip.props.disabled)).toBe(true);
  await vi.advanceTimersByTimeAsync(10_000);
  await pending;
  expect(writeText).toHaveBeenCalledWith(sendFollowUpMessage.mock.calls[0][0].prompt);
  expect(markup()).toContain('Copied. Paste it into the chat');
  expect(markup()).not.toContain('Sent to the chat');
  expect(chips().every(chip => !chip.props.disabled)).toBe(true);
});

const chooseLeo = () => buttons().find(button => button.html.includes('>Leo<'))!;
const chipTexts = () => buttons().filter(button => button.html.includes('try-chip')).map(button => (button.props as { children?: unknown }).children);
const LISTING_CHIPS = ['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', 'Can my friend and I compare our charts and find something to talk about?'];
const UNDER_18_CHIPS = ['Is Mercury retrograde right now?', 'Which famous people share my Sun or Moon sign?', "How do my Sun sign and my friend's get along as friends?"];

it.each([
  ['an adult', false, LISTING_CHIPS],
  ['someone under 18', true, UNDER_18_CHIPS],
] as const)('offers the listing\'s three questions under the picker only once the host settles the reading is for %s', async (_who, minor, chips) => {
  const window = await mount({});
  update(window, { toolOutput: { ok: true, tool: 'get_horoscope', data: { status: 'choose-sign' } } });
  // Unsettled, comparing two charts (for two adults only) is not offered: the friendship question takes its place.
  expect(chipTexts()).toEqual(UNDER_18_CHIPS);
  update(window, { toolResponseMetadata: { ...pickerMeta, 'zodiacs/horoscopePickerMinor': minor } });
  expect(chipTexts()).toEqual(chips);
  expect(markup()).toContain('Try asking');
});

const pickerOutput = { ok: true, tool: 'get_horoscope', data: { status: 'choose-sign', period: 'day', focus: 'general', date, zone: 'UTC' } };
const pickerMeta = {
  'zodiacs/horoscopePickerMinor': true,
  'zodiacs/horoscopePickerRequest': { date, period: 'day', focus: 'general', zone: 'UTC' },
};
const unrestricted = {
  ...panel,
  days: [{ date, focuses: {
    general: { ...reading, paragraphs: [{ text: 'Partners and one-to-one relationships.' }] },
    career: reading, love: { ...reading, paragraphs: [{ text: 'Adult Love fixture.' }] },
  } }],
  extras: { date, preview: 'Tomorrow brings partners and one-to-one relationships.' },
};

function update(window: EventTarget, globals: Record<string, unknown>) {
  window.dispatchEvent(new CustomEvent('openai:set_globals', { detail: { globals } }));
}

it.each(['output first', 'metadata first'])('opens only the dated teen reading with split delivery, %s', async order => {
  const callTool = vi.fn(async () => ({ _meta: { 'zodiacs/horoscope': unrestricted } }));
  const output = { toolOutput: pickerOutput };
  const metadata = { toolResponseMetadata: pickerMeta };
  const window = await mount({ callTool });
  update(window, order === 'output first' ? output : metadata);
  if (order === 'output first') {
    expect(chooseLeo().props.disabled).toBe(true);
    await chooseLeo().props.onClick();
    expect(callTool).not.toHaveBeenCalled();
    update(window, metadata);
  }
  await chooseLeo().props.onClick();
  if (order === 'metadata first') update(window, output);
  expect(callTool.mock.calls).toEqual([['get_horoscope', { sign: 'leo', date, period: 'day', focus: 'general', zone: 'UTC' }]]);
  expect(markup()).toContain('Close friends and one-to-one connections.');
  expect(markup()).toContain('Tomorrow brings close friends and one-to-one connections.');
  await buttons().find(button => button.html.includes('>Love<'))!.props.onClick();
  expect(markup()).not.toMatch(/Adult Love fixture|Copy reading/);
});

it.each([true, false])('withholds unrestricted readings and copying until the opening supplies minor=%s', async minor => {
  vi.useFakeTimers();
  const callTool = vi.fn(async () => ({ _meta: { 'zodiacs/horoscope': unrestricted } }));
  const window = await mount({ callTool });
  await vi.advanceTimersByTimeAsync(1501);
  await chooseLeo().props.onClick();
  expect(markup()).not.toMatch(/partners and one-to-one relationships|Copy reading/i);
  await buttons().find(button => button.html.includes('>Love<'))!.props.onClick();
  expect(markup()).not.toMatch(/Adult Love fixture|Copy reading/);
  update(window, { toolResponseMetadata: { ...pickerMeta, 'zodiacs/horoscopePickerMinor': minor } });
  if (minor) expect(markup()).not.toMatch(/Adult Love fixture|Copy reading/);
  else {
    expect(markup()).toContain('Adult Love fixture.');
    expect(markup()).toContain('Copy reading');
  }
});

it('keeps only the child refusal after an interaction, a late sign result and a host replay', async () => {
  let finish!: (reply: unknown) => void;
  const callTool = vi.fn(() => new Promise(resolve => { finish = resolve; }));
  const window = await mount({ callTool, toolResponseMetadata: { 'zodiacs/horoscope': panel } });
  await buttons().find(button => button.html.includes('>Change sign<'))!.props.onClick();
  const pending = chooseLeo().props.onClick();
  update(window, { toolOutput: { ok: false, tool: 'get_horoscope', error: { code: 'invalid-request', message: UNDER_13_REFUSAL } } });
  expect(markup()).toContain(UNDER_13_REFUSAL);
  expect(buttons()).toHaveLength(0);
  finish({ _meta: { 'zodiacs/horoscope': unrestricted } });
  await pending;
  update(window, { toolOutput: pickerOutput, toolResponseMetadata: pickerMeta });
  expect(markup()).toContain(UNDER_13_REFUSAL);
  expect(markup()).not.toMatch(/<button|<a |Your horoscope|Try asking|Make time|partners and/i);
});

it.each(['day', 'week'])('changes sign using the displayed %s after tab navigation', async mode => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(date + 'T12:00:00Z'));
  const tomorrow = '2026-11-21';
  const callTool = vi.fn(async () => ({}));
  await mount({
    callTool, toolResponseMetadata: { 'zodiacs/horoscope': {
      ...panel, days: [...panel.days, { ...panel.days[0], date: tomorrow }], weeks: [reading],
    } },
  });
  await buttons().find(button => button.html.includes(mode === 'day' ? '>Tomorrow<' : '>This week<'))!.props.onClick();
  await buttons().find(button => button.html.includes('>Change sign<'))!.props.onClick();
  await chooseLeo().props.onClick();
  expect(callTool.mock.calls).toEqual([['get_horoscope', {
    sign: 'leo', zone: 'UTC', period: mode, focus: 'general', date: mode === 'day' ? tomorrow : date,
  }]]);
});

it('opens on the child refusal alone and ignores the picker timeout', async () => {
  vi.useFakeTimers();
  await mount({ toolOutput: { tool: 'get_horoscope', ok: false, error: { code: 'invalid-request', message: UNDER_13_REFUSAL } } });
  await vi.advanceTimersByTimeAsync(2000);
  expect(markup()).toContain(UNDER_13_REFUSAL);
  expect(buttons()).toHaveLength(0);
});

it('does not pair new picker output with the previous sign metadata still in the host globals', async () => {
  const callTool = vi.fn();
  const window = await mount({ callTool, toolResponseMetadata: { 'zodiacs/horoscope': unrestricted } });
  expect(markup()).toContain('Copy reading');
  update(window, { toolOutput: pickerOutput });
  expect(markup()).not.toMatch(/Copy reading|one-to-one relationships/);
  expect(chooseLeo().props.disabled).toBe(true);
  await chooseLeo().props.onClick();
  expect(callTool).not.toHaveBeenCalled();
});

it.each(['answer first', 'panel first'])('keeps the signed reading disclosure with split delivery, %s', async order => {
  const window = await mount({});
  const disclosure = 'Reading confidence 40%.';
  const output = { toolOutput: { ok: true, tool: 'get_horoscope', data: { status: 'available', sign: 'leo', disclosure } } };
  const metadata = { toolResponseMetadata: { 'zodiacs/horoscope': panel } };
  for (const part of order === 'answer first' ? [output, metadata] : [metadata, output]) update(window, part);
  expect(markup()).toContain(`<p class="fine">${disclosure}</p>`);
});

it('enables the twelve signs 1.2 s after a sign-less result arrives with no picker metadata, in the softened rendering', async () => {
  // 0.7.4: a host that sends the picker's result and never says whether it is for someone under 18 no longer leaves
  // the signs locked; after PICKER_GRACE_MS they open, and the reading that comes back stays softened, with no copy.
  vi.useFakeTimers();
  const callTool = vi.fn(async () => ({ _meta: { 'zodiacs/horoscope': unrestricted } }));
  const window = await mount({ callTool });
  update(window, { toolOutput: pickerOutput });
  await vi.advanceTimersByTimeAsync(1199);
  expect(chooseLeo().props.disabled).toBe(true);
  await chooseLeo().props.onClick();
  expect(callTool).not.toHaveBeenCalled();
  // Unsettled, the starter questions are the ones for someone under 18.
  expect(chipTexts()).toEqual(UNDER_18_CHIPS);
  await vi.advanceTimersByTimeAsync(1);
  expect(chooseLeo().props.disabled).toBe(false);
  await chooseLeo().props.onClick();
  expect(callTool.mock.calls).toEqual([['get_horoscope', { sign: 'leo', date, period: 'day', focus: 'general', zone: 'UTC' }]]);
  expect(markup()).toContain('Close friends and one-to-one connections.');
  expect(markup()).not.toMatch(/Adult Love fixture|Copy reading/);
  await buttons().find(button => button.html.includes('>Love<'))!.props.onClick();
  expect(markup()).not.toMatch(/Adult Love fixture|Copy reading/);
});

it('offers one-tap questions under the reading and keeps the reading\'s confidence label in the meta line', async () => {
  const sendFollowUpMessage = vi.fn(async () => {});
  const window = await mount({ sendFollowUpMessage });
  update(window, {
    toolOutput: { ok: true, tool: 'get_horoscope', data: { status: 'available', sign: 'leo', disclosure: `${HOROSCOPE_DISCLOSURE} Reading confidence 40%.`, nextStep: 'Today also has a love reading and a career reading, and a birth date turns this into a personal forecast for your week.' } },
    toolResponseMetadata: { 'zodiacs/horoscope': panel, 'zodiacs/horoscopePickerMinor': false },
  });
  const html = markup();
  expect(html).toContain('<strong>Reading confidence 40%</strong>');
  expect(html).toContain('Why this reading?');
  const chips = buttons().filter(button => button.html.includes('next-chip'));
  expect(chips.map(chip => (chip.props as { children?: unknown }).children)).toEqual(['Make this a personal forecast for my week', 'Is Mercury retrograde right now?']);
});
