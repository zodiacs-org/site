import { supabaseAuthStorageKeyName } from '../profile/saved-pages-config';

/** The prefix of every Cache Storage name the service worker uses (public/sw.js CACHE_PREFIX). */
export const SERVICE_WORKER_CACHE_PREFIX = 'zodiacs-';

/**
 * The Cache Storage half of "clear all Zodiacs data": the service worker
 * keeps pages it has served there under their full address. The worker opens
 * its caches again on its next request. True when no Zodiacs cache remains,
 * or the browser has no Cache Storage (no page script, server render or older
 * browser); false when one could not be deleted or the store could not be read.
 */
export async function clearZodiacsCacheStorage(
  storage: Pick<CacheStorage, 'keys' | 'delete'> | null = defaultCacheStorage(),
): Promise<boolean> {
  if (!storage) return true;
  const owned = (names: string[]) => names.filter((name) => name.startsWith(SERVICE_WORKER_CACHE_PREFIX));
  try {
    await Promise.all(owned(await storage.keys()).map((name) => storage.delete(name)));
    return owned(await storage.keys()).length === 0;
  } catch {
    return false;
  }
}

function defaultCacheStorage(): CacheStorage | null {
  try {
    return typeof caches === 'undefined' ? null : caches;
  } catch {
    return null;
  }
}

function defaultLocalStorage(): Pick<Storage, 'getItem' | 'removeItem'> | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/**
 * Removes this project's stored Supabase session from the browser without
 * asking the server: the session entry and the two entries Supabase keeps
 * beside it. For use only after a local sign-out request has failed, when
 * Supabase keeps the session. True only when no session entry remains.
 */
export function removeStoredAuthSession(
  storage: Pick<Storage, 'getItem' | 'removeItem'> | null = defaultLocalStorage(),
  url: string | undefined = import.meta.env.PUBLIC_SUPABASE_URL,
): boolean {
  const name = supabaseAuthStorageKeyName(url);
  if (!storage || !name) return false;
  try {
    for (const key of [name, `${name}-code-verifier`, `${name}-user`]) storage.removeItem(key);
    return storage.getItem(name) === null;
  } catch {
    return false;
  }
}
