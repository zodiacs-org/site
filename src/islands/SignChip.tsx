/** Small sign pill used inside result tables and synastry readouts. */
import { signForLongitude } from '../lib/signs';
import { signName } from '../lib/sign-labels';
import { signIcon } from '../lib/sign-icon';
import { localizePath, normalizeLookupLocale, type LookupLocale as Locale } from '../lib/i18n';

export default function SignChip({ lon, locale: rawLocale = 'en' }: { lon: number; locale?: Locale }) {
  const locale = normalizeLookupLocale(rawLocale);
  const s = signForLongitude(lon);
  return (
    <a class="chip" href={localizePath(locale, `/${s.slug}/`)} style={`--sign:${s.hue}`}>
      <picture class="chip__icon">
        <img src={signIcon(48, s.slug)} width="18" height="18" alt="" loading="lazy" decoding="async" />
      </picture>
      {signName(s, locale)}
    </a>
  );
}
