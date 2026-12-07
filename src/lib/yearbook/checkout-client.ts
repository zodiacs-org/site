/**
 * The almanac's checkout from the browser. Loaded only when the build sets
 * PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1 (the island imports it behind that
 * check, so a build without it carries none of this). Each request is a
 * same-origin POST whose JSON body holds only the kind, the payment session's
 * id or a code: never a birth detail, a name or anything about the chart.
 */
import { trackAnalytics } from '../analytics';
import { unlockFromAnswer, type AlmanacUnlock } from './unlock';

async function post(path: string, body: Record<string, string>): Promise<{ status: number; data: unknown }> {
  const response = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
    credentials: 'same-origin',
    cache: 'no-store',
  });
  let data: unknown = null;
  try { data = await response.json(); } catch { data = null; }
  return { status: response.status, data };
}

/** Opens Stripe's checkout for the almanac, for yourself or as a gift. */
export async function startCheckout(kind: 'self' | 'gift'): Promise<void> {
  const { status, data } = await post('/api/yearbook/checkout', { kind });
  const url = (data as { url?: unknown } | null)?.url;
  if (status !== 200 || typeof url !== 'string' || !url.startsWith('https://checkout.stripe.com/')) throw new Error('checkout unavailable');
  location.assign(url);
}

export type VerifyOutcome = { unlock: AlmanacUnlock } | { refused: true } | { unavailable: true };

async function verify(body: { sessionId: string } | { giftCode: string }): Promise<VerifyOutcome> {
  try {
    const { status, data } = await post('/api/yearbook/verify', body);
    if (status === 200) {
      const unlock = unlockFromAnswer(data);
      if (!unlock) return { unavailable: true };
      trackAnalytics('year_pack_unlocked', { kind: unlock.kind });
      return { unlock };
    }
    return status === 402 || status === 403 || status === 400 ? { refused: true } : { unavailable: true };
  } catch {
    return { unavailable: true };
  }
}

/** Confirms a payment by the session id Stripe sent the visitor back with. */
export function verifySession(sessionId: string): Promise<VerifyOutcome> {
  return verify({ sessionId });
}

/** Opens the almanac with a code: a gift, or a buyer's own on another device. */
export function redeemCode(code: string): Promise<VerifyOutcome> {
  return verify({ giftCode: code });
}
