import type { CatalogLocale } from '../lib/i18n';

type ArrivalLines = Record<CatalogLocale, { why: string; next: string }>;

/**
 * Said when a link asks for a saved chart that this page cannot open: the chart
 * was removed, it is kept in another browser or account, or this browser's
 * charts stay locked. `why` has to be true for all of them, so it never says
 * that the chart is not on this device. `next` follows it above the form, and
 * is left out where the line stands below the fields.
 */
export const SAVED_CHART_UNAVAILABLE: ArrivalLines = {
  en: {
    why: 'We can’t open that saved chart here. It may have been removed, or saved in another browser or account.',
    next: 'To see it again, enter the birth details below.',
  },
  es: {
    why: 'No se pudo abrir aquí esa carta guardada. Puede que se haya eliminado o que esté guardada en otro navegador o en otra cuenta.',
    next: 'Para volver a verla, ingresa abajo los datos de nacimiento.',
  },
  pt: {
    why: 'Não foi possível abrir aqui esse mapa salvo. Ele pode ter sido removido ou salvo em outro navegador ou em outra conta.',
    next: 'Para vê-lo de novo, informe abaixo os dados de nascimento.',
  },
  fr: {
    why: 'Impossible d’ouvrir ici ce thème enregistré. Il a peut-être été supprimé, ou enregistré dans un autre navigateur ou sur un autre compte.',
    next: 'Pour le revoir, saisis ci-dessous les données de naissance.',
  },
  it: {
    why: 'Non è stato possibile aprire qui questo tema salvato. Potrebbe essere stato rimosso, oppure salvato in un altro browser o account.',
    next: 'Per rivederlo, inserisci qui sotto i dati di nascita.',
  },
  ru: {
    why: 'Не удалось открыть здесь эту сохранённую карту. Возможно, её удалили или сохранили в другом браузере или аккаунте.',
    next: 'Чтобы снова увидеть её, введите ниже данные рождения.',
  },
};

/**
 * Said when the check that opens the saved charts could not run, or has not
 * ended yet. The chart may be there and may still open by itself, so this never
 * says that it cannot. The address no longer holds the chart by now, so it does
 * not send anyone to the reload button either.
 */
export const SAVED_CHART_UNCHECKED: ArrivalLines = {
  en: {
    why: 'We haven’t been able to open that saved chart yet.',
    next: 'Open it again from your profile, or enter the birth details below.',
  },
  es: {
    why: 'Todavía no se ha podido abrir esa carta guardada.',
    next: 'Vuelve a abrirla desde tu perfil o ingresa abajo los datos de nacimiento.',
  },
  pt: {
    why: 'Ainda não foi possível abrir esse mapa salvo.',
    next: 'Abra-o de novo a partir do seu perfil ou informe abaixo os dados de nascimento.',
  },
  fr: {
    why: 'Impossible pour l’instant d’ouvrir ce thème enregistré.',
    next: 'Rouvre-le depuis ton profil, ou saisis ci-dessous les données de naissance.',
  },
  it: {
    why: 'Non è stato ancora possibile aprire questo tema salvato.',
    next: 'Aprilo di nuovo dal tuo profilo, oppure inserisci qui sotto i dati di nascita.',
  },
  ru: {
    why: 'Пока не удалось открыть эту сохранённую карту.',
    next: 'Откройте её ещё раз из своего профиля или введите ниже данные рождения.',
  },
};
