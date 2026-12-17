import { useEffect, useRef, useState } from 'preact/hooks';
import { portrait } from './portrait';
import type { Story } from './story-image';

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
    'date' in story
      ? 'Share this reading'
      : story.signs.length === 3
        ? 'Share my Big Three'
        : 'Share my signs';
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
  const [ready, setReady] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    let live = true;
    let url = '';
    const el = sheet.current!;
    el.showModal();
    void import('./story-image')
      .then((m) => m.storyFile(story))
      .then((file) => {
        if (!live) return;
        url = URL.createObjectURL(file);
        setReady({ file, url });
      })
      .catch(() => {
        if (live) setFailed(true);
      });
    return () => {
      live = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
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
      ? [story.date, story.aspect, story.title, story.line].join(' ')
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
      <button type="button" class="story-send" disabled={!file} onClick={send}>
        {canSend ? 'Share image' : 'Save image'}
      </button>
    </dialog>
  );
}
