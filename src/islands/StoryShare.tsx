import { useEffect, useRef, useState } from 'preact/hooks';
import { portrait } from './portrait';
import type { Story, StoryStyle } from './story-image';

export function ShareIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path d="M5 10H3v11h18V10h-2M12 15V2m-5 5 5-5 5 5" />
    </svg>
  );
}

// Only build the 9:16 artwork when the reader requests a preview.
export default function StoryShare({ story }: { story: Story }) {
  const [open, setOpen] = useState(false);
  const title =
    'date' in story ? 'Share this reading' : story.signs.length === 3 ? 'Share my Big Three' : 'Share my signs';
  return (
    <>
      <button
        type="button"
        class="story-open"
        aria-label={title}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
      >
        <ShareIcon />
        {'date' in story ? 'Share' : title}
      </button>
      {open && (
        <SharePreview key={JSON.stringify(story)} story={story} title={title} close={() => setOpen(false)} />
      )}
    </>
  );
}

function SharePreview({ story, title, close }: { story: Story; title: string; close: () => void }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [style, setStyle] = useState<StoryStyle>('note');
  const [images, setImages] = useState<Partial<Record<StoryStyle, { file: File; url: string }>>>({});
  const urls = useRef<string[]>([]);
  const ready = images[style];
  const [failed, setFailed] = useState(false);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    sheet.current!.showModal();
    return () => urls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void import('./story-image')
      .then((m) => m.storyFile(story, style))
      .then((file) => {
        if (!live) return;
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        setImages((prior) => ({ ...prior, [style]: { file, url } }));
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
    };
  }, [style, ready]);
  const file = ready?.file;
  const canSend = file && !fallback && !!navigator.share && navigator.canShare?.({ files: [file] });
  const send = async () => {
    if (!file || !ready) return;
    if (canSend) {
      try {
        await navigator.share({ files: [file] });
      } catch (error) {
        if ((error as Error).name !== 'AbortError') setFallback(true);
      }
    } else {
      const link = document.createElement('a');
      link.href = ready.url;
      link.download = file.name;
      link.click();
    }
  };
  const description =
    'date' in story
      ? [
          story.date,
          story.line,
          ...story.placements.map((s) => s.name + ' ' + s.label),
          ...(story.approximate ? ['Approximate reading, reference time.'] : []),
        ].join(' ')
      : portrait(story.signs)
          .map((row) => row.label + '. ' + row.line)
          .join(' ');
  return (
    <dialog class="story-sheet" ref={sheet} aria-label={title} onClose={close}>
      <div class="story-sheet-head">
        <strong>{title}</strong>
        <button type="button" onClick={() => sheet.current?.close()}>
          Close
        </button>
      </div>
      <div class="story-print" aria-live="polite">
        {ready ? (
          <img src={ready.url} alt={description + ' Zodiacs.org'} width="1080" height="1920" />
        ) : (
          <p>{failed ? 'Couldn’t create the image. Close and try again.' : 'Preparing image…'}</p>
        )}
      </div>
      {'date' in story && (
        <div class="story-styles" role="group" aria-label="Card design">
          {(['note', 'moonrise'] as const).map((design) => (
            <button
              key={design}
              type="button"
              aria-pressed={style === design}
              onClick={() => {
                if (design === style) return;
                setFailed(false);
                setStyle(design);
              }}
            >
              {design === 'note' ? 'The Note' : 'Moonrise'}
            </button>
          ))}
        </div>
      )}
      <button type="button" class="story-send" disabled={!file} onClick={send}>
        {canSend ? 'Share image' : 'Save image'}
      </button>
    </dialog>
  );
}
