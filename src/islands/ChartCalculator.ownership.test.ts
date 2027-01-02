import { visitRunInput } from '../lib/profile/profile-chart-handoff';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { describe, expect, it, vi } from 'vitest';
import { hasHandoffOrLegacyDetails, profileChartHandoffFragment, savedChartArrival, stashChartHandoff, takeChartHandoff } from '../lib/chart-handoff';
import { FUTURE_BIRTH_DATE_SENTENCE, UNDER_13_SENTENCE, birthDateRefusal, birthDateRefusalText } from '../lib/birth-date-policy';
import { CATALOG_LOCALES, RELEASED_LOCALES, type CatalogLocale } from '../lib/i18n';
import { signForLongitude, signName, signPrepositional } from '../lib/signs';
import { signInRu } from '../lib/sign-ru';
import { decodeChartLink, encodeChartLink } from '../lib/share';
import { CHART_CHECK_WAIT_MS } from '../lib/chart-opening';
import { gregorianToJulian } from '../lib/time/calendar';
import { CALENDAR_CHOICE_BEFORE } from '../lib/time/calendar-choice';
import { calendarInPlay } from './BirthFields';
import { findMatchingChart } from '../lib/profile/store';
import { SAVED_CHART_UNAVAILABLE, SAVED_CHART_UNCHECKED } from './chart-arrival-copy';

// Execute the actual component's ownership functions with controlled async
// boundaries. The browser driver separately verifies rendered interactions.
const source = readFileSync(new URL('./ChartCalculator.tsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('ChartCalculator.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const names = [
  'clearReceiptExport', 'advanceInputRevision', 'resultIsCurrent', 'currentResultOwner',
  'clearResult', 'invalidateProfileHandoff', 'practising', 'runChart', 'openShareOptions',
  'shareChartFromAction', 'closeShareDialog', 'closeSavePrompt', 'chartIdentity', 'commitSave',
  'startTour', 'selectLens', 'toggleDepth', 'resetLens', 'exitTour', 'requestChartControls', 'openSavePrompt', 'openSaveAsOther',
  'sayNoChart', 'sayWhenLocked', 'compute', 'confirmBirthTime', 'runEditedChart', 'automaticNames', 'matchesVisit',
];
const declarations = new Map<string, string>();
const tables = new Map<string, string>();
let cleanupExpression = '', revokeExpression = '', initializeExpression = '', formReturnsExpression = '', linkLineCondition = '', savedCountExpression = '';
let saveLabelExpression = '', savedLineExpression = '', cardExpression = '';
function visit(node: ts.Node): void {
  if (ts.isFunctionDeclaration(node) && node.name && names.includes(node.name.text)) {
    declarations.set(node.name.text, node.getText(ast));
  }
  if (ts.isVariableDeclaration(node) && ['AUTO_NAME_SUN', 'AUTO_NAME_REFERENCE'].includes(node.name.getText(ast))) {
    tables.set(node.name.getText(ast), node.initializer!.getText(ast));
  }
  if (ts.isCallExpression(node)) {
    const name = node.expression.getText(ast);
    const expression = node.arguments[0]?.getText(ast) ?? '';
    if (name === 'useEffect' && expression.includes('runChartIdRef.current += 1')
      && expression.includes('receiptExportRef.current = null')) cleanupExpression = expression;
    if (name === 'useEffect' && expression.includes("params.has('p')")) initializeExpression = expression;
    if (name === 'useEffect' && expression.includes("'chart_saved_local'")) savedCountExpression = expression;
    if (name === 'useProfileAccessGeneration') revokeExpression = expression;
    if (name === 'useEffect' && expression.includes('[data-chart-card-link]')) cardExpression = expression;
    if (name === 'useLayoutEffect' && expression.includes('arrivalNote')) formReturnsExpression = expression;
  }
  if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
    && node.right.getText(ast).includes("'fromLinkNotice'")) linkLineCondition = node.left.getText(ast);
  // The dock's save button, and the line that says where a saved chart went.
  if (ts.isJsxAttribute(node) && node.name.getText(ast) === 'saveLabel' && node.initializer && ts.isJsxExpression(node.initializer)) {
    saveLabelExpression = node.initializer.expression!.getText(ast);
  }
  if (ts.isJsxExpression(node) && node.expression && node.expression.getText(ast).startsWith("saved === 'saved' &&")
    && node.expression.getText(ast).includes('data-your-page-ready')) savedLineExpression = node.expression.getText(ast);
  ts.forEachChild(node, visit);
}
visit(ast);
function deferred<T = any>() {
  let resolve!: (value: T) => void, reject!: (reason: Error) => void;
  const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
/** The words an element tree shows. */
const textOf = (node: unknown): string => typeof node === 'string' || typeof node === 'number' ? String(node)
  : Array.isArray(node) ? node.map(textOf).join('')
  : node && typeof node === 'object' && 'children' in node ? textOf((node as { children: unknown[] }).children) : '';
const input = (date = '1990-06-15') => ({ date, time: '14:30', timeKnown: true,
  city: { name: 'Synthetic place', admin1: '', country: '', tz: 'UTC', lat: 0, lon: 0, pop: 0 }, houseSystem: 'whole' });
function harness() {
  const state: Record<string, any> = {
    chart: null, resultCount: 0, receiptExport: null, signature: null, computedInput: null, shareInput: null,
    card: 'idle', saved: 'idle', busy: false, error: '', chartActionDockModule: {},
    date: '1990-06-15', time: '14:30', city: input().city, timeKnown: true, houseSystem: 'whole',
    tourOpen: false, depthOpen: false, depthMod: null, lens: 'natal', lensMod: null, tourMod: null, selection: null,
    matchedName: null, autoName: 'Synthetic owner', subjectMode: 'self', sunSign: { slug: 'aries' },
    fromLink: false, resumed: false, arrivalNote: '', editingOwnSavedSelf: false,
  };
  const calls: string[] = [], frames: (() => void)[] = [], modules = new Map<string, Promise<any>>();
  const context: Record<string, any> = {
    ENGINE_VERSION: '0.1.1-rc.6', mode: 'full', showsEnglishInterpretation: true, locale: 'en', ...state,
    frames, calls, modules, allowed: true, crypto: { randomUUID: () => '12345678-1234-4234-8234-123456789abc' },
    navigator: { userAgent: 'Synthetic browser' }, localStorage: {},
    document: { activeElement: null, body: {} }, HTMLElement: class {},
    window: { location: { hash: '', pathname: '/birth-chart/', search: '' }, dispatchEvent: () => { calls.push('computed-event'); }, matchMedia: () => ({ matches: false }), removeEventListener() {} },
    CALENDAR_CHOICE_BEFORE, loadBirthCalendar: () => Promise.resolve({}),
    decodeChartLink, hasHandoffOrLegacyDetails, savedChartArrival, takeChartHandoff, birthDateRefusal, birthDateRefusalText,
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
    // The page holds this chart's place until then, and nothing in a result may be drawn while it does.
    placeHeld: false, endChartOpening: () => { context.placeHeld = false; calls.push(context.chart ? 'place given up late' : 'place given up'); },
    chartIsOpening: () => context.placeHeld, CHART_CHECK_WAIT_MS,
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
    // The names the page gives a chart by itself, as an English page knows them.
    autoNameLocales: RELEASED_LOCALES, signName, signPrepositional, signInRu, russianCopy: null,
    ...Object.fromEntries([...tables].map(([table, text]) => [table, new Function(ts.transpile(`return (${text});`, { target: ts.ScriptTarget.ES2022 }))()])),
    countsFunnel: false, countFunnel: (event: string) => { calls.push(event); },
    jsx: (type: unknown, props: unknown, ...children: unknown[]) => ({ type, props, children }),
    localizePath: (_locale: string, path: string) => path,
  };
  for (const name of ['inputRevision', 'runChartId', 'chartContextId', 'profileAccessGeneration', 'profileHandoffId', 'savePromptGeneration', 'shareIntent']) context[name + (name === 'profileAccessGeneration' ? '' : 'Ref')] = { current: 0 };
  for (const name of ['primaryProfileOrigin', 'mineProfileOrigin', 'focusAfterCompute', 'practiceArrival', 'arrivalSaid', 'savedArrival', 'saveAsOther']) context[name + 'Ref'] = { current: false };
  for (const name of ['resultOwner', 'receiptExport', 'primaryProfileChartId', 'selfChartId', 'result', 'shareReturn', 'saveReturn', 'wheelbox']) context[name + 'Ref'] = { current: null };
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
  context.loadChartReveal = () => Promise.resolve({ default: () => null, wheelReading: () => undefined });
  context.importModule = (path: string) => modules.get(path) ?? Promise.resolve(
    path === '../lib/chart-signature' ? { chartSignature: () => ({ title: 'Synthetic signature' }) }
      : path === './PositionsShareSurface' ? { preparePrimaryShareArtifact: async () => ({ synthetic: true }), sharePrimaryArtifact: async () => 'saved' }
      : path === './chart-arrival-copy' ? { SAVED_CHART_UNAVAILABLE, SAVED_CHART_UNCHECKED }
      : path === '../lib/account-v2/profile-access-request' ? { ensureProfileWriteAccess: (wait: number) => { context.waits = wait; return context.decision ?? new Promise(() => {}); } }
      : path === '../lib/profile/store' ? { saveChart: () => { calls.push('save-write'); return 'saved'; }, findMatchingChart: () => null }
      : { default: () => null },
  );
  const functions = names.map((name) => declarations.get(name) ?? '').join('\n').replace(/\bimport\(/g, 'importModule(');
  const output = ts.transpile(functions + `\nreturn { ${names.filter((name) => declarations.has(name)).join(',')} };`, { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext });
  Object.assign(context, new Function('context', `with(context){${output}}`)(context));
  const bind = (expression: string) => new Function('context', `with(context){return (${ts.transpile(expression.replace(/\bimport\(/g, 'importModule('), { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext }).trim().replace(/;$/, '')});}`)(context);
  context.unmount = bind(cleanupExpression)(); context.revoke = bind(revokeExpression); context.initialize = bind(initializeExpression);
  context.showsForm = () => { bind(formReturnsExpression)(); }; context.linkLineShown = () => Boolean(bind(linkLineCondition));
  context.countSave = () => { bind(savedCountExpression)(); };
  context.installCard = () => bind(cardExpression)();
  context.saveLabel = () => bind(saveLabelExpression);
  context.savedLine = () => textOf(new Function('context', `with(context){return (${ts.transpile(savedLineExpression, { target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, jsxFactory: 'jsx' }, 'saved-line.tsx').trim().replace(/;$/, '')});}`)(context));
  return { context, state, calls, modules, frames, engine };
}
function expectEmpty(context: Record<string, any>) {
  for (const key of ['chart', 'computedInput', 'shareInput', 'receiptExport', 'signature']) expect(context[key], key).toBeNull();
  expect(context.shareRuntimeRef.current.primary).toBeUndefined();
  expect(context.postContext).toBeNull(); expect(context.card).toBe('idle');
}

describe('ChartCalculator result ownership', () => {
  it('tells the daily email whose chart it is, so only the reader’s own chart picks their sign', async () => {
    const h = harness();
    const events: Record<string, unknown>[] = [];
    h.context.CustomEvent = class {
      type: string; detail: Record<string, unknown>;
      constructor(type: string, init: { detail: Record<string, unknown> }) { this.type = type; this.detail = init.detail; }
    };
    h.context.window.dispatchEvent = (event: { type: string; detail: Record<string, unknown> }) => {
      if (event.type === 'zodiacs:chart-computed') events.push(event.detail);
    };
    await h.context.runChart({ ...input(), subjectMode: 'self' }, true);
    await h.context.runChart({ ...input('1991-06-15'), subjectMode: 'other' }, true);
    await h.context.runChart({ ...input('1992-06-15'), subjectMode: 'self' }, false, 'shared_details');
    await h.context.runChart({ ...input('1993-06-15'), subjectMode: 'self' }, false, 'shared_positions');
    await h.context.runChart({ ...input('1994-06-15'), subjectMode: 'self', name: 'Synthetic friend' }, true);
    // The reader's own chart reopened from Profile is still theirs.
    h.context.primaryProfileChartIdRef.current = 'synthetic-profile-id';
    h.context.selfChartIdRef.current = 'synthetic-profile-id';
    await h.context.runChart({ ...input('1995-06-15'), subjectMode: 'self', fromSavedChart: true }, false, 'shared_details');
    expect(events.map((detail) => detail.owner)).toEqual(['self', 'other', 'shared', 'shared', 'other', 'self']);
    expect(events.map((detail) => detail.mode)).toEqual(Array(6).fill('full'));
  });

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

  it.each([
    ['earlier', 'later', '06:30'],
    ['later', 'earlier', '05:30'],
    ['earlier', 'unknown', '17:00'],
    ['later', 'unknown', '17:00'],
  ])('edits a reopened chart from %s to %s without inheriting its saved identity', async (start, next, utc) => {
    const { prepareLocalTime, resolveLocalToUtc } = await import('../lib/time/localToUtc');
    const date = '1990-10-28', tz = 'America/New_York';
    const savedUtc = date + (start === 'earlier' ? 'T05:30:00.000Z' : 'T06:30:00.000Z');
    for (const fromTab of [false, true]) for (const verified of [false, true]) {
      const { context, calls } = harness();
      context.signForLongitude = signForLongitude;
      context.prepareLocalTime = prepareLocalTime;
      context.resolveLocalToUtc = resolveLocalToUtc;
      context.localDateMoonSigns = async () => ['aries'];
      context.primaryProfileOriginRef.current = true;
      context.primaryProfileChartIdRef.current = context.selfChartIdRef.current = 'owner';
      await context.runChart({
        ...input(date), time: '01:30', city: { ...input().city, tz, lat: 40.71, lon: -74 },
        name: 'Aries Sun · ' + date, subjectMode: 'self', fromSavedChart: true, savedUtc,
        ...(verified ? { savedCalendarUnknown: false } : {}),
      }, false, 'fresh', null, fromTab);
      expect(context.saved).toBe('saved');
      const choice = context.repeated.props;
      expect(choice.selected).toBe(start);
      choice.onChoose(start);
      expect(context.saved).toBe('saved');
      if (next === 'unknown') choice.onUnknown();
      else choice.onChoose(next);
      await vi.waitFor(() => expect(context.resultCount).toBe(2));
      expect(context.chart.input.utc.toISOString()).toBe(date + 'T' + utc + ':00.000Z');
      expect(context.computedInput.savedUtc).toBeUndefined();
      expect(context.primaryProfileChartIdRef.current).toBeNull();
      expect(context.primaryProfileOriginRef.current).toBe(true);
      expect(context.currentResultOwner()?.requiresProfileAccess).toBe(true);
      expect(context.resumed).toBe(false);
      expect(context.saved).toBe('idle');
      expect(context.savedLine()).toBe('');
      expect(context.shareInput.fold).toBe(next === 'unknown' ? undefined : next);
      expect(context.shareInput.time).toBe(next === 'unknown' ? null : '01:30');
      expect(context.matchesVisit()).toBe(true);
      expect(context.visit.fold).toBe(next === 'unknown' ? undefined : next);
      expect(context.visit.chart.summary.calendarChecked).toBe(verified ? true : undefined);
      expect(visitRunInput(context.visit)?.fromSavedChart).toBe(verified ? undefined : true);
      expect(calls).not.toContain('save-write');
      context.allowed = false;
      context.profileAccessGeneration.current++;
      context.revoke();
      expect(context.chart).toBeNull();
      choice.onChoose(start);
      await flush();
      expect(context.chart).toBeNull();
    }
  });

  it.each([
    ['self', '12:00', '16:00'],
    ['self', '18:45', '22:45'],
    ['other', '12:00', '16:00'],
  ] as const)('adds %s birth time %s to a named, reopened chart without overwriting the save', async (subjectMode, time, utc) => {
    const { prepareLocalTime, resolveLocalToUtc } = await import('../lib/time/localToUtc');
    const { context, calls } = harness();
    const name = 'Synthetic label';
    const saved = {
      ...input(), city: { ...input().city, tz: 'America/New_York', lat: 40.71, lon: -74 },
      timeKnown: false, time: '', subjectMode, name, fromSavedChart: true, savedCalendarUnknown: false,
    };
    const priorVisit = { chart: { name: 'Existing visit' } };
    Object.assign(context, {
      prepareLocalTime, resolveLocalToUtc, localDateMoonSigns: async () => ['aries'],
      fromLink: 'fresh', linkName: name, visit: priorVisit,
      timeTrigger: { current: null },
      timeDialog: { current: { querySelector: () => ({ value: time }), close: vi.fn() } },
    });
    context.primaryProfileOriginRef.current = true;
    context.primaryProfileChartIdRef.current = 'saved-id';
    await context.runChart(saved, false);
    expect(context.chart.input.timeKnown).toBe(false);
    expect(context.visit).toBe(priorVisit);
    context.confirmBirthTime({ preventDefault() {} });
    await vi.waitFor(() => expect(context.resultCount).toBe(2));
    expect(context.chart.input.timeKnown).toBe(true);
    expect(context.chart.input.utc.toISOString()).toBe(saved.date + 'T' + utc + ':00.000Z');
    expect(context.primaryProfileChartIdRef.current).toBeNull();
    expect(context.currentResultOwner().requiresProfileAccess).toBe(true);
    expect(context.saved).toBe('idle');
    expect(calls).not.toContain('save-write');
    expect(saved).toMatchObject({ name, timeKnown: false, time: '' });
    if (subjectMode === 'self') {
      expect(context.linkName).toBeNull();
      expect(context.shareInput.name).toBeUndefined();
      expect(context.matchesVisit()).toBe(true);
      expect(context.visit.chart).toMatchObject({
        name: '', birth: { timeKnown: true, time }, summary: { calendarChecked: true },
      });
    } else {
      expect(context.linkName).toBe(name);
      expect(context.shareInput.name).toBe(name);
      expect(context.visit).toBe(priorVisit);
    }
  });

  it('keeps a fresh calculation as the Big three return source when it also matches a save', async () => {
    const { context, modules } = harness();
    const id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    const card = { setAttribute: vi.fn() };
    context.document.querySelector = (selector: string) => selector === '[data-chart-card-link]' ? card : null;
    context.profileChartHandoffFragment = profileChartHandoffFragment;
    modules.set('../lib/profile/store', Promise.resolve({ findMatchingChart: () => ({ id, name: 'A match' }) }));
    await context.runChart({ ...input(), subjectMode: 'self' }, true);
    const clear = context.installCard();
    await flush();
    expect(card.setAttribute).toHaveBeenLastCalledWith('href', '/big-three/#from-chart');
    clear();
    context.forgetVisit();
    context.installCard();
    await flush();
    expect(card.setAttribute).toHaveBeenLastCalledWith('href', '/big-three/#' + profileChartHandoffFragment(id));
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

  it('does not scroll to a historical result until its calendar control is ready', async () => {
    const h = harness(), calendar = deferred();
    h.context.loadBirthCalendar = () => calendar.promise;
    const work = h.context.runChart(input('1907-07-06'), true);
    await flush();
    expect(h.context.chart).toBeNull();
    expect(h.context.busy).toBe(true);
    calendar.resolve({});
    await work;
    expect(h.context.chart).not.toBeNull();
    expect(h.context.busy).toBe(false);
  });

  it.each(['engine', 'receipt', 'calendar'])('rejects late completion after an edit during the %s loader', async (boundary) => {
    const h = harness(), pending = deferred();
    if (boundary === 'engine') h.context.loadEngine = () => pending.promise;
    else if (boundary === 'calendar') h.context.loadBirthCalendar = () => pending.promise;
    else h.context.loadCalculatorReceipt = () => pending.promise;
    const work = h.context.runChart(input(boundary === 'calendar' ? '1907-07-06' : undefined), true); await flush();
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

  it('suppresses a delayed share dialog when the reader opens or intent advances', async () => {
    const h = harness(), pending = deferred();
    await h.context.runChart(input(), false); await flush();
    h.modules.set('./ChartShareDialog', pending.promise);
    const first = h.context.openShareOptions();
    h.context.shareIntentRef.current += 1;
    pending.resolve({ default: () => null });
    await first; await flush();
    expect(h.context.shareDialogOpen).toBe(false);

    h.context.document.querySelector = (selector: string) => (selector === 'dialog.chart-words[open]' ? {} : null);
    h.modules.set('./ChartShareDialog', Promise.resolve({ default: () => null }));
    await h.context.openShareOptions();
    await flush();
    expect(h.context.shareDialogOpen).toBe(false);
    expect(h.context.card).toBe('idle');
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

  /** The form as submitted: a date, and the time and birthplace left empty. */
  function submitted(date: string) {
    const h = harness(); let loads = 0; const focused: string[] = [];
    h.context.loadEngine = () => { loads += 1; return Promise.resolve(h.engine); };
    h.context.calendarInPlay = calendarInPlay; h.context.calendar = 'gregorian';
    h.context.formRef = { current: { querySelector: (selector: string) => ({ focus: () => { focused.push(selector); }, validity: { valid: true } }), querySelectorAll: () => [] } };
    Object.assign(h.context, { date, time: '', timeKnown: true, city: null, fieldErrors: { time: true, place: true } });
    h.context.compute({ preventDefault() {} });
    return { h, focused, loads: () => loads };
  }

  it.each([
    ['less than 13 years ago', new Date(Date.now() - 12 * 365.25 * 86_400_000).toISOString().slice(0, 10), UNDER_13_SENTENCE],
    ['still to come', `${new Date().getUTCFullYear() + 2}-01-01`, FUTURE_BIRTH_DATE_SENTENCE],
  ])('refuses a birth date %s on submit before the time or the birthplace is asked for', async (_when, date, sentence) => {
    const { h, focused, loads } = submitted(date);
    await flush(); for (const frame of h.frames) frame();
    expect(h.context.error).toBe(sentence);
    // The time and the birthplace are not marked as missing, and focus goes to the refusal, not to them.
    expect(h.context.fieldErrors).toEqual({});
    expect(focused).toEqual([]);
    expect(h.context.focusAfterComputeRef.current).toBe(true);
    expect(h.context.busy).toBe(false);
    expect(loads()).toBe(0); expect(h.calls).not.toContain('legacy-natal');
    expectEmpty(h.context);
  });

  it('still asks an adult for the time first, then the birthplace', async () => {
    const { h, focused, loads } = submitted('1990-06-15');
    await flush(); for (const frame of h.frames) frame();
    expect(h.context.error).toBe('');
    expect(h.context.fieldErrors).toEqual({ date: undefined, time: true, place: true });
    expect(focused).toEqual(['#birth-time']);
    expect(loads()).toBe(0);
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
      h.modules.set('../lib/profile/profile-chart-handoff', Promise.resolve({ loadProfileChartRunInput: () => input(), loadSelfChartId: () => null }));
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

  describe('a chart that Saved charts opens', () => {
    const id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
    /**
     * Opens a saved chart by its id, as a link on the profile's Saved charts does.
     * `today` is the one chart marked as the reader's own, which Today reads, or null
     * while two are marked so, as account sync can leave them.
     */
    async function open(kept: { subjectMode?: 'self' | 'other'; name?: string }, today: string | null = id) {
      const h = harness();
      // The real sign and an English page that counts, so the names and the counter are the page's own.
      h.context.signForLongitude = signForLongitude; h.context.countsFunnel = true;
      h.context.window.location.hash = `#${profileChartHandoffFragment(id)}`;
      h.context.window.addEventListener = () => {};
      h.modules.set('../lib/profile/profile-chart-handoff', Promise.resolve({
        loadProfileChartRunInput: () => ({ ...input(), fromSavedChart: true, ...kept }), loadSelfChartId: () => today,
      }));
      h.context.initialize();
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      h.context.countSave();
      return h;
    }

    it.each([
      ['without a name', {}],
      ['under the name the page gave it', { name: 'Aries Sun · 1990-06-15' }],
      ['under the name a Spanish page gave it', { name: 'Aries Sol · 1990-06-15' }],
      ['under an older automatic name', { name: 'Reference · 1990-06-15' }],
    ])('counts the reader’s own chart saved %s, and counts no new save', async (_, kept) => {
      const h = await open({ subjectMode: 'self', ...kept });
      expect(h.context.saved).toBe('saved');
      expect(h.context.saveLabel()).not.toBe('Save my chart for Today');
      expect(h.context.savedLine()).toContain('Saved as your chart on this device.');
      expect(h.calls).not.toContain('chart_saved_local');
    });

    it.each([
      ['without a name', {}],
      ['under the name the page gave it', { name: 'Aries Sun · 1990-06-15' }],
    ])('keeps the save button on the reader’s own chart saved %s while Today reads no chart', async (_, kept) => {
      // Two charts marked as the reader's own: saving this one again makes it theirs, and Today reads it.
      const h = await open({ subjectMode: 'self', ...kept }, null);
      expect(h.context.saved).toBe('idle');
      expect(h.context.saveLabel()).toBe('Save my chart for Today');
      expect(h.context.savedLine()).toBe('');
      h.context.setSaved('saved');
      expect(h.context.savedLine()).toContain('Saved as your chart on this device.');
    });

    it.each([
      ['the reader’s own chart saved under a person’s name', { subjectMode: 'self' as const, name: 'Synthetic owner' }],
      ['a friend’s chart', { subjectMode: 'other' as const, name: 'Synthetic friend' }],
      ['a friend’s chart under an automatic name', { subjectMode: 'other' as const, name: 'Aries Sun · 1990-06-15' }],
      ['an automatic name from another birth date', { subjectMode: 'self' as const, name: 'Aries Sun · 1990-06-16' }],
    ])('leaves %s with its save button', async (_, kept) => {
      // Each is opened as the chart Today reads, so the name and whose chart it is decide by themselves.
      const h = await open(kept);
      expect(h.context.saved).toBe('idle');
      expect(h.context.savedLine()).toBe('');
    });

    it('still counts a save the reader makes of a chart typed here', async () => {
      const h = harness();
      h.context.countsFunnel = true; h.context.focusAfterComputeRef.current = true;
      await h.context.runChart({ ...input(), subjectMode: 'self' }, true);
      expect(h.context.saved).toBe('idle');
      h.context.countSave();
      expect(h.calls).not.toContain('chart_saved_local');
      h.context.setSaved('saved');
      h.context.countSave();
      expect(h.calls).toContain('chart_saved_local');
    });
  });

  describe('a chart that nobody typed on this page', () => {
    const id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
    const birth = { date: '1990-06-15', time: '14:30', timeKnown: true, lat: 0, lon: 0, tz: 'UTC', place: 'Synthetic place', houseSystem: 'whole' as const };
    const savedChart = `#${profileChartHandoffFragment(id)}`;
    const both = ({ why, next }: { why: string; next: string }) => `${why} ${next}`;
    const notHere = both(SAVED_CHART_UNAVAILABLE.en), notYet = both(SAVED_CHART_UNCHECKED.en);
    type Kept = { birth: { date: string; time: string | null; timeKnown: boolean }; relationship?: 'self' | 'other' } | null;

    /** Follows a link. `kept` is a saved chart that has no birthplace, or null for no such chart. */
    function follow(hash: string, { kept, prepare }: { kept?: Kept; prepare?: (h: ReturnType<typeof harness>) => void } = {}) {
      const h = harness(), listeners = new Set<() => void>();
      h.context.date = ''; h.context.time = ''; h.context.city = null; h.context.mineHandoff = null; h.context.calendarInPlay = () => false;
      h.context.placeHeld = /^#(?:h|profileChartId)=/.test(hash);
      // Every new text is an alert, and Preact runs the effect that brings the form back in the frame that shows it.
      for (const setter of ['setError', 'setArrivalNote']) {
        const set = h.context[setter];
        h.context[setter] = (text: string) => { set(text); if (text) { h.calls.push(`said ${text}`); h.context.showsForm(); } };
      }
      h.context.formRef = { current: { querySelector: (selector: string) => ({ focus: () => { h.calls.push(`focus ${selector}`); }, validity: { valid: true } }), querySelectorAll: () => [] } };
      h.context.window.addEventListener = (type: string, listener: () => void) => { if (type === 'zodiacs:profile-access') listeners.add(listener); };
      h.context.window.removeEventListener = (_type: string, listener: () => void) => { listeners.delete(listener); };
      h.context.window.location.hash = hash;
      h.modules.set('../lib/profile/profile-chart-handoff', Promise.resolve({
        loadProfileChartRunInput: () => { h.calls.push('looked'); return kept === undefined ? input() : null; },
        loadProfileChart: () => (kept ? { name: 'Synthetic friend', ...kept } : null),
        loadSelfChartId: () => null,
      }));
      prepare?.(h);
      h.context.initialize();
      return { ...h, decide(allowed: boolean) {
        h.context.allowed = allowed;
        h.context.profileAccessGeneration.current += 1;
        if (!allowed) h.context.revoke();
        for (const listener of [...listeners]) listener();
      }, /** What the reader was told, and when the form or the chart came, in order. */
      story: () => h.calls.filter((call) => /^(?:said|place)/.test(call)) };
    }
    /** Every page starts like this with account sync on. The answer to the page's own question is `decision`. */
    const locked = (decision: Promise<string>, prepare?: (h: ReturnType<typeof harness>) => void) => (h: ReturnType<typeof harness>) => {
      h.context.allowed = false; h.context.decision = decision; prepare?.(h);
    };
    /** Two ways to a saved chart: its id, and another tool that drew it. */
    const ways: [string, () => string][] = [
      ['a saved chart', () => savedChart],
      ['a saved chart from another tool', () => `#${stashChartHandoff(birth, { profileOrigin: true })}`],
    ];
    const settle = async () => { await flush(); await flush(); await flush(); };
    /** A tab's session storage, for links that hold only a key to it. */
    function withSession(run: () => Promise<void>) {
      const items = new Map<string, string>();
      vi.stubGlobal('sessionStorage', {
        get length() { return items.size; }, key: (index: number) => [...items.keys()][index] ?? null,
        getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => { items.set(key, value); },
        removeItem: (key: string) => { items.delete(key); },
      });
      return run().finally(() => vi.unstubAllGlobals());
    }

    it('says the birth details came in the link only for a link that holds them, and counts none as completed here', () => withSession(async () => {
      const links: [string, string, boolean][] = [
        ['a saved chart', savedChart, false],
        ['another tool', `#${stashChartHandoff(birth)}`, false],
        ['an old shared link', `#c=${encodeChartLink(birth)}`, true],
      ];
      for (const [from, hash, holdsDetails] of links) {
        const h = follow(hash);
        await vi.waitFor(() => expect(h.context.chart, from).not.toBeNull());
        expect(h.context.linkLineShown(), from).toBe(holdsDetails);
        expect(h.context.fromLink, from).toBeTruthy();
        expect(h.story(), from).toEqual(['place given up']);
      }
    }));

    it.each(CATALOG_LOCALES)('says so above the form when the saved chart is not there: %s', async (locale) => {
      const h = follow(savedChart, { kept: null, prepare: ({ context }) => { context.locale = locale; } });
      await vi.waitFor(() => expect(h.context.arrivalNote).toBe(both(SAVED_CHART_UNAVAILABLE[locale])));
      expect(h.story()).toEqual([`said ${h.context.arrivalNote}`, 'place given up']);
      expect(h.context.chart).toBeNull(); expect(h.context.error).toBe(''); expect(h.context.date).toBe('');
      // The line has done its work once the reader has a chart.
      await h.context.runChart(input(), true); await flush();
      expect(h.context.chart).not.toBeNull(); expect(h.context.arrivalNote).toBe('');
    });

    it.each(CATALOG_LOCALES)('has words of its own for a check that failed or has not ended: %s', async (locale) => {
      const h = follow(savedChart, { prepare: locked(Promise.resolve('unavailable'), ({ context }) => { context.locale = locale; }) });
      await vi.waitFor(() => expect(h.context.arrivalNote).toBe(both(SAVED_CHART_UNCHECKED[locale])));
      for (const words of [SAVED_CHART_UNCHECKED[locale], SAVED_CHART_UNAVAILABLE[locale]]) {
        expect(both(words)).toMatch(/^\S.*\.$/u); expect(both(words)).not.toMatch(/[\u2013\u2014]|undefined/u);
      }
      expect(SAVED_CHART_UNCHECKED[locale].why).not.toBe(SAVED_CHART_UNAVAILABLE[locale].why);
    });

    it('waits for the check for as long as the page is meant to, and takes a request that never loaded for a failed one', async () => {
      const waiting = follow(savedChart, { prepare: locked(new Promise(() => {})) });
      await settle(); expect(waiting.context.waits).toBe(CHART_CHECK_WAIT_MS); expect(waiting.story()).toEqual([]);
      const lost = Promise.reject(Error('Synthetic download failed')); lost.catch(() => {});
      const failed = follow(savedChart, { prepare: locked(new Promise(() => {}), ({ modules }) => { modules.set('../lib/account-v2/profile-access-request', lost); }) });
      await vi.waitFor(() => expect(failed.story()).toEqual([`said ${notYet}`, 'place given up']));
    });

    describe.each([['denied', SAVED_CHART_UNAVAILABLE], ['unavailable', SAVED_CHART_UNCHECKED]])('when the saved charts stay locked (%s)', (verdict, words) => {
      it.each(ways)('says so once the check is over, and still opens the chart if it comes: %s', (_way, hash) => withSession(async () => {
        const decision = deferred();
        const h = follow(hash(), { prepare: locked(decision.promise) });
        await settle(); expect(h.story()).toEqual([]);
        decision.resolve(verdict);
        await vi.waitFor(() => expect(h.context.arrivalNote).toBe(both(words.en)));
        expect(h.context.chart).toBeNull(); expect(h.context.date).toBe('');
        h.decide(true);
        await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
        expect(h.context.arrivalNote).toBe('');
      }));

      it('says nothing more when the charts open later and this one is not among them', async () => {
        const h = follow(savedChart, { kept: null, prepare: locked(Promise.resolve(verdict)) });
        await vi.waitFor(() => expect(h.story()).toHaveLength(2));
        h.decide(true); await settle();
        expect(h.calls).toContain('looked');
        expect(h.story()).toEqual([`said ${both(words.en)}`, 'place given up']);
        expect(h.context).toMatchObject({ arrivalNote: both(words.en), error: '' });
      });

      it('says so among the form’s errors when the form is already on screen, so that no field moves', async () => {
        const h = follow(savedChart, { prepare: locked(Promise.resolve(verdict), ({ context }) => { context.placeHeld = false; }) });
        await vi.waitFor(() => expect(h.context.error).toBe(words.en.why));
        expect(h.context.arrivalNote).toBe('');
        h.decide(true);
        await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
        expect(h.context.error).toBe('');
      });
    });

    it('says a missing chart once when the check ends in time', async () => {
      const decision = deferred();
      const h = follow(savedChart, { kept: null, prepare: locked(decision.promise) });
      await settle(); h.decide(true); decision.resolve('allowed');
      await vi.waitFor(() => expect(h.context.arrivalNote).toBe(notHere));
      await settle(); expect(h.story()).toEqual([`said ${notHere}`, 'place given up']);
    });

    it('says nothing when access is given, however long the chart takes to load', async () => {
      const decision = deferred(), module = deferred();
      const h = follow(savedChart, { prepare: locked(decision.promise, ({ modules }) => { modules.set('../lib/profile/profile-chart-handoff', module.promise); }) });
      await settle(); h.decide(true); decision.resolve('allowed'); await settle();
      expect(h.story()).toEqual([]);
      module.resolve({ loadProfileChartRunInput: () => input(), loadSelfChartId: () => null });
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      expect(h.story()).toEqual(['place given up']);
    });

    it.each(ways)('says nothing once the chart is on its way, even when the words were asked for first: %s', (_way, hash) => withSession(async () => {
      const words = deferred(), engine = deferred();
      const h = follow(hash(), { prepare: locked(Promise.resolve('unavailable'), ({ context, modules }) => {
        modules.set('./chart-arrival-copy', words.promise); context.loadEngine = () => engine.promise;
      }) });
      await settle(); h.decide(true);
      await vi.waitFor(() => expect(h.context.busy).toBe(true));
      words.resolve({ SAVED_CHART_UNAVAILABLE, SAVED_CHART_UNCHECKED }); await settle();
      expect(h.story()).toEqual([]);
      engine.resolve(h.engine);
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      expect(h.story()).toEqual(['place given up']);
    }));

    it.each(['before the answer', 'while its words load'])('says nothing over details the reader has begun to type: %s', async (when) => {
      const decision = deferred(), words = deferred();
      const h = follow(savedChart, { prepare: locked(decision.promise, ({ context, modules }) => { context.placeHeld = false; modules.set('./chart-arrival-copy', words.promise); }) });
      await settle();
      if (when === 'before the answer') h.context.invalidateProfileHandoff();
      decision.resolve('denied'); await settle();
      if (when === 'while its words load') h.context.invalidateProfileHandoff();
      words.resolve({ SAVED_CHART_UNAVAILABLE, SAVED_CHART_UNCHECKED }); await settle();
      expect(h.story()).toEqual([]);
    });

    it('says nothing over them either when the chart turned out to be missing', async () => {
      const words = deferred();
      const h = follow(savedChart, { kept: null, prepare: ({ context, modules }) => { context.placeHeld = false; modules.set('./chart-arrival-copy', words.promise); } });
      await vi.waitFor(() => expect(h.calls).toContain('looked'));
      h.context.invalidateProfileHandoff(); h.context.setDate('1991-06-15');
      words.resolve({ SAVED_CHART_UNAVAILABLE, SAVED_CHART_UNCHECKED }); await settle();
      expect(h.story()).toEqual([]); expect(h.context.date).toBe('1991-06-15');
    });

    it('says the general error if even the words do not load, and the form is back', async () => {
      const lost = Promise.reject(Error('Synthetic download failed')); lost.catch(() => {});
      const h = follow(savedChart, { kept: null, prepare: ({ modules }) => { modules.set('./chart-arrival-copy', lost); } });
      await vi.waitFor(() => expect(h.story()).toEqual(['said Generic error', 'place given up']));
    });

    it('brings the name it is saved under with the result, not after it', () => withSession(async () => {
      const looked: unknown[] = [], nameWhenDrawn: unknown[] = [];
      const h = follow(`#${stashChartHandoff(birth)}`, { prepare: ({ context, modules }) => {
        modules.set('../lib/profile/store', Promise.resolve({ findMatchingChart: (chart: unknown) => { looked.push(chart); return { name: 'Synthetic friend' }; } }));
        const setChart = context.setChart;
        context.setChart = (chart: unknown) => { nameWhenDrawn.push(context.matchedName); setChart(chart); };
      } });
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      expect(nameWhenDrawn.at(-1)).toBe('Synthetic friend');
      expect(looked).toEqual([{ birth: { date: '1990-06-15', time: '14:30', timeKnown: true, place: expect.objectContaining({ lat: 0, lon: 0 }) }, summary: { houseSystem: 'whole' } }]);
    }));

    it('opens without a name when that file does not load', () => withSession(async () => {
      const lost = Promise.reject(Error('Synthetic download failed')); lost.catch(() => {});
      const h = follow(`#${stashChartHandoff(birth)}`, { prepare: ({ modules }) => { modules.set('../lib/profile/store', lost); } });
      await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
      expect(h.context.matchedName).toBeNull(); expect(h.context.error).toBe('');
    }));

    it.each([
      ['nothing where a chart was', null],
      ['a chart without its birth details', { id, name: 'Synthetic damaged chart' }],
    ])('opens without a name when an entry among the saved charts is damaged: %s', (_damage, entry) => withSession(async () => {
      vi.stubGlobal('localStorage', { getItem: () => JSON.stringify({ version: 1, settings: { houseSystem: 'whole' }, charts: [entry] }) });
      const h = follow(`#${stashChartHandoff(birth)}`, { prepare: ({ modules }) => { modules.set('../lib/profile/store', Promise.resolve({ findMatchingChart })); } });
      await vi.waitFor(() => expect(h.context.busy).toBe(true)); await vi.waitFor(() => expect(h.context.busy).toBe(false));
      expect(h.context.chart).not.toBeNull(); expect(h.story()).toEqual(['place given up']);
      expect(h.context).toMatchObject({ matchedName: null, error: '' });
    }));

    describe('when access is withdrawn on the way', () => {
      it.each(ways)('says why the form is empty while the chart waits for access: %s', (_way, hash) => withSession(async () => {
        const decision = deferred();
        const h = follow(hash(), { prepare: locked(decision.promise) });
        await settle(); h.decide(false); decision.resolve('denied');
        await vi.waitFor(() => expect(h.context.arrivalNote).toBe(notHere));
        await settle(); expect(h.story()).toEqual([`said ${notHere}`, 'place given up']);
      }));

      it.each(ways)('says why the form is empty while the chart is being computed: %s', (_way, hash) => withSession(async () => {
        const engine = deferred();
        const h = follow(hash(), { prepare: ({ context }) => { context.loadEngine = () => engine.promise; } });
        await vi.waitFor(() => expect(h.context.busy).toBe(true));
        expect(h.context.date).toBe('1990-06-15');
        h.decide(false); engine.resolve(h.engine);
        await vi.waitFor(() => expect(h.context.arrivalNote).toBe(notHere));
        await settle(); expect(h.story()).toEqual([`said ${notHere}`, 'place given up']);
        expect(h.context).toMatchObject({ date: '', chart: null, busy: false });
      }));

      it('leaves an unsaved chart from another tool to open in its place, as it needs no access', () => withSession(async () => {
        const engine = deferred();
        const h = follow(`#${stashChartHandoff(birth)}`, { prepare: locked(new Promise(() => {}), ({ context }) => { context.loadEngine = () => engine.promise; }) });
        await vi.waitFor(() => expect(h.context.busy).toBe(true));
        h.decide(false); await settle(); expect(h.story()).toEqual([]);
        engine.resolve(h.engine);
        await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
        expect(h.story()).toEqual(['place given up']);
      }));

      // A date from before 1924 waits for the calendar's own file, and no calculation is under way until it is here.
      it.each([
        ['still opens the one that was never saved', {}, ['place given up']],
        ['says why the form is empty for a saved one', { profileOrigin: true }, [`said ${notHere}`, 'place given up']],
      ])('while the old calendar loads for another tool’s chart, %s', (_what, origin, story) => withSession(async () => {
        const calendar = deferred();
        const h = follow(`#${stashChartHandoff({ ...birth, date: '1900-06-15' }, { oldStyle: true, ...origin })}`, { prepare: ({ context }) => {
          Object.assign(context, { gregorianToJulian, CALENDAR_CHOICE_BEFORE, loadBirthCalendar: () => calendar.promise });
        } });
        expect(h.context).toMatchObject({ date: '1900-06-02', busy: false });
        h.decide(false); await settle();
        calendar.resolve({ oldStyleLine: () => 'Synthetic old style' });
        await vi.waitFor(() => expect(h.context.placeHeld).toBe(false)); await settle();
        expect(h.story()).toEqual(story);
        expect(h.context.chart === null).toBe('profileOrigin' in origin);
      }));
    });

    describe('a saved chart that has no birthplace', () => {
      it('takes back what was said while it was not there', async () => {
        const h = follow(savedChart, { kept: { birth: { date: '1990-06-15', time: '14:30', timeKnown: true } }, prepare: locked(Promise.resolve('unavailable')) });
        await vi.waitFor(() => expect(h.context.arrivalNote).toBe(notYet));
        h.decide(true);
        await vi.waitFor(() => expect(h.context.date).toBe('1990-06-15'));
        expect(h.context).toMatchObject({ arrivalNote: '', error: '' });
      });

      it.each([
        [{ date: '1990-06-15', time: '14:30', timeKnown: true }, '14:30'],
        [{ date: '1990-06-15', time: null, timeKnown: false }, ''],
        [{ date: '1990-06-15', time: '12:00', timeKnown: false }, ''],
      ])('is filled in and asks for the place, with no time that is not known: %o', async (known, time) => {
        const h = follow(savedChart, { kept: { birth: known } });
        await vi.waitFor(() => expect(h.calls).toContain('focus #place'));
        expect(h.calls).toContain('place given up');
        expect(h.calls.indexOf('place given up')).toBeLessThan(h.calls.indexOf('focus #place'));
        // The date is the Gregorian one already: the form must not offer to convert it again.
        expect(h.context).toMatchObject({ date: '1990-06-15', storedDate: '1990-06-15', time, timeKnown: known.timeKnown, arrivalNote: '', error: '', chart: null });
        h.decide(false);
        expect(h.context).toMatchObject({ date: '', time: '', subjectMode: 'self', linkName: null });
      });

      it.each([
        ['someone else’s', 'other', 'other', 'Synthetic friend'],
        ['one saved before charts had an owner', undefined, 'other', 'Synthetic friend'],
        ['the reader’s own', 'self', 'self', undefined],
      ] as const)('stays the same person’s when the birthplace is added: %s', async (_whose, relationship, subjectMode, name) => {
        const h = follow(savedChart, { kept: { birth: { date: '1990-06-15', time: '14:30', timeKnown: true }, relationship } });
        await vi.waitFor(() => expect(h.calls).toContain('focus #place'));
        expect(h.context.subjectMode).toBe(subjectMode);
        h.context.setCity(input().city); h.context.compute({ preventDefault() {} });
        await vi.waitFor(() => expect(h.context.chart).not.toBeNull());
        expect(h.context.computedInput).toMatchObject({ date: '1990-06-15', time: '14:30', subjectMode });
        expect(h.context.computedInput.name).toBe(name);
        // Only the reader's own becomes the chart that this visit brings back.
        expect(h.context.visit?.chart.birth.date).toBe(subjectMode === 'self' ? '1990-06-15' : undefined);
      });
    });

    it('shows the form without a word when the Chart tab has no chart to bring back, or a key is spent', () => withSession(async () => {
      const tab = follow('', { kept: null, prepare: ({ context }) => { context.resumes = true; } });
      await settle(); expect(tab.story()).toEqual([]);
      const spent = follow(`#h=${'0'.repeat(32)}`);
      await settle(); expect(spent.story()).toEqual(['place given up']);
    }));

    it('lets go of the loading screen without reading a different saved chart on Back', async () => {
      const read = vi.fn();
      const back = follow('', { prepare: ({ context, modules }) => {
        context.placeHeld = true;
        context.resumeChart = (id?: string) => id === undefined || id === 'previous';
        modules.set('../lib/profile/profile-chart-handoff', Promise.resolve({
          loadSelfChartId: () => 'replacement', loadProfileChartRunInput: read,
        }));
      } });
      await settle();
      expect(back.story()).toEqual(['place given up']);
      expect(read).not.toHaveBeenCalled();
      expect(back.context.chart).toBeNull();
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

  it('keeps self mode and updates self after cancelling Save as another person', async () => {
    const h = harness();
    const writes: Array<{ chart: any; options: any }> = [];
    h.modules.set('../lib/profile/store', Promise.resolve({
      saveChart: (chart: any, options: any) => { writes.push({ chart, options }); return 'updated'; },
      findMatchingChart: () => null,
    }));
    await h.context.runChart(input(), false); await flush();
    h.context.primaryProfileOriginRef.current = true;
    h.context.primaryProfileChartIdRef.current = null;
    h.context.selfChartIdRef.current = 'self-1';
    h.context.subjectMode = 'self';

    h.context.openSaveAsOther();
    expect(h.context.savePromptOpen).toBe(true);
    expect(h.context.subjectMode).toBe('self');
    expect(h.context.saveAsOtherRef.current).toBe(true);

    h.context.closeSavePrompt();
    expect(h.context.savePromptOpen).toBe(false);
    expect(h.context.subjectMode).toBe('self');
    expect(h.context.saveAsOtherRef.current).toBe(false);

    await h.context.commitSave(undefined, 'skip'); await flush();
    expect(writes).toHaveLength(1);
    expect(writes[0].chart.relationship).toBe('self');
    expect(writes[0].options).toEqual({ replaceChartId: 'self-1', replaceAutoName: true });
  });

  it('saves as another person with skipSelfMatch without overwriting self', async () => {
    const h = harness();
    const writes: Array<{ chart: any; options: any }> = [];
    h.modules.set('../lib/profile/store', Promise.resolve({
      saveChart: (chart: any, options: any) => { writes.push({ chart, options }); return 'saved'; },
      findMatchingChart: () => null,
    }));
    await h.context.runChart(input(), false); await flush();
    h.context.primaryProfileOriginRef.current = true;
    h.context.primaryProfileChartIdRef.current = null;
    h.context.selfChartIdRef.current = 'self-1';
    h.context.subjectMode = 'self';
    h.context.visit = { synthetic: true };

    h.context.openSaveAsOther();
    await h.context.commitSave('River', 'prompt'); await flush();
    expect(writes).toHaveLength(1);
    expect(writes[0].chart.relationship).toBe('other');
    expect(writes[0].options).toEqual({ explicitName: 'River', skipSelfMatch: true });
    expect(h.context.subjectMode).toBe('other');
    expect(h.context.saveAsOtherRef.current).toBe(false);
    expect(h.context.visit).toEqual({ synthetic: true });
  });
});
