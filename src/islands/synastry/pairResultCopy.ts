import type { CatalogLocale as Locale } from '../../lib/i18n';

/**
 * The saved-comparison words a compatibility result needs, in every language
 * the page is published in: the card that offers to keep the reading, its
 * saved state and its announcements. They load with the result
 * (RelationshipWheel re-exports them), so the form's first load carries none
 * of them; SynastryCalculator keeps the words its form shows (PAIR_COPY).
 */
const PAIR_RESULT_COPY_EN = {
  saveCue: 'Up next',
  savePairTitle: 'Keep this reading',
  savePair: 'Save this comparison',
  savePairBenefit: 'Keep this reading together so you can return without entering both charts again.',
  savedPairTitle: 'Comparison saved',
  openSavedPairs: 'Open Saved charts',
  reopenPairNote: 'Reopen this comparison anytime from Saved charts.',
  pairSaved: 'Comparison saved on this device.',
  pairExists: 'Already saved.',
  pairSaveFull: 'You can save up to {n} comparisons. Remove one first.',
} as const;

export const PAIR_RESULT_COPY = {
  en: PAIR_RESULT_COPY_EN,
  es: {
    saveCue: 'A continuación',
    savePairTitle: 'Conserva esta lectura',
    savePair: 'Guardar esta comparación',
    savePairBenefit: 'Guarda esta lectura para volver sin ingresar ambas cartas de nuevo.',
    savedPairTitle: 'Comparación guardada',
    openSavedPairs: 'Abrir Cartas guardadas',
    reopenPairNote: 'Vuelve a abrir esta comparación cuando quieras desde Cartas guardadas.',
    pairSaved: 'Comparación guardada en este dispositivo.',
    pairExists: 'Ya está guardada.',
    pairSaveFull: 'Puedes guardar hasta {n} comparaciones. Elimina una primero.',
  },
  pt: {
    saveCue: 'A seguir',
    savePairTitle: 'Guarde esta leitura',
    savePair: 'Salvar esta comparação',
    savePairBenefit: 'Guarde esta leitura para voltar sem inserir os dois mapas novamente.',
    savedPairTitle: 'Comparação salva',
    openSavedPairs: 'Abrir Mapas salvos',
    reopenPairNote: 'Abra esta comparação novamente quando quiser em Mapas salvos.',
    pairSaved: 'Comparação salva neste dispositivo.',
    pairExists: 'Já está salva.',
    pairSaveFull: 'Você pode salvar até {n} comparações. Remova uma primeiro.',
  },
  fr: {
    saveCue: 'À suivre',
    savePairTitle: 'Garde cette lecture',
    savePair: 'Enregistrer cette comparaison',
    savePairBenefit: 'Garde cette lecture pour y revenir sans saisir à nouveau les deux thèmes.',
    savedPairTitle: 'Comparaison enregistrée',
    openSavedPairs: 'Ouvrir Thèmes enregistrés',
    reopenPairNote: 'Rouvre cette comparaison à tout moment depuis Thèmes enregistrés.',
    pairSaved: 'Comparaison enregistrée sur cet appareil.',
    pairExists: 'Déjà enregistrée.',
    pairSaveFull: 'Tu peux enregistrer jusqu’à {n} comparaisons. Supprime-en une d’abord.',
  },
  it: {
    saveCue: 'Prossimo passo',
    savePairTitle: 'Conserva questa lettura',
    savePair: 'Salva questo confronto',
    savePairBenefit: 'Conserva questa lettura per tornare senza inserire di nuovo entrambi i temi.',
    savedPairTitle: 'Confronto salvato',
    openSavedPairs: 'Apri Temi salvati',
    reopenPairNote: 'Riapri questo confronto quando vuoi da Temi salvati.',
    pairSaved: 'Confronto salvato su questo dispositivo.',
    pairExists: 'Già salvato.',
    pairSaveFull: 'Puoi salvare fino a {n} confronti. Prima rimuovine uno.',
  },
  ru: {
    saveCue: 'Дальше',
    savePairTitle: 'Сохраните это чтение',
    savePair: 'Сохранить сравнение',
    savePairBenefit: 'Сохраните это чтение, чтобы вернуться без повторного ввода обеих карт.',
    savedPairTitle: 'Сравнение сохранено',
    openSavedPairs: 'Открыть сохранённые карты',
    reopenPairNote: 'Это сравнение можно открыть снова в разделе сохранённых карт.',
    pairSaved: 'Сравнение сохранено на этом устройстве.',
    pairExists: 'Уже сохранено.',
    pairSaveFull: 'Можно сохранить до {n} сравнений. Сначала удалите одно.',
  },
} as const satisfies Record<Locale, Record<keyof typeof PAIR_RESULT_COPY_EN, string>>;

export type PairResultCopyKey = keyof typeof PAIR_RESULT_COPY_EN;
