import { getAccountV2BrowserStorage } from './browser-storage';
import { inspectLocalAccountBoundary, type AccountV2Storage } from './local-state';
import { hasAccountBoundLocalProfileData } from './profile-boundary';
import { readProfileAccessGrant, type ProfileAccessGrant } from './profile-access';
import { profileAccessAllowed } from './profile-access-reader';

/** This tab's profile access grant, or null when there is none to read. */
export function profileAccessGrantOfTab(): ProfileAccessGrant | null {
  const session = getAccountV2BrowserStorage()?.session;
  return session ? readProfileAccessGrant(session) : null;
}

/**
 * The signed-in account an auth event names when this tab already holds that
 * account's own grant, or null. The bootstrap keeps such a grant through the
 * same account's later events (a token refresh, and the session auth-js
 * recovers each time the tab is shown again) and announces nothing, so a
 * surface shown for that account decides on it at once. A sign-out, a
 * session that cannot be read, another account, or any other grant gives null.
 */
export function heldGrantAccount(
  storage: AccountV2Storage,
  session: { user?: { id?: unknown } | null } | null,
  event?: string,
  accessAllowed = profileAccessAllowed(),
  grant = profileAccessGrantOfTab(),
): string | null {
  if (event === 'SIGNED_OUT' || !accessAllowed || grant?.mode !== 'account') return null;
  try {
    if (session?.user?.id !== grant.accountId) return null;
  } catch {
    return null;
  }
  const boundary = inspectLocalAccountBoundary(
    storage,
    grant.accountId,
    hasAccountBoundLocalProfileData(storage),
  );
  return boundary.status === 'ready' && boundary.localOwnerAccountId === grant.accountId
    ? grant.accountId
    : null;
}
