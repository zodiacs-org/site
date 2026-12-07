/** One fixed record. IndexedDB serializes readwrite transactions across tabs. */
export const FUNNEL_MEMORY_KEY = 'zodiacs.funnel.v1';
export const CLAIM_TIMEOUT_MS = 2_000;
export type UpdateFunnelRecord = (
  edit: (previous: string | null, legacy: string | null) => string | null,
  deadline: number,
) => Promise<boolean>;

export const updateFunnelRecord: UpdateFunnelRecord = (edit, deadline) => new Promise((resolve) => {
  const open = indexedDB.open(FUNNEL_MEMORY_KEY, 1);
  let db: IDBDatabase | undefined;
  let tx: IDBTransaction | null = null;
  let settled = false;
  let claimed = false;
  const timer = setTimeout(abandon, Math.max(0, deadline - performance.now()));

  function finish(success: boolean) {
    settled = true;
    clearTimeout(timer);
    db?.close();
    resolve(success);
  }

  function abandon() {
    try { tx?.abort(); } catch { /* already committed or aborted */ }
    finish(false);
  }

  function active() {
    // A suspended tab can deliver an IDB callback before its overdue timer.
    if (!settled && performance.now() < deadline) return true;
    abandon();
    return false;
  }

  function writeClaim(store: IDBObjectStore, previous: string | null) {
    // Older clients still own this marker. It can coexist with a database
    // created by a previous release, so consult it on every claim.
    const next = edit(previous, localStorage.getItem(FUNNEL_MEMORY_KEY));
    if (next !== null && active()) {
      store.put(next, 'daily');
      claimed = true;
    }
  }

  open.onblocked = abandon;
  open.onerror = abandon;
  open.onupgradeneeded = () => {
    db = open.result;
    db.onversionchange = abandon;
    tx = open.transaction;
    if (!active()) return;
    try {
      writeClaim(db.createObjectStore('claims'), null);
      // A first visit to Today with no eligible return creates no database.
      if (!claimed) abandon();
    } catch {
      abandon();
    }
  };
  open.onsuccess = () => {
    db = open.result;
    db.onversionchange = abandon;
    tx = null;
    if (!active()) return;
    if (claimed) return finish(true); // The upgrade transaction committed.
    try {
      tx = db.transaction('claims', 'readwrite');
      tx.onabort = () => finish(false);
      tx.onerror = abandon;
      tx.oncomplete = () => { if (active()) finish(claimed); };
      const store = tx.objectStore('claims');
      const read = store.get('daily');
      read.onsuccess = () => {
        if (!active()) return;
        try {
          writeClaim(store, read.result ?? null);
        } catch {
          abandon();
        }
      };
    } catch {
      abandon();
    }
  };
});
