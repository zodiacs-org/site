/**
 * Almanac code entry, recovery and gift cards. The island loads these views
 * when codes are accepted. Only a sales build includes the two offers.
 * A gift buyer can send the card. A recipient can only open it.
 */
import type { ComponentChildren, Ref } from 'preact';
import { t } from '../lib/i18n';
import type { AlmanacEdition } from '../lib/yearbook/compose';
import { ALMANAC_WORDS as W, characterSentence, type MonthCharacter } from '../lib/yearbook/copy';
import type { CodeWords } from '../lib/yearbook/copy-codes';
import type { CheckoutWords } from '../lib/yearbook/copy-checkout';
import { ALMANAC_PATH, FREE_MONTH, MONTH_SEASON_SIGNS } from '../lib/yearbook/edition';
import { GIFT_LINE_LIMITS, SAMPLE_GIFT_CODE, codeEmailHref } from '../lib/yearbook/gift-card';
import { purchasedGiftCodes, type AlmanacUnlock } from '../lib/yearbook/unlock';
import AlmanacEmblemPrint, { type EmblemMarks } from '../components/yearbook/AlmanacEmblemPrint';

const CHECKOUT_ENABLED = import.meta.env.PUBLIC_YEARBOOK_CHECKOUT_ENABLED === '1';

/** The brand lockup's ring, the one drawing the nav and the footer already load. */
const TILTED_RING_SRC = '/assets/brand/tilted-ring.svg';

/** The reader's next month after January, read from its computed pace and the sky everyone shares in it: the offer's opening. */
export interface MonthBridge {
  index: number;
  name: string;
  score: number;
  character: MonthCharacter;
  /** The month's opening sentence, as its spread would open. */
  sentence: string;
  /** Up to two dates everyone shares in it: "February 6: Annular solar eclipse". */
  shared: string[];
}

export function nextMonthBridge(edition: Pick<AlmanacEdition, 'pace' | 'months'>): MonthBridge | null {
  const index = FREE_MONTH + 1;
  const pace = edition.pace.find((month) => month.index === index);
  const month = edition.months[index];
  if (!pace || !month) return null;
  return {
    index,
    name: pace.name,
    score: pace.score,
    character: pace.character,
    sentence: characterSentence(pace.name, pace.character, pace.quiet),
    shared: month.shared.filter((line) => line.date !== null).slice(0, 2).map((line) => `${line.when}: ${line.title}`),
  };
}

/** The quiet way in for a code, before or beside a reading: one line that opens the code box. */
export function CodeBox({ C, open, code, busy, onOpen, onCode, onSubmit }: {
  C: CodeWords;
  open: boolean;
  code: string;
  busy: boolean;
  onOpen: () => void;
  onCode: (code: string) => void;
  onSubmit: (event: Event) => void;
}) {
  if (!open) {
    return <p class="yb-unlock__line">
      <button type="button" class="yb-unlock__toggle" aria-expanded="false" aria-controls="redeem" onClick={onOpen} data-yearbook-code-toggle>{C.codeToggle}</button>
    </p>;
  }
  return <form id="redeem" class="yb-unlock__code" onSubmit={onSubmit}>
    <label class="field__label" for="yb-code">{C.codeLabel}</label>
    <div class="yb-unlock__code-row">
      <input id="yb-code" class="field__input" value={code} maxLength={40} autoComplete="off" autoCapitalize="characters" spellcheck={false} placeholder={C.codePlaceholder} onInput={(event) => onCode(event.currentTarget.value)} />
      <button type="submit" class="btn btn--ghost" disabled={busy || !code.trim()}><span>{C.codeButton}</span></button>
    </div>
  </form>;
}

/** A gift needs neither a chart nor a reading. Show the price before leaving the site. */
export function DirectGift({ C, unlocked, busy, onBuy }: {
  C: CheckoutWords;
  unlocked: boolean;
  busy: boolean;
  onBuy: (kind: 'gift') => void;
}) {
  if (!CHECKOUT_ENABLED) return null;
  const offer = <div class="yb-direct-gift">
    <button type="button" class="btn btn--ghost" disabled={busy} onClick={() => onBuy('gift')} data-yearbook-checkout="gift" aria-describedby="yb-gift-terms">
      <span>{unlocked ? C.offerGift : C.continueGift}</span>
    </button>
    <div id="yb-gift-terms">
      <p>{C.directGiftNote}</p>
      <p>{C.giftPrice}</p>
    </div>
  </div>;
  if (unlocked) return offer;
  return <details class="yb-gift-details">
    <summary class="btn btn--ghost"><span>{C.directGift}</span></summary>
    {offer}
  </details>;
}

/**
 * The offer, only after the reader's January: their own February from its
 * computed pace and the sky everyone shares in it, then the full year's price
 * and the two ways to buy it. A reading from typed birth details adds one
 * unticked choice above "Unlock for myself", to save the chart on this device
 * so the year opens by itself on the way back.
 */
export function AlmanacOffer({ C, edition, typed, save, onSave, busy, status, giftOpen, onBuy, onGiftToggle, children }: {
  C: CheckoutWords;
  edition: Pick<AlmanacEdition, 'pace' | 'months'>;
  /** The reading came from birth details typed here, not a saved chart. */
  typed: boolean;
  save: boolean;
  onSave: (save: boolean) => void;
  busy: boolean;
  status: string;
  giftOpen: boolean;
  onBuy: (kind: 'self' | 'gift') => void;
  onGiftToggle: () => void;
  /** The gift card, when its sample is open. */
  children?: ComponentChildren;
}) {
  if (!CHECKOUT_ENABLED) return null;
  const bridge = nextMonthBridge(edition);
  return <section id="yb-offer" class="yb-offer" aria-labelledby="yb-offer-title" data-yearbook-offer style={bridge ? `--crest:var(--sign-${MONTH_SEASON_SIGNS[bridge.index]})` : undefined}>
    {bridge
      ? <div class="yb-bridge">
        <h2 id="yb-offer-title" class="yb-bridge__title"><span class="yb-bridge__disc" aria-hidden="true" />{C.bridgeTitle(bridge.name)}</h2>
        <p class="yb-bridge__line"><span class="yb-bridge__character">{W.character[bridge.character]}</span><span class="yb-bridge__pace">{W.pace(bridge.score.toFixed(1))}</span></p>
        <p class="yb-bridge__sentence">{bridge.sentence}</p>
        {bridge.shared.length > 0 && <div class="yb-bridge__shared">
          <p class="yb-bridge__label">{C.bridgeShared}</p>
          <ul>{bridge.shared.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>}
        <p class="yb-bridge__next">{C.bridgeNext(bridge.name)}</p>
      </div>
      : <h2 id="yb-offer-title" class="yb-offer__title">{C.offerTitle}</h2>}
    <div class="yb-offer__deal">
      <p class="yb-offer__price">{C.offerPrice}</p>
      <p class="yb-offer__body">{C.offerBody}</p>
      {typed && <label class="yb-offer__save">
        <input type="checkbox" checked={save} disabled={busy} onChange={(event) => onSave(event.currentTarget.checked)} data-yearbook-save-chart />
        <span>{C.saveChartLabel}</span>
      </label>}
      <div class="yb-offer__choices">
        <div class="yb-offer__choice">
          <button type="button" class="btn btn--primary" disabled={busy} onClick={() => onBuy('self')} data-yearbook-checkout="self"><span>{C.offerSelf}</span><span class="orb" aria-hidden="true">↗</span></button>
        </div>
        <div class="yb-offer__choice">
          <button type="button" class="btn btn--ghost" disabled={busy} onClick={() => onBuy('gift')} data-yearbook-checkout="gift"><span>{C.offerGift}</span></button>
          <p class="sharing-note">{C.offerGiftNote}</p>
          <button type="button" class="yb-offer__card-toggle" aria-expanded={giftOpen} aria-controls="yb-gift" onClick={onGiftToggle} data-yearbook-gift-preview data-yearbook-gift-toggle>{C.giftPreview}</button>
        </div>
      </div>
      <p class="sharing-note">{C.offerPaymentNote}</p>
    </div>
    <p class="yb-offer__status" role="status">{status}</p>
    {children}
  </section>;
}

/** How this page opened the full year: a payment confirmed here, or a code (typed, or from a gift's or a reopen link). Null for an unlock the device already kept. */
export type UnlockArrival = 'paid' | 'code' | null;

/** The code and both recovery actions always refer to the same purchase. */
function RecoveryCode({ C, code, label, gift, onCopy }: {
  C: CodeWords;
  code: string;
  label: string;
  gift: boolean;
  onCopy: (code: string) => void;
}) {
  return <div class="yb-recovery" data-yearbook-recovery>
    <p class="yb-recovery__code"><span class="yb-recovery__label">{label}</span> <code>{code}</code></p>
    <div class="yb-recovery__actions">
      <button type="button" class="btn btn--ghost" onClick={() => onCopy(code)} data-yearbook-copy-code><span>{C.copyCode}</span></button>
      <a class="btn btn--ghost" href={codeEmailHref(code, { subject: C.emailSubject, body: C.emailBody })} data-yearbook-email-code><span>{C.emailCode}</span></a>
    </div>
    <p class="sharing-note">{gift ? C.giftRecoveryNote : C.recoveryNote}</p>
  </div>;
}

/** A payment opens the panel immediately. On a return visit the codes are one tap away. */
export function UnlockPanel({ C, unlock, arrival, expanded, onExpand, onCopy, onSend, onCard, openCard, greeted = false, giftOffer }: {
  C: CodeWords;
  unlock: AlmanacUnlock;
  arrival: UnlockArrival;
  expanded: boolean;
  onExpand: () => void;
  onCopy: (code: string) => void;
  onSend: (code: string) => void;
  onCard: (code: string) => void;
  openCard: string | null;
  /** The chooser above already greets the reader with the code's title. */
  greeted?: boolean;
  /** A separate new gift, never a prompt on a code arrival or a recipient's device. */
  giftOffer?: ComponentChildren;
}) {
  const gift = unlock.kind === 'gift';
  const recipient = gift && (arrival === 'code' || unlock.redeemed);
  const sendable = gift && !recipient;
  const buyer = arrival === 'paid' && sendable;
  const give = CHECKOUT_ENABLED && arrival !== 'code' && !buyer && (!gift || sendable) && giftOffer;
  const gifts = arrival === 'code' ? [] : purchasedGiftCodes(unlock);
  const personal = gift ? unlock.personalCode : unlock.code;
  const multiple = gifts.length > 1 || (gifts.length === 1 && !!personal);
  const showLabel = multiple ? C.keptShowGifts : gifts.length ? C.keptShowGift : C.keptShow;
  const show = <button type="button" class="yb-unlock__toggle" aria-expanded="false" aria-controls="yb-unlock-open" onClick={onExpand} data-yearbook-kept>{showLabel}</button>;
  if (arrival === null && !expanded) return <><p class="yb-unlock__line"><span>{C.keptLine}</span>{show}</p>{give}</>;
  const title = buyer ? C.giftReadyTitle : arrival === 'code' ? (gift ? C.giftOpenTitle : C.codeOpenTitle) : C.unlockedTitle;
  const body = buyer ? C.giftReadyBody : arrival === 'code' ? C.giftOpenBody : C.unlockedBody;
  const heading = arrival === 'code' && greeted ? null : <h2 class="yb-unlock__title">{title}</h2>;
  if (arrival === 'code' && !expanded) {
    return <div class="yb-unlock__open yb-unlock__open--brief" data-arrival="code" data-kind={unlock.kind}>
      {heading}
      <p class="yb-unlock__body">{body} {show}</p>
    </div>;
  }
  return <div id="yb-unlock-open" class="yb-unlock__open" data-arrival={arrival ?? 'kept'} data-kind={unlock.kind}>
    {heading}
    <p class="yb-unlock__body">{body}</p>
    {gifts.map((code, index) => {
      const primary = buyer && code === unlock.code;
      const label = gifts.length > 1 ? `${C.giftCodeLabel} ${gifts.length - index}` : C.giftCodeLabel;
      return <div key={code} class="yb-purchase" role="group" aria-label={label} data-yearbook-purchase>
        <div class="yb-unlock__actions">
          <button type="button" class={primary ? 'btn btn--primary' : 'btn btn--ghost'} onClick={() => onSend(code)} data-yearbook-send-gift><span>{C.giftSend}</span>{primary && <span class="orb" aria-hidden="true">↗</span>}</button>
          <button type="button" class="btn btn--ghost" aria-expanded={openCard === code} aria-controls="yb-gift" onClick={() => onCard(code)} data-yearbook-gift-print-open data-yearbook-gift-toggle><span>{C.giftPrintCard}</span></button>
        </div>
        <RecoveryCode C={C} code={code} label={label} gift onCopy={onCopy} />
      </div>;
    })}
    {recipient && <RecoveryCode C={C} code={unlock.code} label={C.recoveryLabel} gift={false} onCopy={onCopy} />}
    {personal && <RecoveryCode C={C} code={personal} label={gifts.length ? C.personalCodeLabel : C.recoveryLabel} gift={false} onCopy={onCopy} />}
    {give}
    {buyer && <a class="yb-unlock__quiet" href="#almanac" data-yearbook-start>{C.openUnlocked}</a>}
  </div>;
}

/**
 * The gift card: the giver's optional lines, the card itself (the plate's
 * mark, the kicker, the lines, the QR code and the code, the lockup) and its
 * print button. A sample, marked so, until a gift bought on this device is
 * open here; then the real code, and a QR code that opens the almanac with it
 * directly. The lines are printed on the paper only.
 */
export function GiftCard({ C, open, code, to, from, note, lines, qr, failed, sky, onTo, onFrom, onNote, onPrint, onClose, cardRef }: {
  C: CodeWords;
  open: boolean;
  /** The real gift code, or null for the sample. */
  code: string | null;
  to: string;
  from: string;
  note: string;
  /** The lines as printed: tidied and cut to their lengths. */
  lines: { to: string; from: string; note: string };
  qr: { extent: number; path: string } | null;
  failed: boolean;
  sky: EmblemMarks;
  onTo: (value: string) => void;
  onFrom: (value: string) => void;
  onNote: (value: string) => void;
  onPrint: () => void;
  onClose: () => void;
  cardRef?: Ref<HTMLElement>;
}) {
  return <section id="yb-gift" class="yb-gift" ref={cardRef} tabIndex={-1} hidden={!open} aria-labelledby="yb-gift-title" data-yearbook-gift>
    <div class="yb-gift__head">
      <h3 id="yb-gift-title" class="yb-gift__title">{code ? C.giftTitleReal : C.giftTitleSample}</h3>
      <p class="yb-gift__intro">{code ? C.giftRealNote : C.giftSampleNote}</p>
    </div>
    <div class="yb-gift__fields">
      <div class="field">
        <label class="field__label" for="yb-gift-to">{C.giftToLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
        <input id="yb-gift-to" class="field__input" value={to} maxLength={GIFT_LINE_LIMITS.to} autoComplete="off" placeholder={C.giftToPlaceholder} onInput={(event) => onTo(event.currentTarget.value)} />
      </div>
      <div class="field">
        <label class="field__label" for="yb-gift-from">{C.giftFromLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
        <input id="yb-gift-from" class="field__input" value={from} maxLength={GIFT_LINE_LIMITS.from} autoComplete="off" placeholder={C.giftFromPlaceholder} onInput={(event) => onFrom(event.currentTarget.value)} />
      </div>
      <div class="field yb-gift__note-field">
        <label class="field__label" for="yb-gift-note">{C.giftNoteLabel} <span class="field__optional">{t('en', 'optional')}</span></label>
        <textarea id="yb-gift-note" class="field__input yb-gift__note-input" rows={3} value={note} maxLength={GIFT_LINE_LIMITS.note} autoComplete="off" placeholder={C.giftNotePlaceholder} onInput={(event) => onNote(event.currentTarget.value)} />
      </div>
      <p class="field__help yb-gift__help">{C.giftFieldsHelp}</p>
    </div>

    <div class="yb-gift__card" data-sample={code ? undefined : ''}>
      <span class="yb-sheen" aria-hidden="true" />
      <AlmanacEmblemPrint class="yb-gift__emblem" even marks={sky} size={112} />
      <p class="yb-gift__kicker">{C.giftKicker}</p>
      {lines.to && <p class="yb-gift__to">{C.giftTo(lines.to)}</p>}
      <p class="yb-gift__name">{C.giftCardTitle}</p>
      <p class="yb-gift__lede">{C.giftCardLede}</p>
      {lines.note && <p class="yb-gift__note">{lines.note}</p>}
      {lines.from && <p class="yb-gift__from">{C.giftFrom(lines.from)}</p>}
      <div class="yb-gift__redeem">
        <div class="yb-gift__qr-box">
          {qr
            ? <svg class="yb-gift__qr" viewBox={`0 0 ${qr.extent} ${qr.extent}`} role="img" aria-label={C.giftQrLabel(!code)}>
              <rect class="yb-gift__qr-paper" width={qr.extent} height={qr.extent} />
              <path class="yb-gift__qr-ink" d={qr.path} />
            </svg>
            : failed && <p class="yb-gift__qr-failed">{C.giftQrFailed}</p>}
        </div>
        <div class="yb-gift__how">
          <p class="yb-gift__step">{code ? C.giftScan : C.giftSampleScan}</p>
          <p class="yb-gift__code">{code ?? SAMPLE_GIFT_CODE}</p>
          <p class="yb-gift__url">zodiacs.org{ALMANAC_PATH}</p>
        </div>
      </div>
      <p class="yb-gift__fine">{code ? C.giftFine : C.giftSampleFine}</p>
      {!code && <p class="yb-gift__stamp">{C.giftSampleStamp}</p>}
      <p class="yb-gift__foot yb-lockup" aria-hidden="true"><img class="yb-lockup__ring" src={TILTED_RING_SRC} width={34} height={19} alt="" decoding="async" /><span class="yb-lockup__words">Zodiacs<span class="yb-lockup__dot">·</span><span class="yb-lockup__tld">org</span></span></p>
    </div>

    <div class="yb-gift__actions">
      <button type="button" class="btn btn--primary" disabled={!qr && !failed} onClick={onPrint} data-yearbook-gift-print><span>{C.giftPrint}</span></button>
      <button type="button" class="btn btn--ghost" aria-controls="yb-gift" onClick={onClose}><span>{C.giftClose}</span></button>
    </div>
    <p class="sharing-note">{C.giftPrintNote}</p>
  </section>;
}
