/**
 * Links between translated Learn pages (the four hubs and their articles).
 *
 * Learn articles are translated in batches (src/data/learn-translations.json),
 * so a link whose page is not translated in this language yet goes to the
 * English page with hreflang="en" and the English-only tag
 * (src/lib/i18n/english-only.ts), never to the "not translated yet" page.
 * localizePath answers from the same list, so a translated page is linked the
 * moment its batch is listed. Server only, like localizePath's Learn answer.
 */
import { englishOnlyCue, localizePath } from './i18n';
import type { LearnTranslationLocale } from './learn-translations';

export interface LearnLink {
  href: string;
  /** hreflang, title and aria-label for an English-only page; empty otherwise. */
  attrs: Record<string, string>;
  /** True when the page is English only in this language for now. */
  english: boolean;
}

export function learnLink(locale: LearnTranslationLocale, path: string, label: string): LearnLink {
  const href = localizePath(locale, path);
  const cue = englishOnlyCue(locale);
  return href.startsWith(`/${locale}/`) || !cue
    ? { href, attrs: {}, english: false }
    : { href, attrs: { hreflang: 'en', title: cue.aria, 'aria-label': `${label}. ${cue.aria}` }, english: true };
}
