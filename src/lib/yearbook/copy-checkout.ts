import { FORECAST_FAQ } from './copy';

/**
 * Words only a build with the checkout switched on shows: the full year's
 * price and offer (after January, never before a chart is open), the page's
 * words for it, codes, a gift arriving, the code kept for later and the gift
 * card. Kept
 * apart from ALMANAC_WORDS (./copy.ts) so a build with the switch off never
 * carries them: the island reaches this module only through a lazy import
 * behind CHECKOUT_ENABLED (src/islands/Yearbook2027.tsx), and the page only
 * through almanacPage(true) (./page.ts), which runs at build time.
 */
export const CHECKOUT_WORDS = {
  pageDescription: 'A personal timing almanac for 2027: focus days, turning points and reset weeks from your own birth chart, as a calendar file and a print edition. January is free.',
  heroLede: 'A personal timing calendar for 2027: the days to start things, the turning points that land on your chart, and the weeks to slow down and reset. Read from your own birth chart, month by month, for your calendar app or for paper.',
  /** The hero's one button. The price waits until January has been read (the offer after it), so a scanned gift never shows one. */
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
      a: 'Choose Give it as a gift at checkout and you get a code to pass on. Whoever has the code opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details. The code also opens it for you, if you want to read a chart you know.',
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
  offerGiftNote: 'A gift comes with a code to pass on. Whoever has it opens the full almanac from their own chart, on their own phone or computer, so you never need their birth details.',
  offerPaymentNote: 'Payment is taken on Stripe’s checkout page. There is no subscription and no account.',
  /** Only for birth details typed here, unticked until the reader ticks it: typed details are never kept otherwise. */
  saveChartLabel: 'Save this chart so your full year opens automatically when you return',
  buyError: 'Checkout could not open just now. Try again in a minute.',

  // ── Codes, under the chart chooser ───────────────────────────────────
  codeToggle: 'Already have a gift or unlock code?',
  codeLabel: 'Gift or unlock code',
  codeButton: 'Open with code',
  codePlaceholder: 'Z27G-XXXX-XXXX-XXXX-XXXX',
  codeWorking: 'Checking the code…',
  codeInvalid: 'That code does not open the almanac. Check it and try again.',
  codeUnavailable: 'The code could not be checked just now. Try again in a minute.',
  verifyWorking: 'Confirming your payment…',
  verifyError: 'The payment could not be confirmed just now. Try again in a minute.',
  verifyRetry: 'Try again',
  verifyRefused: 'No completed payment was found for this checkout. If you paid, email admin@zodiacs.org with the day you paid and the email address you gave at checkout.',

  // ── A gift arriving from its card or link (#gift=): never a price ────
  giftOpening: 'Opening your gift…',
  giftOpenTitle: 'Your 2027 almanac gift is open',
  /** Beside either kind of code that arrives in a link: a gift's, or a buyer's own reopen link. */
  codeOpenTitle: 'Your 2027 almanac is open',
  /** The chart chooser sits above the panel this line is in. */
  giftOpenBody: 'All twelve months of 2027 are open here. Open them from a chart above.',

  // ── The full year, open on this device ──────────────────────────────
  openUnlocked: 'Open the full almanac',
  unlockedTitle: 'The full year is open',
  unlockedBody: 'All twelve months are open here. Open your almanac above to read them, print them or add them to your calendar.',
  keptLine: 'The full year is open here.',
  keptShow: 'Show your code',
  keptShowGift: 'Your code and gift card',
  giftReadyTitle: 'Your gift is ready to send',
  giftReadyBody: 'Send the link or print the card. Whoever opens it reads the full 2027 almanac from their own chart, on their own phone or computer.',
  giftSend: 'Send the gift',
  giftPrintCard: 'Print or save gift card',
  /** What a sent gift says beside its link: no name, no birth detail, no price. */
  giftSendTitle: 'Your 2027 almanac',
  giftSendText: 'A gift for 2027: your personal almanac, read from your own birth chart. Open the link to start.',
  giftLinkCopied: 'Gift link copied. Paste it into a message to send it.',
  giftLinkManual: (url: string) => `Copy this link to send the gift: ${url}`,

  // ── Keeping the code (a browser can clear what it stores) ───────────
  recoveryLabel: 'Your code',
  copyCode: 'Copy code',
  copied: 'Code copied.',
  copyFailed: 'The code could not be copied here. Select it and copy it by hand.',
  emailCode: 'Email code to myself',
  // Explains why saving the code matters: the site keeps no account and never keeps the buyer's
  // email address (Stripe takes it for the receipt), so the code is how the almanac reopens elsewhere.
  recoveryNote: 'There is no account, and Zodiacs never keeps your email address (Stripe takes it for your receipt). Keep this code in a note or email so you can reopen your 2027 almanac on any device, even if your browser clears saved data.',
  /** The email's subject and body: the code and the link that reopens the almanac, nothing else. */
  emailSubject: 'My 2027 almanac code',
  emailBody: (code: string, url: string) => `My 2027 almanac code: ${code}\n\nReopen the almanac on any device: ${url}`,

  // ── The gift card ────────────────────────────────────────────────────
  giftPreview: 'Preview the gift card',
  giftTitleSample: 'The gift card, as a sample',
  giftTitleReal: 'Your gift card',
  giftSampleNote: 'This is how the printed card looks. The real card carries the gift code you get at checkout, and scanning its QR code opens the 2027 almanac directly.',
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
  giftSampleScan: 'On a real card, scanning the QR code opens the 2027 almanac directly. This sample opens the page.',
  giftFine: 'The code opens all twelve months for whoever holds it. Your birth details stay on the phone or computer you type them into.',
  giftSampleFine: 'A sample: its code opens nothing. A real gift code opens all twelve months for whoever holds it.',
  giftSampleStamp: 'Sample card',
  giftQrLabel: (sample: boolean) => (sample ? 'QR code that opens the almanac’s page' : 'QR code that opens the almanac with this gift code'),
  giftQrFailed: 'The QR code could not be drawn just now. The code and the address on the card still work.',
  giftPrint: 'Print gift card',
  giftClose: 'Close',
  giftPrintNote: 'The card prints alone, on one page, in dark ink on white paper.',
};

export type CheckoutWords = typeof CHECKOUT_WORDS;

/** The same words as the module's default, which is how the island reads them (a build with checkout off names nothing of them). */
export default CHECKOUT_WORDS;
