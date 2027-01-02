/**
 * The site search dialog — plain DOM, no framework, loaded lazily from the
 * nav's loader script on first use (`/`, Cmd/Ctrl+K, or the nav button), and
 * from the Astrofolio app's own nav (src/app.jsx).
 * The index (/search-index.json, ~44 KB gz) is fetched once per session on
 * first open and ranked client-side; nothing the visitor types leaves the
 * page. English v1 — the index is EN-only by design (D9 froze ES).
 *
 * The dialog is one layer of the page's overlay stack (../overlay-stack): the
 * stack holds the scroll lock, the one Escape listener and the focus return,
 * so Search and Guide never undo each other's lock.
 */
import { searchIndex, type SearchEntry } from './score';
import { GUIDE_OPEN_PROMPT_KEY } from '../assistant/guide-loader.mjs';
import { dismissModalLayers, nativeDialogOpen, popLayer, pushLayer } from '../overlay-stack';

const KIND_LABEL: Record<string, string> = {
  tool: 'Tool',
  sign: 'Sign',
  learn: 'Learn',
  term: 'Glossary',
  pairing: 'Pairing',
  horoscope: 'Horoscope',
  page: 'Page',
  astrofolio: 'Astrofolio',
  terminal: 'Terminal',
  registry: 'Registry',
};

/** Where the index stands: not asked for, on its way, here, or failed. */
export type IndexState = 'idle' | 'pending' | 'ready' | 'error';

export const SEARCH_COPY = {
  hint: 'Start with one of these, or type to search tools, signs, guides and the glossary.',
  pending: 'Getting search ready.',
  unavailable: 'Search is unavailable right now. Check your connection and try again.',
  retry: 'Try again',
} as const;

/**
 * Where an empty search box points: six places most first visits are looking
 * for. They need no index, so they show at once, even offline.
 */
export const SEARCH_STARTERS: readonly SearchEntry[] = [
  { path: '/birth-chart/', title: 'Birth chart', description: 'Your chart from your birth date, time and place', kind: 'tool' },
  { path: '/today/', title: 'Today’s sky', description: 'The Moon and the planets today', kind: 'tool' },
  { path: '/compatibility/', title: 'Compatibility', description: 'How two signs or two charts get along', kind: 'tool' },
  { path: '/mercury-retrograde/', title: 'Mercury retrograde', description: 'When it runs and what it means', kind: 'tool' },
  { path: '/moon-sign/', title: 'Moon sign', description: 'Find your Moon sign', kind: 'tool' },
  { path: '/rising-sign/', title: 'Rising sign', description: 'Find your rising sign', kind: 'tool' },
];

/** The list for a query: the starters while the box is (nearly) empty, otherwise the ranked index. */
export function resultsFor(query: string, index: readonly SearchEntry[] | null, state: IndexState): SearchEntry[] {
  if (query.trim().length < 2) return [...SEARCH_STARTERS];
  return index && state === 'ready' ? searchIndex(index as SearchEntry[], query) : [];
}

/**
 * How long a slow index may keep the status line empty before it says it is
 * on its way. A warm open (the index already here, or arriving quickly) never
 * shows a loading line, so nothing flickers.
 */
export const PENDING_NOTICE_MS = 2000;

let root: HTMLDivElement | null = null;
let input: HTMLInputElement | null = null;
let closeButton: HTMLButtonElement | null = null;
let list: HTMLUListElement | null = null;
let status: HTMLParagraphElement | null = null;
let retryButton: HTMLButtonElement | null = null;
let opener: HTMLElement | null = null;
let entries: SearchEntry[] | null = null;
let loading: Promise<SearchEntry[]> | null = null;
let indexState: IndexState = 'idle';
let pendingNoticeDue = false;
let pendingTimer: ReturnType<typeof setTimeout> | null = null;
let results: SearchEntry[] = [];
let active = -1;
let askButton: HTMLButtonElement | null = null;

const QUESTION_START = /^(?:what|whats|what's|how|why|when|where|which|who|is|are|am|does|do|did|can|could|should|will|would|tell|explain)\b/i;

/** A search that reads like a question, or finds nothing, is offered to Guide. */
export function offerGuide(query: string, resultCount: number): boolean {
  const trimmed = query.trim();
  if (trimmed.length < 3) return false;
  return resultCount === 0 || trimmed.endsWith('?') || (QUESTION_START.test(trimmed) && trimmed.split(/\s+/).length >= 3);
}

export interface SearchStatus {
  /** The status line; empty while a slow index is still inside its quiet window. */
  text: string;
  hidden: boolean;
  /** Show the Try again button. */
  retry: boolean;
  /** Show the Ask Guide button. */
  offerGuide: boolean;
}

/**
 * The status line for one moment of the dialog. While the index is on its way
 * nothing claims the search found nothing, and nothing is handed to Guide.
 */
export function searchStatus(state: IndexState, query: string, resultCount: number, noticeDue: boolean): SearchStatus {
  const trimmed = query.trim();
  if (state === 'error') {
    return { text: SEARCH_COPY.unavailable, hidden: false, retry: true, offerGuide: offerGuide(query, 0) };
  }
  if (trimmed.length < 2) {
    return { text: SEARCH_COPY.hint, hidden: false, retry: false, offerGuide: false };
  }
  if (state !== 'ready') {
    return { text: noticeDue ? SEARCH_COPY.pending : '', hidden: !noticeDue, retry: false, offerGuide: false };
  }
  return {
    text: resultCount === 0
      ? `Nothing matches “${trimmed}”.`
      : `${resultCount} result${resultCount === 1 ? '' : 's'}`,
    hidden: resultCount > 0,
    retry: false,
    offerGuide: offerGuide(query, resultCount),
  };
}

/** One Tab order for the dialog: forward and back, wrapping at either end. */
export function cycleFocus<T>(order: readonly T[], current: T | null | undefined, backwards: boolean): T | undefined {
  if (!order.length) return undefined;
  const at = current == null ? -1 : order.indexOf(current);
  if (at < 0) return backwards ? order[order.length - 1] : order[0];
  return order[(at + (backwards ? -1 : 1) + order.length) % order.length];
}

/**
 * Hands the visitor's own words to Guide as an editable draft, through the
 * same opener the rest of the site uses. Nothing is sent until they send it.
 * Search leaves the stack first, so only one modal layer is ever open.
 */
function askGuide(query: string) {
  const question = query.trim().slice(0, 280);
  if (!question) return;
  track('search_ask_guide');
  close(false);
  if (!document.querySelector('script[data-guide-loader], [data-guide-launcher]')) {
    // A page without Guide (the Moon journal, for one): carry the question in
    // this tab's sessionStorage to the Guide home, whose loader drafts it.
    try { sessionStorage.setItem(GUIDE_OPEN_PROMPT_KEY, question); } catch { /* the page still opens */ }
    location.assign('/ask/#guide');
    return;
  }
  const opener = document.createElement('a');
  opener.href = '/ask/';
  opener.hidden = true;
  opener.setAttribute('data-assistant-open', '');
  opener.setAttribute('data-assistant-prompt', question);
  document.body.appendChild(opener);
  opener.click();
}

const track = (name: string, props: Record<string, string> = {}) => {
  (window as unknown as {
    zodiacsAnalytics?: { track?: (n: string, p: Record<string, string>) => void };
  }).zodiacsAnalytics?.track?.(name, props);
};

function loadEntries(): Promise<SearchEntry[]> {
  if (entries) return Promise.resolve(entries);
  loading ??= (async () => {
    const res = await fetch('/search-index.json');
    if (!res.ok) throw new Error(`search index ${res.status}`);
    entries = (await res.json()) as SearchEntry[];
    return entries;
  })();
  const pending = loading;
  // A failed fetch is forgotten, so Try again asks the network again.
  pending.catch(() => { if (loading === pending) loading = null; });
  return pending;
}

function clearPendingTimer() {
  if (pendingTimer !== null) clearTimeout(pendingTimer);
  pendingTimer = null;
}

/** Fetches the index if needed and ranks whatever has been typed meanwhile. */
async function ensureIndex(): Promise<void> {
  if (entries) {
    indexState = 'ready';
    return;
  }
  if (indexState !== 'pending') {
    indexState = 'pending';
    pendingNoticeDue = false;
    clearPendingTimer();
    pendingTimer = setTimeout(() => {
      pendingTimer = null;
      if (indexState !== 'pending') return;
      pendingNoticeDue = true;
      if (input) render(input.value);
    }, PENDING_NOTICE_MS);
  }
  if (input) render(input.value);
  try {
    await loadEntries();
    indexState = 'ready';
  } catch {
    indexState = 'error';
  }
  clearPendingTimer();
  pendingNoticeDue = false;
  // Rank whatever was typed while the index was in flight — re-rendering
  // with '' here would wipe a fast typer's query.
  if (input) render(input.value);
}

function signSlug(entry: SearchEntry): string | null {
  if (entry.kind !== 'sign') return null;
  return entry.path.replaceAll('/', '') || null;
}

/** True when two lists show the same places in the same order. */
export function sameResults(a: readonly SearchEntry[], b: readonly SearchEntry[]): boolean {
  return a.length === b.length && a.every((entry, i) => entry.path === b[i].path);
}

function render(query: string) {
  if (!list || !status || !input) return;
  const next = resultsFor(query, entries, indexState);
  // The same list drawn again (the starters while the index arrives, or only
  // the status line changing) keeps its chosen option and its scroll. A new
  // list starts at its top with its first option chosen.
  if (!sameResults(results, next)) drawList(list, next);
  const shown = searchStatus(indexState, query, results.length, pendingNoticeDue);
  status.textContent = shown.text;
  status.hidden = shown.hidden;
  if (retryButton) retryButton.hidden = !shown.retry;
  if (askButton) {
    const trimmed = query.trim();
    askButton.hidden = !shown.offerGuide;
    askButton.textContent = `Ask Guide: “${trimmed.slice(0, 80)}${trimmed.length > 80 ? '…' : ''}”`;
  }
  input.setAttribute('aria-expanded', String(results.length > 0));
  input.setAttribute('aria-activedescendant', active >= 0 ? `zsearch-opt-${active}` : '');
}

function drawList(into: HTMLUListElement, next: SearchEntry[]) {
  results = next;
  active = results.length ? 0 : -1;
  into.textContent = '';
  for (const [i, entry] of results.entries()) {
    const li = document.createElement('li');
    li.id = `zsearch-opt-${i}`;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(i === active));
    li.className = 'zsearch__opt' + (i === active ? ' is-active' : '');
    const slug = signSlug(entry);
    if (slug) {
      const img = document.createElement('img');
      img.src = `/assets/zodiac-icons/48/${slug}.webp`;
      img.alt = '';
      img.width = 22;
      img.height = 22;
      img.className = 'zsearch__icon';
      li.appendChild(img);
    }
    const text = document.createElement('span');
    text.className = 'zsearch__text';
    const title = document.createElement('span');
    title.className = 'zsearch__title';
    title.textContent = entry.title;
    const desc = document.createElement('span');
    desc.className = 'zsearch__desc';
    desc.textContent = entry.description;
    text.append(title, desc);
    const kind = document.createElement('span');
    kind.className = 'zsearch__kind mono';
    kind.textContent = KIND_LABEL[entry.kind] ?? entry.kind;
    li.append(text, kind);
    li.addEventListener('click', () => go(entry));
    into.appendChild(li);
  }
  into.scrollTop = 0;
}

function setActive(next: number) {
  if (!list || !results.length) return;
  active = (next + results.length) % results.length;
  for (const [i, li] of [...list.children].entries()) {
    li.setAttribute('aria-selected', String(i === active));
    li.classList.toggle('is-active', i === active);
    if (i === active) (li as HTMLElement).scrollIntoView({ block: 'nearest' });
  }
  input?.setAttribute('aria-activedescendant', `zsearch-opt-${active}`);
}

function go(entry: SearchEntry) {
  track('search_go', { kind: entry.kind });
  window.location.href = entry.path;
}

/** Hides the dialog; focus returns to the opener unless another layer takes over. */
function close(returnFocus = true) {
  if (!root || root.hidden) return;
  root.hidden = true;
  popLayer('search', returnFocus ? {} : { focus: false });
  opener = null;
}

/** The controls Tab moves through, in order, skipping hidden ones. */
function focusOrder(): HTMLElement[] {
  return [input, retryButton, askButton, closeButton]
    .filter((control): control is HTMLInputElement | HTMLButtonElement => Boolean(control) && !control!.hidden);
}

/*
 * The dialog's own rules, so it looks the same on a page without the site's
 * stylesheet (the Astrofolio app). Where src/styles/base.css already styles
 * the dialog, only the overrides below are added. There the wing's bar sits at
 * z-index 60 (scripts/wing-nav.mjs), so the dialog sits just above it.
 */
const SEARCH_BASE_CSS = `
.zsearch{position:fixed;inset:0;z-index:61;background:rgba(6,7,9,.62);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);display:flex;justify-content:center;align-items:flex-start;padding:max(13vh,72px) 16px 16px;font-family:var(--font-sans,'Instrument Sans',system-ui,-apple-system,sans-serif);font-size:15px;line-height:1.5;color:var(--text,#EEF1F7)}
.zsearch[hidden]{display:none}
.zsearch *{box-sizing:border-box}
.zsearch__panel{width:100%;max-width:560px;border:1px solid var(--hair-2,rgba(198,204,218,.16));border-radius:var(--r-lg,22px);background:var(--void-1,#0A0C11);box-shadow:inset 0 1px 0 rgba(238,241,247,.05),0 24px 64px -24px rgba(0,0,0,.8);overflow:hidden}
.zsearch__head{display:flex;align-items:center;gap:11px;padding:14px 16px;border-bottom:1px solid var(--hair-1,rgba(198,204,218,.08));color:var(--muted,#8E96AB)}
.zsearch__input{border:none;background:none;color:var(--text,#EEF1F7);font:inherit;font-size:var(--text-md,15px);outline:none;padding:0;margin:0}
.zsearch__input::placeholder{color:var(--faint,#7A8397)}
.zsearch__esc{font-family:var(--font-mono,'JetBrains Mono',ui-monospace,monospace);font-size:10px;line-height:1;padding:3px 6px;border:1px solid var(--hair-2,rgba(198,204,218,.16));border-radius:4px;color:var(--faint,#7A8397)}
.zsearch__x{display:grid;place-items:center;margin-block:-11px;margin-inline:0 -10px;padding:0;border:0;background:none;color:var(--muted,#8E96AB);font-size:16px;line-height:1;cursor:pointer}
.zsearch__x:focus-visible{outline:1.5px solid var(--accent,#C6CCDA);outline-offset:-4px;border-radius:var(--r-md,14px)}
.zsearch__list{margin:0;padding:6px;list-style:none;max-height:min(52vh,430px);overflow-y:auto}
.zsearch__opt{display:flex;align-items:center;gap:11px;padding:9px 11px;border-radius:var(--r-md,14px);cursor:pointer}
.zsearch__icon{border-radius:50%;flex-shrink:0}
.zsearch__text{display:grid;gap:1px;min-width:0;flex:1}
.zsearch__title{color:var(--text,#EEF1F7);font-size:var(--text-sm,.875rem);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.zsearch__desc{color:var(--faint,#7A8397);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.zsearch__kind{flex-shrink:0;font-family:var(--font-mono,'JetBrains Mono',ui-monospace,monospace);font-size:12px;color:var(--faint,#7A8397)}
.zsearch__status{margin:0;padding:14px 16px;color:var(--muted,#8E96AB);font-size:var(--text-sm,.875rem)}
.zsearch__status[hidden]{display:none}
.zsearch__ask{display:block;width:calc(100% - 24px);margin:4px 12px 12px;min-height:44px;padding:10px 14px;border:1px solid var(--hair-2,rgba(198,204,218,.16));border-radius:12px;background:var(--void-2,transparent);color:var(--text-2,#C6CCDA);font:inherit;font-size:var(--text-sm,.875rem);text-align:left;cursor:pointer}
.zsearch__ask:hover,.zsearch__ask:focus-visible{border-color:var(--hair-3,rgba(198,204,218,.28));color:var(--text,#EEF1F7)}
.zsearch__foot{margin:0;padding:10px 16px;border-top:1px solid var(--hair-1,rgba(198,204,218,.08));font-family:var(--font-mono,'JetBrains Mono',ui-monospace,monospace);font-size:11px;color:var(--faint,#7A8397)}
`;

/*
 * Always added. A 320px screen keeps the magnifier at its size and lets the
 * field shrink, a long status line wraps, the close control is a full 44px
 * target, and the chosen result carries a bar as well as a tint, so it does
 * not rest on colour alone.
 */
const SEARCH_FIX_CSS = `
.zsearch__head svg{flex:0 0 15px}
.zsearch__input{min-inline-size:0;flex:1 1 auto}
.zsearch__status{overflow-wrap:anywhere}
.zsearch__x{flex:0 0 44px;inline-size:44px;block-size:44px;min-inline-size:44px;min-block-size:44px}
.zsearch__opt.is-active{box-shadow:inset 3px 0 0 var(--text,#EEF1F7);background:color-mix(in oklab,var(--text,#EEF1F7) 10%,transparent)}
.zsearch__opt.is-active .zsearch__desc,.zsearch__opt.is-active .zsearch__kind{color:var(--muted,#8E96AB)}
.zsearch__retry{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;margin:0 12px 12px 16px;padding:10px 16px;border:1px solid var(--hair-3,rgba(198,204,218,.28));border-radius:12px;background:none;color:var(--text,#EEF1F7);font:inherit;font-size:var(--text-sm,.875rem);cursor:pointer}
.zsearch__retry[hidden]{display:none}
.zsearch__retry:focus-visible{outline:1.5px solid var(--accent,#C6CCDA);outline-offset:2px}
`;

function addStyles(dialog: HTMLElement) {
  if (document.querySelector('style[data-zsearch-styles]')) return;
  const styled = typeof getComputedStyle === 'function' && getComputedStyle(dialog).position === 'fixed';
  const style = document.createElement('style');
  style.setAttribute('data-zsearch-styles', styled ? 'fixes' : 'full');
  style.textContent = (styled ? '' : SEARCH_BASE_CSS) + SEARCH_FIX_CSS;
  document.head.appendChild(style);
}

function build() {
  root = document.createElement('div');
  root.className = 'zsearch';
  root.hidden = true;
  root.addEventListener('click', (e) => { if (e.target === root) close(); });

  const panel = document.createElement('div');
  panel.className = 'zsearch__panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');
  panel.setAttribute('aria-label', 'Search the site');

  const head = document.createElement('div');
  head.className = 'zsearch__head';
  head.innerHTML = '<svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true"><circle cx="6.5" cy="6.5" r="4.75" stroke="currentColor" stroke-width="1.4"/><path d="M10.5 10.5L13.5 13.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';

  input = document.createElement('input');
  input.className = 'zsearch__input';
  input.type = 'text';
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', 'zsearch-list');
  input.setAttribute('aria-autocomplete', 'list');
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.placeholder = 'Search the site…';
  input.addEventListener('input', () => render(input!.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
    else if (e.key === 'Enter' && active >= 0 && results[active]) { e.preventDefault(); go(results[active]); }
    else if (e.key === 'Enter' && !results.length && askButton && !askButton.hidden) { e.preventDefault(); askGuide(input!.value); }
  });

  const esc = document.createElement('kbd');
  esc.className = 'zsearch__esc mono';
  esc.textContent = 'esc';

  closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'zsearch__x';
  closeButton.setAttribute('aria-label', 'Close search');
  closeButton.textContent = '✕';
  closeButton.addEventListener('click', () => close());

  head.append(input, esc, closeButton);

  list = document.createElement('ul');
  list.className = 'zsearch__list';
  list.id = 'zsearch-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Results');

  status = document.createElement('p');
  status.className = 'zsearch__status';
  status.setAttribute('role', 'status');

  retryButton = document.createElement('button');
  retryButton.type = 'button';
  retryButton.className = 'zsearch__retry';
  retryButton.textContent = SEARCH_COPY.retry;
  retryButton.hidden = true;
  retryButton.addEventListener('click', () => {
    input?.focus();
    void ensureIndex();
  });

  const foot = document.createElement('p');
  foot.className = 'zsearch__foot mono';
  foot.textContent = '↑↓ move · ↵ open · esc close';
  // A touch screen has no keys to explain, and the status line already says what to type.
  if (window.matchMedia('(pointer: coarse)').matches) { esc.hidden = true; foot.hidden = true; }

  askButton = document.createElement('button');
  askButton.type = 'button';
  askButton.className = 'zsearch__ask';
  askButton.hidden = true;
  askButton.addEventListener('click', () => askGuide(input?.value ?? ''));

  // One Tab cycle for the whole dialog: the field, Try again and Ask Guide
  // when shown, and the close button, forward and back.
  panel.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const next = cycleFocus(focusOrder(), document.activeElement as HTMLElement | null, e.shiftKey);
    if (!next) return;
    e.preventDefault();
    next.focus();
  });

  panel.append(head, list, status, retryButton, askButton, foot);
  root.appendChild(panel);
  document.body.appendChild(root);
  addStyles(root);
}

/** Open the dialog (idempotent to call while open). */
export async function openSearch(from?: HTMLElement | null) {
  if (nativeDialogOpen()) return;
  if (!root) build();
  if (root!.hidden) {
    dismissModalLayers('search');
    opener = from ?? (document.activeElement as HTMLElement | null);
    root!.hidden = false;
    // Each open starts with a fresh list at its top, whatever the last one chose.
    drawList(list!, []);
    pushLayer({
      id: 'search',
      modal: true,
      opener,
      onEscape: () => close(),
      onReset: () => { if (root) root.hidden = true; opener = null; },
    });
  }
  input!.value = '';
  input!.focus();
  track('search_open');
  if (indexState === 'error') indexState = 'idle';
  await ensureIndex();
  if (indexState === 'ready') render(input!.value);
}
