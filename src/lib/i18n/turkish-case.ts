/**
 * Turkish letter case (staged for ZOD-514; no Turkish page renders yet).
 *
 * Turkish has two letter i: dotted (i, İ) and dotless (ı, I). JavaScript's
 * default casing follows English and breaks both pairs, so any casing of
 * Turkish text goes through these helpers:
 *
 *   'terazi'.toUpperCase()                   -> 'TERAZI'     (wrong, loses the dot)
 *   'terazi'.toLocaleUpperCase('tr')         -> 'TERAZİ'
 *   'BALIK'.toLowerCase()                    -> 'balik'      (wrong, loses the dotless ı)
 *   'BALIK'.toLocaleLowerCase('tr')          -> 'balık'
 *   'İkizler'.toLowerCase()                  -> 'i̇kizler'    (an extra combining dot, U+0307)
 *   'İkizler'.toLocaleLowerCase('tr')        -> 'ikizler'
 *
 * Sorting uses the Turkish collation so ç, ğ, ı, ö, ş and ü land in Turkish
 * order, and `<html lang="tr">` (LOCALE_META.tr.htmlLang) keeps CSS
 * text-transform and hyphenation on Turkish rules.
 */

/** The language tag every Turkish casing and collation call passes. */
export const TURKISH_CASE_LOCALE = 'tr';

/** Upper-case Turkish text: i becomes İ and ı becomes I. */
export function upperTr(text: string): string {
  return text.toLocaleUpperCase(TURKISH_CASE_LOCALE);
}

/** Lower-case Turkish text: İ becomes i and I becomes ı. */
export function lowerTr(text: string): string {
  return text.toLocaleLowerCase(TURKISH_CASE_LOCALE);
}

/** Upper-case the first letter and leave the rest as written ("ışık" becomes "Işık", "izle" becomes "İzle"). */
export function capitalizeTr(text: string): string {
  const [first] = text;
  return first === undefined ? text : upperTr(first) + text.slice(first.length);
}

const collator = new Intl.Collator('tr-TR');

/** Order two Turkish strings: ı sorts before i, and ç, ğ, ö, ş, ü follow their base letters. */
export function compareTr(a: string, b: string): number {
  return collator.compare(a, b);
}

/** A sorted copy of the labels in Turkish order. */
export function sortTr<T extends string>(labels: readonly T[]): T[] {
  return [...labels].sort(compareTr);
}
