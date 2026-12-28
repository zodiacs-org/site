/** Code entry, payment returns and gifts already bought. No new purchase is offered here. */
export const CODE_WORDS = {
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
  keptShowGifts: 'Show your codes and gift cards',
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
  giftCodeLabel: 'Gift code',
  giftRecoveryNote: 'Keep a copy of this gift code until you send it. Anyone with the code can open the full almanac.',
  storageFailed: 'This browser could not save your code. Copy or email it before leaving this page.',
  personalCodeLabel: 'Your own Almanac code',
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

export type CodeWords = typeof CODE_WORDS;
export default CODE_WORDS;
