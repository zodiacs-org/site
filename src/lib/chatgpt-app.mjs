/**
 * The Zodiacs app's live listing in ChatGPT's directory, the address in the
 * claims ledger's `product.ai-chatgpt-listing-live` record. Every page that
 * invites a reader to try Zodiacs in ChatGPT links here, and to no other
 * listing address: the tool pages through `src/components/ChatGptLink.astro`
 * and the share pages through `src/server/result-preview.ts`.
 * `src/lib/chatgpt-app.test.ts` holds the sources to it, and
 * `scripts/check-dist.mjs` the built pages listed below.
 */
export const CHATGPT_APP_URL = 'https://chatgpt.com/plugins/plugin_asdk_app_6ad073182c5c8191ac05ef000b65058c';

/**
 * The words a link that opens the listing in a new tab adds for a screen
 * reader, in each language a page that carries one is published in.
 */
export const CHATGPT_NEW_TAB = Object.freeze({
  en: 'opens in a new tab',
  es: 'se abre en una pestaña nueva',
  pt: 'abre em uma nova aba',
  fr: 's’ouvre dans un nouvel onglet',
  it: 'si apre in una nuova scheda',
});

/**
 * The built pages that carry the link, each with the words it shows
 * (src/components/ChatGptLink.astro's label).
 */
export const CHATGPT_LINK_PAGES = Object.freeze({
  '/mercury-retrograde/': 'Check Mercury retrograde in ChatGPT',
  '/es/mercury-retrograde/': 'Consulta Mercurio retrógrado en ChatGPT',
  '/pt/mercury-retrograde/': 'Consulte Mercúrio retrógrado no ChatGPT',
  '/fr/mercury-retrograde/': 'Consulte Mercure rétrograde dans ChatGPT',
  '/it/mercury-retrograde/': 'Controlla Mercurio retrogrado su ChatGPT',
  '/full-moon-calendar/': 'Ask about the next full moon in ChatGPT',
  '/birth-chart/': 'Explore your chart in ChatGPT',
  '/es/birth-chart/': 'Explora tu carta en ChatGPT',
  '/pt/birth-chart/': 'Explore seu mapa no ChatGPT',
  '/compatibility/': 'Compare two charts in ChatGPT',
  '/es/compatibility/': 'Compara dos cartas en ChatGPT',
  '/pt/compatibility/': 'Compare dois mapas no ChatGPT',
  '/horoscopes/': 'Read your horoscope in ChatGPT',
  '/es/horoscopes/': 'Lee tu horóscopo en ChatGPT',
  '/pt/horoscopes/': 'Leia seu horóscopo no ChatGPT',
});
