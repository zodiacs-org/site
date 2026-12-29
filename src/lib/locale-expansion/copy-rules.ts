/**
 * Shared copy rules for every string the locale expansion prints, in the
 * manner of the seasons and year-sky locale tests: no dashes, no "undefined",
 * no leftover English, and clear of advice the site never gives (investing,
 * betting, guarantees, health predictions) and of market or crypto words.
 * Money as a life area ("el dinero compartido") is allowed: the existing
 * daily readings name it the same way.
 */
import type { ExpansionLocale } from './horoscope/types';

/**
 * Locales these rules can check. German (R0, ZOD-510) is checked before it
 * has any expansion family, so it widens this type only, never
 * ExpansionLocale, which the R1 horoscope renderers are keyed on.
 */
export type CopyRuleLocale = ExpansionLocale | 'de';

export const DASHES = /[\u2012-\u2015]/u;

export const BANNED: Record<CopyRuleLocale, RegExp> = {
  es: /\b(invers\w*|apuesta\w*|lotería|garantí\w*|cripto\w*|tokens?|mercad\w*|bolsa de valores|diagnóstic\w*|enfermedad\w*|curar\w*)\b/iu,
  pt: /\b(investim\w*|investir|aposta\w*|loteria|garanti\w*|cripto\w*|tokens?|mercad\w*|bolsa de valores|diagnóstic\w*|doença\w*|curar\w*)\b/iu,
  fr: /\b(investiss\w*|investir|pari|paris sportifs|loterie|garanti\w*|crypto\w*|tokens?|jetons?|marchés?|bourse|diagnostic\w*|maladie\w*|guérir)\b/iu,
  it: /\b(investim\w*|investire|scommess\w*|lotteria|garanzi\w*|garantit\w*|cripto\w*|tokens?|gettoni?|mercat\w*|borsa valori|diagnos\w*|malatti\w*|guarire)\b/iu,
  ru: /(инвест\p{L}*|ставк\p{L}*|лотере\p{L}*|гарант\p{L}*|крипто\p{L}*|токен\p{L}*|рын\p{L}*|бирж\p{L}*|диагноз\p{L}*|болезн\p{L}*)/iu,
  // From docs/i18n/staging/de/glossary.json (bannedTerms.copyRules), with its
  // test vectors in copy-rules.test.ts. JavaScript's \b treats ä, ö, ü and ß
  // as non-word characters, so the German patterns use \p{L} lookarounds.
  de: /(?<![\p{L}\p{N}_])(?:\p{L}*invest\p{L}*|(?:geld|kapital|finanz)anlage\p{L}*|anlage(?:berat|tipp|empfehl|strateg)\p{L}*|finanz(?:berat|tipp)\p{L}*|rendite\p{L}*|\p{L}*aktie(?:n\p{L}*)?|\p{L}*(?<!geld)börs\p{L}*|wette|wetten|wettet|wettest|gewettet|wett(?:büro|quote|schein|anbieter|tipp|einsatz|gewinn)\p{L}*|\p{L}*(?:sport|fußball|pferde|online|live)wett\p{L}*|buchmacher\p{L}*|\p{L}*glücksspiel\p{L}*|lott(?:o|erie)\p{L}*|tippschein\p{L}*|rubbellos\p{L}*|\p{L}*[ck]asino\p{L}*|jackpot\p{L}*|garant\p{L}*|gewährleist\p{L}*|krypto(?!gra(?:f|ph))\p{L}*|\p{L}*blockchain\p{L}*|\p{L}*token\p{L}*|markt\p{L}*|märkte\p{L}*|\p{L}+(?:markt|märkte)\p{L}*|diagnos\p{L}*|\p{L}*krankheit\p{L}*|\p{L}*erkrank\p{L}*|heil(?:en|st|t|te|test|ten|tet)|geheilt\p{L}*|\p{L}*heil(?:ung|mittel|kraft|versprechen|wirkung|praktiker)\p{L}*|therap(?:ie|ien|eut)\p{L}*)(?![\p{L}\p{N}_])/iu,
};

/** Common English words that should never survive in localized prose. */
export const ENGLISH_LEFTOVER = /(?:^|[\s(])(?:the|and|your|with|this|that|horoscope|week|month|today|tomorrow)(?=[\s,.;:)!?]|$)/u;
/** "horoscope" is also the French word. */
const ENGLISH_LEFTOVER_FR = /(?:^|[\s(])(?:the|and|your|with|this|that|week|month|today|tomorrow)(?=[\s,.;:)!?]|$)/u;
/**
 * German capitalizes nouns, so the check is case-insensitive, and it adds the
 * astrology words most likely to survive a translation (glossary.json,
 * bannedTerms.englishLeftover).
 */
export const ENGLISH_LEFTOVER_DE = /(?:^|[\s(„])(?:the|and|your|with|this|that|horoscope|week|month|today|tomorrow|chart|charts|reading|readings|rising|retrograde|return|weekly|monthly|daily|sign|signs)(?=[\s,.;:)!?“]|$)/iu;

export function copyProblems(locale: CopyRuleLocale, text: string): string[] {
  const problems: string[] = [];
  if (DASHES.test(text)) problems.push('dash');
  if (/undefined|NaN|\[object Object\]|\$\{/u.test(text)) problems.push('template leak');
  if (BANNED[locale].test(text)) problems.push(`banned word: ${text.match(BANNED[locale])?.[0]}`);
  const leftover = locale === 'fr' ? ENGLISH_LEFTOVER_FR : locale === 'de' ? ENGLISH_LEFTOVER_DE : ENGLISH_LEFTOVER;
  if (leftover.test(text)) problems.push(`English leftover: ${text.match(leftover)?.[0].trim()}`);
  if (/\s{2,}|\s[,.;:]/u.test(text.replace(/ | /gu, ' ').replace(/ [;:?!]/gu, ''))) problems.push('spacing');
  return problems;
}
