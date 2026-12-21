import { visitRunInput } from '../lib/profile/profile-chart-handoff';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { hasHandoffOrLegacyDetails, profileChartHandoffFragment, savedChartArrival, stashChartHandoff, takeChartHandoff } from '../lib/chart-handoff';
import { UNDER_13_SENTENCE, birthDateRefusal, birthDateRefusalText } from '../lib/birth-date-policy';

// Execute the actual component's ownership functions with controlled async
// boundaries. The browser driver separately verifies rendered interactions.
const source = readFileSync(new URL('./ChartCalculator.tsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('ChartCalculator.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const names = [
  'clearReceiptExport', 'advanceInputRevision', 'resultIsCurrent', 'currentResultOwner',
  'clearResult', 'invalidateProfileHandoff', 'practising', 'runChart', 'openShareOptions',
  'shareChartFromAction', 'closeShareDialog', 'closeSavePrompt', 'chartIdentity', 'commitSave',
  'startTour', 'selectLens', 'toggleDepth', 'resetLens', 'exitTour', 'requestChartControls', 'openSavePrompt',
];
const declarations = new Map<string, string>();
let cleanupExpression = '', revokeExpression = '', initializeExpression = '';
function visit(node: ts.Node): void {
  if (ts.isFunctionDeclaration(node) && node.name && names.includes(node.name.text)) {
    declarations.set(node.name.text, node.getText(ast));
  }
  if (ts.isCallExpression(node)) {
    const name = node.expression.getText(ast);
    const expression = node.arguments[0]?.getText(ast) ?? '';
    if (name === 'useEffect' && expression.includes('runChartIdRef.current += 1')
      && expression.includes('receiptExportRef.current = null')) cleanupExpression = expression;
    if (name === 'useEffect' && expression.includes("params.has('p')")) initializeExpression = expression;
    if (name === 'useProfileAccessGeneration') revokeExpression = expression;
  }
  ts.forEachChild(node, visit);
}
visit(ast);
function deferred<T = any>() {
  let resolve!: (value: T) => void, reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const input = (date = '1990-06-15') => ({ date, time: '14:30', timeKnown: true,
  city: { name: 'Synthetic place', admin1: '', country: '', tz: 'UTC', lat: 0, lon: 0, pop: 0 }, houseSystem: 'whole' });
function harness() {
  const state: Record<string, any> = {
    chart: null, resultCount: 0, receiptExport: null, signature: null, computedInput: null, shareInput: null,
    card: 'idle', saved: 'idle', busy: false, error: '', chartActionDockModule: {},
    date: '1990-06-15', time: '14:30', city: input().city, timeKnown: true, houseSystem: 'whole',
    tourOpen: false, depthOpen: false, depthMod: null, lens: 'natal', lensMod: null, tourMod: null, selection: null,
    matchedName: null, autoName: 'Synthetic owner', subjectMode: 'self', sunSign: { slug: 'aries' },
  };
  const calls: string[] = [], frames: (() => void)[] = [], modules = new Map<string, Promise<any>>();
  const context: Record<string, any> = {
    ENGINE_VERSION: '0.1.1-rc.6', mode: 'full', showsEnglishInterpretation: true, locale: 'en', ...state,
    frames, calls, modules, allowed: true, crypto: { randomUUID: () => '12345678-1234-4234-8234-123456789abc' },
    navigator: { userAgent: 'Synthetic browser' }, localStorage: {},
    document: { activeElement: null, body: {} }, HTMLElement: class {},
    window: { location: { hash: '', pathname: '/birth-chart/', search: '' }, dispatchEvent: () => { calls.push('computed-event'); }, matchMedia: () => ({ matches: false }), removeEventListener() {} },
    hasHandoffOrLegacyDetails, savedChartArrival, takeChartHandoff, birthDateRefusal, birthDateRefusalText,
    history: { replaceState() {} }, subjectModeFromHash: () => 'other', mineHandoffFromHash: () => ({ kind: 'profile', id: 'synthetic-profile-id' }), profileHandoffOriginsFromHash: () => ({ mine: true }),
    NAME_MAX: 24, linkName: null, isAutoName: () => true,
    CustomEvent: class {}, matchMedia: () => ({ matches: true }),
    requestAnimationFrame: (callback: () => void) => { frames.push(callback); },
    console: { error: () => {} }, t: () => 'Generic error', calculationError: () => 'Generic calculation error',
    profileAccessAllowed: () => context.allowed,
    loadVisit: () => context.visitLoad ?? Promise.resolve(),
    resumeChart: () => context.resumes === true,
    visitReading: () => context.visit ?? null,
    rememberVisit: (reading: unknown) => { context.visit = reading; },
    forgetVisit: () => { context.visit = null; },
    clearPostChartContext: () => { context.postContext = null; },
    publishPostChartContext: (value: unknown) => { context.postContext = value; },
    requestChartControls: () => {}, resetLens: () => {}, exitTour: () => {},
    cancelSpotlightArrival: () => {}, isConnectedSaveControl: () => false, saveFocusFallback: () => null,
    keepWheelAboveTour: () => {}, applySelect: () => {}, loadPushOptIn: () => {},
    readFirstReadingProgress: () => ({}),
    track: () => {}, signForLongitude: () => ({ slug: 'aries' }),
    prepareLocalTime: () => Promise.resolve(),
    resolveLocalToUtc: (date: string) => ({ utc: new Date(date + 'T14:30:00Z'), offsetMinutes: 0, flags: [] }),
    assessLocalDateReference: () => ({ referenceStatus: 'member' }),
    moonIsUncertain: (chart: any) => chart.moonSignCandidates?.length !== 1,
  };
  for (const name of ['inputRevision', 'runChartId', 'chartContextId', 'profileAccessGeneration', 'profileHandoffId', 'savePromptGeneration']) context[name + (name === 'profileAccessGeneration' ? '' : 'Ref')] = { current: 0 };
  for (const name of ['primaryProfileOrigin', 'mineProfileOrigin', 'focusAfterCompute', 'practiceArrival']) context[name + 'Ref'] = { current: false };
  for (const name of ['resultOwner', 'receiptExport', 'primaryProfileChartId', 'result', 'shareReturn', 'saveReturn', 'wheelbox']) context[name + 'Ref'] = { current: null };
  context.shareRuntimeRef = { current: {} }; context.saveOriginRef = { current: 'free' };
  const setterNames = [...source.matchAll(/\b(set(?!Timeout\b)[A-Z]\w*)\b/g)].map((match) => match[1]);
  for (const setter of new Set(setterNames)) {
    const key = setter[3].toLowerCase() + setter.slice(4);
    context[setter] = (value: unknown) => {
      const next = typeof value === 'function' ? value(context[key]) : value;
      context[key] = state[key] = next;
    };
  }
  const chart = (calculation: any) => ({ input: calculation, bodies: [{ body: 'Sun', lon: 1 }, { body: 'Moon', lon: 2 }], flags: [], houses: null, angles: null, aspects: [] });
  const engine = { computeChart: (calculation: any) => { calls.push('legacy-natal'); return chart(calculation); }, computeBodies: () => [] };
  context.loadEngine = () => Promise.resolve(engine);
  context.loadWheel = () => Promise.resolve({ default: () => null });
  context.loadChartControls = () => Promise.resolve({ default: () => null });
  context.loadPractice = () => { calls.push('practice-code'); return Promise.resolve({ default: () => null }); };
  context.loadCalculatorReceipt = () => Promise.resolve({ computeCalculatorReceipt: (calculation: any) => { calls.push('portable-natal'); return { chart: chart(calculation), envelopeJson: 'synthetic exact envelope' }; } });
  context.loadNotices = () => Promise.resolve({ resolveEngine2Notices: () => [] });
  context.loadInterpretations = () => Promise.resolve({ bigThree: () => 'Synthetic reading' });
  context.loadChartMirror = () => Promise.resolve({ default: () => null, mirrorCue: () => 'Synthetic cue' });
  context.importModule = (path: string) => modules.get(path) ?? Promise.resolve(
    path === '../lib/chart-signature' ? { chartSignature: () => ({ title: 'Synthetic signature' }) }
      : path === './PositionsShareSurface' ? { preparePrimaryShareArtifact: async () => ({ synthetic: true }), sharePrimaryArtifact: async () => 'saved' }
      : path === '../lib/profile/store' ? { saveChart: () => { calls.push('save-write'); return 'saved'; }, findMatchingChart: () => null }
      : { default: () => null },
  );
  const functions = names.map((name) => declarations.get(name) ?? '').join('\n').replace(/\bimport\(/g, 'importModule(');
  const output = ts.transpile(functions + `\nreturn { ${names.filter((name) => declarations.has(name)).join(',')} };`, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext });
  Object.assign(context, new Function('context', `with(context){${output}}`)(context));
  const bind = (expression: string) => new Function('context', `with(context){return (${ts.transpile(expression.replace(/\bimport\(/g, 'importModule('), { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }).trim().replace(/;$/, '')});}`)(context);
  context.unmount = bind(cleanupExpression)(); context.revoke = bind(revokeExpression); context.initialize = bind(initializeExpression);
  return { context, state, calls, modules, frames, engine };
}
function expectEmpty(context: Record<string, any>) {
  for (const key of ['chart', 'computedInput', 'shareInput', 'receiptExport', 'signature']) expect(context[key], key).toBeNull();
  expect(context.shareRuntimeRef.current.primary).toBeUndefined();
  expect(context.postContext).toBeNull(); expect(context.card).toBe('idle');
}

describe('ChartCalculator result ownership', () => {
  it('carries only a reader’s own successful full form, never imports, friends or a partial chart', async () => {
    const { context } = harness();
    const mine = { ...input(), subjectMode: 'self' };
    await context.runChart(mine, true);
    const own = context.visit;
    expect(own.chart.birth.date).toBe(mine.date);
    expect(own.chart.name).toBe('');
    expect(own.chart.relationship).toBe('self');
    await context.runChart({ ...input('1991-06-15'), subjectMode: 'other' }, true);
    await context.runChart({ ...mine, date: '1992-06-15' }, false, 'shared_details');
    await context.runChart({ ...mine, date: '1993-06-15' }, false);
    // A reopened saved chart whose calendar was never settled is not claimed as checked.
    await context.runChart({ ...mine, date: '1995-06-15', fromSavedChart: true }, true);
    context.mode = 'moon';
    await context.runChart({ ...mine, date: '1994-06-15' }, true);
    expect(context.visit).toBe(own);
    // The reader's own saved chart, corrected and calculated again, is their chart now.
    context.mode = 'full';
    context.primaryProfileOriginRef.current = true;
    await context.runChart({ ...mine, time: '18:45', fromSavedChart: true, savedCalendarUnknown: false }, true);
    expect(context.visit.chart.birth.time).toBe('18:45');
  });

  it.each(['opened', 'edited', 'left', 'typed early'])('resumes this visit’s chart from a plain Chart link once the handoff loads: %s', async (change) => {
    const h = harness(), pending = deferred();
    const place = { name: 'Visit place', admin1: '', country: '', lat: 0, lon: 0, tz: 'UTC' };
    h.context.visit = { chart: { birth: { date: '1988-02-03', time: '09:15', timeKnown: true, place }, summary: { houseSystem: 'whole' } } };
    h.context.resumes = true;
    h.context.visitLoad = pending.promise;
    h.context.formRef = { current: { querySelectorAll: () => [{ value: change === 'typed early' ? '1990-06-15' : '', defaultValue: '' }] } };
    h.context.window.addEventListener = () => {};
    h.modules.set('../lib/profile/profile-chart-handoff', Promise.resolve({ visitRunInput, loadProfileChartRunInput: () => null, loadSelfChartId: () => null }));
    const close = h.context.initialize();
    await flush();
    expect(h.context.chart).toBeNull();
    if (change === 'edited') h.context.invalidateProfileHandoff();
    if (change === 'left') close();
    pending.resolve(undefined);
    await flush(); await flush();
    if (change === 'opened') {
      expect(h.context.date).toBe('1988-02-03');
      expect(h.context.city?.name).toBe('Visit place');
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      expect(h.context.resumed).toBe(true);
      expect(h.context.profileHandoffIdRef.current).toBe(1);
    } else {
      expect(h.context.date).toBe('1990-06-15');
      expect(h.context.chart).toBeNull();
    }
  });

  it.each(['engine', 'receipt'])('rejects late completion after an edit during the %s loader', async (boundary) => {
    const h = harness(), pending = deferred();
    if (boundary === 'engine') h.context.loadEngine = () => pending.promise;
    else h.context.loadCalculatorReceipt = () => pending.promise;
    const work = h.context.runChart(input(), true); await flush();
    h.context.invalidateProfileHandoff(); h.context.setDate('1991-06-15');
    expect(h.context.busy).toBe(false);
    pending.resolve(boundary === 'engine' ? h.engine : { computeCalculatorReceipt: () => { throw Error('Obsolete calculation executed'); } });
    await work; await flush(); expectEmpty(h.context);
    expect(h.context.resultCount).toBe(0);
    expect(h.calls).not.toContain('legacy-natal'); expect(h.calls).not.toContain('portable-natal');
    expect(h.context.date).toBe('1991-06-15');
  });

  it('lets a replacement run finish while the obsolete loader remains pending', async () => {
    const h = harness(), older = deferred(); let loads = 0;
    h.context.loadEngine = () => ++loads === 1 ? older.promise : Promise.resolve(h.engine);
    const oldRun = h.context.runChart(input(), false); await flush();
    h.context.invalidateProfileHandoff(); await h.context.runChart(input('1991-06-15'), false); await flush();
    const currentChart = h.context.chart; older.resolve(h.engine); await oldRun; await flush();
    expect(h.context.chart).toBe(currentChart); expect(h.context.computedInput.date).toBe('1991-06-15');
    expect(h.context.resultCount).toBe(1);
    expect(h.calls.filter((call) => call === 'portable-natal')).toHaveLength(1);
  });

  it.each(['calculation', 'local-date reference'])('clears prior result on a new %s failure and recovers without changing typed fields', async (boundary) => {
    const h = harness(); await h.context.runChart(input(), true); await flush();
    const workingLoader = h.context.loadCalculatorReceipt;
    if (boundary === 'calculation') h.context.loadCalculatorReceipt = () => Promise.resolve({ computeCalculatorReceipt: () => { throw Error('Synthetic private failure'); } });
    else h.context.assessLocalDateReference = () => { throw Error('Synthetic reference failure'); };
    await h.context.runChart({ ...input('1991-06-15'), timeKnown: boundary !== 'local-date reference' }, true); await flush();
    expectEmpty(h.context); expect(h.context.error).toBe(boundary === 'calculation' ? 'Generic calculation error' : 'Generic error'); expect(h.context.busy).toBe(false);
    expect(h.context.date).toBe('1990-06-15'); expect(h.context.time).toBe('14:30');
    h.context.loadCalculatorReceipt = workingLoader;
    h.context.assessLocalDateReference = () => ({ referenceStatus: 'member' });
    await h.context.runChart(input('1992-06-15'), true); await flush();
    expect(h.context.resultCount).toBe(2);
    expect(h.context.computedInput.date).toBe('1992-06-15'); expect(h.context.error).toBe('');
  });

  it('preserves the optional pre-calculation module fallback with exactly one legacy natal calculation', async () => {
    const h = harness(); h.context.loadCalculatorReceipt = () => Promise.reject(Error('Synthetic download failed'));
    await h.context.runChart(input(), true); await flush();
    expect(h.calls.filter((call) => call === 'legacy-natal')).toHaveLength(1);
    expect(h.calls).not.toContain('portable-natal'); expect(h.context.chart).not.toBeNull(); expect(h.context.receiptExport).toBeNull();
  });

  it('publishes the result during the entrance and skips an obsolete background export', async () => {
    const h = harness();
    const entrance = deferred();
    const prepare = vi.fn();
    h.modules.set('./PositionsShareSurface', Promise.resolve({ preparePrimaryShareArtifact: prepare }));
    h.context.resultRef.current = {
      querySelector: () => ({ getAnimations: () => [{ finished: entrance.promise }] }),
    };
    await h.context.runChart(input(), true);
    await flush();
    expect(h.context.chart).not.toBeNull();
    expect(prepare).not.toHaveBeenCalled();

    h.context.invalidateProfileHandoff();
    entrance.resolve(undefined);
    await flush();
    expect(prepare).not.toHaveBeenCalled();
  });

  it.each(['signature', 'prepared-share'])('does not publish delayed %s for a newer input', async (boundary) => {
    const h = harness(), pending = deferred();
    if (boundary === 'signature') h.modules.set('../lib/chart-signature', pending.promise);
    else h.modules.set('./PositionsShareSurface', Promise.resolve({ preparePrimaryShareArtifact: () => pending.promise, sharePrimaryArtifact: async () => 'saved' }));
    await h.context.runChart(input(), true); await flush(); h.context.invalidateProfileHandoff();
    pending.resolve(boundary === 'signature' ? { chartSignature: () => ({ title: 'Obsolete' }) } : { obsolete: true }); await flush();
    expectEmpty(h.context);
  });

  it.each(['dialog', 'share-completion'])('ignores a delayed %s after a replacement result', async (boundary) => {
    const h = harness(), pending = deferred(); await h.context.runChart(input(), false); await flush();
    let action: Promise<unknown> | undefined;
    if (boundary === 'dialog') { h.modules.set('./ChartShareDialog', pending.promise); action = h.context.openShareOptions(); }
    else { h.context.shareRuntimeRef.current.primary.share = () => pending.promise; h.context.shareChartFromAction(); }
    await h.context.runChart(input('1991-06-15'), false); await flush();
    pending.resolve(boundary === 'dialog' ? { default: () => null } : 'saved'); await action; await flush();
    expect(h.context.shareDialogOpen).toBe(false); expect(h.context.card).toBe('idle');
  });

  it('does not relabel a newer result when an explicitly requested save completes', async () => {
    const h = harness(), pending = deferred(); await h.context.runChart(input(), false); await flush();
    h.modules.set('../lib/profile/store', pending.promise); const saving = h.context.commitSave(undefined, 'skip');
    await h.context.runChart(input('1991-06-15'), false); await flush();
    pending.resolve({ saveChart: () => { h.calls.push('save-write'); return 'saved'; }, findMatchingChart: () => ({ name: 'Old owner' }) });
    await saving; await flush();
    expect(h.calls.filter((call) => call === 'save-write')).toHaveLength(1);
    expect(h.context.saved).toBe('idle'); expect(h.context.matchedName).toBeNull(); expect(h.context.postContext).toBeNull();
  });

  it.each(['tour', 'lens', 'depth'])('fences delayed %s controls after an edit', async (kind) => {
    const h = harness(), pending = deferred(); await h.context.runChart(input(), false); await flush();
    const path = kind === 'tour' ? './explorer/tour' : kind === 'lens' ? './explorer/lens/ChartLens' : './chart3d/EclipticView';
    h.modules.set(path, pending.promise);
    const action = kind === 'tour' ? h.context.startTour() : kind === 'lens' ? h.context.selectLens('sky') : h.context.toggleDepth();
    h.context.invalidateProfileHandoff(); pending.resolve({ default: () => null }); await action;
    expect(h.context.tourOpen).toBe(false); expect(h.context.depthOpen).toBe(false); expect(h.context.lens).toBe('natal');
  });

  it.each(['unmount', 'profile-revoke'])('rejects pending calculations after %s', async (boundary) => {
    const h = harness(), pending = deferred(); h.context.primaryProfileOriginRef.current = boundary === 'profile-revoke';
    h.context.loadEngine = () => pending.promise; const work = h.context.runChart(input(), true); await flush();
    if (boundary === 'unmount') h.context.unmount();
    else { h.context.allowed = false; h.context.profileAccessGeneration.current++; h.context.revoke(); }
    pending.resolve(h.engine); await work; await flush();
    expect(h.context.chart).toBeNull(); expect(h.calls).not.toContain('portable-natal'); expect(h.calls).not.toContain('computed-event');
    if (boundary === 'profile-revoke') { expect(h.context.date).toBe(''); expect(h.context.city).toBeNull(); expect(h.context.busy).toBe(false); }
  });

  it('does not move focus when old share and save dialogs close before an edit', async () => {
    const h = harness(); await h.context.runChart(input(), false); await flush();
    let focused = 0;
    h.context.wheelboxRef.current = { focus: () => { focused++; } };
    h.context.saveFocusFallback = () => ({ focus: () => { focused++; } });
    h.context.closeShareDialog(); h.context.closeSavePrompt();
    h.context.invalidateProfileHandoff(); for (const frame of h.frames) frame();
    expect(focused).toBe(0);
  });

  it.each(['before-completion', 'before-frame'])('keeps a stale controls retry from taking newer focus %s', async (phase) => {
    const h = harness(), pending = deferred(); await h.context.runChart(input(), false); await flush();
    let focused = 0; const module = { default: () => null };
    h.context.resultRef.current = { scrollIntoView() {}, querySelector: () => ({ focus: () => { focused++; } }) };
    h.context.loadChartControls = () => pending.promise;
    h.context.requestChartControls(true);
    if (phase === 'before-frame') { pending.resolve(module); await flush(); }
    h.context.invalidateProfileHandoff(); await h.context.runChart(input('1991-06-15'), false); await flush();
    if (phase === 'before-completion') { pending.resolve(module); await flush(); }
    for (const frame of h.frames) frame();
    expect(focused).toBe(0); expect(h.context.chartActionDockModule).toBe(module);
  });

  it('does not focus or erase a replacement save target after mine-only revocation', async () => {
    const h = harness(); await h.context.runChart(input(), false); await flush();
    let focused = 0; h.context.saveFocusFallback = () => ({ focus: () => { focused++; } });
    h.context.closeSavePrompt(); h.context.mineProfileOriginRef.current = true;
    h.context.allowed = false; h.context.profileAccessGeneration.current++; h.context.revoke();
    const replacement = {}; h.context.saveReturnRef.current = replacement;
    for (const frame of h.frames) frame();
    expect(h.context.chart).not.toBeNull(); expect(focused).toBe(0); expect(h.context.saveReturnRef.current).toBe(replacement);
  });

  it('preserves a newer prompt on the same result while an earlier save completes once', async () => {
    const h = harness(), pending = deferred(); await h.context.runChart(input(), false); await flush();
    h.context.subjectMode = 'other'; h.context.openSavePrompt();
    h.modules.set('../lib/profile/store', pending.promise); const saving = h.context.commitSave(undefined, 'prompt');
    h.context.openSavePrompt();
    pending.resolve({ saveChart: () => { h.calls.push('save-write'); return 'saved'; }, findMatchingChart: () => null });
    await saving; await flush();
    expect(h.calls.filter(call => call === 'save-write')).toHaveLength(1); expect(h.context.savePromptOpen).toBe(true); expect(h.context.saved).toBe('idle');
  });

  it('keeps current close focus and a committed save hint working', async () => {
    const h = harness(); await h.context.runChart(input(), false); await flush();
    let focused = 0, claimed = 0;
    h.context.saveFocusFallback = () => ({ focus: () => { focused++; } });
    h.modules.set('../lib/a2hs', Promise.resolve({ claimA2hsHint: () => { claimed++; return { platform: 'ios' }; } }));
    h.context.subjectMode = 'other'; h.context.openSavePrompt();
    await h.context.commitSave('Synthetic name', 'prompt'); await flush();
    for (const frame of h.frames) frame();
    expect(h.calls.filter(call => call === 'save-write')).toHaveLength(1);
    expect(focused).toBe(1); expect(claimed).toBe(1); expect(h.context.a2hsHint).toEqual({ platform: 'ios' });
    expect(h.context.savePromptOpen).toBe(false); expect(h.context.saved).toBe('saved');
  });

  it.each(['revoke', 'revoke-regrant', 'unchanged', 'public-mine'])('retains positions while admitting only current mine context: %s', async (change) => {
    const h = harness(), pending = deferred(); h.context.window.location.hash = '#p=synthetic';
    if (change === 'public-mine') h.context.profileHandoffOriginsFromHash = () => ({ mine: false });
    h.modules.set('./PositionsShareSurface', pending.promise); h.context.initialize();
    if (change !== 'unchanged') { h.context.allowed = false; h.context.profileAccessGeneration.current++; h.context.revoke(); }
    if (change === 'revoke-regrant') { h.context.allowed = true; h.context.profileAccessGeneration.current++; }
    pending.resolve({ decodePositionsToken: () => ({ publicPositions: true }) }); await flush();
    expect(h.context.positionsOnly).toEqual({ publicPositions: true });
    expect(h.context.mineHandoff).toEqual(change === 'unchanged' || change === 'public-mine' ? { kind: 'profile', id: 'synthetic-profile-id' } : null);
  });

  it('refuses a birth date less than 13 years ago before loading or computing anything', async () => {
    const h = harness(); let loads = 0; let tracked = 0;
    h.context.loadEngine = () => { loads += 1; return Promise.resolve(h.engine); };
    h.context.track = () => { tracked += 1; };
    const recent = new Date(Date.now() - 12 * 365.25 * 86_400_000).toISOString().slice(0, 10);
    await h.context.runChart(input(recent), true); await flush();
    expectEmpty(h.context);
    expect(h.context.error).toBe(UNDER_13_SENTENCE);
    expect(h.context.busy).toBe(false);
    expect(h.context.focusAfterComputeRef.current).toBe(true);
    expect(loads).toBe(0); expect(tracked).toBe(0);
    expect(h.calls).not.toContain('legacy-natal'); expect(h.calls).not.toContain('portable-natal');
    expect(h.calls).not.toContain('computed-event');
  });

  it('does not refill share state or scroll after a synchronous result event edits the form', async () => {
    const h = harness(); h.context.window.dispatchEvent = () => h.context.invalidateProfileHandoff();
    let scrolled = false; h.context.resultRef.current = { scrollIntoView: () => { scrolled = true; } };
    await h.context.runChart(input(), true); await flush(); for (const frame of h.frames) frame();
    expectEmpty(h.context); expect(scrolled).toBe(false);
  });

  it('keeps profile origin on an unsaved handoff and scrubs it after revoke', async () => {
    const items = new Map<string, string>();
    const storage = {
      get length() { return items.size; },
      key: (index: number) => [...items.keys()][index] ?? null,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => { items.set(key, String(value)); },
      removeItem: (key: string) => { items.delete(key); },
      clear: () => items.clear(),
    };
    vi.stubGlobal('sessionStorage', storage);
    try {
      const fragment = stashChartHandoff({
        date: '1990-06-15', time: '14:30', timeKnown: true,
        lat: 0, lon: 0, tz: 'UTC', place: 'Synthetic place', houseSystem: 'whole',
      }, { profileOrigin: true })!;
      const h = harness();
      h.context.window.location.hash = `#${fragment}`;
      h.context.initialize();
      await flush();
      expect(h.context.primaryProfileOriginRef.current).toBe(true);
      expect(h.context.date).toBe('1990-06-15');
      expect(h.context.city?.name).toBe('Synthetic place');
      expect(h.context.chart).not.toBeNull();
      h.context.allowed = false;
      h.context.profileAccessGeneration.current += 1;
      h.context.revoke();
      expect(h.context.primaryProfileOriginRef.current).toBe(false);
      expect(h.context.date).toBe('');
      expect(h.context.time).toBe('');
      expect(h.context.city).toBeNull();
      expectEmpty(h.context);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  describe('a saved chart opened to practise with', () => {
    const id = '12345678-1234-4234-8234-123456789abc';
    /** Opens a saved chart from a link; `went` is where each new result takes the reader. */
    function arrive(practice: boolean, prepare: (h: ReturnType<typeof harness>) => void = () => {}) {
      const h = harness(), went: string[] = [];
      const place = (name: string) => ({
        focus: (options: FocusOptions) => { went.push(`focus ${name}${options.preventScroll ? '' : ', scrolling'}`); },
        scrollIntoView: (options: ScrollIntoViewOptions) => { went.push(`${options.behavior} to ${name}`); },
      });
      h.context.document.getElementById = (name: string) => (h.context.chart ? place(name) : null);
      h.context.resultRef.current = { ...place('the result'), querySelector: () => null };
      h.context.window.location.hash = `#${profileChartHandoffFragment(id, { practice })}`;
      h.context.window.addEventListener = () => {};
      h.modules.set('../lib/profile/profile-chart-handoff', Promise.resolve({ loadProfileChartRunInput: () => input() }));
      prepare(h);
      h.context.initialize();
      return { ...h, went, frame: () => { for (const callback of h.frames.splice(0)) callback(); } };
    }

    /** Holds back one of the files the exercise waits for. */
    function hold(h: ReturnType<typeof harness>, part: string, file: Promise<any>) {
      if (part === 'the exercise') h.context.loadPractice = () => file;
      else if (part === 'the reading') h.context.loadChartControls = () => file;
      else h.modules.set(part === 'the opening line' ? '../lib/chart-signature' : './ApproachRead', file);
    }

    it.each([
      ['the exercise', { default: 'the exercise' }],
      ['the reading', { default: () => null }],
      ['the opening line', { chartSignature: () => ({ title: 'Synthetic signature' }) }],
      ['the section below', { default: () => null }],
    ])('waits for %s, then goes to the exercise in one step', async (part, file) => {
      const held = deferred();
      const h = arrive(true, (run) => hold(run, part, held.promise));
      await flush(); await flush();
      expect(h.context.chart).toBeNull(); expect(h.context.busy).toBe(true); expect(h.context.practising()).toBe(true);
      held.resolve(file);
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      if (part === 'the exercise') expect(h.context.practice).toBe('the exercise');
      h.frame();
      expect(h.went).toEqual(['focus learning-practice-title', 'instant to learning-practice-title']);
    });

    it('stops waiting after 8 seconds for a file that never answers', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        const h = arrive(true, (run) => hold(run, 'the section below', new Promise(() => {})));
        await vi.advanceTimersByTimeAsync(7_999);
        expect(h.context.chart).toBeNull(); expect(h.context.busy).toBe(true);
        await vi.advanceTimersByTimeAsync(1); await flush(); await flush();
        expect(h.context.chart).not.toBeNull(); expect(h.context.busy).toBe(false);
        h.frame();
        expect(h.went).toEqual(['focus learning-practice-title', 'instant to learning-practice-title']);
      } finally { vi.useRealTimers(); }
    });

    it('says so when the exercise is the file that never answered, until it arrives after all', async () => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        const late = deferred();
        const h = arrive(true, (run) => hold(run, 'the exercise', late.promise));
        await vi.advanceTimersByTimeAsync(7_999);
        expect(h.context.chart).toBeNull(); expect(h.context.practice).toBeUndefined();
        await vi.advanceTimersByTimeAsync(1); await flush(); await flush();
        expect(h.context.chart).not.toBeNull(); expect(h.context.practice).toBeNull();
        late.resolve({ default: 'the exercise' }); await flush();
        expect(h.context.practice).toBe('the exercise');
      } finally { vi.useRealTimers(); }
    });

    it.each(['exercise', 'reading'])('still shows the chart when the %s does not load', async (part) => {
      const h = arrive(true, ({ context }) => {
        context[part === 'exercise' ? 'loadPractice' : 'loadChartControls'] = () => Promise.reject(Error('Synthetic download failed'));
        if (part === 'reading') context.document.getElementById = () => null;
      });
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      if (part === 'exercise') expect(h.context.practice).toBeNull();
      h.frame();
      expect(h.went.at(-1)).toBe(part === 'exercise' ? 'instant to learning-practice-title' : 'instant to the result');
    });

    it('leaves a saved chart opened any other way at the top of its result, without waiting', async () => {
      const h = arrive(false, ({ context }) => { context.loadPractice = () => new Promise(() => {}); });
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      expect(h.context.practising()).toBe(false);
      expect(h.context.practice).toBeUndefined(); // an exercise still on its way is not called lost here
      h.frame();
      expect(h.went).toEqual(['instant to the result']);
    });

    it('is over once the reader changes the details', async () => {
      const h = arrive(true);
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      h.frame(); h.went.length = 0;
      h.context.invalidateProfileHandoff();
      expect(h.context.practising()).toBe(false);
      await h.context.runChart(input('1991-06-15'), false); await flush();
      h.frame();
      expect(h.went).toEqual(['instant to the result']);
    });

    it('fetches the practice code for a saved chart only', async () => {
      const typed = harness(); await typed.context.runChart(input(), true); await flush();
      expect(typed.calls).not.toContain('practice-code');
      const saved = arrive(false);
      await vi.waitFor(() => expect(saved.context.chart).not.toBeNull());
      expect(saved.calls).toContain('practice-code');
    });
  });

  it('does not apply a profile-origin session handoff until profile access is granted', async () => {
    const items = new Map<string, string>();
    const storage = {
      get length() { return items.size; },
      key: (index: number) => [...items.keys()][index] ?? null,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => { items.set(key, String(value)); },
      removeItem: (key: string) => { items.delete(key); },
      clear: () => items.clear(),
    };
    vi.stubGlobal('sessionStorage', storage);
    try {
      const fragment = stashChartHandoff({
        date: '1988-02-03', time: '08:15', timeKnown: true,
        lat: 1, lon: 2, tz: 'UTC', place: 'Saved place', houseSystem: 'whole',
      }, { profileOrigin: true })!;
      const listeners: Array<() => void> = [];
      const h = harness();
      h.context.allowed = false;
      h.context.window.addEventListener = (type: string, fn: () => void) => {
        if (type === 'zodiacs:profile-access') listeners.push(fn);
      };
      h.context.window.removeEventListener = (type: string, fn: () => void) => {
        const index = listeners.indexOf(fn);
        if (index >= 0) listeners.splice(index, 1);
      };
      h.context.window.location.hash = `#${fragment}`;
      h.context.initialize();
      await flush();
      expect(h.context.primaryProfileOriginRef.current).toBe(false);
      expect(h.context.date).toBe('1990-06-15');
      expect(h.context.chart).toBeNull();
      h.context.allowed = true;
      h.context.profileAccessGeneration.current += 1;
      for (const listener of [...listeners]) listener();
      await flush();
      expect(h.context.primaryProfileOriginRef.current).toBe(true);
      expect(h.context.date).toBe('1988-02-03');
      expect(h.context.city?.name).toBe('Saved place');
      expect(h.context.chart).not.toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('discards a pending profile-origin handoff if access is revoked before it is granted', async () => {
    const items = new Map<string, string>();
    const storage = {
      get length() { return items.size; },
      key: (index: number) => [...items.keys()][index] ?? null,
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => { items.set(key, String(value)); },
      removeItem: (key: string) => { items.delete(key); },
      clear: () => items.clear(),
    };
    vi.stubGlobal('sessionStorage', storage);
    try {
      const fragment = stashChartHandoff({
        date: '1988-02-03', time: '08:15', timeKnown: true,
        lat: 1, lon: 2, tz: 'UTC', place: 'Saved place', houseSystem: 'whole',
      }, { profileOrigin: true })!;
      const listeners: Array<() => void> = [];
      const h = harness();
      h.context.allowed = false;
      h.context.window.addEventListener = (type: string, fn: () => void) => {
        if (type === 'zodiacs:profile-access') listeners.push(fn);
      };
      h.context.window.removeEventListener = (type: string, fn: () => void) => {
        const index = listeners.indexOf(fn);
        if (index >= 0) listeners.splice(index, 1);
      };
      h.context.window.location.hash = `#${fragment}`;
      h.context.initialize();
      await flush();
      expect(h.context.chart).toBeNull();
      h.context.profileAccessGeneration.current += 1;
      h.context.revoke();
      h.context.allowed = true;
      h.context.profileAccessGeneration.current += 1;
      for (const listener of [...listeners]) listener();
      await flush();
      expect(h.context.primaryProfileOriginRef.current).toBe(false);
      expect(h.context.date).toBe('1990-06-15');
      expect(h.context.chart).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
