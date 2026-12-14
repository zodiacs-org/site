/**
 * Turkish banned-term patterns, the one copy the copy rules
 * (src/lib/locale-expansion/copy-rules.ts) and the consumer boundary scanner
 * (scripts/consumer-boundary-lib.mjs) both read. Staged for the Turkish locale
 * (ZOD-514); they come from docs/i18n/staging/tr/glossary.json, "bannedTerms",
 * and scripts/new-locale/turkish-rules.test.ts holds each pattern to that file
 * and to its must-match and must-not-match vectors.
 *
 * Why they are written the way they are:
 * - JavaScript's \b treats ç, ğ, ı, İ, ö, ş and ü as non-word characters, so
 *   every boundary is a \p{L} lookaround instead.
 * - Under the i and u flags, "I" does not fold to "ı" and "İ" does not fold to
 *   "i" (/yatırım/iu fails on YATIRIM and /piyasa/iu on PİYASA). Turkish letters
 *   that differ only by that dot are therefore spelled [ıI] and [iİ].
 * They are regular expression literals on purpose: the boundary scanner reads
 * string literals, not patterns, so the words these rules refuse are not
 * themselves flagged as copy.
 */

/** Words a Turkish reading, horoscope or lunation must never print. */
export const TURKISH_COPY_BANNED = /(?<![\p{L}\p{N}_])(?:yat[ıI]r[ıI]m\p{L}*|f[iİ]nans(?:al\s+(?:tavs[iİ]ye|dan[ıI]şman)|dan[ıI]şman)\p{L}*|portföy\p{L}*|temettü\p{L}*|h[iİ]sse(?:s[iİ]\p{L}*|ler\p{L}*|dar\p{L}*|\s+sened\p{L}*)?|borsa\p{L}*|p[iİ]yasa\p{L}*|speküla\p{L}*|bah[iİ]s\p{L}*|[iİ]ddaa\p{L}*|kumar\p{L}*|gaz[iİ]no\p{L}*|cas[iİ]no\p{L}*|p[iİ]yango\p{L}*|loto\p{L}*|şans\s+oyun\p{L}*|kaz[ıI]\s+kazan|jackpot\p{L}*|garant[iİ]\p{L}*|kr[iİ]pto(?!graf|loj)\p{L}*|blok\s?z[iİ]nc[iİ]r\p{L}*|blockcha[iİ]n\p{L}*|token\p{L}*|jeton\p{L}*|co[iİ]n\p{L}*|altco[iİ]n\p{L}*|memeco[iİ]n\p{L}*|teşh[iİ]s\p{L}*|t[ıI]bb[iİ]\s+(?:tan[ıI]|tedav[iİ])\p{L}*|tan[ıI]\s+koy\p{L}*|hastal[ıI][kğ]\p{L}*|kanser\p{L}*|tedav[iİ]\p{L}*|terap[iİ]\p{L}*|ps[iİ]k[iİ]yatr\p{L}*|[iİ]laç\p{L}*|reçete\p{L}*)(?![\p{L}\p{N}_])/iu;

/** Common English words that must not survive in Turkish prose. */
export const TURKISH_ENGLISH_LEFTOVER = /(?:^|[\s("])(?:the|and|your|w[iİ]th|th[iİ]s|that|horoscopes?|week|month|today|tomorrow|charts?|read[iİ]ngs?|r[iİ]s[iİ]ng|retrograde|return|weekly|monthly|da[iİ]ly|s[iİ]gns?|cusp|synastry)(?=[\s,.;:)!?"]|$)/iu;

/** Turkish token, wallet, market or crypto vocabulary. */
export const TURKISH_TOKEN_MARKET = /(?<![\p{L}\p{N}_])(?:token\p{L}*|jeton\p{L}*|cüzdan\p{L}*|wallet\p{L}*|p[iİ]yasa\p{L}*|kr[iİ]pto(?!graf|loj)\p{L}*)(?![\p{L}\p{N}_])/iu;

/** Turkish chain or exchange vocabulary. */
export const TURKISH_CHAIN_EXCHANGE = /(?<![\p{L}\p{N}_])(?:blok\s?z[iİ]nc[iİ]r\p{L}*|blockcha[iİ]n\p{L}*|z[iİ]nc[iİ]r\s+üstü|on-?cha[iİ]n|borsa\p{L}*)(?![\p{L}\p{N}_])/iu;

/** Turkish coin or digital asset vocabulary. */
export const TURKISH_COIN_ASSET = /(?<![\p{L}\p{N}_])(?:(?:resm[iİ]|d[iİ]j[iİ]tal|kr[iİ]pto)\s+(?:varl[ıI][kğ]\p{L}*|co[iİ]n\p{L}*|token\p{L}*|jeton\p{L}*|para\p{L}*)|(?:zod[iİ]ac|kay[ıI]t|reg[iİ]stry)\s+(?:co[iİ]n\p{L}*|token\p{L}*|jeton\p{L}*|varl[ıI][kğ]\p{L}*)|kr[iİ]ptovarl[ıI][kğ]\p{L}*)(?![\p{L}\p{N}_])/iu;

/** Turkish acquisition vocabulary. */
export const TURKISH_ACQUISITION = /(?<![\p{L}\p{N}_])(?:sat[ıI]n\s+al\p{L}*|al-?sat|al[ıI]m[\s-]+sat[ıI]m|t[iİ]caret\p{L}*|trade|trad[iİ]ng|takas\s+et\p{L}*)(?![\p{L}\p{N}_])[\s\S]{0,90}(?<![\p{L}\p{N}_])(?:token\p{L}*|co[iİ]n\p{L}*|jeton\p{L}*|varl[ıI][kğ]\p{L}*|reg[iİ]stry|resm[iİ]\s+kay[ıI]t\p{L}*|kay[ıI]t\s+belge\p{L}*|zod[iİ]acs?(?!\.org))(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])(?:token\p{L}*|co[iİ]n\p{L}*|jeton\p{L}*|varl[ıI][kğ]\p{L}*|reg[iİ]stry|resm[iİ]\s+kay[ıI]t\p{L}*|kay[ıI]t\s+belge\p{L}*|zod[iİ]acs?(?!\.org))(?![\p{L}\p{N}_])[\s\S]{0,90}(?<![\p{L}\p{N}_])(?:sat[ıI]n\s+al\p{L}*|al-?sat|al[ıI]m[\s-]+sat[ıI]m|t[iİ]caret\p{L}*|trade|trad[iİ]ng|takas\s+et\p{L}*)(?![\p{L}\p{N}_])/iu;

/** Turkish liquidity or price vocabulary. */
export const TURKISH_LIQUIDITY_PRICE = /(?<![\p{L}\p{N}_])(?:l[iİ]k[iİ]d[iİ]te\p{L}*|p[iİ]yasa\s+değer\p{L}*|[iİ]şlem\s+hacm\p{L}*|f[iİ]yat\s+hedef\p{L}*|(?:boğa|ay[ıI])\s+p[iİ]yasa\p{L}*|kald[ıI]raç\p{L}*|vadel[iİ]\s+[iİ]şlem\p{L}*)(?![\p{L}\p{N}_])/iu;

/**
 * The five Turkish rules the boundary scanner applies to Turkish sources, in
 * the glossary's order. Each pair is [rule name, pattern]. The names are what a
 * violation prints, so they stay plain and carry none of the words the rules
 * refuse (the scanner reads these string literals too).
 */
export const TURKISH_CONSUMER_RULES = Object.freeze([
  ['Turkish wing vocabulary (names and wallets)', TURKISH_TOKEN_MARKET],
  ['Turkish wing vocabulary (chains and venues)', TURKISH_CHAIN_EXCHANGE],
  ['Turkish wing vocabulary (assets)', TURKISH_COIN_ASSET],
  ['Turkish acquisition wording', TURKISH_ACQUISITION],
  ['Turkish liquidity and price wording', TURKISH_LIQUIDITY_PRICE],
]);
