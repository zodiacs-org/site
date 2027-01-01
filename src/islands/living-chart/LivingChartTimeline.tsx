import { useEffect, useRef, useState } from 'preact/hooks';
import '../../styles/living-chart.css';
import { useLivingChart } from '../../lib/hooks/useLivingChart';
import type { LivingMomentCategory, LivingMomentV1 } from '../../lib/living-chart/types';
import { announceSavedReadings } from '../../lib/profile/home-signals';
import { explicitSelfChart, loadProfile } from '../../lib/profile/read-store';
import { visitReading } from '../../lib/profile/visit-chart';
import MomentsFigure from '../../components/art/MomentsFigure';

function trackLivingEvent(name: string, props?: Record<string, string>): void {
  if (typeof window === 'undefined') return;
  (window as Window & {
    zodiacsAnalytics?: { track?: (event: string, properties?: Record<string, string>) => void };
  }).zodiacsAnalytics?.track?.(name, props);
}

function forecastEditionLabel(day: string): string {
  const parsed = new Date(`${day}T12:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime())) return day;
  return new Intl.DateTimeFormat('en', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

function hasActiveOverlay(): boolean {
  if (typeof document === 'undefined') return false;
  const stack = (globalThis as { __zodiacsOverlays?: { layers?: unknown[] } }).__zodiacsOverlays;
  if (Array.isArray(stack?.layers) && stack.layers.length > 0) return true;
  if (document.documentElement.hasAttribute('data-overlay')) return true;
  return Boolean(document.querySelector('dialog[open]'));
}

const CATEGORY_LABELS: Record<LivingMomentCategory, string> = {
  work: 'Work',
  relationships: 'Relationships',
  home: 'Home',
  creativity: 'Creativity',
  change: 'Change',
  wellbeing: 'Wellbeing',
  other: 'Other',
};

const REFLECTION_QUESTIONS: Record<string, string> = {
  'reflection:focus.v1': 'What deserves your full attention, and what can wait?',
  'reflection:test-opening.v1': 'Which small opening is worth testing before you commit more?',
  'reflection:clear-step.v1': 'Where would one clear boundary or next step reduce friction?',
  'reflection:next-step.v2': 'What one small next step would make today easier?',
  'reflection:use-support.v1': 'What is already working that you could use more deliberately?',
  'reflection:name-needs.v1': 'Which two needs can you name before choosing between them?',
  'reflection:quiet-room.v1': 'What can you do with the extra room without inventing urgency?',
  'reflection:notice.v1': 'What stands out when you compare this theme with what actually happened?',
  'what-stood-out.v1': 'What stood out when you saved this moment?',
};

function momentDate(moment: LivingMomentV1): string {
  const dateOnly = moment.timePrecision === 'date_only';
  const date = new Date(dateOnly ? `${moment.occurredAt}T12:00:00.000Z` : moment.occurredAt);
  const options: Intl.DateTimeFormatOptions = dateOnly
    ? { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }
    : { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' };
  const label = new Intl.DateTimeFormat('en', options).format(date);
  if (dateOnly) return `${label} · date only`;
  return moment.timePrecision === 'approximate' ? `Around ${label}` : label;
}

function downloadText(content: string, format: 'json' | 'markdown'): void {
  const blob = new Blob([content], {
    type: format === 'json' ? 'application/json;charset=utf-8' : 'text/markdown;charset=utf-8',
  });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = `living-chart-${new Date().toISOString().slice(0, 10)}.${format === 'json' ? 'json' : 'md'}`;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 0);
}

interface Props {
  syncEnabled?: boolean;
  allowSyncGrant?: boolean;
}

export default function LivingChartTimeline({
  syncEnabled = false,
  allowSyncGrant = syncEnabled,
}: Props) {
  const {
    owner,
    moments,
    loading,
    ownerReady,
    update,
    remove,
    exportAs,
    syncStatus,
    syncConsent,
    guestImportCount,
    enableSync,
    withdrawSync,
    retrySync,
    resolveConflict,
    importGuestMoments,
  } = useLivingChart({ syncEnabled });
  const [deleteArmed, setDeleteArmed] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editNote, setEditNote] = useState('');
  const [editCategory, setEditCategory] = useState<LivingMomentCategory | ''>('');
  const [withdrawArmed, setWithdrawArmed] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const manualScrollRef = useRef(false);
  const hashHandledRef = useRef(false);

  useEffect(() => {
    trackLivingEvent('living_chart_open', { source: 'profile' });
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.scrollY > 40) manualScrollRef.current = true;
    const onScroll = () => {
      if (!hashHandledRef.current && window.scrollY > 40) manualScrollRef.current = true;
    };
    const scrollToTimeline = (respectManual: boolean) => {
      if (window.location.hash !== '#living-chart') return;
      if (respectManual && manualScrollRef.current) return;
      if (hasActiveOverlay()) return;
      const target = sectionRef.current;
      if (!target) return;
      hashHandledRef.current = true;
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      headingRef.current?.focus({ preventScroll: true });
    };
    const onHashChange = () => {
      if (window.location.hash === '#living-chart') scrollToTimeline(false);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('hashchange', onHashChange);
    if (!loading && ownerReady && !hashHandledRef.current && window.location.hash === '#living-chart') {
      window.requestAnimationFrame(() => scrollToTimeline(true));
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, [loading, ownerReady]);

  // The profile's "Your saved readings" row says how many are kept here.
  const momentCount = loading || !ownerReady ? null : moments.length;
  useEffect(() => {
    announceSavedReadings(momentCount === null ? null : { count: momentCount });
  }, [momentCount]);

  const onDelete = async (id: string) => {
    if (deleteArmed !== id) {
      setDeleteArmed(id);
      return;
    }
    setBusy(id);
    setMessage('');
    const deleted = await remove(id);
    setBusy(null);
    setDeleteArmed(null);
    if (!deleted) {
      setMessage('That moment could not be deleted. Try again.');
      return;
    }
    trackLivingEvent('living_chart_deleted');
    window.requestAnimationFrame(() => headingRef.current?.focus());
  };

  const onExport = async (format: 'json' | 'markdown') => {
    setBusy(`export-${format}`);
    setMessage('');
    const content = await exportAs(format);
    setBusy(null);
    if (!content) {
      setMessage('Your Living Chart could not be exported. Try again.');
      return;
    }
    trackLivingEvent('living_chart_export', { format });
    downloadText(content, format);
  };

  const beginEdit = (moment: LivingMomentV1) => {
    setEditId(moment.id);
    setEditNote(moment.note ?? '');
    setEditCategory(moment.category ?? '');
    setMessage('');
  };

  const saveEdit = async (event: Event, id: string) => {
    event.preventDefault();
    if (!editNote.trim() && !editCategory) {
      setMessage('Add a note or choose a category.');
      return;
    }
    setBusy(id);
    const saved = await update(id, {
      note: editNote.trim() || undefined,
      category: editCategory || undefined,
    });
    setBusy(null);
    if (!saved) {
      setMessage('That edit could not be saved. Try again.');
      return;
    }
    setEditId(null);
  };

  const onWithdraw = async () => {
    if (!withdrawArmed) {
      setWithdrawArmed(true);
      return;
    }
    setBusy('withdraw');
    const withdrawn = await withdrawSync();
    setBusy(null);
    setWithdrawArmed(false);
    if (!withdrawn) setMessage('Sync could not be turned off safely. Retry from the sync status.');
  };

  const onEnable = async () => {
    setBusy('enable-sync');
    setMessage('');
    const enabled = await enableSync();
    setBusy(null);
    if (!enabled) setMessage('Sync could not be turned on. Your Living Chart is still saved on this device.');
  };

  const emptyDeviceNote = moments.length === 0 && syncConsent !== 'granted';
  const displayedSyncMessage = !allowSyncGrant
    && (syncConsent === 'pending' || syncConsent === 'withdrawn')
    ? (emptyDeviceNote ? 'Moments you save stay on this device.' : 'Saved on this device.')
    : emptyDeviceNote && syncStatus.message === 'Saved on this device.'
      ? 'Moments you save stay on this device.'
      : syncStatus.message;
  const hasSavedSelf = !loading && ownerReady && moments.length === 0
    ? explicitSelfChart(loadProfile().charts) !== null
    : false;
  const activeVisit = !loading && ownerReady && moments.length === 0 && !hasSavedSelf
    ? visitReading()?.chart ?? null
    : null;

  return (
    <section class="living-chart shell" id="living-chart" ref={sectionRef} data-living-chart aria-labelledby="living-chart-heading">
      <div class="living-chart__core core">
        <header class="living-chart__head">
          <div>
            <h2 id="living-chart-heading" ref={headingRef} tabIndex={-1}>Living Chart</h2>
            <p>Your saved readings and observations, in date order. Open Today for a new reading, then return here to reflect on what you noticed.</p>
          </div>
          {syncEnabled && (
            <div class="living-chart__sync" data-living-chart-sync={syncStatus.phase}>
              <p role="status">{displayedSyncMessage}</p>
              {(syncStatus.phase === 'error' || syncStatus.phase === 'offline') && syncConsent === 'granted' && (
                <button class="living-chart__text-action" type="button" onClick={() => void retrySync()}>Retry sync</button>
              )}
              {allowSyncGrant
                && owner?.kind === 'account'
                && (syncConsent === 'pending' || syncConsent === 'withdrawn')
                && (
                <button class="living-chart__text-action" type="button" disabled={busy !== null || syncStatus.phase === 'checking' || syncStatus.phase === 'syncing'} onClick={() => void onEnable()}>
                  {busy === 'enable-sync' ? 'Turning on…' : 'Keep on every device'}
                </button>
              )}
              {allowSyncGrant && owner?.kind === 'guest' && (
                <a href="/profile/#profile-sync">Sign in to sync</a>
              )}
              {syncConsent === 'granted' && (
                <button class="living-chart__text-action living-chart__text-action--danger" type="button" disabled={busy !== null} onClick={() => void onWithdraw()}>
                  {busy === 'withdraw' ? 'Turning off…' : withdrawArmed ? 'Confirm: turn off sync' : 'Turn off sync'}
                </button>
              )}
            </div>
          )}
        </header>

        {syncEnabled && owner?.kind === 'account' && guestImportCount > 0 && (
          <aside class="living-chart__import" data-living-chart-import>
            <div>
              <strong>Bring over this browser’s earlier saves?</strong>
              <p>{guestImportCount} {guestImportCount === 1 ? 'moment was' : 'moments were'} saved before sign-in. Nothing moves unless you choose it.</p>
            </div>
            <button class="btn" type="button" disabled={busy !== null} onClick={() => void importGuestMoments()}>
              Import {guestImportCount === 1 ? 'moment' : 'moments'}
            </button>
          </aside>
        )}

        {loading ? (
          <p class="living-chart__status" role="status">Opening your Living Chart…</p>
        ) : !ownerReady ? (
          <p class="living-chart__status" role="alert">
            Living Chart storage is unavailable in this browser.
          </p>
        ) : moments.length === 0 ? (
          <div class="living-chart__empty-state">
            <MomentsFigure class="pf-figure--timeline" />
            {activeVisit ? (
              <>
                <p class="living-chart__empty">
                  No moments saved yet. Save the chart from this visit first, then keep a personal reading in Today.
                  Markdown and JSON export appear here once a moment is saved.
                </p>
                <a class="btn btn--primary" href="/birth-chart/" data-visit-open>
                  <span>Open my chart</span><span class="orb" aria-hidden="true">→</span>
                </a>
              </>
            ) : !hasSavedSelf ? (
              <>
                <p class="living-chart__empty">
                  No moments saved yet. Start by saving your birth chart on this device, then keep a personal reading in Today, no account setup needed.
                  Markdown and JSON export appear here once a moment is saved.
                </p>
                <div class="living-chart__actions">
                  <a class="btn btn--primary" href="/birth-chart/">
                    <span>Get your birth chart</span><span class="orb" aria-hidden="true">→</span>
                  </a>
                  <a class="btn btn--ghost" href="/today/#save-moment">
                    <span>Open Today</span><span class="orb" aria-hidden="true">→</span>
                  </a>
                </div>
              </>
            ) : (
              <>
                <p class="living-chart__empty">
                  No moments saved yet. Your first moment begins with a personal forecast in Today, no account setup needed.
                  Markdown and JSON export appear here once a moment is saved.
                </p>
                <a class="btn btn--primary" href="/today/#save-moment">
                  <span>Open Today</span><span class="orb" aria-hidden="true">→</span>
                </a>
              </>
            )}
          </div>
        ) : (
          <ol class="living-chart__list">
            {moments.map((moment) => (
              <li class="living-chart__entry" data-living-chart-entry key={moment.id}>
                <header class="living-chart__entry-head">
                  <time class="living-chart__entry-date" dateTime={moment.occurredAt}>{momentDate(moment)}</time>
                  {moment.category && <span class="living-chart__entry-category">{CATEGORY_LABELS[moment.category]}</span>}
                </header>
                {editId === moment.id ? (
                  <form class="living-chart__edit" onSubmit={(event) => void saveEdit(event, moment.id)}>
                    <label>
                      <span>What happened?</span>
                      <textarea maxLength={500} value={editNote} onInput={(event) => setEditNote((event.currentTarget as HTMLTextAreaElement).value)} />
                    </label>
                    <label>
                      <span>Part of life</span>
                      <select value={editCategory} onChange={(event) => setEditCategory((event.currentTarget as HTMLSelectElement).value as LivingMomentCategory | '')}>
                        <option value="">None</option>
                        {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option value={value}>{label}</option>)}
                      </select>
                    </label>
                    <div class="living-chart__entry-actions">
                      <button class="btn btn--primary" type="submit" disabled={busy !== null}>Save changes</button>
                      <button class="living-chart__text-action" type="button" onClick={() => setEditId(null)}>Cancel</button>
                    </div>
                  </form>
                ) : moment.note ? <p class="living-chart__entry-note">{moment.note}</p> : null}
                {moment.syncState === 'conflict' && (
                  <aside class="living-chart__conflict" role="alert">
                    <strong>This entry changed on two devices.</strong>
                    {moment.conflictCopy ? (
                      <>
                        <div class="living-chart__conflict-copies">
                          <p><span>This device</span>{moment.note || `Category: ${moment.category ?? 'none'}`}</p>
                          <p><span>Synced copy</span>{moment.conflictCopy.note || `Category: ${moment.conflictCopy.category ?? 'none'}`}</p>
                        </div>
                        <div class="living-chart__entry-actions">
                          <button class="living-chart__text-action" type="button" onClick={() => void resolveConflict(moment.id, 'device')}>Keep this device’s version</button>
                          <button class="living-chart__text-action" type="button" onClick={() => void resolveConflict(moment.id, 'cloud')}>Use synced version</button>
                        </div>
                      </>
                    ) : <p>Retry sync to load both safe copies before choosing.</p>}
                  </aside>
                )}
                <details class="living-chart__forecast">
                  <summary>
                    Forecast saved with this moment
                    {moment.forecast.editionDate ? ` · ${forecastEditionLabel(moment.forecast.editionDate)}` : ''}
                  </summary>
                  <ul>
                    {moment.forecast.lines.map((line, index) => (
                      <li key={line.id}>
                        {index === 0 && moment.forecast.source === 'personalized' && (
                          <span class="living-chart__forecast-rank">Strongest contact · closest to exact</span>
                        )}
                        <span>{line.text}</span>
                        <span class="living-chart__receipt">{line.receipt}</span>
                      </li>
                    ))}
                  </ul>
                </details>
                <p class="living-chart__reflection">
                  <span>Reflection question</span>
                  {REFLECTION_QUESTIONS[moment.reflectionQuestionId]
                    ?? 'What stands out when you compare this saved reading with what actually happened?'}
                </p>
                <div class="living-chart__entry-actions">
                  <button class="living-chart__text-action" type="button" disabled={busy !== null || moment.syncState === 'conflict'} onClick={() => beginEdit(moment)}>Edit</button>
                  <button
                    class="living-chart__text-action living-chart__text-action--danger"
                    type="button"
                    data-living-chart-delete
                    disabled={busy !== null}
                    onClick={() => void onDelete(moment.id)}
                  >
                    {busy === moment.id
                      ? 'Deleting…'
                      : deleteArmed === moment.id ? 'Delete this moment' : 'Delete'}
                  </button>
                  {deleteArmed === moment.id && busy !== moment.id && (
                    <button class="living-chart__text-action" type="button" onClick={() => setDeleteArmed(null)}>Keep it</button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        {ownerReady && moments.length > 0 && (
          <div class="living-chart__actions" aria-label="Export Living Chart">
            <button
              class="btn"
              type="button"
              data-living-chart-export="markdown"
              disabled={busy !== null}
              onClick={() => void onExport('markdown')}
            >
              Export Markdown
            </button>
            <button
              class="btn"
              type="button"
              data-living-chart-export="json"
              disabled={busy !== null}
              onClick={() => void onExport('json')}
            >
              Export JSON
            </button>
          </div>
        )}
        {message && <p class="living-chart__status" role="alert">{message}</p>}
      </div>
    </section>
  );
}
