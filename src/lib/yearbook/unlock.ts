/**
 * The almanac's unlock on this device: what the server's verify answer
 * returned for a confirmed payment or a code, kept under one storage key.
 * It holds the edition, the kind (self or gift), the server's signed pass and
 * the code that opens the almanac again, and, for a code opened here rather
 * than a payment made here, that it was redeemed, so a gift's recipient is
 * never offered the buyer's way to send it; never a name, an email, a payment
 * detail or a birth detail. Purchases keep a separate list of gift codes
 * alongside the personal code. Reading never writes. An unlock kept before the
 * redeemed mark existed reads as it always did.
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
  /**
   * Set on this device alone, never by the server: true when a code opened
   * the almanac here (from a link, a scanned card or the code box), absent
   * when a payment made here did.
   */
  redeemed?: boolean;
  /** A buyer's own recovery code, preserved when they buy a separate gift here. */
  personalCode?: string;
  /** Gifts bought on this device, newest first. Never supplied by verification. */
  giftCodes?: string[];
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
  // The server's answer never says how the unlock came; the client marks a redeemed code itself.
  return checkedUnlock({ edition: EDITION, kind, token, code: giftCode, redeemed: false });
}

function isGiftCode(code: unknown): code is string {
  return typeof code === 'string' && code.startsWith('Z27G-') && CODE.test(code);
}

/** Older records have just the active code. A redeemed gift is never a purchase. */
export function purchasedGiftCodes(unlock: AlmanacUnlock | null): string[] {
  if (!unlock) return [];
  const current = unlock.kind === 'gift' && !unlock.redeemed ? [unlock.code] : [];
  const codes = [...current, ...(unlock.giftCodes ?? [])].filter(isGiftCode);
  return [...new Set(codes)].filter((code) => !unlock.redeemed || code !== unlock.code);
}

function checkedUnlock(value: Partial<Record<keyof AlmanacUnlock, unknown>>): AlmanacUnlock | null {
  if (value.edition !== EDITION || (value.kind !== 'self' && value.kind !== 'gift')) return null;
  if (typeof value.token !== 'string' || typeof value.code !== 'string' || !CODE.test(value.code)) return null;
  if ((value.kind === 'gift') !== isGiftCode(value.code)) return null;
  const match = PASS.exec(value.token);
  if (!match) return null;
  const payload = decodePayload(match[1]) as { e?: unknown; k?: unknown } | null;
  if (!payload || payload.e !== EDITION || payload.k !== value.kind) return null;
  const unlock: AlmanacUnlock = { edition: EDITION, kind: value.kind, token: value.token, code: value.code };
  if (value.redeemed === true) unlock.redeemed = true;
  if (value.kind === 'gift' && typeof value.personalCode === 'string'
    && value.personalCode.startsWith('Z27S-') && CODE.test(value.personalCode)) {
    unlock.personalCode = value.personalCode;
  }
  if (Array.isArray(value.giftCodes)) {
    const gifts = purchasedGiftCodes({ ...unlock, giftCodes: value.giftCodes });
    if (gifts.length) unlock.giftCodes = gifts;
  }
  return unlock;
}

/** The unlock this device keeps, or null. */
export function readUnlock(storage: Store | null | undefined): AlmanacUnlock | null {
  try {
    const raw = storage?.getItem(UNLOCK_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return checkedUnlock({
      edition: parsed.edition, kind: parsed.kind, token: parsed.token, code: parsed.code ?? parsed.giftCode,
      redeemed: parsed.redeemed, personalCode: parsed.personalCode, giftCodes: parsed.giftCodes,
    });
  } catch {
    return null;
  }
}

/** Merge with the latest device record, even when another tab completed a payment. */
export function unlockForDevice(storage: Store | null, next: AlmanacUnlock): AlmanacUnlock {
  const kept = readUnlock(storage);
  const personalCode = kept?.kind === 'self' ? kept.code : kept?.personalCode;
  const giftCodes = [...new Set([...purchasedGiftCodes(next), ...purchasedGiftCodes(kept)])];
  return {
    ...next,
    ...(next.kind === 'gift' && personalCode && { personalCode }),
    ...(giftCodes.length && { giftCodes }),
  };
}

/** Keeps an unlock on this device, its known fields alone; false when storage refuses it (private browsing, full storage). */
export function writeUnlock(storage: Store | null | undefined, unlock: AlmanacUnlock): boolean {
  try {
    if (!storage) return false;
    const checked = checkedUnlock(unlock);
    if (!checked) return false;
    storage.setItem(UNLOCK_KEY, JSON.stringify(checked));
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
