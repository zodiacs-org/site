import { PROFILE_SUN_SIGN_KEY } from '../profile/sun-sign-reader.mjs';
import { supabaseAuthStorageKeyName } from '../profile/saved-pages-config';
import { ACCOUNT_V2_PROFILE_ACCESS_KEY } from './profile-access';
import { ACCOUNT_BOUNDARY_PROFILE_KEYS } from './profile-boundary';
import { ACCOUNT_V2_LOCAL_OWNER_KEY, ACCOUNT_V2_RETAINED_OWNER_KEY } from './storage-identity';
import {
  PROFILE_ACCESS_CHUNK_PLACEHOLDER,
  PROFILE_ACCESS_DEV_ENTRY,
  profileAccessLoaderScript,
  profileAccessMarkerKeys,
} from './profile-access-loader.mjs';

// This classic head script installs the same locked reader before any profile
// consumer runs, in both the Astro layout and the standalone Astrofolio page.
export const PROFILE_ACCESS_HEAD_SCRIPT = `(function () {
  var profileAccessKey = ${JSON.stringify(ACCOUNT_V2_PROFILE_ACCESS_KEY)};
  var profileOwnerKey = ${JSON.stringify(ACCOUNT_V2_LOCAL_OWNER_KEY)};
  var profileRetainedOwnerKey = ${JSON.stringify(ACCOUNT_V2_RETAINED_OWNER_KEY)};
  /* A full navigation always starts locked. The auth bootstrap below
     re-grants this tab only after it verifies signed-out or matching-owner state. */
  try { sessionStorage.removeItem(profileAccessKey); } catch (error) {}
  var profileAccountId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  var exactProfileRecord = function (value, expectedLength) {
    return Boolean(value && typeof value === 'object' && !Array.isArray(value)
      && Object.keys(value).length === expectedLength);
  };
  var profileLeaseActive = false;
  window.zodiacsProfileAccess = Object.freeze({
    activateLease: function () { profileLeaseActive = true; },
    revokeLease: function () { profileLeaseActive = false; },
    canRead: function () {
      try {
        if (!profileLeaseActive) return false;
        var grant = JSON.parse(sessionStorage.getItem(profileAccessKey) || 'null');
        var ownerRaw = localStorage.getItem(profileOwnerKey);
        var retainedRaw = localStorage.getItem(profileRetainedOwnerKey);
        if (exactProfileRecord(grant, 2)
          && grant.version === 1 && grant.mode === 'unowned') {
          return ownerRaw === null && retainedRaw === null;
        }
        if (!exactProfileRecord(grant, 3) || grant.version !== 1
          || !profileAccountId.test(grant.accountId)) return false;
        var owner = JSON.parse(ownerRaw || 'null');
        if (!exactProfileRecord(owner, 2) || owner.version !== 1
          || !profileAccountId.test(owner.accountId)
          || owner.accountId !== grant.accountId) return false;
        if (grant.mode === 'account') return true;
        if (grant.mode !== 'retained') return false;
        var retained = JSON.parse(retainedRaw || 'null');
        return Boolean(exactProfileRecord(retained, 2) && retained.version === 1
          && profileAccountId.test(retained.accountId)
          && retained.accountId === grant.accountId);
      } catch (error) { return false; }
    }
  });
}());`;

export function pageProfileAccessLoader(dev: boolean, supabaseUrl?: string, notifyHome = false): string {
  return profileAccessLoaderScript({
    notifyHome,
    src: dev ? PROFILE_ACCESS_DEV_ENTRY : PROFILE_ACCESS_CHUNK_PLACEHOLDER,
    keys: profileAccessMarkerKeys({
      supabaseAuthKey: supabaseAuthStorageKeyName(supabaseUrl),
      ownerKey: ACCOUNT_V2_LOCAL_OWNER_KEY,
      retainedOwnerKey: ACCOUNT_V2_RETAINED_OWNER_KEY,
      profileKeys: [...ACCOUNT_BOUNDARY_PROFILE_KEYS, PROFILE_SUN_SIGN_KEY],
    }),
  });
}
