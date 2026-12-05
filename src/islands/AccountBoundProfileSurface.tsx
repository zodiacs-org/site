import { useEffect, useState } from 'preact/hooks';
import ProfileDashboard from './ProfileDashboard';
import ProfileManager from './ProfileManager';
import {
  inspectLocalAccountBoundary,
  type AccountV2Storage,
} from '../lib/account-v2/local-state';
import { hasAccountBoundLocalProfileData } from '../lib/account-v2/profile-boundary';
import { getAccountV2BrowserStorage } from '../lib/account-v2/browser-storage';
import { readProfileAccessGrant, type ProfileAccessGrant } from '../lib/account-v2/profile-access';
import { profileAccessAllowed } from '../lib/account-v2/profile-access-reader';
import { announceProfileSurface } from '../lib/profile/surface-gate';
import type { CatalogLocale } from '../lib/i18n';

interface Props {
  dailyEmailEnabled?: boolean;
  locale?: CatalogLocale;
  livingChartEnabled?: boolean;
  livingChartSyncEnabled?: boolean;
}

type LivingChartTimelineModule = typeof import('./living-chart/LivingChartTimeline');

type AccessState = 'checking' | 'visible' | 'withheld';

/** This tab's profile access grant, or null when there is none to read. */
function profileAccessGrantOfTab(): ProfileAccessGrant | null {
  const session = getAccountV2BrowserStorage()?.session;
  return session ? readProfileAccessGrant(session) : null;
}

export function accountBoundProfileAccess(
  storage: AccountV2Storage,
  authenticatedAccountId: string | null,
  accessAllowed = profileAccessAllowed(),
  grantMode = profileAccessGrantOfTab()?.mode ?? null,
): Exclude<AccessState, 'checking'> {
  if (!accessAllowed) return 'withheld';
  // Signed out, show only what the bootstrap grants signed out: the
  // account-free profile, or one its owner kept on this device. An account
  // grant means the bootstrap still holds a signed-in session this gate no
  // longer sees; it announces again once it has evaluated the same session.
  if (authenticatedAccountId === null) {
    return grantMode === 'unowned' || grantMode === 'retained' ? 'visible' : 'withheld';
  }
  const boundary = inspectLocalAccountBoundary(
    storage,
    authenticatedAccountId,
    hasAccountBoundLocalProfileData(storage),
  );
  return boundary.status === 'ready' ? 'visible' : 'withheld';
}

/**
 * The signed-in account an auth event names when this tab already holds that
 * account's own grant, or null. The bootstrap keeps such a grant through the
 * same account's later events (a token refresh, and the session auth-js
 * recovers each time the tab is shown again) and announces nothing, so the
 * gate decides on it at once. A sign-out, a session that cannot be read,
 * another account, or any other grant gives null.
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

/**
 * Keeps birth-chart surfaces out of the DOM until the signed-in account owns
 * this browser's active local profile. The account panel performs any needed
 * hand-off, then reloads the page so this gate can re-evaluate from storage.
 */
export default function AccountBoundProfileSurface({
  dailyEmailEnabled = false,
  locale = 'en',
  livingChartEnabled = false,
  livingChartSyncEnabled = false,
}: Props) {
  const [access, setAccess] = useState<AccessState>('checking');
  const [livingChartModule, setLivingChartModule] = useState<LivingChartTimelineModule | null>(null);

  useEffect(() => {
    if (!livingChartEnabled || locale !== 'en' || access !== 'visible') return;
    let live = true;
    void import('./living-chart/LivingChartTimeline')
      .then((module) => {
        if (live) setLivingChartModule(module);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [access, livingChartEnabled, locale]);

  useEffect(() => {
    let live = true;
    let unsubscribe = () => {};
    // Only real auth transitions advance this version.
    let authVersion = 0;
    // False until this gate knows the session's account, or that there is
    // none. Until then a profile-access event has no account to decide for.
    let sessionKnown = false;
    let deviceOnly = false;
    let currentAccountId: string | null = null;
    const storage = getAccountV2BrowserStorage()?.local ?? null;

    const evaluate = (accountId: string | null) => {
      if (!live) return;
      currentAccountId = accountId;
      sessionKnown = true;
      const allowed = profileAccessAllowed();
      const mode = profileAccessGrantOfTab()?.mode ?? null;
      setAccess(storage && (!deviceOnly || mode === 'unowned')
        ? accountBoundProfileAccess(storage, accountId, allowed, mode)
        : 'withheld');
    };

    const onProfileAccess = () => {
      if (sessionKnown) evaluate(currentAccountId);
    };
    window.addEventListener('zodiacs:profile-access', onProfileAccess);

    void import('../lib/profile/sync').then(async (api) => {
      if (!live) return;
      deviceOnly = !api.isSupabaseConfigured();
      if (deviceOnly) {
        evaluate(null);
        return;
      }
      // Install the listener before reading the session snapshot so an auth
      // transition cannot be lost between those two operations.
      const snapshotVersion = authVersion;
      let sessionReadSucceeded = false;
      unsubscribe = api.onSyncAuthChange((next, event) => {
        if (!live) return;
        if (event === 'INITIAL_SESSION') {
          // Supabase replays the stored session to each new subscriber, to
          // that subscriber alone. The replay is a snapshot like the read
          // below, not a transition: the bootstrap never hears it, so
          // withholding on it would wait for a profile-access event that
          // never comes (ZOD-422). A successful explicit read or a real
          // transition has precedence over this replay.
          if (sessionReadSucceeded || authVersion !== snapshotVersion) return;
          evaluate(next?.user?.id ?? null);
          return;
        }
        authVersion += 1;
        // The same signed-in account again, while this tab holds that
        // account's own grant: the bootstrap keeps the grant and announces
        // nothing, so decide on it at once and the profile stays mounted
        // with any open form. Should the bootstrap revoke it instead, its
        // announcement withholds the surface as any revocation does.
        const held = storage ? heldGrantAccount(storage, next, event) : null;
        if (held !== null) {
          evaluate(held);
          return;
        }
        // Every other auth transition invalidates the old account decision
        // first, before anything that could fail. The bootstrap's subsequent
        // profile-access event is the only event that may reveal the surface
        // again after it acquires a fresh shared lease.
        sessionKnown = false;
        setAccess('withheld');
        currentAccountId = event === 'SIGNED_OUT' ? null : next?.user?.id ?? null;
        sessionKnown = true;
      });
      let current: Awaited<ReturnType<typeof api.getSyncSession>>;
      try {
        current = await api.getSyncSession();
      } catch {
        // A failed read never overrides a replay or transition that already
        // decided; with neither, this gate stays withheld.
        if (live && !sessionKnown) setAccess('withheld');
        return;
      }
      if (!live || authVersion !== snapshotVersion) return;
      const accountId = current?.user?.id ?? null;
      sessionReadSucceeded = true;
      evaluate(accountId);
    }).catch(() => {
      if (live) setAccess('withheld');
    });

    return () => {
      live = false;
      unsubscribe();
      window.removeEventListener('zodiacs:profile-access', onProfileAccess);
    };
  }, []);

  // Announce the decision so the page's other personal surfaces (your page
  // header, your people) reveal and withhold with this gate, never ahead of it.
  useEffect(() => {
    announceProfileSurface(access === 'visible');
  }, [access]);

  if (access !== 'visible') return null;
  const LivingChartTimeline = livingChartModule?.default;
  return (
    <>
      <ProfileDashboard locale={locale} />
      {LivingChartTimeline ? <LivingChartTimeline syncEnabled allowSyncGrant={livingChartSyncEnabled} /> : null}
      <ProfileManager locale={locale} dailyEmailEnabled={dailyEmailEnabled} accountSyncV2Enabled />
    </>
  );
}
