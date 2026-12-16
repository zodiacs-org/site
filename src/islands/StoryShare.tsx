import { useEffect, useState } from 'preact/hooks';
import type { Story } from './story-image';

export default function StoryShare({ story }: { story: Story }) {
  // Prepare locally before the tap. Safari requires share() to run within
  // the user gesture. An old chart's file must never be offered for a new one.
  const key = JSON.stringify(story);
  const [ready, setReady] = useState<{ key: string; file: File } | null>(null);
  const [failed, setFailed] = useState(false);
  const [fallback, setFallback] = useState(false);
  useEffect(() => {
    const phone = window.matchMedia('(max-width: 719px)');
    let live = true;
    const prepare = async () => {
      if (!phone.matches) return;
      try {
        const { storyFile } = await import('./story-image');
        const file = await storyFile(JSON.parse(key));
        if (live) setReady({ key, file });
      } catch { if (live) setFailed(true); }
    };
    setFailed(false);
    setFallback(false);
    void prepare();
    phone.addEventListener('change', prepare);
    return () => { live = false; phone.removeEventListener('change', prepare); };
  }, [key]);
  const file = ready?.key === key ? ready.file : null;
  const canSend = file && !fallback && !!navigator.share && navigator.canShare?.({ files: [file] });
  const send = async () => {
    if (!file) return;
    if (canSend) {
      try { await navigator.share({ files: [file] }); }
      catch (error) { if ((error as Error).name !== 'AbortError') setFallback(true); }
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  if (failed) return <span role="status">Card unavailable. Reload to try again.</span>;
  return <button class="story-send" type="button" onClick={send} disabled={!file}>
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M5 10H3v11h18V10h-2" /><path d={canSend ? 'M12 15V2m-5 5 5-5 5 5' : 'M12 2v13m-5-5 5 5 5-5'} />
    </svg>{!file ? 'Preparing card' : canSend ? 'Share card' : 'Save image'}
  </button>;
}
