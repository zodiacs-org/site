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
 */
import { CONTACT_CONFIDENCE_FAQ } from '../reading-confidence-note';
import { ALMANAC_PATH, FREE_MONTH } from './edition';
import { ALMANAC_WORDS as W } from './copy';
// Build time only: the page and the assistant's site guide run this, never the browser.
import { CHECKOUT_WORDS as C } from './copy-checkout';

export interface AlmanacPageLink {
  href: string;
  label: string;
  quiet: boolean;
}

export interface AlmanacPage {
  description: string;
  heroLede: string;
  /** The hero's links: down to the chart, and with checkout on, to the offer. */
  links: AlmanacPageLink[];
  chaptersLede: string;
  /** Each chapter's tag, by month index, or null for none. */
  chapterTags: (string | null)[];
  faq: { q: string; a: string }[];
  jsonLd: Record<string, unknown>[];
}

export function almanacPage(checkout: boolean): AlmanacPage {
  const description = checkout ? C.pageDescription : W.pageDescription;
  const faq = [...(checkout ? C.faq : W.faq), CONTACT_CONFIDENCE_FAQ];
  const application = {
    '@type': 'WebApplication',
    name: W.heroTitle,
    url: `https://zodiacs.org${ALMANAC_PATH}`,
    description,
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
    links: checkout
      ? [{ href: '#almanac', label: C.offerFree, quiet: false }, { href: '#unlock', label: C.offerFull, quiet: true }]
      : [{ href: '#almanac', label: W.heroLink, quiet: false }],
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
  return checkout ? C.yearScoreSection : W.yearScoreSection;
}
