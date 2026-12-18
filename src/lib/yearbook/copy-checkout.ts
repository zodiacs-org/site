import { CODE_WORDS } from './copy-codes';
import { FORECAST_FAQ } from './copy';

/** Only the sales build adds offers and prices to the code and recovery views. */
export const CHECKOUT_WORDS = {
  ...CODE_WORDS,
  pageDescription: 'A personal timing almanac for 2027: focus days, turning points and reset weeks from your own birth chart, as a calendar file and a print edition. January is free.',
  heroLede: 'A personal timing calendar for 2027: the days to start things, the turning points that land on your chart, and the weeks to slow down and reset. Read from your own birth chart, month by month, for your calendar app or for paper.',
  /** The hero stays price-free for a reader arriving by gift link. */
  heroCta: 'Open your free January 2027',
  chaptersLede: 'Each month of the almanac holds your pace, the turning points that land on your chart, your focus and reset days and a question for the month. Under each month are the dates everyone shares, by UTC day; inside your almanac they move to your own clock.',
  chapterFree: 'Free: open it above',
  chapterLocked: 'In the full almanac',
  appendixLede: 'The full almanac opens a spread like January’s for each of these months. These are the dates everyone shares.',
  faq: [
    {
      q: 'What is in the free January?',
      a: 'Your January in full: the month’s pace, the turning points that land on your chart, three focus days, the reset days, a question for the month, a calendar file and a print edition.',
    },
    {
      q: 'What does the full almanac add?',
      a: 'The other eleven months, each with the same spread, the complete print edition and the whole year in one calendar file. It is $12 once, with no subscription and no account.',
    },
    {
      q: 'How does the gift work?',
      a: 'Choose Give the 2027 Almanac to get a code for someone 13 or older. Whoever has the code opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details. The code also opens it for you, if you want to read a chart you know.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Your 2027, month by month',
    text: 'reads each month of 2027 with this score and adds the turning points that land on your chart, your focus and reset days, and a calendar file. January is free.',
  },

  // ── The offer, after January: the reader's own February, then the full year ──
  offerTitle: 'The full 12-month almanac',
  /** The bridge from January: the reader's February, from its computed pace and the sky everyone shares in it. */
  bridgeTitle: (month: string) => `Your ${month} 2027`,
  bridgeShared: 'In the sky everyone shares',
  bridgeNext: (month: string) => `Your ${month} spread, with its turning points, focus days and reset days, opens with the full almanac, and so does every month after it.`,
  offerPrice: '$12, once, for yourself or as a gift',
  offerBody: 'All twelve month spreads, the complete print edition and the whole year in one calendar file: focus days, turning points and reset days from January to December.',
  offerSelf: 'Unlock for myself',
  offerGift: 'Give it as a gift',
  giftPreview: 'Preview the gift card',
  directGift: 'Give the 2027 Almanac',
  continueGift: 'Continue to Stripe',
  directGiftNote: 'Give someone their 2027 without needing to know their birth date. They enter it privately when they’re ready. For someone 13 or older.',
  giftPrice: '$12 once, paid on Stripe. You get a code to pass on.',
  offerGiftNote: 'A gift comes with a code for someone 13 or older. Whoever has it opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details.',
  offerPaymentNote: 'Payment is taken on Stripe’s checkout page. There is no subscription and no account.',
  /** Only for birth details typed here, unticked until the reader ticks it: typed details are never kept otherwise. */
  saveChartLabel: 'Save this chart so your full year opens automatically when you return',
  buyError: 'Checkout could not open just now. Try again in a minute.',
};

export type CheckoutWords = typeof CHECKOUT_WORDS;

/** The same words as the module's default, which is how the island reads them (a build with checkout off names nothing of them). */
export default CHECKOUT_WORDS;
