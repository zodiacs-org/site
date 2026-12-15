import { useEffect, useState } from 'preact/hooks';
import type { OccasionCard } from '../lib/occasions/card';

type Preview = { card: OccasionCard; url: string; alt: string };

export default function OccasionKeepsake({ card }: { card: OccasionCard }) {
  const [preview, setPreview] = useState<Preview | null>(null);
  useEffect(() => {
    let stopped = false;
    let url = '';
    import('./occasion-image').then(m => m.makeKeepsake(card)).then(({ blob, alt }) => {
      if (stopped) return;
      url = URL.createObjectURL(blob);
      setPreview({ card, url, alt });
    }).catch(() => {
      if (!stopped) setPreview({ card, url: '', alt: '' });
    });
    return () => {
      stopped = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [card]);
  const image = preview?.card === card ? preview : null;
  return (
    <section class="occasion-picture" aria-label="Save a picture">
      <header>
        <h2>The sky on your day</h2>
        <button class="btn" type="button" onClick={() => document.getElementById('oc-kind')?.focus()}>Edit</button>
      </header>
      {!image ? <p class="occasion-picture__loading" role="status">Preparing your image…</p>
        : image.url ? <>
          <img width="1400" height="2000" src={image.url} alt={image.alt} />
          <a class="btn btn--primary" href={image.url} download="zodiacs-sky.png">Save image</a>
          <p class="field__help">Made on this device. The image includes the date and leaves out names and place.</p>
        </> : <p role="status">The image couldn’t load. You can still print the card below.</p>}
    </section>
  );
}
