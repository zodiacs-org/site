import type { CatalogLocale } from '../lib/i18n';

/**
 * Said above the form when a link asks for a saved chart that this page cannot
 * open: the chart was removed, it is kept in another browser or account, or
 * this browser's charts stay locked. The line has to be true for all of them,
 * so it never says that the chart is not on this device.
 */
export const SAVED_CHART_UNAVAILABLE: Record<CatalogLocale, string> = {
  en: 'We can’t open that saved chart here. It may have been removed, or saved in another browser or account. To see it again, enter the birth details below.',
  es: 'No podemos abrir esa carta guardada aquí. Puede que se haya eliminado o que esté guardada en otro navegador o en otra cuenta. Para volver a verla, ingresa los datos de nacimiento abajo.',
  pt: 'Não foi possível abrir esse mapa salvo aqui. Ele pode ter sido removido ou salvo em outro navegador ou em outra conta. Para vê-lo de novo, informe os dados de nascimento abaixo.',
  fr: 'Impossible d’ouvrir ce thème enregistré ici. Il a peut-être été supprimé, ou enregistré dans un autre navigateur ou un autre compte. Pour le revoir, saisis les données de naissance ci-dessous.',
  it: 'Non è stato possibile aprire qui questo tema salvato. Potrebbe essere stato rimosso, oppure salvato in un altro browser o account. Per rivederlo, inserisci i dati di nascita qui sotto.',
  ru: 'Не удалось открыть эту сохранённую карту здесь. Возможно, её удалили или сохранили в другом браузере или аккаунте. Чтобы снова увидеть её, введите данные рождения ниже.',
};
