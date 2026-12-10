import { FORECAST_FAQ } from './copy';

/**
 * Words only a build with the checkout switched on shows: the full year's
 * price and offer, the page's words for it, codes and the gift card. Kept
 * apart from ALMANAC_WORDS (./copy.ts) so a build with the switch off never
 * carries them: the island reaches this module only through a lazy import
 * behind CHECKOUT_ENABLED (src/islands/Yearbook2027.tsx), and the page only
 * through almanacPage(true) (./page.ts), which runs at build time.
 */
export const CHECKOUT_WORDS = {
  pageDescription: 'A personal timing almanac for 2027: focus days, turning points and reset weeks from your own birth chart, as a calendar file and a print edition. January is free.',
  heroLede: 'A personal timing calendar for 2027: the days to start things, the turning points that land on your chart, and the weeks to slow down and reset. Read from your own birth chart, month by month, for your calendar app or for paper.',
  offerFree: 'January 2027 is free and ready now',
  offerFull: 'The full year is $12, once: for you, or as a gift for a partner or friend',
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
      a: 'Choose Give it as a gift at checkout and you get a code to pass on. Whoever has the code opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details. The code also opens it for you, if you want to read a chart you know.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Your 2027, month by month',
    text: 'reads each month of 2027 with this score and adds the turning points that land on your chart, your focus and reset days, and a calendar file. January is free.',
  },

  // ── The full year ────────────────────────────────────────────────────
  openUnlocked: 'Open the full almanac',
  offerTitle: 'The full 12-month almanac',
  offerPrice: '$12, once, for yourself or as a gift',
  offerBody: 'All twelve month spreads, the complete print edition and the whole year in one calendar file: focus days, turning points and reset days from January to December.',
  offerSelf: 'Unlock for myself',
  offerGift: 'Give it as a gift',
  offerGiftNote: 'A gift comes with a code to pass on. Whoever has it opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details.',
  offerPaymentNote: 'Payment is taken on Stripe’s checkout page. There is no subscription and no account.',
  codeLabel: 'Have a code?',
  codeButton: 'Open with code',
  codePlaceholder: 'Z27G-XXXX-XXXX-XXXX-XXXX',
  codeInvalid: 'That code does not open the almanac. Check it and try again.',
  codeUnavailable: 'The code could not be checked just now. Try again in a minute.',
  checkoutError: 'Checkout could not open just now. Try again in a minute.',
  verifyWorking: 'Confirming your payment…',
  verifyError: 'The payment could not be confirmed just now. Try again in a minute.',
  verifyRetry: 'Try again',
  verifyRefused: 'No completed payment was found for this checkout. If you paid, email admin@zodiacs.org with the day you paid and the email address you gave at checkout.',
  unlockedTitle: 'The full year is open',
  unlockedBody: 'All twelve months are unlocked here. Open your almanac above to read them, print them or add them to your calendar.',
  // Said before the code, so nobody leaves without it: the site keeps no account and never receives the buyer's
  // email address (Stripe collects it for the receipt), so the code is how the almanac opens anywhere else.
  saveCodeTitle: 'Save your code now.',
  saveCodeSelf: 'There is no account, and Zodiacs never receives your email address (Stripe takes it for your receipt). This code is how you open your almanac again on another phone or computer, so copy it or write it down before you leave this page.',
  saveCodeGift: 'There is no account, and Zodiacs never receives your email address (Stripe takes it for your receipt). This code is the gift itself, so copy it, print the gift card or write it down before you leave this page.',
  codeSelf: (code: string) => `Your code is ${code}.`,
  codeGift: (code: string) => `The gift code is ${code}. Pass it on with a link to this page: it opens the full almanac for whoever has it.`,
  copyCode: 'Copy the code',
  copied: 'Copied.',

  // ── The gift card ────────────────────────────────────────────────────
  giftPreview: 'Preview the gift card',
  giftMake: 'Make the gift card',
  giftTitleSample: 'The gift card, as a sample',
  giftTitleReal: 'Your gift card',
  giftSampleNote: 'This is how the printed card looks. The real card carries the gift code you get at checkout, and its QR code opens this page with that code filled in.',
  giftRealNote: 'Add a line or two if you like, then print the card or save it as a PDF to send.',
  giftToLabel: 'For',
  giftFromLabel: 'From',
  giftNoteLabel: 'A short note',
  giftToPlaceholder: 'Sam',
  giftFromPlaceholder: 'Alex',
  giftNotePlaceholder: 'For the year ahead.',
  giftFieldsHelp: 'Printed on the card only. Your words are not saved, not sent and not put in the QR code.',
  giftKicker: 'A gift for 2027',
  giftCardTitle: 'Your 2027 almanac',
  giftCardLede: 'A personal timing calendar for the year, read from your own birth chart: focus days, turning points and reset weeks, month by month.',
  giftTo: (name: string) => `For ${name}`,
  giftFrom: (name: string) => `From ${name}`,
  giftScan: 'Scan the QR code with your phone’s camera, or go to the page below and enter this gift code:',
  giftSampleScan: 'On a real card the QR code opens the almanac with its gift code filled in. This one opens the page.',
  giftFine: 'The code opens all twelve months for whoever holds it. Your birth details stay on the phone or computer you type them into.',
  giftSampleFine: 'A sample: its code opens nothing. A real gift code opens all twelve months for whoever holds it.',
  giftSampleStamp: 'Sample card',
  giftQrLabel: (sample: boolean) => (sample ? 'QR code that opens the almanac’s page' : 'QR code that opens the almanac with this gift code'),
  giftQrFailed: 'The QR code could not be drawn just now. The code and the address on the card still work.',
  giftPrint: 'Print gift card',
  giftClose: 'Close',
  giftPrintNote: 'The card prints alone, on one page, in dark ink on white paper.',
  giftCodeReady: 'The gift code from your card is filled in below. Choose Open with code to open the full almanac.',
};

export type CheckoutWords = typeof CHECKOUT_WORDS;
