/**
 * The cover card's share panel on a translated almanac page: the site's own
 * panel (src/components/StoryCardShare.tsx), which speaks English only, with
 * every word taken from the almanac's own (ALMANAC_WORDS.shareCard in each
 * language). Same boxes, same classes and the same three buttons on a fixed
 * grid, so making a card moves nothing; the English page keeps the site's
 * panel.
 *
 * The card is drawn on this device only when asked for. The card and the
 * link carry what the caller puts in them and nothing else: never a name or
 * a birth detail.
 */
import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { PreparedChartCard } from '../../lib/share-card-save';
import type { AlmanacShareWords } from '../../lib/yearbook/copy';
import '../../styles/story-share.css';

interface Props {
  /** The panel's words, in the page's language. Every translated language fills them (locales.test.ts). */
  words: AlmanacShareWords;
  /** Draws the card. Called when the reader asks for it, and again whenever `cardKey` changes. */
  prepare: () => Promise<PreparedChartCard>;
  /** Changes when the cover does, so an old card is never shared for a new one. */
  cardKey: string;
  /** The page the card points to: the almanac's own, in this language. */
  pageUrl: string;
  /** The words shared with the link. */
  shareText: string;
  heading: string;
  lede: string;
  /** Shown in the preview box before a card is made. */
  placeholder?: ComponentChildren;
}

type State = 'idle' | 'preparing' | 'ready' | 'error';

export default function CoverShare({ words: S, prepare, cardKey, pageUrl, shareText, heading, lede, placeholder }: Props) {
  const [state, setState] = useState<State>('idle');
  const [status, setStatus] = useState(S.note);
  const card = useRef<PreparedChartCard | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const generation = useRef(0);

  // A new cover clears the old card.
  useEffect(() => {
    generation.current += 1;
    card.current = null;
    setState('idle');
    setStatus(S.note);
    setPreview((old) => { if (old) URL.revokeObjectURL(old); return null; });
  }, [cardKey]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function make() {
    const mine = ++generation.current;
    setState('preparing');
    setStatus(S.preparing);
    try {
      const prepared = await prepare();
      if (mine !== generation.current) return;
      card.current = prepared;
      setPreview(URL.createObjectURL(prepared.blob));
      setState('ready');
      setStatus(S.ready);
    } catch {
      if (mine !== generation.current) return;
      setState('error');
      setStatus(S.failed);
    }
  }

  async function share() {
    if (!card.current) return;
    const { savePngBlob } = await import('../../lib/share-card-save');
    const outcome = await savePngBlob(card.current.blob, card.current.filename);
    setStatus(outcome === 'shared' ? S.shared : outcome === 'downloaded' ? S.saved : S.notShared);
  }

  async function download() {
    if (!card.current) return;
    const { downloadPreparedChartCard } = await import('../../lib/share-card-save');
    downloadPreparedChartCard(card.current);
    setStatus(S.saved);
  }

  async function copyLink() {
    try {
      if (navigator.share && window.matchMedia?.('(pointer: coarse)').matches) {
        await navigator.share({ title: shareText, text: shareText, url: pageUrl });
        setStatus(S.linkShared);
        return;
      }
      await navigator.clipboard.writeText(pageUrl);
      setStatus(S.linkCopied);
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') return;
      setStatus(S.linkIs(pageUrl));
    }
  }

  const shown = state === 'ready' ? S.share : state === 'preparing' ? S.making : S.make;
  return (
    <section class="story-share tile" aria-label={heading}>
      <div class="story-share__preview" aria-hidden="true">
        {preview
          ? <img src={preview} alt="" width={180} height={320} />
          : <span class="story-share__placeholder">{placeholder}</span>}
      </div>
      <div class="story-share__body">
        <h3 class="story-share__title">{heading}</h3>
        <p class="story-share__lede">{lede}</p>
        <div class="story-share__actions">
          {/* The same three buttons in every state, on a fixed grid, so making a card moves nothing. */}
          <button class="btn btn--primary" type="button" onClick={state === 'ready' ? share : make} disabled={state === 'preparing'}>
            {/* Every label is laid out in one cell and only the current one shows, so the button never changes width. */}
            <span class="story-share__swap">
              {[S.make, S.making, S.share].map((label) => (
                <span key={label} aria-hidden={label === shown ? undefined : 'true'} class={label === shown ? undefined : 'story-share__ghost'}>{label}</span>
              ))}
            </span>
            <span class="orb story-share__orb" aria-hidden="true">{state === 'ready' ? '↗' : '+'}</span>
          </button>
          <button class="btn btn--ghost" type="button" onClick={download} disabled={state !== 'ready'}><span>{S.save}</span><span class="orb" aria-hidden="true">↓</span></button>
          <button class="btn btn--ghost" type="button" onClick={copyLink}><span>{S.copyLink}</span><span class="orb" aria-hidden="true">⧉</span></button>
        </div>
        <p class="story-share__status" aria-live="polite">{status}</p>
      </div>
    </section>
  );
}
