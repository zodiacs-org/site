export const PROFILE_SUN_SIGN_KEY = 'zodiacs:today-sun-sign:v1';

/** Shared by the profile store and the classic Astrofolio bundle.
 * @param {() => boolean} canRead
 * @param {(value: string) => boolean} isSign
 * @returns {string | null}
 */
export function readProfileSunSign(canRead, isSign) {
  try {
    if (canRead() !== true) return null;
    const value = localStorage.getItem(PROFILE_SUN_SIGN_KEY);
    return value !== null && isSign(value) ? value : null;
  } catch {
    return null;
  }
}
