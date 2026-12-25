/**
 * The translated 2027 almanacs' share cards (npm run data:og --
 * --only-yearbook-card, which draws the English one with them): each page's
 * headline and a line from its opening words, on the midnight sky of the
 * almanac's cover, beside the same globe and sign discs in every language.
 * `titleLines` is the headline broken where the card breaks it. The English
 * card's words are OG_EN.yearbook in seo.en.mjs.
 */
export const OG_YEARBOOK_LOCALES = {
  es: {
    path: '/es/2027-yearbook/',
    image: '/assets/og/yearbook/v3/2027-es.jpg',
    titleLines: ['Tu almanaque', 'de 2027'],
    line: 'Tus días para empezar, tus días para descansar y los momentos clave entre unos y otros.',
    alt: 'Tu almanaque de 2027: tus días para empezar, tus días para descansar y los momentos clave entre unos y otros, junto a un globo con el cielo del año rodeado por los doce signos del zodiaco.',
  },
  pt: {
    path: '/pt/2027-yearbook/',
    image: '/assets/og/yearbook/v3/2027-pt.jpg',
    titleLines: ['Seu almanaque', 'de 2027'],
    line: 'Seus dias para começar, seus dias para descansar e os pontos de virada entre uns e outros.',
    alt: 'Seu almanaque de 2027: seus dias para começar, seus dias para descansar e os pontos de virada entre uns e outros, ao lado de um globo com o céu do ano cercado pelos doze signos do zodíaco.',
  },
  fr: {
    path: '/fr/2027-yearbook/',
    image: '/assets/og/yearbook/v3/2027-fr.jpg',
    titleLines: ['Ton almanach', '2027'],
    line: 'Tes jours pour commencer, tes jours pour te reposer et les tournants entre les deux.',
    alt: 'Ton almanach 2027\u202F: tes jours pour commencer, tes jours pour te reposer et les tournants entre les deux, à côté d’un globe du ciel de l’année entouré des douze signes du zodiaque.',
  },
  it: {
    path: '/it/2027-yearbook/',
    image: '/assets/og/yearbook/v3/2027-it.jpg',
    titleLines: ['Il tuo almanacco', 'del 2027'],
    line: 'I tuoi giorni per cominciare, i tuoi giorni per riposare e i punti di svolta nel mezzo.',
    alt: 'Il tuo almanacco del 2027: i tuoi giorni per cominciare, i tuoi giorni per riposare e i punti di svolta nel mezzo, accanto a un globo del cielo dell’anno circondato dai dodici segni zodiacali.',
  },
};
