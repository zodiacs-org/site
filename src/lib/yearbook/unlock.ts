/**
 * The almanac's unlock on this device: what the server's verify answer
 * returned for a confirmed payment or a code, kept under one storage key.
 * It holds the edition, the kind (self or gift), the server's signed pass and
 * the code that opens the almanac again; never a name, an email, a payment
 * detail or a birth detail. Reading never writes.
 *
 * The reading itself is worked out on the device, so the unlock is a gate on
 * the device: the pass is checked here for its shape and edition, and only
 * the server, which holds the secret, can check its signature
 * (src/lib/yearbook/checkout-api.ts, verifyUnlockToken). The code is the
 * portable proof: it opens the almanac again on any device.
 */
export const UNLOCK_KEY = 'zodiacs.almanac-2027.v1';
const EDITION = 2027;
const PASS = /^([A-Za-z0-9_-]{8,200})\.[A-Za-z0-9_-]{43}$/u;
const CODE = /^Z27[SG](?:-[0-9A-HJKMNP-TV-Z]{4}){4}$/u;

export interface AlmanacUnlock {
  edition: typeof EDITION;
  kind: 'self' | 'gift';
  /** The server's signed pass. */
  token: string;
  /** The code that opens the almanac again. */
  code: string;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

function decodePayload(part: string): unknown {
  try {
    const base64 = part.replace(/-/gu, '+').replace(/_/gu, '/');
    return JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
  } catch {
    return null;
  }
}

/** An unlock as the verify endpoint answers it, or null when any part is out of shape. */
export function unlockFromAnswer(answer: unknown): AlmanacUnlock | null {
  if (!answer || typeof answer !== 'object') return null;
  const { unlocked, kind, edition, token, giftCode } = answer as Record<string, unknown>;
  if (unlocked !== true || edition !== EDITION || (kind !== 'self' && kind !== 'gift')) return null;
  return checkedUnlock({ edition: EDITION, kind, token, code: giftCode });
}

function checkedUnlock(value: { edition: unknown; kind: unknown; token: unknown; code: unknown }): AlmanacUnlock | null {
  if (value.edition !== EDITION || (value.kind !== 'self' && value.kind !== 'gift')) return null;
  if (typeof value.token !== 'string' || typeof value.code !== 'string' || !CODE.test(value.code)) return null;
  const match = PASS.exec(value.token);
  if (!match) return null;
  const payload = decodePayload(match[1]) as { e?: unknown; k?: unknown } | null;
  if (!payload || payload.e !== EDITION || payload.k !== value.kind) return null;
  return { edition: EDITION, kind: value.kind, token: value.token, code: value.code };
}

/** The unlock this device keeps, or null. */
export function readUnlock(storage: Store | null | undefined): AlmanacUnlock | null {
  try {
    const raw = storage?.getItem(UNLOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return checkedUnlock({ edition: parsed.edition, kind: parsed.kind, token: parsed.token, code: parsed.code });
  } catch {
    return null;
  }
}

/** Keeps an unlock on this device; false when storage refuses it (private browsing, full storage). */
export function writeUnlock(storage: Store | null | undefined, unlock: AlmanacUnlock): boolean {
  try {
    if (!storage) return false;
    storage.setItem(UNLOCK_KEY, JSON.stringify(unlock));
    return true;
  } catch {
    return false;
  }
}

/** The browser's local storage, or null where it cannot be reached. */
export function deviceStorage(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}
