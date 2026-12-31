/**
 * An unsaved self reading belongs to this visit, never to the saved library.
 * It lives in memory. Only when a normal link actually leaves this document
 * do we pass a one-use envelope through this tab, like chart-handoff.ts.
 * The receiver removes it before parsing. No URL, history state, local
 * profile, sync, event payload or analytics entry contains the reading.
 */
// This asset is also loaded directly via ?url. Keep it dependency-free.
const KEY = 'zodiacs.visit-chart.v1.';
const PROFILE_KEY = 'zodiacs.profile.v1';
const ACCOUNT_V2_LOCAL_OWNER_KEY = 'zodiacs.account-sync-v2.local-owner.v1';
const ACCOUNT_V2_RETAINED_OWNER_KEY = 'zodiacs.account-sync-v2.retained-owner.v1';

function profileAccessAllowed() {
  try {
    return !document.documentElement.hasAttribute('data-account-sync-v2')
      || window.zodiacsProfileAccess?.canRead() === true;
  } catch { return false; }
}
const MAX_TRANSIT_MS = 30000;
// Which reading this tab holds now: a random word for each new one, empty once
// cleared. The Back button can wake a page that still remembers an earlier
// reading; it compares this and drops its own. It names no reader or chart.
const CURRENT = 'zodiacs.visit-current.v1';
const CHART_PATH = /\/birth-chart\/$/;
function validVisit(value) {
  const c = value?.chart;
  const birth = c?.birth;
  const place = birth?.place;
  const summary = c?.summary;
  return c?.relationship === 'self' && c.id === 'visit' && c.name === ''
    && typeof birth?.date === 'string' && /^\d{4}-\d\d-\d\d$/.test(birth.date)
    && (birth.timeKnown === false ? birth.time === null
      : birth.timeKnown === true && typeof birth.time === 'string' && /^\d\d:\d\d$/.test(birth.time))
    && !!place && typeof place.name === 'string' && typeof place.tz === 'string'
    && Number.isFinite(place.lat) && Math.abs(place.lat) <= 90
    && Number.isFinite(place.lon) && Math.abs(place.lon) <= 180
    && (summary?.houseSystem === 'whole' || summary?.houseSystem === 'placidus')
    && Array.isArray(summary.bodies) && summary.bodies.length > 0
    && summary.bodies.every(b => typeof b?.body === 'string' && Number.isFinite(b.lon) && b.lon >= 0 && b.lon < 360)
    && Array.isArray(summary.flags)
    && (value.fold === undefined || (birth.timeKnown && summary.flags.includes('dst-fold')
      && (value.fold === 'earlier' || value.fold === 'later')))
    && (summary.angles === null || (birth.timeKnown && Number.isFinite(summary.angles?.asc) && Number.isFinite(summary.angles.mc)))
    && (value.oldStyle === undefined || typeof value.oldStyle === 'string')
    && (value.writtenJulianDate === undefined || typeof value.writtenJulianDate === 'string');
}

function sameOwner(data) {
  try {
    return data.owner === localStorage.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY)
      && data.retained === localStorage.getItem(ACCOUNT_V2_RETAINED_OWNER_KEY)
      && ((!data.owner && !data.retained) || document.documentElement.hasAttribute('data-account-sync-v2'));
  } catch { return false; }
}

/** The tab's latest reading, and not one replaced or cleared on another page. */
function isCurrent(data) {
  return typeof data.id === 'string' && data.id !== '' && data.id === sessionStorage.getItem(CURRENT);
}

// A cached document already has its reading. Discard any return for it
// without reading the contents. A new document can accept exactly one.
function takePending(discard = false) {
  try {
    let raw = null;
    let count = 0;
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const key = sessionStorage.key(i);
      if (!key?.startsWith(KEY)) continue;
      if (!discard) raw = sessionStorage.getItem(key);
      sessionStorage.removeItem(key);
      count++;
    }
    return count === 1 ? raw : null;
  } catch { return null; }
}

function receive() {
  try {
    const raw = takePending();
    const type = window.performance?.getEntriesByType?.('navigation')[0]?.type;
    if (!raw || type === 'reload') return null;
    if (raw.length > 16384) return null;
    const data = JSON.parse(raw);
    const age = Date.now() - data.at;
    if (data.path !== location.pathname || !(age >= 0 && age < MAX_TRANSIT_MS)
      || !sameOwner(data) || typeof data.resume !== 'boolean'
      || (data.visit !== null && (!validVisit(data.visit) || !isCurrent(data)))) return null;
    if (data.returning && (type !== 'back_forward' || location.pathname !== '/birth-chart/'
      || location.search || location.hash || !data.returning.key
      || data.returning.key !== window.navigation?.currentEntry?.key
      || (data.visit ? data.returning.savedId !== null : !data.returning.savedId))) return null;
    if (data.backToProfile && (type !== 'back_forward' || location.pathname !== '/profile/'
      || location.search || location.hash || data.backToProfile !== window.navigation?.currentEntry?.key)) return null;
    return data;
  } catch { return null; }
}

let active = null;
let admitted = false;
let installed = false;

/** Back may reopen only the displayed reading, never a substitute self chart. */
export function resumeChart(id) {
  return active?.resume === true
    && (id === undefined || !active.returning || active.returning.savedId === id);
}

// A phone can discard the chart document while reading a linked page. The
// calculator sets this card only for the result on screen. Bind one return
// trip to its browser entry, without putting a reading in history or a URL.
function chartOrigin() {
  const key = window.navigation?.currentEntry?.key;
  if (!key || location.pathname !== '/birth-chart/' || location.hash || location.search
    || !profileAccessAllowed() || !document.querySelector('.bc-grid[data-chart-result]')) return null;
  const hash = document.querySelector('[data-chart-card-link]')?.hash;
  if (visitReading()) return hash === '#from-chart' ? { key, savedId: null } : null;
  const savedId = hash?.match(/^#profileChartId=([0-9a-f-]{36})$/i)?.[1];
  return savedId && document.querySelector('[data-saved-today]') ? { key, savedId } : null;
}

export function visitReading() {
  if (!active?.visit || !profileAccessAllowed() || !sameOwner(active)) return null;
  return active.visit;
}

function syncHint() {
  document.documentElement.toggleAttribute('data-visit-chart', !!visitReading());
  window.dispatchEvent(new Event('zodiacs:visit-chart'));
}

/** This page lets go of its reading. The tab's current one is not affected. */
function drop() {
  active = null;
  admitted = false;
  syncHint();
}

export function forgetVisit() {
  if (!active) return;
  try { sessionStorage.setItem(CURRENT, ''); } catch {}
  drop();
}

export function rememberVisit(visit) {
  forgetVisit();
  if (!profileAccessAllowed() || !validVisit(visit)) return;
  try {
    const id = crypto.randomUUID();
    sessionStorage.setItem(CURRENT, id);
    admitted = true;
    active = {
      id, visit, path: location.pathname, resume: false, at: Date.now(),
      owner: localStorage.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY),
      retained: localStorage.getItem(ACCOUNT_V2_RETAINED_OWNER_KEY),
    };
    syncHint();
  } catch { active = null; }
}

/** Ordinary, same-tab consumer links only. Never intercept the browser's navigation. */
export function installVisitNavigation() {
  if (installed) return;
  installed = true;
  active = receive();
  // This guarded view stays separate from saved-chart and account APIs.
  window.zodiacsVisit = Object.freeze({
    read: visitReading, clear: forgetVisit, remember: rememberVisit, resume: resumeChart,
  });
  let next = null;
  let restored = false;
  const sync = () => {
    if (!active) return;
    if (!sameOwner(active) || (admitted && !profileAccessAllowed())) return forgetVisit();
    admitted = profileAccessAllowed();
    syncHint();
  };
  window.addEventListener('zodiacs:profile-access', sync);
  window.addEventListener('storage', event => {
    // Back can restore us before the departing page writes its return.
    // Never leave that extra envelope for the next destination to reject.
    if (restored && event.key?.startsWith(KEY) && event.newValue !== null) {
      try {
        if (event.storageArea === sessionStorage) sessionStorage.removeItem(event.key);
      } catch { /* Storage may have been disabled during the visit. */ }
    }
    if (!event.key || event.key === PROFILE_KEY || event.key === ACCOUNT_V2_LOCAL_OWNER_KEY
      || event.key === ACCOUNT_V2_RETAINED_OWNER_KEY) forgetVisit();
  });
  // A handoff may call location.assign() from the link's own click handler.
  // Clear the previous intent before that happens, not as the click bubbles.
  window.addEventListener('click', () => { next = null; }, true);
  window.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!link || typeof link.href !== 'string' || link.hasAttribute('download') || (link.target && link.target !== '_self')) return;
    const url = new URL(link.href);
    const fromChart = chartOrigin();
    // Profile can open this saved chart or its card, then receive Back
    // twice. Carry its entry key across just those two links, never a copy
    // of the saved data or a reference to a different chart.
    const profileKey = window.navigation?.currentEntry?.key;
    if (profileKey && location.pathname === '/profile/' && !location.hash && !location.search
      && active?.fromChart?.savedId && !active.visit && sameOwner(active) && profileAccessAllowed()
      && url.origin === location.origin && !url.search && (url.pathname === '/big-three/' || url.pathname === '/birth-chart/')
      && url.hash === '#profileChartId=' + active.fromChart.savedId) {
      next = { path: url.pathname, resume: false, profileKey, fromChart: active.fromChart, at: Date.now() };
      return;
    }
    const savedCard = fromChart?.savedId && link.hasAttribute('data-chart-card-link')
      && url.pathname === '/big-three/' && url.hash === '#profileChartId=' + fromChart.savedId;
    if (url.origin !== location.origin || !url.pathname.endsWith('/') || url.search
      || (url.hash && (url.pathname === location.pathname || (url.hash.includes('=') && !savedCard)))
      // Pages without this script would leave the envelope unread in the tab.
      || /^\/(?:api|archive|astrofolio|developers|embed|precision-preview|registry|sdk|terminal|thesis)\//.test(url.pathname)) return;
    const resume = CHART_PATH.test(url.pathname) && (!url.hash || (url.hash === '#edit-details' && link.hasAttribute('data-visit-open')))
      && (!!active?.visit || !!link.closest('[data-mobile-dock], [data-nav], [data-visit-open], .mobile-menu'));
    if (resume || active?.visit || fromChart) next = { path: url.pathname, resume, fromChart, at: Date.now() };
  });
  window.navigation?.addEventListener('navigate', event => {
    // Read another chart uses either a one-use tab key or this chart's
    // saved ID. Neither is an ordinary link. Keep only the origin needed
    // for Back, and never use the next person's details as the return chart.
    const other = '/birth-chart/someone-else/';
    if (event.navigationType === 'push' && !event.destination.sameDocument
      && event.destination.url?.startsWith(location.origin + other + '#')) {
      const fromChart = chartOrigin();
      if (!fromChart) return;
      const hash = new URL(event.destination.url).hash;
      const key = hash.match(/^#h=([0-9a-f]{32})$/)?.[1];
      if (key) {
        try { if (!sessionStorage.getItem('zodiacs.handoff.' + key)) return; }
        catch { return; }
      } else if (!fromChart.savedId || hash !== '#mineId=' + fromChart.savedId + '&mineSource=profile') return;
      const pending = { path: other, resume: false, fromChart, at: Date.now() };
      next = pending;
      event.signal?.addEventListener('abort', () => { if (next === pending) next = null; }, { once: true });
      return;
    }
    if (event.navigationType !== 'traverse') return;
    next = null;
    const returning = active?.fromChart;
    if (!returning || event.destination.sameDocument || !sameOwner(active) || !profileAccessAllowed()) return;
    if (returning.savedId && active.profileKey && event.destination.key === active.profileKey
      && event.destination.url === location.origin + '/profile/') {
      next = { path: '/profile/', resume: false, backToProfile: active.profileKey, fromChart: returning, at: Date.now() };
      return;
    }
    if (event.destination.key !== returning.key || event.destination.url !== location.origin + '/birth-chart/'
      || (!returning.savedId && !visitReading())) return;
    next = { path: '/birth-chart/', resume: true, returning, at: Date.now() };
  });
  window.addEventListener('pagehide', () => {
    // The next tap can also leave before the storage event is delivered.
    if (restored) takePending(true);
    restored = false;
    const destination = next;
    next = null;
    if (!destination || Date.now() - destination.at >= MAX_TRANSIT_MS) return;
    // A quick second tap can leave before this page has opened the profile.
    // The reading was never shown here; pass the same owner's envelope on,
    // still on its first 30 seconds, and the next page's account guard
    // decides whether to show it.
    const visit = admitted ? visitReading() : (active && sameOwner(active) ? active.visit : null);
    if (!visit && !destination.resume && !destination.fromChart) return;
    if (destination.returning && (active?.fromChart !== destination.returning || !sameOwner(active))) return;
    if ((destination.profileKey || destination.backToProfile)
      && (active?.fromChart !== destination.fromChart || !sameOwner(active) || !profileAccessAllowed())) return;
    try {
      const data = {
        ...destination, id: active?.id, visit, at: visit && !admitted ? active.at : Date.now(),
        owner: localStorage.getItem(ACCOUNT_V2_LOCAL_OWNER_KEY),
        retained: localStorage.getItem(ACCOUNT_V2_RETAINED_OWNER_KEY),
      };
      sessionStorage.setItem(KEY + crypto.randomUUID(), JSON.stringify(data));
    } catch { /* A denied handoff must never block a link or fall back to a URL. */ }
  });
  window.addEventListener('pageshow', event => {
    if (!event.persisted) return;
    restored = true;
    takePending(true);
    if (!active) return;
    try {
      if (active.visit && !isCurrent(active)) {
        // Cleared since: nothing of it stays on screen. Replaced since: the
        // newer one is the reader's, so this page stops carrying the old one.
        const cleared = sessionStorage.getItem(CURRENT) === '';
        drop();
        if (cleared && CHART_PATH.test(location.pathname)) location.reload();
        return;
      }
    } catch { return forgetVisit(); }
    sync();
  });
  sync();
}
