/**
 * The site's human astrologer: one real person who writes and signs a short weekly letter.
 *
 * There is nobody here yet, so ASTROLOGER is null and no page shows a letter or a name. Add a
 * person only after they have agreed in writing to be named, and only with facts they can show.
 * Never a pen name, a composite, or a letter drafted by a model: the byline is worth something
 * only because it is true (src/lib/editorial.ts says the same of the site's own byline). The same
 * change must name them on /about/, which today says that no human staff writes here.
 */
export interface Astrologer {
  name: string;
  /** One checkable line, for example "Practicing astrologer since 2009, NCGR-PAA Level IV". */
  credential: string;
  /** Their own page, where a reader can see who they are. */
  url: string;
  /** YYYY-MM-DD: the day they agreed to be named here. */
  agreedOn: string;
}

export interface AstrologerLetter {
  /** The Monday the letter is for, YYYY-MM-DD. It shows through that Sunday (UTC). */
  weekOf: string;
  title: string;
  paragraphs: readonly string[];
}

export const ASTROLOGER: Astrologer | null = null;
export const ASTROLOGER_LETTERS: readonly AstrologerLetter[] = [];

const WEEK_MS = 7 * 86_400_000;
const midnight = (date: string) => Date.parse(`${date}T00:00:00.000Z`);

/** What is wrong with the person or the letters, in words. Empty when they can be shown. */
export function astrologerProblems(person: Astrologer | null, letters: readonly AstrologerLetter[]): string[] {
  if (!person) return letters.length ? ['a letter needs a real astrologer to sign it'] : [];
  const problems: string[] = [];
  if (person.name.trim().split(/\s+/u).length < 2) problems.push('the astrologer needs a full name');
  if (!person.credential.trim()) problems.push('the astrologer needs a credential a reader can check');
  if (!/^https:\/\//u.test(person.url)) problems.push('the astrologer needs an https page of their own');
  if (Number.isNaN(midnight(person.agreedOn))) problems.push('the astrologer needs the date they agreed to be named');
  const weeks = new Set<string>();
  for (const { weekOf, title, paragraphs } of letters) {
    if (Number.isNaN(midnight(weekOf)) || new Date(midnight(weekOf)).getUTCDay() !== 1) problems.push(`${weekOf} is not a Monday`);
    if (weekOf < person.agreedOn && midnight(weekOf) + WEEK_MS <= midnight(person.agreedOn)) problems.push(`${weekOf} is before they agreed to be named`);
    if (weeks.has(weekOf)) problems.push(`${weekOf} has two letters`);
    weeks.add(weekOf);
    if (!title.trim() || !paragraphs.length || paragraphs.some((text) => !text.trim())) problems.push(`${weekOf} is not finished`);
    if (/[\u2013\u2014]/u.test([title, ...paragraphs].join(' '))) problems.push(`${weekOf} has an em or en dash`);
  }
  return problems;
}

/** The signed letter for an edition's week, or null: no person, no letter, or something wrong with either. */
export function letterFor(
  date: string,
  person: Astrologer | null = ASTROLOGER,
  letters: readonly AstrologerLetter[] = ASTROLOGER_LETTERS,
): { person: Astrologer; letter: AstrologerLetter } | null {
  if (!person || astrologerProblems(person, letters).length) return null;
  const at = midnight(date);
  const letter = letters.find(({ weekOf }) => at >= midnight(weekOf) && at < midnight(weekOf) + WEEK_MS);
  return letter ? { person, letter } : null;
}
