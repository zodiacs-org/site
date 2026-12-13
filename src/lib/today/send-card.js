/**
 * Send today's card (owner-approved 2026-12-10; ZOD-464, mockup 3 of
 * ZOD-462): the sheet that the button on Today's ending card opens.
 *
 * Today loads this file only when that button is tapped: its address travels
 * in the page's cards data (`send.src`, fingerprinted by Vite), and
 * src/lib/today/cards.mjs imports it on the tap. Nothing here is in Today's
 * first paint, and the picture is fetched only once the sheet is open.
 *
 * The sheet shows the day's 1080 by 1920 picture for a sign, the one the site
 * draws at /api/og/horoscope-story from the sign and the date alone
 * (src/server/result-preview.ts), and sends it through the phone's own share
 * sheet: the picture file with the link where the browser can share files,
 * else the link, else the link copied. The link is the horoscope share page's
 * and carries the sign and the date and nothing else. "Save picture" keeps
 * the same file. The twelve circles switch the sign the sheet sends.
 *
 * Plain JavaScript with no imports, because Vite serves the file as it is.
 * send-card.test.ts holds the links to src/ai-tools/share-links.ts, the
 * signs to src/lib/signs.ts and the words to what this file says.
 */

/** slug, name and hue, in zodiac order, as src/lib/signs.ts has them. */
export const SEND_SIGNS = Object.freeze([
  ['aries', 'Aries', '#DE8E79'],
  ['taurus', 'Taurus', '#B9D4BE'],
  ['gemini', 'Gemini', '#B29DD0'],
  ['cancer', 'Cancer', '#B6D4E4'],
  ['leo', 'Leo', '#E0A9B4'],
  ['virgo', 'Virgo', '#B7D9B0'],
  ['libra', 'Libra', '#D3A9DE'],
  ['scorpio', 'Scorpio', '#B9DCE8'],
  ['sagittarius', 'Sagittarius', '#E0B080'],
  ['capricorn', 'Capricorn', '#C0DEA8'],
  ['aquarius', 'Aquarius', '#AE8FC9'],
  ['pisces', 'Pisces', '#A9D4C4'],
].map((sign) => Object.freeze(sign)));

/** The horoscope share page and its story picture (src/ai-tools/share-links.ts, src/server/result-preview.ts). */
export const HOROSCOPE_SHARE_PATH = '/share/horoscope/';
export const HOROSCOPE_STORY_PATH = '/api/og/horoscope-story';

const SIGN_NAMES = new Map(SEND_SIGNS.map(([slug, name]) => [slug, name]));
const DATE = /^\d{4}-\d{2}-\d{2}$/u;

/** The name of a sign's slug, or null for anything else. @param {string} sign */
export function signName(sign) {
  return SIGN_NAMES.get(sign) ?? null;
}

/** The share query: the sign and the date, nothing else. @param {string} sign @param {string} date */
function shareQuery(sign, date) {
  if (!SIGN_NAMES.has(sign) || !DATE.test(date)) throw new Error(`send-card: not a sign and a date: ${sign} ${date}`);
  return `s=${sign}&d=${date}`;
}

/** The link that travels: the day's horoscope share page for the sign. @param {string} origin @param {string} sign @param {string} date */
export function shareLink(origin, sign, date) {
  return `${origin}${HOROSCOPE_SHARE_PATH}?${shareQuery(sign, date)}`;
}

/** The day's 1080 by 1920 picture for the sign. @param {string} sign @param {string} date */
export function storyPath(sign, date) {
  return `${HOROSCOPE_STORY_PATH}?${shareQuery(sign, date)}`;
}

/** The picture's file name, as the share page saves it. @param {string} sign */
export function storyFilename(sign) {
  return `zodiacs-${sign}-horoscope-story.jpg`;
}

const LONG_DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });

/**
 * "Thursday 10 December", as the picture's own kicker says it, built from
 * parts because runtimes differ on the comma after the weekday.
 * @param {string} date YYYY-MM-DD
 */
export function dayWords(date) {
  const parts = Object.fromEntries(LONG_DAY.formatToParts(new Date(`${date}T12:00:00Z`)).map((part) => [part.type, part.value]));
  return `${parts.weekday} ${parts.day} ${parts.month}`;
}

/** What goes with the picture: "Leo, Thursday 10 December. Yours is at" and then the link. @param {string} sign @param {string} date */
export function shareText(sign, date) {
  return `${signName(sign)}, ${dayWords(date)}. Yours is at`;
}

/**
 * The sheet's words for the sign on screen. `dated` is the edition's date
 * label when the page shows an earlier day's edition (EditionFreshnessGuard).
 * @param {string} sign
 * @param {string | null} [dated]
 */
export function sheetWords(sign, dated = null) {
  const name = signName(sign);
  return {
    title: dated ? 'Send this card' : 'Send today’s card',
    line: `${dated ? `A picture of the ${name} reading for ${dated}.` : `A picture of today’s ${name} reading.`} It shows a sign and a date, nothing about you.`,
    alt: `The ${name} picture: the ${name} painting, the date and a line of the reading.`,
  };
}

/**
 * Sends through the phone's own share sheet: the picture file with the link
 * where the browser can share files, else the link, else the link copied.
 * A share the reader closes is "cancelled"; any other refusal falls through
 * to the next way.
 * @param {Navigator} nav
 * @param {{ file: File | null, link: string, text: string, title: string }} what
 * @returns {Promise<'shared' | 'cancelled' | 'copied' | 'failed'>}
 */
export async function sendCard(nav, { file, link, text, title }) {
  const aborted = (error) => /** @type {{ name?: string } | null} */ (error)?.name === 'AbortError';
  if (file && typeof nav.canShare === 'function' && typeof nav.share === 'function') {
    let canShare = false;
    try { canShare = nav.canShare({ files: [file] }); } catch { canShare = false; }
    if (canShare) {
      try {
        await nav.share({ files: [file], title, text: `${text} ${link}` });
        return 'shared';
      } catch (error) {
        if (aborted(error)) return 'cancelled';
      }
    }
  }
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title, text, url: link });
      return 'shared';
    } catch (error) {
      if (aborted(error)) return 'cancelled';
    }
  }
  try {
    await nav.clipboard.writeText(link);
    return 'copied';
  } catch {
    return 'failed';
  }
}

/** What the status line says after Send or Save. */
export const SEND_STATUS = Object.freeze({
  shared: '',
  cancelled: '',
  copied: 'Link copied. Paste it in a message.',
  failed: 'This browser could not share or copy the link.',
  saved: 'Picture saved.',
  missing: 'The picture did not load. Send shares the link.',
});

const STYLE_ID = 'send-sheet-style';
// The sheet's own rules, added with the sheet. Site tokens only, the page's
// stock typefaces (Today loads no webfont), and the twelve hues as the only
// colour. With reduced motion the sheet appears without sliding.
const STYLE = `
.send-sheet{box-sizing:border-box;width:100%;max-width:560px;max-height:calc(100dvh - 24px);margin:auto auto 0;padding:0;overflow:hidden auto;overscroll-behavior:contain;border:1px solid var(--hair-2);border-bottom:0;border-radius:26px 26px 0 0;background:var(--void-1);color:var(--ink-0)}
.send-sheet::backdrop{background:rgb(5 6 10 / 0.66)}
.send-sheet__in{padding:16px 20px calc(18px + env(safe-area-inset-bottom))}
.send-sheet__head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.send-sheet__title{margin:0;font-family:var(--font-serif);font-size:1.5rem;font-weight:500;line-height:1.2}
.send-sheet__close{min-height:44px;padding:0 2px;border:0;background:none;color:var(--ink-1);font:inherit;font-size:14.5px;text-decoration:underline;text-decoration-color:var(--hair-2);text-underline-offset:4px;cursor:pointer}
.send-sheet__body{display:grid;grid-template-columns:112px minmax(0,1fr);align-items:end;gap:16px;margin-top:12px}
.send-sheet__picture{width:112px;aspect-ratio:9/16;margin:0;overflow:hidden;border:1px solid var(--hair-2);border-radius:12px;background:var(--void-2)}
.send-sheet__picture img{display:block;width:100%;height:100%;object-fit:cover;opacity:0;transition:opacity 220ms ease-out}
.send-sheet__picture img[data-ready]{opacity:1}
.send-sheet__side{display:grid;gap:10px;min-width:0}
.send-sheet__line{margin:0 0 4px;color:var(--ink-1);font-size:14.5px;line-height:1.45}
.send-sheet__send,.send-sheet__save{display:flex;align-items:center;min-height:44px;border-radius:999px;font:inherit;font-size:15px;font-weight:600;cursor:pointer}
.send-sheet__send{justify-content:space-between;padding:2px 2px 2px 18px;border:0;background:var(--ink-0);color:var(--void-1)}
.send-sheet__save{justify-content:center;padding:2px 18px;border:1px solid var(--hair-2);background:none;color:var(--ink-0)}
.send-sheet__orb{display:grid;width:40px;height:40px;place-items:center;border:1px solid rgb(5 6 10 / 0.22);border-radius:50%}
.send-sheet__orb svg{width:16px;height:16px}
.send-sheet__send:focus-visible,.send-sheet__save:focus-visible,.send-sheet__close:focus-visible{outline:2px solid var(--ink-0);outline-offset:2px}
.send-sheet__status{min-height:1.45em;margin:0;color:var(--ink-1);font-size:13px;line-height:1.45}
.send-sheet__others{margin-top:16px;padding-top:14px;border-top:1px solid var(--hair-2)}
.send-sheet__kicker{margin:0;color:var(--faint);font-family:var(--font-serif);font-size:1rem;font-style:italic}
.send-sheet__signs{display:flex;gap:6px;margin:8px -20px 0;padding:4px 20px;overflow-x:auto;scrollbar-width:none}
.send-sheet__signs::-webkit-scrollbar{display:none}
.send-sheet__sign{display:grid;flex:none;width:48px;height:48px;padding:0;place-items:center;border:0;border-radius:50%;background:none;cursor:pointer}
.send-sheet__sign img{display:block;width:40px;height:40px;border-radius:50%}
.send-sheet__sign[aria-pressed="true"]{box-shadow:inset 0 0 0 2px var(--sign)}
.send-sheet__sign:focus-visible{outline:2px solid var(--ink-0);outline-offset:1px}
@media (prefers-reduced-motion:no-preference){.send-sheet[open]{animation:send-sheet-in 280ms cubic-bezier(.22,1,.36,1)}.send-sheet[open]::backdrop{animation:send-sheet-fade 280ms ease-out}}
@media (prefers-reduced-motion:reduce){.send-sheet__picture img{transition:none}}
@keyframes send-sheet-in{from{transform:translateY(32px);opacity:0}to{transform:none;opacity:1}}
@keyframes send-sheet-fade{from{opacity:0}}
`;

const ARROW = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5M6 5h5v5"/></svg>';

/** The sign circle, as src/components/SignIcon.astro draws it at 40px. @param {Document} doc @param {string} sign */
function signIcon(doc, sign) {
  const picture = doc.createElement('picture');
  const source = doc.createElement('source');
  source.type = 'image/avif';
  source.srcset = `/assets/zodiac-icons/128/${sign}.avif`;
  const img = doc.createElement('img');
  img.src = `/assets/zodiac-icons/128/${sign}.webp`;
  img.width = 40;
  img.height = 40;
  img.alt = '';
  img.decoding = 'async';
  picture.append(source, img);
  return picture;
}

/** @param {Document} doc */
function buildSheet(doc) {
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = STYLE;
    doc.head.append(style);
  }
  const sheet = doc.createElement('dialog');
  sheet.className = 'send-sheet';
  sheet.id = 'send-sheet';
  sheet.setAttribute('aria-labelledby', 'send-sheet-title');
  sheet.setAttribute('aria-describedby', 'send-sheet-line');
  sheet.innerHTML = `<div class="send-sheet__in">
  <div class="send-sheet__head"><h2 class="send-sheet__title" id="send-sheet-title"></h2><button type="button" class="send-sheet__close" data-send-close>Close</button></div>
  <div class="send-sheet__body">
    <figure class="send-sheet__picture" aria-busy="true"><img width="1080" height="1920" alt="" decoding="async"></figure>
    <div class="send-sheet__side">
      <p class="send-sheet__line" id="send-sheet-line"></p>
      <button type="button" class="send-sheet__send" data-send-go autofocus>Send<span class="send-sheet__orb">${ARROW}</span></button>
      <button type="button" class="send-sheet__save" data-send-save>Save picture</button>
      <p class="send-sheet__status" role="status" aria-live="polite"></p>
    </div>
  </div>
  <div class="send-sheet__others">
    <p class="send-sheet__kicker" id="send-sheet-others">Or send someone theirs</p>
    <div class="send-sheet__signs" role="group" aria-labelledby="send-sheet-others"></div>
  </div>
</div>`;
  const signs = /** @type {HTMLElement} */ (sheet.querySelector('.send-sheet__signs'));
  for (const [slug, name, hue] of SEND_SIGNS) {
    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'send-sheet__sign';
    button.dataset.sign = slug;
    button.style.setProperty('--sign', hue);
    button.setAttribute('aria-label', name);
    button.setAttribute('aria-pressed', 'false');
    button.append(signIcon(doc, slug));
    signs.append(button);
  }
  doc.body.append(sheet);
  return sheet;
}

/** @type {WeakMap<Document, (options: SendSheetOptions) => void>} */
const opened = new WeakMap();

/**
 * @typedef {object} SendSheetOptions
 * @property {HTMLElement} opener the button the sheet returns focus to
 * @property {string} sign the reader's sign, the one the sheet opens on
 * @property {string} date the edition's date, YYYY-MM-DD
 * @property {string | null} [dated] the edition's date label when the page shows an earlier day's edition
 */

/**
 * Opens the sheet on a sign. The first call builds it; later calls reuse it.
 * @param {Document} doc
 * @param {Window & typeof globalThis} win
 * @param {SendSheetOptions} options
 */
export function openSendSheet(doc, win, options) {
  let open = opened.get(doc);
  if (!open) {
    open = wireSheet(doc, win);
    opened.set(doc, open);
  }
  open(options);
}

/**
 * @param {Document} doc
 * @param {Window & typeof globalThis} win
 * @returns {(options: SendSheetOptions) => void}
 */
function wireSheet(doc, win) {
  const sheet = /** @type {HTMLDialogElement} */ (buildSheet(doc));
  const $ = (selector) => /** @type {HTMLElement} */ (sheet.querySelector(selector));
  const signRow = $('.send-sheet__signs');
  // A circle in the middle of its row, or just brought fully into view. Only
  // the row scrolls; the page behind the sheet does not move.
  const reveal = (/** @type {HTMLElement} */ circle, /** @type {boolean} */ middle) => {
    const left = circle.offsetLeft - signRow.offsetLeft;
    const pad = 20;
    if (middle) signRow.scrollLeft = Math.max(0, left - (signRow.clientWidth - circle.offsetWidth) / 2);
    else if (left - pad < signRow.scrollLeft) signRow.scrollLeft = Math.max(0, left - pad);
    else if (left + circle.offsetWidth + pad > signRow.scrollLeft + signRow.clientWidth) signRow.scrollLeft = left + circle.offsetWidth + pad - signRow.clientWidth;
  };
  const title = $('.send-sheet__title');
  const line = $('.send-sheet__line');
  const figure = $('.send-sheet__picture');
  const img = /** @type {HTMLImageElement} */ ($('.send-sheet__picture img'));
  const status = $('.send-sheet__status');
  const save = /** @type {HTMLButtonElement} */ ($('[data-send-save]'));
  /** @type {SendSheetOptions | null} */
  let current = null;
  let sign = '';
  /** @type {Map<string, Promise<{ blob: Blob, url: string } | null>>} */
  const pictures = new Map();
  /** @type {Map<string, { blob: Blob, url: string }>} */
  const ready = new Map();
  // Each opening of the sheet; a picture that arrives after its sheet has
  // closed is let go, not kept for the next one.
  let opening = 0;

  const picture = (slug) => {
    let pending = pictures.get(slug);
    if (!pending && current) {
      const at = opening;
      pending = win.fetch(storyPath(slug, current.date))
        .then(async (response) => {
          const type = response.headers.get('content-type') ?? '';
          if (!response.ok || !type.startsWith('image/')) return null;
          const blob = await response.blob();
          if (at !== opening) return null;
          const entry = { blob, url: win.URL.createObjectURL(blob) };
          ready.set(slug, entry);
          return entry;
        })
        .catch(() => null);
      pictures.set(slug, pending);
    }
    return pending ?? Promise.resolve(null);
  };

  const show = (slug) => {
    sign = slug;
    const words = sheetWords(slug, current?.dated ?? null);
    title.textContent = words.title;
    line.textContent = words.line;
    status.textContent = '';
    sheet.querySelectorAll('.send-sheet__sign').forEach((button) => {
      button.setAttribute('aria-pressed', String(/** @type {HTMLElement} */ (button).dataset.sign === slug));
    });
    img.removeAttribute('data-ready');
    img.removeAttribute('src');
    img.alt = '';
    figure.setAttribute('aria-busy', 'true');
    save.disabled = false;
    // A sheet closed and opened again on the same sign while this picture
    // was on its way: the answer belongs to the earlier opening, so it is let go.
    const at = opening;
    void picture(slug).then((entry) => {
      if (sign !== slug || at !== opening) return;
      figure.removeAttribute('aria-busy');
      if (!entry) {
        status.textContent = SEND_STATUS.missing;
        save.disabled = true;
        return;
      }
      img.alt = words.alt;
      img.src = entry.url;
      img.setAttribute('data-ready', '');
    });
  };

  const file = (slug) => {
    const entry = ready.get(slug);
    return entry ? new win.File([entry.blob], storyFilename(slug), { type: entry.blob.type || 'image/jpeg' }) : null;
  };

  const send = async () => {
    if (!current) return;
    const slug = sign;
    const { date } = current;
    // The share sheet must open from the tap itself, so nothing is awaited
    // before it: some browsers (Safari on iPhone) refuse a share or a copy
    // once a wait has used up the tap. With the picture in hand it goes with
    // the link; while it is still on its way, the link goes alone.
    const attached = file(slug);
    const outcome = await sendCard(win.navigator, {
      file: attached,
      link: shareLink(win.location.origin, slug, date),
      text: shareText(slug, date),
      title: `${signName(slug)}, ${dayWords(date)}`,
    });
    if (sign === slug) status.textContent = SEND_STATUS[outcome];
  };

  const keep = async () => {
    const slug = sign;
    const entry = ready.get(slug) ?? (await picture(slug));
    if (!entry) return;
    const link = doc.createElement('a');
    link.href = entry.url;
    link.download = storyFilename(slug);
    doc.body.append(link);
    link.click();
    link.remove();
    if (sign === slug) status.textContent = SEND_STATUS.saved;
  };

  sheet.addEventListener('click', (event) => {
    const target = /** @type {Element} */ (event.target);
    // A tap on the backdrop lands on the dialog itself: its content fills it.
    if (target === sheet || target.closest('[data-send-close]')) {
      sheet.close();
      return;
    }
    if (target.closest('[data-send-go]')) {
      void send();
      return;
    }
    if (target.closest('[data-send-save]')) {
      void keep();
      return;
    }
    const pick = /** @type {HTMLElement | null} */ (target.closest('.send-sheet__sign'));
    if (pick?.dataset.sign && pick.dataset.sign !== sign) {
      show(pick.dataset.sign);
      reveal(pick, false);
    }
  });

  sheet.addEventListener('close', () => {
    opening += 1;
    for (const entry of ready.values()) win.URL.revokeObjectURL(entry.url);
    ready.clear();
    pictures.clear();
    img.removeAttribute('src');
    current?.opener.focus({ preventScroll: true });
    current = null;
  });

  return (options) => {
    current = options;
    show(SIGN_NAMES.has(options.sign) ? options.sign : SEND_SIGNS[0][0]);
    if (typeof sheet.showModal === 'function') sheet.showModal();
    else sheet.setAttribute('open', '');
    // The reader's own circle in the middle of its row.
    const own = /** @type {HTMLElement | null} */ (signRow.querySelector(`[data-sign="${sign}"]`));
    if (own) reveal(own, true);
  };
}
