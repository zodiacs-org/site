import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_PRICE_CENTS,
  handleYearbookRequest,
  isStripeCheckoutUrl,
  issueCode,
  issueUnlockToken,
  readCode,
  verifyUnlockToken,
} from './checkout-api';
import { giftCardUrl, takeGiftHash } from './gift-card';
import { readUnlock, unlockForDevice, unlockFromAnswer, UNLOCK_KEY, writeUnlock } from './unlock';

const SECRET = 'unit-test-unlock-secret-0123456789abcdef';
const ENV = {
  PUBLIC_YEARBOOK_CHECKOUT_ENABLED: '1',
  STRIPE_SECRET_KEY: 'sk_test_unitTestKey0123456789',
  YEARBOOK_UNLOCK_SECRET: SECRET,
  NODE_ENV: 'production',
};
const SESSION = 'cs_test_a1B2c3D4e5F6g7H8i9J0';

interface FakeResponse {
  statusCode: number;
  headers: Record<string, string>;
  text: string;
  setHeader(name: string, value: string): void;
  end(body?: string): void;
  json(): any;
}

function response(): FakeResponse {
  return {
    statusCode: 0,
    headers: {},
    text: '',
    setHeader(name, value) { this.headers[name.toLowerCase()] = value; },
    end(body = '') { this.text = body; },
    json() { return JSON.parse(this.text); },
  };
}

function request({ method = 'POST', action = 'checkout', body = { kind: 'self' } as unknown, headers = {} as Record<string, string | undefined> } = {}) {
  const base: Record<string, string | undefined> = {
    origin: 'https://zodiacs.org',
    host: 'zodiacs.org',
    'content-type': 'application/json',
    'sec-fetch-site': 'same-origin',
    ...headers,
  };
  return {
    method,
    query: { __zodiacs_yearbook: action },
    headers: Object.fromEntries(Object.entries(base).filter(([, value]) => value !== undefined)),
    body,
  };
}

function stripeReply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

const paidSession = (metadata: Record<string, string> = { product: 'almanac-2027', edition: '2027', kind: 'self' }, extra: Record<string, unknown> = {}) => ({
  object: 'checkout.session', id: SESSION, payment_status: 'paid', status: 'complete', metadata, ...extra,
});

async function run(req: ReturnType<typeof request>, env: Record<string, string | undefined> = ENV, fetcher = vi.fn<typeof fetch>()) {
  const res = response();
  await handleYearbookRequest(req, res, { env, fetcher, now: () => new Date('2026-12-07T10:00:00Z') });
  return { res, fetcher };
}

describe('the almanac checkout switch', () => {
  it('answers 404 and reads nothing while PUBLIC_YEARBOOK_CHECKOUT_ENABLED is not exactly 1', async () => {
    for (const value of [undefined, '', '0', 'true', ' 1']) {
      const req = request();
      Object.defineProperty(req, 'body', { get() { throw new Error('the body was read'); } });
      const { res, fetcher } = await run(req, { ...ENV, PUBLIC_YEARBOOK_CHECKOUT_ENABLED: value });
      expect(res.statusCode).toBe(404);
      expect(res.json()).toEqual({ error: 'not_found' });
      expect(fetcher).not.toHaveBeenCalled();
    }
  });

  it('requires an exact 1 on either switch before reading a verification request', async () => {
    for (const value of [undefined, '', '0', 'true', ' 1']) {
      const req = request({ action: 'verify' });
      const read = vi.fn();
      Object.defineProperty(req, 'body', { get: read });
      const { res, fetcher } = await run(req, { PUBLIC_YEARBOOK_CODES_ENABLED: value, PUBLIC_YEARBOOK_CHECKOUT_ENABLED: value });
      expect(res.statusCode).toBe(404);
      expect(read).not.toHaveBeenCalled();
      expect(fetcher).not.toHaveBeenCalled();
    }
  });

  it('answers 404 for any other action', async () => {
    const { res } = await run(request({ action: 'refund' }));
    expect(res.statusCode).toBe(404);
  });

  it('answers 503 without naming the missing or malformed secret', async () => {
    for (const env of [
      { ...ENV, STRIPE_SECRET_KEY: undefined },
      { ...ENV, STRIPE_SECRET_KEY: 'pk_test_publishableKey0123' },
      { ...ENV, YEARBOOK_UNLOCK_SECRET: undefined },
      { ...ENV, YEARBOOK_UNLOCK_SECRET: 'short' },
      { ...ENV, YEARBOOK_PRICE_CENTS: '12 dollars' },
      { ...ENV, YEARBOOK_PRICE_CENTS: '10' },
    ]) {
      const { res, fetcher } = await run(request(), env);
      expect(res.statusCode).toBe(503);
      expect(res.json()).toEqual({ error: 'unavailable' });
      expect(res.text).not.toMatch(/STRIPE|SECRET|PRICE|sk_test/u);
      expect(fetcher).not.toHaveBeenCalled();
    }
  });
});

describe('codes without new sales', () => {
  const codes = { PUBLIC_YEARBOOK_CHECKOUT_ENABLED: '0', PUBLIC_YEARBOOK_CODES_ENABLED: '1', YEARBOOK_UNLOCK_SECRET: SECRET };

  it('refuses both kinds of purchase before reading the body, even with payment settings present', async () => {
    for (const kind of ['self', 'gift']) {
      const read = vi.fn(() => ({ kind }));
      const req = request();
      Object.defineProperty(req, 'body', { get: read });
      const { res, fetcher } = await run(req, { ...ENV, ...codes });
      expect(res.statusCode).toBe(404);
      expect(read).not.toHaveBeenCalled();
      expect(fetcher).not.toHaveBeenCalled();
    }
  });

  it('opens a typed personal code or a scanned gift using only the signature', async () => {
    const code = issueCode('gift', SESSION, SECRET);
    const location = new URL(giftCardUrl(code));
    const replaceState = vi.fn();
    const scanned = takeGiftHash(location, { state: null, replaceState });
    expect(scanned).toBe(code);
    expect(replaceState).toHaveBeenCalledWith(null, '', '/2027-yearbook/');
    const personal = issueCode('self', SESSION, SECRET);
    for (const [kind, giftCode, canonical] of [['self', personal.toLowerCase().replaceAll('-', ' '), personal], ['gift', scanned, code]]) {
      const { res, fetcher } = await run(request({ action: 'verify', body: { giftCode } }), codes);
      expect(res.statusCode).toBe(200);
      expect(unlockFromAnswer(res.json())).toMatchObject({ kind, edition: 2027, code: canonical });
      expect(fetcher).not.toHaveBeenCalled();
    }
    const req = request({ action: 'verify', body: { giftCode: code } });
    expect((await run(req, { ...codes, YEARBOOK_PRICE_CENTS: 'invalid' })).res.statusCode).toBe(200);
    expect((await run(req, { ...codes, YEARBOOK_UNLOCK_SECRET: undefined })).res.statusCode).toBe(503);
    expect((await run(req, { ...codes, YEARBOOK_UNLOCK_SECRET: 'x'.repeat(32) })).res.statusCode).toBe(403);
    const foreign = request({ action: 'verify', body: { giftCode: code }, headers: { origin: 'https://other.example' } });
    expect((await run(foreign, codes)).res.statusCode).toBe(403);
  });

  it('can finish a paid session after sales pause but never creates one', async () => {
    const req = request({ action: 'verify', body: { sessionId: SESSION } });
    expect((await run(req, codes)).res.statusCode).toBe(503);
    const fetcher = vi.fn<typeof fetch>(async () => stripeReply(paidSession()));
    const { res } = await run(req, { ...ENV, ...codes, YEARBOOK_PRICE_CENTS: 'invalid' }, fetcher);
    expect(res.statusCode).toBe(200);
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(`https://api.stripe.com/v1/checkout/sessions/${SESSION}`, expect.objectContaining({ method: 'GET' }));
  });
});

describe('what the handler accepts', () => {
  it('takes only a same-origin JSON POST of at most 256 bytes', async () => {
    const get = await run(request({ method: 'GET' }));
    expect(get.res.statusCode).toBe(405);
    expect(get.res.headers.allow).toBe('POST');
    for (const headers of [
      { origin: 'https://evil.example' },
      { origin: undefined },
      { origin: 'null' },
      { 'sec-fetch-site': 'cross-site' },
      { 'sec-fetch-site': 'same-site' },
      { host: 'other.vercel.app' },
      { origin: 'http://zodiacs.org' },
      { origin: 'http://localhost:4321', host: 'localhost:4321' },
    ]) {
      const { res, fetcher } = await run(request({ headers }));
      expect(res.statusCode, JSON.stringify(headers)).toBe(403);
      expect(fetcher).not.toHaveBeenCalled();
    }
    expect((await run(request({ headers: { 'content-type': 'text/plain' } }))).res.statusCode).toBe(415);
    expect((await run(request({ headers: { 'content-length': '300' } }))).res.statusCode).toBe(413);
    expect((await run(request({ body: JSON.stringify({ kind: 'self', pad: 'x'.repeat(300) }) }))).res.statusCode).toBe(413);
    expect((await run(request({ body: { kind: 'self', pad: 'x'.repeat(300) } }))).res.statusCode).toBe(413);
    expect((await run(request({ body: '{not json' }))).res.statusCode).toBe(400);
  });

  it('serves a Vercel preview and, outside production, this machine', async () => {
    const reply = vi.fn<typeof fetch>(async () => stripeReply({ url: 'https://checkout.stripe.com/c/pay/cs_test_1' }));
    const preview = await run(request({ headers: { origin: 'https://site-git-x-zodiacsofficial.vercel.app', host: 'site-git-x-zodiacsofficial.vercel.app' } }), ENV, reply);
    expect(preview.res.statusCode).toBe(200);
    const form = new URLSearchParams(String(reply.mock.calls[0][1]!.body));
    expect(form.get('success_url')).toBe('https://site-git-x-zodiacsofficial.vercel.app/2027-yearbook/?session_id={CHECKOUT_SESSION_ID}#unlock');
    const local = await run(request({ headers: { origin: 'http://localhost:4321', host: 'localhost:4321' } }), { ...ENV, NODE_ENV: 'development' }, vi.fn<typeof fetch>(async () => stripeReply({ url: 'https://checkout.stripe.com/c/pay/cs_test_2' })));
    expect(local.res.statusCode).toBe(200);
  });

  it('refuses a checkout body that carries anything but the kind, birth details included', async () => {
    for (const body of [
      { kind: 'self', birthDate: '1990-02-07' },
      { kind: 'gift', birthDate: '1990-02-07', time: '08:30', place: 'Paris', name: 'Test' },
      { kind: 'gift', email: 'someone@example.com' },
      { kind: 'child' },
      {},
      [],
      'self',
      null,
      JSON.parse('{"kind":"self","__proto__":{"x":1}}'),
    ]) {
      const { res, fetcher } = await run(request({ body }));
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
      expect(res.json()).toEqual({ error: 'invalid_request' });
      expect(fetcher).not.toHaveBeenCalled();
    }
  });
});

describe('checkout', () => {
  it('creates a $12 one-time Stripe Checkout Session for yourself, with nothing about the visitor in it', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => stripeReply({ id: SESSION, url: 'https://checkout.stripe.com/c/pay/cs_test_self' }));
    const { res } = await run(request({ body: { kind: 'self' } }), ENV, fetcher);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ url: 'https://checkout.stripe.com/c/pay/cs_test_self' });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, init] = fetcher.mock.calls[0];
    expect(url).toBe('https://api.stripe.com/v1/checkout/sessions');
    expect(init!.method).toBe('POST');
    expect((init!.headers as Record<string, string>).Authorization).toBe(`Bearer ${ENV.STRIPE_SECRET_KEY}`);
    expect(init!.redirect).toBe('error');
    const form = new URLSearchParams(String(init!.body));
    expect(Object.fromEntries(form)).toEqual({
      mode: 'payment',
      'line_items[0][quantity]': '1',
      'line_items[0][price_data][currency]': 'usd',
      'line_items[0][price_data][unit_amount]': String(DEFAULT_PRICE_CENTS),
      'line_items[0][price_data][product_data][name]': 'Zodiacs.org 2027 Almanac',
      'line_items[0][price_data][product_data][description]': 'Twelve personal month spreads, a print edition and a 2027 calendar file.',
      success_url: 'https://zodiacs.org/2027-yearbook/?session_id={CHECKOUT_SESSION_ID}#unlock',
      cancel_url: 'https://zodiacs.org/2027-yearbook/#unlock',
      'metadata[product]': 'almanac-2027',
      'metadata[edition]': '2027',
      'metadata[kind]': 'self',
    });
    expect(DEFAULT_PRICE_CENTS).toBe(1200);
  });

  it('creates a gift session, at the price YEARBOOK_PRICE_CENTS names when it is set', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => stripeReply({ url: 'https://checkout.stripe.com/c/pay/cs_test_gift' }));
    const { res } = await run(request({ body: { kind: 'gift' } }), { ...ENV, YEARBOOK_PRICE_CENTS: '999' }, fetcher);
    expect(res.statusCode).toBe(200);
    const form = new URLSearchParams(String(fetcher.mock.calls[0][1]!.body));
    expect([...form.keys()].sort()).toEqual([
      'mode', 'line_items[0][quantity]', 'line_items[0][price_data][currency]', 'line_items[0][price_data][unit_amount]',
      'line_items[0][price_data][product_data][name]', 'line_items[0][price_data][product_data][description]',
      'metadata[kind]', 'metadata[product]', 'metadata[edition]', 'success_url', 'cancel_url',
    ].sort());
    expect(form.get('success_url')).toBe('https://zodiacs.org/2027-yearbook/?session_id={CHECKOUT_SESSION_ID}#unlock');
    expect(form.get('cancel_url')).toBe('https://zodiacs.org/2027-yearbook/#unlock');
    expect(form.get('metadata[kind]')).toBe('gift');
    expect(form.get('line_items[0][price_data][product_data][name]')).toBe('Zodiacs.org 2027 Almanac, gift');
    expect(form.get('line_items[0][price_data][unit_amount]')).toBe('999');
  });

  it('hands back only a Stripe-hosted checkout address, and 503 when Stripe fails', async () => {
    expect(isStripeCheckoutUrl('https://checkout.stripe.com/c/pay/x')).toBe(true);
    expect(isStripeCheckoutUrl('https://checkout.stripe.com.evil.example/x')).toBe(false);
    expect(isStripeCheckoutUrl('http://checkout.stripe.com/x')).toBe(false);
    for (const fetcher of [
      vi.fn<typeof fetch>(async () => stripeReply({ url: 'https://evil.example/pay' })),
      vi.fn<typeof fetch>(async () => stripeReply({ error: { message: 'Invalid API Key' } }, 401)),
      vi.fn<typeof fetch>(async () => { throw new TypeError('network'); }),
      vi.fn<typeof fetch>(async () => new Response('not json', { status: 200 })),
    ]) {
      const { res } = await run(request(), ENV, fetcher);
      expect(res.statusCode).toBe(503);
      expect(res.json()).toEqual({ error: 'unavailable' });
      expect(res.text).not.toContain('Invalid API Key');
    }
  });
});

describe('verify', () => {
  it('confirms a paid session and answers a signed pass that round-trips, with a code that opens it again', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => stripeReply(paidSession()));
    const { res } = await run(request({ action: 'verify', body: { sessionId: SESSION } }), ENV, fetcher);
    expect(res.statusCode).toBe(200);
    const answer = res.json();
    expect(answer).toMatchObject({ unlocked: true, kind: 'self', edition: 2027 });
    expect(Object.keys(answer).sort()).toEqual(['edition', 'giftCode', 'kind', 'token', 'unlocked']);
    expect(fetcher.mock.calls[0][0]).toBe(`https://api.stripe.com/v1/checkout/sessions/${SESSION}`);
    expect(verifyUnlockToken(answer.token, SECRET)).toEqual({ edition: 2027, kind: 'self', issued: '2026-12-07' });
    expect(answer.giftCode).toMatch(/^Z27S(?:-[0-9A-HJKMNP-TV-Z]{4}){4}$/u);
    expect(readCode(answer.giftCode, SECRET)).toEqual({ kind: 'self', code: answer.giftCode });
    // The same session always gives the same code.
    const again = await run(request({ action: 'verify', body: { sessionId: SESSION } }), ENV, vi.fn<typeof fetch>(async () => stripeReply(paidSession())));
    expect(again.res.json().giftCode).toBe(answer.giftCode);
    // The device keeps exactly what the answer holds, and reads it back.
    const unlock = unlockFromAnswer(answer)!;
    expect(unlock).toEqual({ edition: 2027, kind: 'self', token: answer.token, code: answer.giftCode });
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
    expect(writeUnlock(storage, unlock)).toBe(true);
    expect([...store.keys()]).toEqual([UNLOCK_KEY]);
    expect(readUnlock(storage)).toEqual(unlock);
  });

  it('keeps every purchased gift and the personal code across payments and reloads', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => { store.set(key, value); } };
    const personal = { edition: 2027, kind: 'self', code: issueCode('self', SESSION, SECRET), token: issueUnlockToken('self', SECRET) } as const;
    expect(writeUnlock(storage, personal)).toBe(true);
    const gifts = ['first', 'second', 'third'].map((seed) => issueCode('gift', seed, SECRET));
    for (const [index, code] of gifts.entries()) {
      const gift = { edition: 2027, kind: 'gift', code, token: issueUnlockToken('gift', SECRET) } as const;
      // Replaying a successful return must not make a second copy of the gift.
      for (let attempt = 0; attempt < 2; attempt++) {
        expect(writeUnlock(storage, unlockForDevice(storage, gift))).toBe(true);
        const kept = readUnlock(storage)!;
        expect(kept).toEqual({ ...gift, personalCode: personal.code, giftCodes: gifts.slice(0, index + 1).reverse() });
        for (const saved of kept.giftCodes!) {
          expect(readCode(saved, SECRET)).toEqual({ kind: 'gift', code: saved });
          expect(giftCardUrl(saved)).toBe(`https://zodiacs.org/2027-yearbook/#gift=${saved}`);
        }
      }
    }
    expect(writeUnlock(storage, unlockForDevice(storage, personal))).toBe(true);
    expect(readUnlock(storage)).toEqual({ ...personal, giftCodes: [...gifts].reverse() });
    expect([...store.keys()]).toEqual([UNLOCK_KEY]);
  });

  it('migrates a single paid code, filters malformed history and never adds a redeemed gift', () => {
    const first = issueCode('gift', 'first', SECRET);
    const second = issueCode('gift', 'second', SECRET);
    const personal = issueCode('self', SESSION, SECRET);
    const token = issueUnlockToken('gift', SECRET);
    const gift = { edition: 2027, kind: 'gift', code: second, token } as const;
    for (const legacy of [{ code: first }, { giftCode: first }]) {
      let raw = JSON.stringify({ edition: 2027, kind: 'gift', token, ...legacy });
      const storage = { getItem: () => raw, setItem: (_: string, value: string) => { raw = value; } };
      expect(unlockForDevice(storage, gift).giftCodes).toEqual([second, first]);
      raw = JSON.stringify({ ...gift, redeemed: true, giftCodes: [null, first, first, second, 'junk', personal] });
      expect(readUnlock(storage)?.giftCodes).toEqual([first]);
      expect(unlockForDevice(storage, { ...gift, redeemed: true }).giftCodes).toEqual([first]);
      expect(unlockForDevice(null, { ...gift, redeemed: true })).not.toHaveProperty('giftCodes');
    }
  });

  it('gives a gift purchase a gift code', async () => {
    const fetcher = vi.fn<typeof fetch>(async () => stripeReply(paidSession({ product: 'almanac-2027', edition: '2027', kind: 'gift' })));
    const { res } = await run(request({ action: 'verify', body: { sessionId: SESSION } }), ENV, fetcher);
    expect(res.statusCode).toBe(200);
    expect(res.json().kind).toBe('gift');
    expect(res.json().giftCode).toMatch(/^Z27G-/u);
  });

  it('refuses an unpaid, unfinished, foreign or unknown session, and a body that is not exactly one field', async () => {
    for (const [session, status] of [
      [paidSession(undefined, { payment_status: 'unpaid' }), 200],
      [paidSession(undefined, { status: 'open' }), 200],
      [paidSession({ product: 'other', edition: '2027', kind: 'self' }), 200],
      [paidSession({ product: 'almanac-2027', edition: '2028', kind: 'self' }), 200],
      [{ error: { message: 'No such checkout.session' } }, 404],
    ] as const) {
      const { res } = await run(request({ action: 'verify', body: { sessionId: SESSION } }), ENV, vi.fn<typeof fetch>(async () => stripeReply(session, status)));
      expect(res.statusCode).toBe(402);
      expect(res.json()).toEqual({ error: 'not_paid' });
    }
    for (const body of [
      { sessionId: 'cs_test_x' },
      { sessionId: 'pi_123456789012' },
      { sessionId: SESSION, kind: 'self' },
      { sessionId: SESSION, giftCode: 'Z27S-0000-0000-0000-0000' },
      { giftCode: 'short' },
      { token: issueUnlockToken('self', SECRET) },
    ]) {
      const { res, fetcher } = await run(request({ action: 'verify', body }));
      expect(res.statusCode, JSON.stringify(body)).toBe(400);
      expect(fetcher).not.toHaveBeenCalled();
    }
    const down = await run(request({ action: 'verify', body: { sessionId: SESSION } }), ENV, vi.fn<typeof fetch>(async () => stripeReply({}, 500)));
    expect(down.res.statusCode).toBe(503);
  });

  it('opens with a gift code as people type it, and refuses a tampered or foreign one', async () => {
    const code = issueCode('gift', 'cs_test_seed', SECRET);
    const typed = code.toLowerCase().replaceAll('-', ' ');
    for (const giftCode of [code, typed]) {
      const { res, fetcher } = await run(request({ action: 'verify', body: { giftCode } }));
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ unlocked: true, kind: 'gift', edition: 2027, giftCode: code });
      expect(fetcher).not.toHaveBeenCalled();
    }
    const last = code.at(-1) === '0' ? '1' : '0';
    for (const giftCode of [`${code.slice(0, -1)}${last}`, code.replace('Z27G', 'Z27S'), issueCode('gift', 'cs_test_seed', 'another-secret-0123456789abcdefghij')]) {
      const { res } = await run(request({ action: 'verify', body: { giftCode } }));
      expect(res.statusCode, giftCode).toBe(403);
      expect(res.json()).toEqual({ error: 'invalid_code' });
    }
  });
});

describe('the signed pass', () => {
  it('holds against tampering and against another secret', () => {
    const token = issueUnlockToken('gift', SECRET, new Date('2026-12-07T00:00:00Z'));
    expect(verifyUnlockToken(token, SECRET)).toEqual({ edition: 2027, kind: 'gift', issued: '2026-12-07' });
    const [payload, signature] = token.split('.');
    const forged = Buffer.from(JSON.stringify({ v: 1, e: 2027, k: 'self', d: '2026-12-07' })).toString('base64url');
    expect(verifyUnlockToken(`${forged}.${signature}`, SECRET)).toBeNull();
    expect(verifyUnlockToken(`${payload}.${signature[0] === 'A' ? 'B' : 'A'}${signature.slice(1)}`, SECRET)).toBeNull();
    expect(verifyUnlockToken(token, 'another-secret-0123456789abcdefghij')).toBeNull();
    expect(verifyUnlockToken('not a pass', SECRET)).toBeNull();
    expect(unlockFromAnswer({ unlocked: true, kind: 'self', edition: 2027, token: 'x.y', giftCode: 'Z27S-0000-0000-0000-0000' })).toBeNull();
    expect(unlockFromAnswer({ unlocked: true, kind: 'self', edition: 2027, token, giftCode: 'Z27G-0000-0000-0000-0000' })).toBeNull();
  });
});

describe('the route', () => {
  it('rewrites both paths to the existing compatibility function, which loads the handler only when asked', () => {
    const vercel = JSON.parse(readFileSync(resolve('vercel.json'), 'utf8'));
    expect(vercel.rewrites).toContainEqual({ source: '/api/yearbook/checkout', destination: '/api/compatibility?__zodiacs_yearbook=checkout' });
    expect(vercel.rewrites).toContainEqual({ source: '/api/yearbook/verify', destination: '/api/compatibility?__zodiacs_yearbook=verify' });
    const dispatcher = readFileSync(resolve('api/compatibility.ts'), 'utf8');
    expect(dispatcher).toContain("await import('../src/lib/yearbook/checkout-api.js')");
    expect(dispatcher).not.toMatch(/^import .*yearbook/mu);
  });
});
