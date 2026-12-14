/**
 * Where a friend lands from a sent card (Send today's card, owner-approved
 * 2026-12-10; ZOD-464, mockup 3 of ZOD-462). A shared day's horoscope page
 * (/share/horoscope/?s=leo&d=2026-12-10) shows the card that was sent, the
 * sign's circle, its name, "Sent to you" and the day's lead line, with the
 * rest of the passage under it, then "And yours?" and the twelve signs. Each
 * sign opens Today on that sign (`/today/?sun=leo`), where it becomes the
 * sign picked there; no birth date is asked for.
 *
 * The page is drawn by src/server/result-preview.ts (`SharePage.landing`)
 * from the link alone, which carries a sign and a date and nothing else. Its
 * styles travel in the landing, under the share page's style nonce, so the
 * other share pages keep their bytes.
 */
import { htmlEscape as e } from './chart-preview.js';
import { SIGNS } from '../lib/signs.js';
import { leadAndRest } from '../lib/today/cards.mjs';

/** Where each of the twelve circles goes: Today, on that sign. */
export const TODAY_SIGN_LINK = '/today/?sun=';

/** The words of the landing, held by its test. */
export const LANDING_WORDS = Object.freeze({
  sent: 'Sent to you',
  ask: 'And yours?',
  invite: 'Tap your sign for today’s three cards. No birth date needed.',
});

/** The sign circle, as src/components/SignIcon.astro draws it at this size (the 128px tier). */
function signIcon(slug: string, size: number): string {
  return `<picture><source srcset="/assets/zodiac-icons/128/${slug}.avif" type="image/avif"><img src="/assets/zodiac-icons/128/${slug}.webp" width="${size}" height="${size}" alt="" decoding="async"></picture>`;
}

function landingStyle(hue: string): string {
  // The share page declares the upright faces only; "Sent to you" is set in
  // the site's own italic, not a slanted copy of the upright.
  return `@font-face{font-family:"EB Garamond";src:url(/fonts/eb-garamond-latin-400-italic.woff2) format("woff2");font-weight:400;font-style:italic;font-display:swap}
.sent{position:relative;display:grid;max-width:560px;margin:0;overflow:hidden;border:1px solid color-mix(in oklab,${hue} 40%,transparent);border-radius:26px;background:color-mix(in oklab,${hue} 4%,var(--void))}
.sent-art{display:block;width:100%;height:auto;aspect-ratio:16/7;object-fit:cover;object-position:50% 30%;-webkit-mask-image:linear-gradient(180deg,#000 52%,transparent);mask-image:linear-gradient(180deg,#000 52%,transparent)}
.sent-who{position:relative;display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;column-gap:12px;margin:-40px 22px 0}
.sent-who img{display:block;border-radius:50%}
.sent-name{font:500 28px/1.1 "EB Garamond",Georgia,serif}
.sent-to{color:var(--ink-2);font:italic 400 17px/1.2 "EB Garamond",Georgia,serif}
.sent-lead{margin:16px 22px 0;font:400 clamp(22px,5.6vw,26px)/1.25 "EB Garamond",Georgia,serif;text-wrap:pretty}
.sent-rest{margin:12px 22px 0;color:var(--ink-2);font-size:16px;line-height:1.5}
.sent-basis{margin:14px 22px 20px;color:var(--muted);font-size:13px}
.yours{margin:36px 0 0}
.yours h2{margin:0;font:500 clamp(28px,6vw,36px)/1.1 "EB Garamond",Georgia,serif}
.yours > p{margin:10px 0 0;color:var(--ink-2)}
.yours ul{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;max-width:560px;margin:18px 0 0;padding:0;list-style:none}
.yours a{display:grid;justify-items:center;gap:8px;min-height:92px;padding:14px 4px 12px;border:1px solid var(--hairline);border-radius:18px;color:var(--ink);font-size:14px;text-decoration:none}
.yours a:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.yours img{display:block;border-radius:50%}
@media (max-width:360px){.yours a{font-size:12.5px}}`;
}

/**
 * The landing for a shared day's reading: the card, then "And yours?". Null
 * for a sign the site does not know.
 */
export function horoscopeLandingHtml(
  share: { sign: string },
  model: { signName: string; passage: string; confidence: string | null },
  styleNonce: string,
): string | null {
  const sign = SIGNS.find((entry) => entry.slug === share.sign);
  if (!sign) return null;
  const { lead, rest } = leadAndRest(model.passage);
  const basis = model.confidence ? `Sun-sign reading. ${model.confidence}.` : 'Sun-sign reading.';
  const card = `<div class="sent"><img class="sent-art" src="/assets/sign-card/${sign.slug}-720.webp?v=vespro" width="720" height="480" alt="" decoding="async">`
    + `<p class="sent-who">${signIcon(sign.slug, 44)}<span class="sent-name">${e(model.signName)}</span><span class="sent-to">${LANDING_WORDS.sent}</span></p>`
    + `<p class="sent-lead">${e(lead)}</p>${rest ? `<p class="sent-rest">${e(rest)}</p>` : ''}<p class="sent-basis">${e(basis)}</p></div>`;
  const yours = `<section class="yours" aria-labelledby="yours"><h2 id="yours">${LANDING_WORDS.ask}</h2><p>${LANDING_WORDS.invite}</p><ul>`
    + SIGNS.map((entry) => `<li><a href="${TODAY_SIGN_LINK}${entry.slug}">${signIcon(entry.slug, 44)}<span>${e(entry.name)}</span></a></li>`).join('')
    + '</ul></section>';
  return `<style nonce="${e(styleNonce)}">${landingStyle(sign.hue)}</style>${card}${yours}`;
}
