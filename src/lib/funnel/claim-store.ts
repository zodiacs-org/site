/** One fixed, transactional record shared by every tab, including tabs without Web Locks. */
export const FUNNEL_MEMORY_KEY = 'zodiacs.funnel.v1';
export type UpdateFunnelRecord = (edit: (previous: string | null) => string | null) => Promise<boolean>;

export const updateFunnelRecord: UpdateFunnelRecord = (edit) => new Promise((resolve) => {
  const open = indexedDB.open(FUNNEL_MEMORY_KEY, 1);
  let created = false;
  let legacy: string | null = null;

  function writeClaim(store: IDBObjectStore, previous: string | null): boolean {
    const next = edit(previous);
    if (next === null) return false;
    store.put(next, 'daily');
    return true;
  }

  open.onupgradeneeded = () => {
    try {
      legacy = localStorage.getItem(FUNNEL_MEMORY_KEY);
      created = writeClaim(open.result.createObjectStore('claims'), legacy);
      // A visit to Today with no eligible return leaves no database behind.
      if (!created) open.transaction!.abort();
    } catch {
      open.transaction!.abort();
    }
  };
  open.onerror = () => resolve(false);
  open.onsuccess = () => {
    const db = open.result;
    if (created) {
      // The upgrade and its first claim have committed. Retire the old record.
      db.close();
      if (legacy !== null) {
        try { localStorage.removeItem(FUNNEL_MEMORY_KEY); } catch { /* the database owns future claims */ }
      }
      resolve(true);
      return;
    }
    try {
      const tx = db.transaction('claims', 'readwrite');
      const store = tx.objectStore('claims');
      let claimed = false;
      tx.onabort = () => { db.close(); resolve(false); };
      tx.oncomplete = () => { db.close(); resolve(claimed); };
      const read = store.get('daily');
      read.onsuccess = () => {
        try {
          claimed = writeClaim(store, read.result ?? null);
        } catch {
          tx.abort();
        }
      };
    } catch {
      db.close();
      resolve(false);
    }
  };
});
