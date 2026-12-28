/**
 * POST /api/yearbook/checkout and POST /api/yearbook/verify, rewritten to
 * api/compatibility.ts (vercel.json) so no function is added: the 2027
 * almanac's one-time checkout and its unlock. Native fetch and node:crypto
 * only; docs/YEARBOOK_2027.md has the switch-on steps.
 *
 * - Both actions default to 404 before reading the body. Checkout enables
 *   both. Codes alone enable verification, including returns from payments
 *   already made. A signed code needs only YEARBOOK_UNLOCK_SECRET.
 * - Only POST, only JSON, at most 256 bytes, only from zodiacs.org or the
 *   Vercel deployment serving the request, and never cross-site.
 * - checkout takes exactly { kind: 'self' | 'gift' } and creates a Stripe
 *   Checkout Session for the price in US dollars with nothing about the
 *   visitor in it: no birth detail, no name, no email, no identifier. It
 *   answers { url }, a checkout.stripe.com address.
 * - verify takes exactly { sessionId } or { giftCode }. A session must be
 *   paid and made by this handler (its metadata); a code must carry this
 *   server's signature. It answers { unlocked: true, kind, edition: 2027,
 *   token, giftCode }: the token is an HMAC-SHA256 signed pass the device
 *   keeps, and the code opens the almanac again, on another device or for
 *   the person it was given to. There is no database: passes and codes are
 *   checked by their signatures alone.
 * - Nothing is logged, and a refusal never repeats what was sent.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';

export const YEARBOOK_SWITCH = 'PUBLIC_YEARBOOK_CHECKOUT_ENABLED';
export const YEARBOOK_CODES_SWITCH = 'PUBLIC_YEARBOOK_CODES_ENABLED';
export const YEARBOOK_EDITION = 2027;
export const YEARBOOK_PRODUCT = 'almanac-2027';
export const DEFAULT_PRICE_CENTS = 1200;
export const MAX_BODY_BYTES = 256;
export const YEARBOOK_ACTIONS = ['checkout', 'verify'] as const;

const STRIPE_API = 'https://api.stripe.com/v1';
const PAGE_PATH = '/2027-yearbook/';
const STRIPE_TIMEOUT_MS = 8000;
const SESSION_ID = /^cs_(?:test|live)_[A-Za-z0-9]{8,200}$/u;
const STRIPE_KEY = /^(?:sk|rk)_(?:test|live)_[A-Za-z0-9]{8,}$/u;
const MIN_SECRET_LENGTH = 32;
/** Crockford's base32: no I, L, O or U, so a code reads aloud and types cleanly. */
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE = /^Z27([SG])([0-9A-HJKMNP-TV-Z]{16})$/u;

export type YearbookKind = 'self' | 'gift';
export type YearbookAction = typeof YEARBOOK_ACTIONS[number];
type Env = Readonly<Record<string, string | undefined>>;

export interface YearbookApiDeps {
  env: Env;
  fetcher?: typeof fetch;
  now?: () => Date;
}

export interface YearbookUnlock {
  unlocked: true;
  kind: YearbookKind;
  edition: typeof YEARBOOK_EDITION;
  token: string;
  giftCode: string;
}

function send(res: any, status: number, body: Record<string, unknown>): void {
  res.statusCode = status;
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function header(req: any, name: string): string {
  const value = req?.headers?.[name];
  return String(Array.isArray(value) ? value[0] ?? '' : value ?? '').trim();
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}

/**
 * The page origin a request may come from, or null: an Origin header naming
 * the host that serves the request, which must be zodiacs.org, www, a Vercel
 * deployment, or (outside production) this machine; https in production; and
 * never a Sec-Fetch-Site other than same-origin.
 */
export function allowedOrigin(req: any, env: Env): string | null {
  const site = header(req, 'sec-fetch-site').toLowerCase();
  if (site && site !== 'same-origin') return null;
  const source = header(req, 'origin');
  if (!source) return null;
  let url: URL;
  try { url = new URL(source); } catch { return null; }
  const production = (env.NODE_ENV ?? process.env.NODE_ENV) === 'production';
  const name = url.hostname.toLowerCase();
  const local = !production && (name === 'localhost' || name === '127.0.0.1');
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) return null;
  const served = (header(req, 'x-forwarded-host') || header(req, 'host')).split(',')[0].trim().toLowerCase().replace(/:\d+$/u, '');
  if (!served || served !== name) return null;
  const known = name === 'zodiacs.org' || name === 'www.zodiacs.org' || name.endsWith('.vercel.app') || local;
  return known ? url.origin : null;
}

/** The price in cents: YEARBOOK_PRICE_CENTS when it is a whole number of cents from 50 to 100000, 1200 when unset, null when malformed. */
export function priceCents(env: Env): number | null {
  const raw = env.YEARBOOK_PRICE_CENTS;
  if (raw === undefined || raw === '') return DEFAULT_PRICE_CENTS;
  if (!/^\d{2,6}$/u.test(raw)) return null;
  const cents = Number(raw);
  return cents >= 50 && cents <= 100_000 ? cents : null;
}

/** Exactly { kind: 'self' | 'gift' }, or null. */
export function parseCheckoutBody(body: unknown): YearbookKind | null {
  if (!isPlainObject(body)) return null;
  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== 'kind') return null;
  return body.kind === 'self' || body.kind === 'gift' ? body.kind : null;
}

/** Exactly { sessionId } or { giftCode }, or null. */
export function parseVerifyBody(body: unknown): { sessionId: string } | { giftCode: string } | null {
  if (!isPlainObject(body)) return null;
  const keys = Object.keys(body);
  if (keys.length !== 1) return null;
  if (keys[0] === 'sessionId') {
    const value = body.sessionId;
    return typeof value === 'string' && SESSION_ID.test(value) ? { sessionId: value } : null;
  }
  if (keys[0] === 'giftCode') {
    const value = body.giftCode;
    return typeof value === 'string' && value.length >= 16 && value.length <= 48 ? { giftCode: value } : null;
  }
  return null;
}

class BodyError extends Error {
  constructor(readonly status: 400 | 413) { super(status === 413 ? 'too large' : 'invalid'); }
}

async function readBody(req: any): Promise<unknown> {
  let raw: unknown;
  try { raw = req.body; } catch { throw new BodyError(400); }
  if (raw !== undefined && raw !== null) {
    if (typeof raw === 'string' || Buffer.isBuffer(raw)) {
      const text = typeof raw === 'string' ? raw : raw.toString('utf8');
      if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new BodyError(413);
      try { return JSON.parse(text); } catch { throw new BodyError(400); }
    }
    let text: string;
    try { text = JSON.stringify(raw); } catch { throw new BodyError(400); }
    if (Buffer.byteLength(text) > MAX_BODY_BYTES) throw new BodyError(413);
    return raw;
  }
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new BodyError(413);
    chunks.push(Buffer.from(chunk));
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw new BodyError(400); }
}

function hmac(secret: string, message: string): Buffer {
  return createHmac('sha256', secret).update(message).digest();
}

function base32(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += CROCKFORD[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += CROCKFORD[(value << (5 - bits)) & 31];
  return out;
}

function fromBase32(text: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const character of text) {
    value = (value << 5) | CROCKFORD.indexOf(character);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/**
 * A code that opens the almanac: Z27S or Z27G (for yourself, or a gift) and
 * sixteen base32 characters, a 24-bit nonce from the seed and a 56-bit
 * signature over the kind and the nonce. The same seed (a payment session's
 * id) always gives the same code.
 */
export function issueCode(kind: YearbookKind, seed: string, secret: string): string {
  const nonce = hmac(secret, `${YEARBOOK_PRODUCT}/code-seed/${seed}`).subarray(0, 3);
  const tag = hmac(secret, `${YEARBOOK_PRODUCT}/code/${kind}/${nonce.toString('hex')}`).subarray(0, 7);
  const body = base32(Buffer.concat([nonce, tag]));
  return [`Z27${kind === 'gift' ? 'G' : 'S'}`, ...body.match(/.{4}/gu)!].join('-');
}

/** A code as people type it: any case, spaces or dashes, O for 0 and I or L for 1. */
export function normalizeCode(code: string): string {
  const compact = code.toUpperCase().replace(/[\s-]+/gu, '');
  if (!compact.startsWith('Z27') || compact.length < 4) return compact;
  return `${compact.slice(0, 4)}${compact.slice(4).replace(/O/gu, '0').replace(/[IL]/gu, '1')}`;
}

/** The kind a code opens, or null when its signature does not hold. */
export function readCode(code: string, secret: string): { kind: YearbookKind; code: string } | null {
  const match = CODE.exec(normalizeCode(code));
  if (!match) return null;
  const kind: YearbookKind = match[1] === 'G' ? 'gift' : 'self';
  const bytes = fromBase32(match[2]);
  if (bytes.length !== 10) return null;
  const nonce = bytes.subarray(0, 3);
  const expected = hmac(secret, `${YEARBOOK_PRODUCT}/code/${kind}/${nonce.toString('hex')}`).subarray(0, 7);
  if (!timingSafeEqual(expected, bytes.subarray(3))) return null;
  return { kind, code: [`Z27${match[1]}`, ...match[2].match(/.{4}/gu)!].join('-') };
}

/** The signed pass a device keeps: a base64url payload (edition, kind, day issued) and its HMAC-SHA256. */
export function issueUnlockToken(kind: YearbookKind, secret: string, now: Date = new Date()): string {
  const payload = Buffer.from(JSON.stringify({ v: 1, e: YEARBOOK_EDITION, k: kind, d: now.toISOString().slice(0, 10) })).toString('base64url');
  return `${payload}.${hmac(secret, `${YEARBOOK_PRODUCT}/unlock/${payload}`).toString('base64url')}`;
}

/** The pass's edition, kind and day, or null when it was not signed with this secret or was changed. */
export function verifyUnlockToken(token: string, secret: string): { edition: typeof YEARBOOK_EDITION; kind: YearbookKind; issued: string } | null {
  if (typeof token !== 'string' || token.length > 400) return null;
  const match = /^([A-Za-z0-9_-]{8,200})\.([A-Za-z0-9_-]{43})$/u.exec(token);
  if (!match) return null;
  const expected = hmac(secret, `${YEARBOOK_PRODUCT}/unlock/${match[1]}`);
  const given = Buffer.from(match[2], 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8'));
    if (payload?.v !== 1 || payload.e !== YEARBOOK_EDITION || (payload.k !== 'self' && payload.k !== 'gift') || !/^\d{4}-\d{2}-\d{2}$/u.test(payload.d)) return null;
    return { edition: YEARBOOK_EDITION, kind: payload.k, issued: payload.d };
  } catch {
    return null;
  }
}

/** Only a Stripe-hosted checkout page may be handed back to the browser. */
export function isStripeCheckoutUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.hostname === 'checkout.stripe.com';
  } catch {
    return false;
  }
}

/** The Checkout Session's form: one line, the price, the edition in the metadata, nothing about the visitor. */
export function checkoutForm(kind: YearbookKind, origin: string, cents: number): URLSearchParams {
  const form = new URLSearchParams();
  form.set('mode', 'payment');
  form.set('line_items[0][quantity]', '1');
  form.set('line_items[0][price_data][currency]', 'usd');
  form.set('line_items[0][price_data][unit_amount]', String(cents));
  form.set('line_items[0][price_data][product_data][name]', kind === 'gift' ? 'Zodiacs.org 2027 Almanac, gift' : 'Zodiacs.org 2027 Almanac');
  form.set('line_items[0][price_data][product_data][description]', 'Twelve personal month spreads, a print edition and a 2027 calendar file.');
  // Back to the offer, where the page confirms the payment and shows the code.
  form.set('success_url', `${origin}${PAGE_PATH}?session_id={CHECKOUT_SESSION_ID}#unlock`);
  form.set('cancel_url', `${origin}${PAGE_PATH}#unlock`);
  form.set('metadata[product]', YEARBOOK_PRODUCT);
  form.set('metadata[edition]', String(YEARBOOK_EDITION));
  form.set('metadata[kind]', kind);
  return form;
}

async function stripe(fetcher: typeof fetch, key: string, path: string, init: { method?: 'GET' | 'POST'; body?: string } = {}): Promise<Response> {
  return fetcher(`${STRIPE_API}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${key}`,
      ...(init.body ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}),
    },
    ...(init.body ? { body: init.body } : {}),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(STRIPE_TIMEOUT_MS),
  });
}

async function json(response: Response): Promise<any> {
  try { return await response.json(); } catch { return null; }
}

/** 'unavailable' when Stripe cannot be asked; null when the session is not a paid almanac session made here. */
async function paidSessionKind(fetcher: typeof fetch, key: string, sessionId: string): Promise<YearbookKind | null | 'unavailable'> {
  let response: Response;
  try {
    response = await stripe(fetcher, key, `/checkout/sessions/${encodeURIComponent(sessionId)}`);
  } catch {
    return 'unavailable';
  }
  if (response.status === 404) {
    await response.body?.cancel().catch(() => {});
    return null;
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    return 'unavailable';
  }
  const session = await json(response);
  if (!session || session.object !== 'checkout.session' || session.id !== sessionId) return 'unavailable';
  if (session.payment_status !== 'paid' || (session.status !== undefined && session.status !== 'complete')) return null;
  const metadata = isPlainObject(session.metadata) ? session.metadata : {};
  if (metadata.product !== YEARBOOK_PRODUCT || metadata.edition !== String(YEARBOOK_EDITION)) return null;
  return metadata.kind === 'self' || metadata.kind === 'gift' ? metadata.kind : null;
}

export async function handleYearbookRequest(req: any, res: any, deps: YearbookApiDeps): Promise<void> {
  const { env } = deps;
  const action = req.query?.__zodiacs_yearbook;
  if (env[YEARBOOK_SWITCH] !== '1' && !(action === 'verify' && env[YEARBOOK_CODES_SWITCH] === '1')) {
    return send(res, 404, { error: 'not_found' });
  }
  if (!(YEARBOOK_ACTIONS as readonly unknown[]).includes(action)) return send(res, 404, { error: 'not_found' });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'method_not_allowed' });
  }
  const origin = allowedOrigin(req, env);
  if (!origin) return send(res, 403, { error: 'forbidden' });
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/iu.test(header(req, 'content-type'))) return send(res, 415, { error: 'unsupported_media_type' });
  const declared = header(req, 'content-length');
  if (declared && (!/^\d+$/u.test(declared) || Number(declared) > MAX_BODY_BYTES)) return send(res, 413, { error: 'too_large' });
  const secret = env.YEARBOOK_UNLOCK_SECRET ?? '';
  if (secret.length < MIN_SECRET_LENGTH) return send(res, 503, { error: 'unavailable' });

  let body: unknown;
  try {
    body = await readBody(req);
  } catch (error) {
    return error instanceof BodyError && error.status === 413
      ? send(res, 413, { error: 'too_large' })
      : send(res, 400, { error: 'invalid_request' });
  }
  const fetcher = deps.fetcher ?? fetch;

  if (action === 'checkout') {
    const key = env.STRIPE_SECRET_KEY ?? '';
    const cents = priceCents(env);
    if (!STRIPE_KEY.test(key) || cents === null) return send(res, 503, { error: 'unavailable' });
    const kind = parseCheckoutBody(body);
    if (!kind) return send(res, 400, { error: 'invalid_request' });
    try {
      const response = await stripe(fetcher, key, '/checkout/sessions', { method: 'POST', body: checkoutForm(kind, origin, cents).toString() });
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        return send(res, 503, { error: 'unavailable' });
      }
      const session = await json(response);
      if (!isStripeCheckoutUrl(session?.url)) return send(res, 503, { error: 'unavailable' });
      return send(res, 200, { url: session.url });
    } catch {
      return send(res, 503, { error: 'unavailable' });
    }
  }

  const request = parseVerifyBody(body);
  if (!request) return send(res, 400, { error: 'invalid_request' });
  const now = deps.now?.() ?? new Date();
  if ('giftCode' in request) {
    const opened = readCode(request.giftCode, secret);
    if (!opened) return send(res, 403, { error: 'invalid_code' });
    const unlock: YearbookUnlock = { unlocked: true, kind: opened.kind, edition: YEARBOOK_EDITION, token: issueUnlockToken(opened.kind, secret, now), giftCode: opened.code };
    return send(res, 200, { ...unlock });
  }
  const key = env.STRIPE_SECRET_KEY ?? '';
  if (!STRIPE_KEY.test(key)) return send(res, 503, { error: 'unavailable' });
  const kind = await paidSessionKind(fetcher, key, request.sessionId);
  if (kind === 'unavailable') return send(res, 503, { error: 'unavailable' });
  if (!kind) return send(res, 402, { error: 'not_paid' });
  const unlock: YearbookUnlock = { unlocked: true, kind, edition: YEARBOOK_EDITION, token: issueUnlockToken(kind, secret, now), giftCode: issueCode(kind, request.sessionId, secret) };
  return send(res, 200, { ...unlock });
}
