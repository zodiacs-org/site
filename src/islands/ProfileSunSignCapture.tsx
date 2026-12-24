import { useEffect } from 'preact/hooks';
import { loadProfileSunSign, setProfileSunSign } from '../lib/profile/store';
import { SIGNS, type Sign } from '../lib/signs';

export function profileSunSignFromSearch(search: string): Sign | null {
  const slug = new URLSearchParams(search).get('sun');
  return SIGNS.find((sign) => sign.slug === slug) ?? null;
}

export function profileSunSignFromStored(slug: string | null): Sign | null {
  return SIGNS.find((sign) => sign.slug === slug) ?? null;
}

/**
 * Takes the sign a guide's "Save it to your profile" link carries
 * (/profile/?sun=<sign>), stores it as the profile's Sun sign (the key
 * Today's picker uses), and takes it out of the address. It draws nothing:
 * the page's head (ProfileIdentity) shows the remembered sign, and reads the
 * link's sign itself until this has stored it, so neither waits on the other.
 */
export default function ProfileSunSignCapture() {
  useEffect(() => {
    let requested = profileSunSignFromSearch(window.location.search);

    const sync = (): void => {
      if (!requested) return;
      if (loadProfileSunSign() !== requested.slug && !setProfileSunSign(requested.slug)) return;
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`);
      requested = null;
    };

    sync();
    window.addEventListener('zodiacs:profile-access', sync);
    window.addEventListener('zodiacs:profile', sync);
    return () => {
      window.removeEventListener('zodiacs:profile-access', sync);
      window.removeEventListener('zodiacs:profile', sync);
    };
  }, []);

  return null;
}
