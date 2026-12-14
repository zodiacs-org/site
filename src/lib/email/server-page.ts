import { SIGN_SLUGS } from '../signs.js';
import type { Locale } from '../i18n/core.js';
import { localeHtmlLang } from '../i18n/locale-meta.js';
import { serverUiMessage } from '../i18n/ui/server.js';
import type { UiKey } from '../i18n/ui/schema';

function html(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function iconWheel(): string {
  return `<div class="signs" aria-hidden="true">${SIGN_SLUGS.map((sign) => (
    `<img src="/assets/zodiac-icons/48/${sign}.webp" width="28" height="28" alt="" loading="lazy" decoding="async">`
  )).join('')}</div>`;
}

export function emailStatusPage(
  locale: Locale,
  titleKey: UiKey,
  bodyKey: UiKey,
  form?: { token: string },
): string {
  const title = serverUiMessage(locale, titleKey);
  const body = serverUiMessage(locale, bodyKey);
  const action = form
    ? `<form method="post" action="/api/email/confirm"><input type="hidden" name="token" value="${html(form.token)}"><button type="submit">${html(serverUiMessage(locale, 'emailConfirmAction'))}</button></form>`
    : `<p><a href="/">${html(serverUiMessage(locale, 'emailReturnHome'))}</a></p>`;
  // All localized copy has been resolved; the remaining interpolation is the
  // document-language attribute, whose PT value is intentionally `pt-BR`.
  const htmlLang = localeHtmlLang(locale);
  return `<!doctype html><html lang="${htmlLang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>${html(title)}</title><style>@font-face{font-family:'Instrument Sans';src:url('/fonts/instrument-sans-latin-wght-normal.woff2') format('woff2-variations');font-weight:400 700;font-display:swap}@font-face{font-family:'EB Garamond';src:url('/fonts/eb-garamond-latin-500-normal.woff2') format('woff2');font-weight:500;font-display:swap}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#060709;color:#EEF1F7;font:16px/1.6 'Instrument Sans',system-ui,sans-serif}.card{width:min(560px,calc(100% - 40px));box-sizing:border-box;padding:clamp(28px,7vw,56px);border:1px solid rgba(198,204,218,.16);border-radius:22px;background:#0F121A;text-align:center}.signs{display:flex;flex-wrap:wrap;justify-content:center;gap:5px;margin:0 auto 24px;max-width:220px}.signs img{border-radius:50%}h1{margin:0 0 12px;font:500 clamp(2rem,7vw,3rem)/1.05 'EB Garamond',Georgia,serif}p{margin:0;color:#C6CCDA}form,p+form{margin-top:24px}button,a{font:600 14px/1 'Instrument Sans',system-ui,sans-serif}button{padding:12px 18px;border:1px solid #C6CCDA;border-radius:999px;background:#EEF1F7;color:#060709;cursor:pointer}a{color:#EEF1F7}</style></head><body><main class="card">${iconWheel()}<h1>${html(title)}</h1><p>${html(body)}</p>${action}</main></body></html>`;
}
