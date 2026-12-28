/**
 * What the almanac's pages print that turns on the checkout switch
 * (PUBLIC_YEARBOOK_CHECKOUT_ENABLED=1), worked out from the switch alone so
 * the pages, the assistant's site guide and the tests read the same words for
 * either build.
 *
 * Off, as every build is until the owner switches it on, /2027-yearbook/ is
 * the January edition, complete on its own: no price, no payment, no offer
 * in its structured data and nothing framed as locked, in what a visitor or a
 * search engine reads (docs/positioning/site.md). On, it offers the full year.
 *
 * The switch is read for the English page alone. The checkout's words exist
 * in English only (./copy-checkout.ts), so every other language's page is the
 * January edition in either build: almanacPage(checkout, locale) leaves the
 * switch out for them, and no price, offer or locked month can reach a
 * translated page, its structured data or its calendar file.
 */
import { CONTACT_CONFIDENCE_FAQ } from '../reading-confidence-note';
import { ALMANAC_OFFER_LOCALES, ALMANAC_LANGUAGE_TAGS, almanacUrl, FREE_MONTH, type AlmanacLocale } from './edition';
import { almanacWords, ALMANAC_WORDS } from './copy';
// Build time only: the page and the assistant's site guide run this, never the browser.
import { CHECKOUT_WORDS as C } from './copy-checkout';

export interface AlmanacPageCta {
  href: string;
  label: string;
}

export interface AlmanacPage {
  description: string;
  heroLede: string;
  /**
   * The hero's one button, down to the chart chooser, which the island opens
   * on the same click. No price in either build: with checkout on, the offer
   * follows the reader's January.
   */
  cta: AlmanacPageCta;
  chaptersLede: string;
  /** Each chapter's tag, by month index, or null for none. */
  chapterTags: (string | null)[];
  faq: { q: string; a: string }[];
  jsonLd: Record<string, unknown>[];
}

/** Whether a page offers the full year: only in a language the checkout speaks (English), and only in a build with the switch on. */
export function almanacCheckout(checkout: boolean, locale: AlmanacLocale = 'en'): boolean {
  return checkout && ALMANAC_OFFER_LOCALES.includes(locale);
}

export function almanacPage(switchOn: boolean, locale: AlmanacLocale = 'en'): AlmanacPage {
  const checkout = almanacCheckout(switchOn, locale);
  const W = almanacWords(locale);
  const description = checkout ? C.pageDescription : W.pageDescription;
  // English keeps the site's own question about the label; every other language asks it in its own words.
  const confidenceFaq = locale === 'en' ? CONTACT_CONFIDENCE_FAQ : { q: W.confidenceQuestion, a: W.confidenceNote };
  const faq = [...(checkout ? C.faq : W.faq), confidenceFaq];
  const application = {
    '@type': 'WebApplication',
    name: W.heroTitle,
    url: almanacUrl(locale),
    description,
    ...(locale === 'en' ? {} : { inLanguage: ALMANAC_LANGUAGE_TAGS[locale] }),
    applicationCategory: 'LifestyleApplication',
    operatingSystem: 'Web',
    ...(checkout
      ? {
        offers: [
          { '@type': 'Offer', name: 'January 2027', price: '0', priceCurrency: 'USD' },
          { '@type': 'Offer', name: 'The full 2027 almanac', price: '12.00', priceCurrency: 'USD' },
        ],
      }
      : { isAccessibleForFree: true }),
  };
  return {
    description,
    heroLede: checkout ? C.heroLede : W.heroLede,
    cta: { href: '#almanac', label: checkout ? C.heroCta : W.heroCta },
    chaptersLede: checkout ? C.chaptersLede : W.chaptersLede,
    chapterTags: Array.from({ length: 12 }, (_, month) => {
      if (month === FREE_MONTH) return checkout ? C.chapterFree : W.chapterOpen;
      return checkout ? C.chapterLocked : null;
    }),
    faq,
    jsonLd: [
      application,
      { '@type': 'FAQPage', mainEntity: faq.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    ],
  };
}

/** The short section on /year-score/ that links to the almanac: "The 2027 almanac" and then its text. */
export function almanacYearScoreSection(checkout: boolean): { title: string; text: string } {
  return checkout ? C.yearScoreSection : ALMANAC_WORDS.yearScoreSection;
}
