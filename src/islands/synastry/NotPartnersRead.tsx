/**
 * The comparison as two people who are not a couple read it: friends, family
 * or colleagues chosen on the form, and every comparison where either birth
 * date is under 18, since nothing for anyone under 18 is framed as romance
 * (AGENTS.md). It loads only when one of those applies, so the partner
 * reading and the page's first load carry none of it. The words are
 * get_compatibility's for friends, family or colleagues, through
 * src/lib/compat-not-partners.ts.
 */
import type { CatalogLocale as Locale } from '../../lib/i18n';
import {
  interactionLines,
  notPartnersQuestion,
  settledSun,
  type InteractionPerson,
  type NotPartners,
} from '../../lib/compat-not-partners';

export { notPartnersContactLine, type NotPartners } from '../../lib/compat-not-partners';

/** The sentence over a comparison where either birth date is under 18, in the page's own language. */
export const MINOR_READING_NOTE: Record<Locale, string> = {
  en: 'When either person is under 18, we read how you communicate and interact, never romance.',
  es: 'Cuando alguna de las dos personas tiene menos de 18 años, leemos cómo se comunican y se relacionan, nunca el romance.',
  pt: 'Quando uma das duas pessoas tem menos de 18 anos, lemos como vocês se comunicam e interagem, nunca o romance.',
  fr: 'Quand l’une des deux personnes a moins de 18 ans, nous lisons votre façon de communiquer et d’interagir, jamais la romance.',
  it: 'Quando una delle due persone ha meno di 18 anni, leggiamo come comunicate e interagite, mai il romanticismo.',
  ru: 'Если кому-то из двоих меньше 18 лет, мы читаем, как вы общаетесь и взаимодействуете, но не романтику.',
};

const TITLES: Record<NotPartners, string> = {
  friends: 'How you two get along',
  family: 'How you two get along',
  colleagues: 'How you two work together',
};

/**
 * The opening of the comparison for friends, family or colleagues: the note
 * for anyone under 18 in the page's language, then, in English, how the two
 * Suns get along and the question for the two to ask each other.
 */
export function InteractionRead({ locale, relationship, minor, a, b }: {
  locale: Locale;
  relationship: NotPartners;
  minor: boolean;
  a: InteractionPerson;
  b: InteractionPerson;
}) {
  const sunA = settledSun(a);
  const sunB = settledSun(b);
  const lines = interactionLines(relationship, sunA, sunB);
  return (
    <>
      {minor && <p class="notice" role="status" data-minor-reading>{MINOR_READING_NOTE[locale]}</p>}
      {locale === 'en' && (
        <div class="rcomm syn__aspect" data-interaction-read={relationship}>
          <h3 class="rcomm__title">{TITLES[relationship]}</h3>
          {lines?.map((line) => <p class="rcomm__intro syn__aspect-read" key={line}>{line}</p>)}
          <em class="kicker">A question to ask each other</em>
          <p class="rcomm__framing syn__aspect-read" data-interaction-question>{notPartnersQuestion(relationship, sunA, sunB)}</p>
        </div>
      )}
    </>
  );
}
