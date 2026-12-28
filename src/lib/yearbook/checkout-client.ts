/**
 * The almanac's verification client, loaded only where codes work.
 * Only a build with checkout enabled can start a payment. Each request is a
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

/** Opens Stripe's checkout page for the almanac, for yourself or as a gift. */
export async function startPayment(kind: 'self' | 'gift'): Promise<void> {
  if (import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED !== '1') throw new Error('Sales disabled');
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
  if (!/^cs_(?:test|live)_[A-Za-z0-9]{8,200}$/u.test(sessionId)) return Promise.resolve({ refused: true });
  return verify({ sessionId });
}

type Address = { location: Pick<Location, 'pathname' | 'search' | 'hash'>; history: Pick<History, 'state' | 'replaceState'> };

/** Takes ?session_id= out of the address, keeping the rest of the query and the fragment. */
function dropSessionId({ location, history }: Address): void {
  const params = new URLSearchParams(location.search);
  if (!params.has('session_id')) return;
  params.delete('session_id');
  const rest = params.toString();
  history.replaceState(history.state, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
}

/**
 * Confirms the payment Stripe sent the visitor back with. The id leaves the
 * address only once the answer is final: an unlock, or a refusal (400, 402 or
 * 403) that asking again cannot change, after which neither the page's
 * history entry nor a copied link carries it. While the answer cannot be had
 * the id stays, so a reload or the page's Try again button asks again with it.
 */
export async function confirmReturnedSession(sessionId: string, address: Address): Promise<VerifyOutcome> {
  const outcome = await verifySession(sessionId);
  if ('unavailable' in outcome) return outcome;
  try { dropSessionId(address); } catch { /* the answer stands even if the address cannot be tidied */ }
  return outcome;
}

/**
 * Opens the almanac with a code: a gift, or a buyer's own on another device.
 * The unlock it gives is marked redeemed, so this device, after a reload too,
 * never offers to send the gift on: that is for the device it was bought on.
 */
export async function redeemCode(code: string): Promise<VerifyOutcome> {
  // Reject unrelated text locally. Keep the server's tolerance for separators and O/I/L.
  if (code.length > 48 || !/^Z27[SG][0-9A-TV-Z]{16}$/iu.test(code.replace(/[\s-]+/gu, ''))) return { refused: true };
  const outcome = await verify({ giftCode: code });
  return 'unlock' in outcome ? { unlock: { ...outcome.unlock, redeemed: true } } : outcome;
}
