/**
 * The phone tab bar's destinations (ZOD-425), worked out on the server for one
 * page: where each tab leads in the page's language, the word it shows, and
 * whether it names this page or the section the visitor is in.
 *
 * SiteNav.astro renders them. The English-only courtesy is the nav's own
 * (src/lib/i18n/english-only.ts): a tab whose destination has no route in
 * this language carries hreflang="en" and an accessible name that starts with
 * the visible word and adds the cue, so the name still matches the screen.
 */
import { SIGNS } from './signs';
import {
  availableLocalesForPath,
  englishOnlyCue,
  isSectionLocale,
  localizePath,
  t,
  type PageLocale,
} from './i18n';

export type MobileDockKey = 'today' | 'chart' | 'signs' | 'profile';

export interface MobileDockTab {
  key: MobileDockKey;
  /** The canonical (English) route the tab stands for. */
  route: string;
  /** Where the tab leads from this page's language. */
  href: string;
  /** The word under the icon. */
  label: string;
  /** 'page' on the page the tab opens, 'true' elsewhere in its section. */
  current: 'page' | 'true' | undefined;
  /** Set only when the destination is English-only. */
  hreflang: 'en' | undefined;
  /** Set only when the destination is English-only: the label, then the cue. */
  ariaLabel: string | undefined;
}

// The profile tab uses the word phone apps use there in each language: "Me" in
// English, 我的 in Chinese, and the word for profile in the others.
export const MOBILE_DOCK_COPY: Record<PageLocale, { nav: string; home: string; chart: string; profile: string }> = {
  en: { nav: 'Quick navigation', home: 'Home', chart: 'Chart', profile: 'Me' },
  es: { nav: 'Navegación rápida', home: 'Inicio', chart: 'Carta', profile: 'Perfil' },
  pt: { nav: 'Navegação rápida', home: 'Início', chart: 'Mapa', profile: 'Perfil' },
  fr: { nav: 'Navigation rapide', home: 'Accueil', chart: 'Thème', profile: 'Profil' },
  it: { nav: 'Navigazione rapida', home: 'Home', chart: 'Tema', profile: 'Profilo' },
  ru: { nav: 'Быстрая навигация', home: 'Главная', chart: 'Карта', profile: 'Профиль' },
  'zh-hans': { nav: '快捷导航', home: '首页', chart: '星盘', profile: '我的' },
  'zh-hant': { nav: '快捷導覽', home: '首頁', chart: '星盤', profile: '我的' },
};

/** The tabs for a page in `locale` at `path` (Astro.url.pathname). */
export function mobileDockTabs(locale: PageLocale, path: string): MobileDockTab[] {
  const copy = MOBILE_DOCK_COPY[locale];
  const cue = englishOnlyCue(locale);
  const join = isSectionLocale(locale) ? '。' : '. ';
  const hasDailyReading = availableLocalesForPath('/today/')?.includes(locale) ?? false;
  const today = t(locale, 'today').replace(/^./u, (letter) => letter.toLocaleUpperCase(locale));
  const signGuides = SIGNS.map((sign) => localizePath(locale, `/${sign.slug}/`));

  const tab = (
    key: MobileDockKey,
    route: string,
    label: string,
    inSection: (href: string) => boolean,
  ): MobileDockTab => {
    const href = localizePath(locale, route);
    const englishOnly = Boolean(cue) && href === route;
    return {
      key,
      route,
      href,
      label,
      current: path === href ? 'page' : inSection(href) ? 'true' : undefined,
      hreflang: englishOnly ? 'en' : undefined,
      ariaLabel: englishOnly ? `${label}${join}${cue?.aria}` : undefined,
    };
  };

  return [
    // Without a daily reading in this language the first door is Home, matched exactly.
    hasDailyReading
      ? tab('today', '/today/', today, (href) => path.startsWith(href))
      : tab('today', '/', copy.home, () => false),
    tab('chart', '/birth-chart/', copy.chart, (href) => path.startsWith(href)),
    // The English tab names the reading. Localized Signs tabs also cover sign guides.
    tab('signs', '/horoscopes/', locale === 'en' ? 'Horoscopes' : t(locale, 'navSigns'), (href) => path.startsWith(href) || (locale !== 'en' && signGuides.includes(path))),
    ...(locale === 'en' ? [] : [tab('profile', '/profile/', copy.profile, (href) => path.startsWith(href))]),
  ];
}
