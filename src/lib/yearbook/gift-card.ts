/**
 * The almanac's printed gift card (src/islands/Yearbook2027.tsx): what its QR
 * code may hold, how a code arriving in the address (#gift=) reaches the
 * page, the short lines a giver can add, and printing the card alone.
 *
 * The QR code holds one of two addresses and nothing else: the almanac's page
 * with a gift code after #gift=, in the fragment, which browsers never send to
 * a server; or, on the sample card, the page's #redeem. The same fragment
 * carries a buyer's own code in the reopen link they email themselves
 * (reopenUrl). The giver's lines are printed on the paper only: never put in
 * the code, a link or storage, and never sent. No birth detail reaches this
 * module.
 *
 * A code is used where the checkout speaks the reader's language
 * (./edition.ts, almanacOfferLocale): English only today, so every card
 * and every reopen link opens the English page whatever language asks, and a
 * translated page never prints an address its own page could not open.
 */
import { ALMANAC_PATH, almanacOfferLocale, almanacUrl, type AlmanacLocale } from './edition';

/** A gift code exactly as the server issues it (src/lib/yearbook/checkout-api.ts, issueCode). */
export const GIFT_CODE = /^Z27G(?:-[0-9A-HJKMNP-TV-Z]{4}){4}$/u;
/** Any code that opens the almanac: a gift's (Z27G) or a buyer's own (Z27S), as ./unlock.ts keeps it. */
export const UNLOCK_CODE = /^Z27[SG](?:-[0-9A-HJKMNP-TV-Z]{4}){4}$/u;

/** The code the sample card shows. It is not a code's shape (it holds an L), so it can never open anything. */
export const SAMPLE_GIFT_CODE = 'Z27G-SAMPLE-2027';

export const GIFT_PAGE_URL = `https://zodiacs.org${ALMANAC_PATH}`;
/** The page a code opens for a reader of this language: their own where the checkout speaks it, else the English page. */
export function giftPageUrl(locale: AlmanacLocale = 'en'): string {
  return almanacUrl(almanacOfferLocale(locale));
}
/** Where the sample card's QR code goes: the page, at its code box. */
export const GIFT_REDEEM_URL = `${GIFT_PAGE_URL}#redeem`;

const GIFT_HASH = '#gift=';

/** The address a gift card's QR code opens, and a sent gift's link: the page with a real gift code in its fragment, else #redeem. */
export function giftCardUrl(code: string | null | undefined, locale: AlmanacLocale = 'en'): string {
  const page = giftPageUrl(locale);
  return typeof code === 'string' && GIFT_CODE.test(code) ? `${page}${GIFT_HASH}${code}` : `${page}#redeem`;
}

/** The link that opens the almanac again on any device with a code of either kind, or the page itself for anything else. */
export function reopenUrl(code: string | null | undefined, locale: AlmanacLocale = 'en'): string {
  const page = giftPageUrl(locale);
  return typeof code === 'string' && UNLOCK_CODE.test(code) ? `${page}${GIFT_HASH}${code}` : page;
}

/**
 * A mailto: link that writes the reader an email holding the code and its
 * reopen link, and nothing else: no address, name, birth detail or price.
 */
export function codeEmailHref(code: string, words: { subject: string; body: (code: string, url: string) => string }): string {
  return `mailto:?subject=${encodeURIComponent(words.subject)}&body=${encodeURIComponent(words.body(code, reopenUrl(code)))}`;
}

/** Whether an address fragment is a gift card's (#gift=), whatever follows it. */
export function isGiftHash(hash: string): boolean {
  return hash.slice(0, GIFT_HASH.length).toLowerCase() === GIFT_HASH;
}

/** The code in a #gift= fragment, in capitals, or null unless it is exactly one code that opens the almanac (a gift's or a buyer's own). */
export function giftCodeFromHash(hash: string): string | null {
  if (!isGiftHash(hash)) return null;
  let value: string;
  try {
    value = decodeURIComponent(hash.slice(GIFT_HASH.length));
  } catch {
    return null;
  }
  const code = value.trim().toUpperCase();
  return UNLOCK_CODE.test(code) ? code : null;
}

/**
 * Takes a code out of the address as the page opens: a scanned gift card's,
 * a sent gift's or a reopen link's. The fragment is replaced at once, whether
 * or not it holds a valid code, so the code stays neither in the address bar
 * nor in history, and nothing else in the address changes. Returns the code,
 * which the page then opens by itself where codes can be used, or null.
 */
export function takeGiftHash(
  location: Pick<Location, 'hash' | 'pathname' | 'search'>,
  history: Pick<History, 'state' | 'replaceState'>,
): string | null {
  if (!isGiftHash(location.hash)) return null;
  const code = giftCodeFromHash(location.hash);
  history.replaceState(history.state, '', `${location.pathname}${location.search}`);
  return code;
}

/** The longest line, in characters, a giver can print in each place on the card. */
export const GIFT_LINE_LIMITS = Object.freeze({ to: 40, from: 40, note: 160 });

/** A printed line: control characters and line breaks turned to spaces, spaces collapsed, trimmed, cut to its length in characters. */
export function giftLine(text: string, limit: number): string {
  const tidy = text.replace(/\p{Cc}/gu, ' ').replace(/\s+/gu, ' ').trim();
  return Array.from(tidy).slice(0, limit).join('').trim();
}

/** The root attribute the print stylesheet reads (src/styles/yearbook.css): with it, the page prints the gift card alone. */
export const GIFT_PRINT_ATTRIBUTE = 'data-yb-print';
export const GIFT_PRINT_MODE = 'gift-card';

type PrintWindow = Pick<Window, 'print' | 'addEventListener' | 'removeEventListener'>;

/**
 * Prints the gift card alone: marks the page for the print stylesheet, opens
 * the print dialog, and clears the mark after printing. A browser that prints
 * without saying when it is done has the mark cleared at the next touch, click
 * or key press instead, so printing the almanac afterwards prints the almanac.
 * Returns the clean-up, for a page that closes first.
 */
export function printGiftCard(root: Pick<Element, 'setAttribute' | 'removeAttribute'>, view: PrintWindow): () => void {
  const later = ['pointerdown', 'keydown'] as const;
  let cleared = false;
  const clear = () => {
    if (cleared) return;
    cleared = true;
    root.removeAttribute(GIFT_PRINT_ATTRIBUTE);
    view.removeEventListener('afterprint', clear);
    for (const type of later) view.removeEventListener(type, clear, true);
  };
  root.setAttribute(GIFT_PRINT_ATTRIBUTE, GIFT_PRINT_MODE);
  view.addEventListener('afterprint', clear);
  try {
    view.print();
  } catch {
    clear();
    return clear;
  }
  if (!cleared) for (const type of later) view.addEventListener(type, clear, true);
  return clear;
}
