/**
 * Hero artwork for the twelve sign guides: one illustrated 3:2 panel per
 * sign in the Vespro fresco series, published at two widths
 * under public/assets/sign-art/. Alt text describes what each panel shows,
 * in every locale that renders a sign guide.
 */
import type { CatalogLocale } from './i18n/core.js';

export const SIGN_ART_WIDTHS = [720, 1200] as const;
export const SIGN_ART_SIZE = { width: 1200, height: 800 } as const;

/** The guide hero's rendered width: 72% of the window on wide screens, the full card on phones. */
export const SIGN_GUIDE_HERO_SIZES = '(min-width: 761px) 72vw, calc(100vw - 16px)';

/** The birthday hero's rendered width: 62% of the frame on wide screens, the full card on phones. */
export const BIRTHDAY_HERO_SIZES = '(min-width: 761px) 62vw, calc(100vw - 16px)';

export function signArtSrc(slug: string, width: (typeof SIGN_ART_WIDTHS)[number] = 1200): string {
  return `/assets/sign-art/${slug}-${width}.webp?v=vespro`;
}

export function signArtSrcset(slug: string): string {
  return SIGN_ART_WIDTHS.map((width) => `${signArtSrc(slug, width)} ${width}w`).join(', ');
}

/**
 * AVIF copies of the same panels (scripts/build-sign-art-avif.mjs), about 40%
 * lighter than the WebP. The 960 step fits a 1.75x phone, where the pair
 * hero draws each painting 495px wide and the WebP set jumps from 720 to
 * 1200. Offered only to screens at 1.5x and above; 1x screens keep the WebP
 * they have always rendered.
 */
export const SIGN_ART_AVIF_WIDTHS = [720, 960, 1200] as const;
export const SIGN_ART_AVIF_MEDIA = '(min-resolution: 1.5dppx)';

export function signArtAvifSrcset(slug: string): string {
  return SIGN_ART_AVIF_WIDTHS.map((width) => `/assets/sign-art/${slug}-${width}.avif?v=vespro ${width}w`).join(', ');
}

const SIGN_ART_ALT: Record<CatalogLocale, Record<string, string>> = {
  en: {
    aries: 'Ram with a pastel zodiac symbol against a fresco',
    taurus: 'Bull in profile with a pastel zodiac symbol against a fresco',
    gemini: 'Twins with a pastel zodiac symbol against a fresco',
    cancer: 'Crab with a pastel zodiac symbol against a fresco',
    leo: 'Reclining lion with a pastel zodiac symbol against a fresco',
    virgo: 'Maiden holding wheat with a pastel zodiac symbol against a fresco',
    libra: 'Balance scales with a pastel zodiac symbol against a fresco',
    scorpio: 'Scorpion with a pastel zodiac symbol against a fresco',
    sagittarius: 'Centaur drawing a bow with a pastel zodiac symbol against a fresco',
    capricorn: 'Sea goat with a pastel zodiac symbol against a fresco',
    aquarius: 'Water bearer pouring from a jug with a pastel zodiac symbol against a fresco',
    pisces: 'Two fish with a pastel zodiac symbol against a fresco',
  },
  es: {
    aries: 'Carnero con un símbolo zodiacal en tonos pastel sobre un fresco',
    taurus: 'Toro de perfil con un símbolo zodiacal en tonos pastel sobre un fresco',
    gemini: 'Gemelos con un símbolo zodiacal en tonos pastel sobre un fresco',
    cancer: 'Cangrejo con un símbolo zodiacal en tonos pastel sobre un fresco',
    leo: 'León recostado con un símbolo zodiacal en tonos pastel sobre un fresco',
    virgo: 'Joven con espigas con un símbolo zodiacal en tonos pastel sobre un fresco',
    libra: 'Balanza con un símbolo zodiacal en tonos pastel sobre un fresco',
    scorpio: 'Escorpión con un símbolo zodiacal en tonos pastel sobre un fresco',
    sagittarius: 'Centauro tensando el arco con un símbolo zodiacal en tonos pastel sobre un fresco',
    capricorn: 'Cabra marina con un símbolo zodiacal en tonos pastel sobre un fresco',
    aquarius: 'Aguador vertiendo agua de un cántaro con un símbolo zodiacal en tonos pastel sobre un fresco',
    pisces: 'Dos peces con un símbolo zodiacal en tonos pastel sobre un fresco',
  },
  pt: {
    aries: 'Carneiro com um símbolo do zodíaco em tom pastel sobre um afresco',
    taurus: 'Touro de perfil com um símbolo do zodíaco em tom pastel sobre um afresco',
    gemini: 'Gêmeos com um símbolo do zodíaco em tom pastel sobre um afresco',
    cancer: 'Caranguejo com um símbolo do zodíaco em tom pastel sobre um afresco',
    leo: 'Leão deitado com um símbolo do zodíaco em tom pastel sobre um afresco',
    virgo: 'Jovem com espigas com um símbolo do zodíaco em tom pastel sobre um afresco',
    libra: 'Balança com um símbolo do zodíaco em tom pastel sobre um afresco',
    scorpio: 'Escorpião com um símbolo do zodíaco em tom pastel sobre um afresco',
    sagittarius: 'Centauro com o arco esticado com um símbolo do zodíaco em tom pastel sobre um afresco',
    capricorn: 'Cabra marinha com um símbolo do zodíaco em tom pastel sobre um afresco',
    aquarius: 'Aguadeiro despejando água de um jarro com um símbolo do zodíaco em tom pastel sobre um afresco',
    pisces: 'Dois peixes com um símbolo do zodíaco em tom pastel sobre um afresco',
  },
  fr: {
    aries: 'Bélier avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    taurus: 'Taureau de profil avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    gemini: 'Jumeaux avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    cancer: 'Crabe avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    leo: 'Lion couché avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    virgo: 'Jeune femme aux épis de blé avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    libra: 'Balance avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    scorpio: 'Scorpion avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    sagittarius: 'Centaure bandant son arc avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    capricorn: 'Chèvre marine avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    aquarius: 'Porteur d’eau versant le contenu de sa cruche avec un symbole du zodiaque aux tons pastel sur fond de fresque',
    pisces: 'Deux poissons avec un symbole du zodiaque aux tons pastel sur fond de fresque',
  },
  it: {
    aries: 'Ariete con un simbolo zodiacale in tinta pastello su un affresco',
    taurus: 'Toro di profilo con un simbolo zodiacale in tinta pastello su un affresco',
    gemini: 'Gemelli con un simbolo zodiacale in tinta pastello su un affresco',
    cancer: 'Granchio con un simbolo zodiacale in tinta pastello su un affresco',
    leo: 'Leone sdraiato con un simbolo zodiacale in tinta pastello su un affresco',
    virgo: 'Fanciulla con spighe di grano con un simbolo zodiacale in tinta pastello su un affresco',
    libra: 'Bilancia con un simbolo zodiacale in tinta pastello su un affresco',
    scorpio: 'Scorpione con un simbolo zodiacale in tinta pastello su un affresco',
    sagittarius: 'Centauro che tende l’arco con un simbolo zodiacale in tinta pastello su un affresco',
    capricorn: 'Capra marina con un simbolo zodiacale in tinta pastello su un affresco',
    aquarius: 'Portatore d’acqua che versa da una brocca con un simbolo zodiacale in tinta pastello su un affresco',
    pisces: 'Due pesci con un simbolo zodiacale in tinta pastello su un affresco',
  },
  ru: {
    aries: 'Баран и символ знака зодиака в пастельных тонах на фоне фрески',
    taurus: 'Бык в профиль и символ знака зодиака в пастельных тонах на фоне фрески',
    gemini: 'Близнецы и символ знака зодиака в пастельных тонах на фоне фрески',
    cancer: 'Краб и символ знака зодиака в пастельных тонах на фоне фрески',
    leo: 'Лежащий лев и символ знака зодиака в пастельных тонах на фоне фрески',
    virgo: 'Дева с колосьями и символ знака зодиака в пастельных тонах на фоне фрески',
    libra: 'Весы и символ знака зодиака в пастельных тонах на фоне фрески',
    scorpio: 'Скорпион и символ знака зодиака в пастельных тонах на фоне фрески',
    sagittarius: 'Кентавр с натянутым луком и символ знака зодиака в пастельных тонах на фоне фрески',
    capricorn: 'Морской козёл и символ знака зодиака в пастельных тонах на фоне фрески',
    aquarius: 'Водолей с кувшином и символ знака зодиака в пастельных тонах на фоне фрески',
    pisces: 'Две рыбы и символ знака зодиака в пастельных тонах на фоне фрески',
  },
};

export function signArtAlt(slug: string, locale: CatalogLocale = 'en'): string {
  const alt = SIGN_ART_ALT[locale][slug] ?? SIGN_ART_ALT.en[slug];
  if (!alt) throw new Error(`No sign art for: ${slug}`);
  return alt;
}
