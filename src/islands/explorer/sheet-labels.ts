import type { CatalogLocale as Locale } from '../../lib/i18n';

export const DETENT_LABELS = {
  en: { expand: 'Expand chart explanation', collapse: 'Collapse chart explanation' },
  es: { expand: 'Ampliar la explicación de la carta', collapse: 'Contraer la explicación de la carta' },
  pt: { expand: 'Expandir a explicação do mapa', collapse: 'Recolher a explicação do mapa' },
  fr: { expand: 'Développer l’explication du thème', collapse: 'Réduire l’explication du thème' },
  it: { expand: 'Espandi la spiegazione del tema', collapse: 'Riduci la spiegazione del tema' },
  ru: { expand: 'Развернуть объяснение карты', collapse: 'Свернуть объяснение карты' },
} as const satisfies Record<Locale, { expand: string; collapse: string }>;
