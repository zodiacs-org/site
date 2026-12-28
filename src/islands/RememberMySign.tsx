/**
 * "Make Leo my sign": remembers the visitor's Sun sign on this device only
 * (src/lib/my-sign.ts). The homepage then highlights that sign and Guide uses
 * its name. The server renders an empty line of fixed height, so nothing
 * moves when the words appear, and the words are not part of the page's
 * published text (sitemap dates, the dated-edition checks).
 */
import { useEffect, useState } from 'preact/hooks';
import { MY_SIGN_EVENT, MY_SIGN_KEY, forgetSiteSign, isSignSlug, readSiteSign, rememberMySign } from '../lib/my-sign';

export default function RememberMySign({ sign, name }: { sign: string; name: string }) {
  const [ready, setReady] = useState(false);
  const [mine, setMine] = useState(false);

  useEffect(() => {
    const sync = () => setMine(readSiteSign() === sign);
    try {
      localStorage.getItem(MY_SIGN_KEY);
    } catch {
      return; // Storage blocked: the line stays empty.
    }
    sync();
    setReady(true);
    const events = [MY_SIGN_EVENT, 'zodiacs:profile-access', 'pageshow', 'storage'];
    for (const event of events) window.addEventListener(event, sync);
    return () => { for (const event of events) window.removeEventListener(event, sync); };
  }, [sign]);

  function change() {
    if (!isSignSlug(sign)) return;
    if (mine) forgetSiteSign(sign);
    else rememberMySign(sign);
    setMine(readSiteSign() === sign);
  }

  return (
    // Sized inline as well as in my-sign.css, so the line holds its height from the first paint, whatever order
    // the stylesheets arrive in.
    <p class="mysign" style={{ display: 'flex', alignItems: 'center', minHeight: '44px', margin: '0 0 8px' }}>
      {ready && (
        <span>
          {mine && `${name} is your sign. `}
          <button type="button" onClick={change}>{mine ? 'Forget' : `Make ${name} my sign`}</button>
        </span>
      )}
    </p>
  );
}
