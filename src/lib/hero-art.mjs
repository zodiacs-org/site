/**
 * The photographs that sit behind a page's headline (HeroArt.astro): the
 * picture of that page's share card, so the page and its card show the same
 * thing. Owner-approved placements of 2026-11-29.
 *
 * Each picture ships in two cuts under public/assets/art/hero/, both from
 * the full-size original (2528 x 1696), never from the 1200px share-card
 * copy:
 *
 *   {name}-wide-{960,1440}.{avif,webp}  the whole 3:2 frame, for the wide
 *     layout, where the picture stands at the right behind the headline;
 *   {name}-band-{780,1170}.{avif,webp}  a 2:1 cut around the subject, for
 *     the short band above the headline on phones and tablets.
 *
 * A picture that asks for the banner layout (`layout: 'banner'`) ships the
 * banner cut in place of the wide one:
 *
 *   {name}-banner-{1440,1920}.{avif,webp}  a 3:1 cut across the whole
 *     original, for the banner across the top of the window from 920px.
 *
 * `mercury-retrograde`'s original is derived from the owner's 1024 x 576
 * picture by scripts/build-mercury-retrograde-master.mjs.
 *
 * `band` says where that cut is taken, as fractions of the original: the
 * left edge, the vertical centre and the width. `wide`, where a picture
 * needs it, changes how the wide layout sets it: `scale` is its height as a
 * share of the frame's (1.04 otherwise), `right` its distance from the
 * frame's right edge, `centerY` where its middle sits. `banner` says where
 * the banner cut is taken and what it shows, as fractions: `centerY` is the
 * cut's vertical centre in the original (as the band's is), `top` the height
 * in the cut where its subject begins and `horizon` the height where the
 * page's void may begin to cover it (HeroArt.astro sets the first just under
 * the navigation and starts its dissolve just above the second).
 * scripts/build-hero-art.mjs writes the files; src/lib/hero-art.test.ts
 * checks they are all there.
 *
 * `alt` describes the picture in each language the site prints (en, es, fr,
 * it, pt, ru), written in that language rather than word for word, for the
 * English page and its translations (heroArtAlt).
 */

/** The languages every picture's alt text is written in. */
export const HERO_ART_LOCALES = Object.freeze(['en', 'es', 'fr', 'it', 'pt', 'ru']);

export const HERO_ART_WIDE_WIDTHS = Object.freeze([960, 1440]);
export const HERO_ART_BAND_WIDTHS = Object.freeze([780, 1170]);
export const HERO_ART_BANNER_WIDTHS = Object.freeze([1440, 1920]);
export const HERO_ART_WIDE_RATIO = 2528 / 1696;
export const HERO_ART_BAND_RATIO = 2;
export const HERO_ART_BANNER_RATIO = 3;

export const HERO_ART = Object.freeze({
  'solar-eclipse': Object.freeze({
    alt: Object.freeze({
      en: 'A total solar eclipse: the black disc of the Moon with the Sun’s white corona streaming around it.',
      es: 'Un eclipse total de Sol: el disco negro de la Luna con la corona blanca del Sol extendiéndose a su alrededor.',
      fr: 'Une éclipse totale de Soleil : le disque noir de la Lune, entouré de la couronne blanche du Soleil qui s’étire tout autour.',
      it: 'Un’eclissi totale di Sole: il disco nero della Luna con la corona bianca del Sole che si allarga tutt’intorno.',
      pt: 'Um eclipse solar total: o disco negro da Lua com a coroa branca do Sol se espalhando ao redor.',
      ru: 'Полное солнечное затмение: чёрный диск Луны и белая солнечная корона, расходящаяся вокруг него.',
    }),
    band: Object.freeze({ left: 0.2, centerY: 0.5, width: 0.8 }),
  }),
  'retrograde-loop': Object.freeze({
    alt: Object.freeze({
      en: 'A planet’s path against the stars over several months, a string of bright points that doubles back in a loop.',
      es: 'El camino de un planeta entre las estrellas a lo largo de varios meses: una hilera de puntos brillantes que retrocede y forma un bucle.',
      fr: 'La trajectoire d’une planète parmi les étoiles sur plusieurs mois : une suite de points brillants qui revient en arrière en formant une boucle.',
      it: 'Il percorso di un pianeta tra le stelle nell’arco di alcuni mesi: una fila di punti luminosi che torna indietro formando un anello.',
      pt: 'O caminho de um planeta entre as estrelas ao longo de vários meses: uma fileira de pontos brilhantes que volta atrás e forma um laço.',
      ru: 'Путь планеты среди звёзд за несколько месяцев: цепочка ярких точек, которая поворачивает назад и образует петлю.',
    }),
    band: Object.freeze({ left: 0.1, centerY: 0.47, width: 0.9 }),
  }),
  'sun-limb': Object.freeze({
    alt: Object.freeze({
      en: 'The edge of the Sun in violet light, with a dark sunspot and a prominence lifting off the limb.',
      es: 'El borde del Sol en luz violeta, con una mancha solar oscura y una protuberancia que se eleva desde el limbo.',
      fr: 'Le bord du Soleil dans une lumière violette, avec une tache sombre et une protubérance qui s’élève du limbe.',
      it: 'Il bordo del Sole in luce viola, con una macchia scura e una protuberanza che si solleva dal lembo.',
      pt: 'A borda do Sol em luz violeta, com uma mancha solar escura e uma proeminência que se ergue do limbo.',
      ru: 'Край Солнца в фиолетовом свете: тёмное солнечное пятно и протуберанец, поднимающийся над краем диска.',
    }),
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'moonrise-sea': Object.freeze({
    alt: Object.freeze({
      en: 'A full Moon rising from a dark sea, its light laid across the water.',
      es: 'Una Luna llena que sale de un mar oscuro, con su luz tendida sobre el agua.',
      fr: 'Une pleine Lune qui se lève sur une mer sombre, sa lumière posée sur l’eau.',
      it: 'Una Luna piena che sorge da un mare scuro, con la sua luce distesa sull’acqua.',
      pt: 'Uma Lua cheia nascendo de um mar escuro, com sua luz estendida sobre a água.',
      ru: 'Полная Луна поднимается над тёмным морем, и её свет ложится дорожкой по воде.',
    }),
    band: Object.freeze({ left: 0.2, centerY: 0.47, width: 0.8 }),
  }),
  'numerology-dial': Object.freeze({
    alt: Object.freeze({
      en: 'A silver dial with engraved numbers and a single fine hand, seen close.',
      es: 'Una esfera plateada con números grabados y una sola aguja fina, vista de cerca.',
      fr: 'Un cadran argenté aux chiffres gravés, avec une seule aiguille fine, vu de près.',
      it: 'Un quadrante argentato con numeri incisi e una sola lancetta sottile, visto da vicino.',
      pt: 'Um mostrador prateado com números gravados e um único ponteiro fino, visto de perto.',
      ru: 'Серебристый циферблат с гравированными цифрами и одной тонкой стрелкой, крупным планом.',
    }),
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'dusk-crescent': Object.freeze({
    alt: Object.freeze({
      en: 'A thin crescent Moon and the evening star in a violet dusk sky.',
      es: 'Una fina Luna creciente y el lucero de la tarde en un cielo violeta al anochecer.',
      fr: 'Un mince croissant de Lune et l’étoile du soir dans un ciel violet au crépuscule.',
      it: 'Una sottile falce di Luna e la stella della sera in un cielo viola al crepuscolo.',
      pt: 'Uma fina Lua crescente e a estrela vespertina num céu violeta ao entardecer.',
      ru: 'Тонкий серп Луны и вечерняя звезда в фиолетовом сумеречном небе.',
    }),
    band: Object.freeze({ left: 0.2, centerY: 0.4, width: 0.8 }),
  }),
  'people-instant-photos': Object.freeze({
    alt: Object.freeze({
      en: 'Instant photographs of people with their faces hidden: by a bunch of flowers, a blur of movement and a paper star.',
      es: 'Fotos instantáneas de personas con la cara oculta: por un ramo de flores, por un movimiento borroso y por una estrella de papel.',
      fr: 'Des photos instantanées de personnes au visage caché : par un bouquet de fleurs, par un flou de mouvement et par une étoile en papier.',
      it: 'Foto istantanee di persone con il volto nascosto: da un mazzo di fiori, da una scia di movimento e da una stella di carta.',
      pt: 'Fotos instantâneas de pessoas com o rosto escondido: por um buquê de flores, por um borrão de movimento e por uma estrela de papel.',
      ru: 'Моментальные снимки людей со скрытыми лицами: за букетом цветов, в размытом движении и за бумажной звездой.',
    }),
    band: Object.freeze({ left: 0.0, centerY: 0.63, width: 1.0 }),
    wide: Object.freeze({ scale: 0.86, right: '40px', centerY: '56%' }),
  }),
  'birthday-candles': Object.freeze({
    alt: Object.freeze({
      en: 'Twelve lit candles in pastel colours, standing in a row on dark slate.',
      es: 'Doce velas encendidas de colores pastel, en fila sobre una pizarra oscura.',
      fr: 'Douze bougies allumées aux couleurs pastel, alignées sur une ardoise sombre.',
      it: 'Dodici candele accese in colori pastello, in fila su un’ardesia scura.',
      pt: 'Doze velas acesas em tons pastel, enfileiradas sobre uma ardósia escura.',
      ru: 'Двенадцать зажжённых свечей пастельных цветов стоят в ряд на тёмном сланце.',
    }),
    band: Object.freeze({ left: 0.0, centerY: 0.4, width: 1.0 }),
  }),
  'saturn-rings': Object.freeze({
    alt: Object.freeze({
      en: 'Saturn and its rings seen close, the planet half in shadow.',
      es: 'Saturno y sus anillos vistos de cerca, con el planeta medio en sombra.',
      fr: 'Saturne et ses anneaux vus de près, la planète à moitié dans l’ombre.',
      it: 'Saturno e i suoi anelli visti da vicino, con il pianeta per metà in ombra.',
      pt: 'Saturno e seus anéis vistos de perto, com o planeta meio na sombra.',
      ru: 'Сатурн и его кольца крупным планом, планета наполовину в тени.',
    }),
    band: Object.freeze({ left: 0.0, centerY: 0.5, width: 1.0 }),
  }),
  'moon-phases': Object.freeze({
    alt: Object.freeze({
      en: 'The Moon\u2019s phases along an arc, from a thin crescent to full.',
      es: 'Las fases de la Luna a lo largo de un arco, de un fino creciente a la Luna llena.',
      fr: 'Les phases de la Lune le long d’un arc, du mince croissant à la pleine Lune.',
      it: 'Le fasi della Luna lungo un arco, da una sottile falce alla Luna piena.',
      pt: 'As fases da Lua ao longo de um arco, de um fino crescente à Lua cheia.',
      ru: 'Фазы Луны вдоль дуги, от тонкого серпа до полнолуния.',
    }),
    band: Object.freeze({ left: 0.0, centerY: 0.38, width: 1.0 }),
  }),
  'three-worlds': Object.freeze({
    alt: Object.freeze({
      en: 'Three globes side by side: the Sun in violet light, the Moon, and the Earth with its blue edge.',
      es: 'Tres esferas una junto a otra: el Sol en luz violeta, la Luna y la Tierra con su borde azul.',
      fr: 'Trois globes côte à côte : le Soleil dans une lumière violette, la Lune et la Terre avec son bord bleu.',
      it: 'Tre globi uno accanto all’altro: il Sole in luce viola, la Luna e la Terra con il suo bordo azzurro.',
      pt: 'Três globos lado a lado: o Sol em luz violeta, a Lua e a Terra com sua borda azul.',
      ru: 'Три шара рядом: Солнце в фиолетовом свете, Луна и Земля с голубым краем.',
    }),
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'moon-crescent': Object.freeze({
    alt: Object.freeze({
      en: 'The Moon half lit, its craters sharp along the line between light and shadow.',
      es: 'La Luna iluminada a medias, con los cráteres nítidos a lo largo de la línea entre la luz y la sombra.',
      fr: 'La Lune à moitié éclairée, ses cratères nets le long de la limite entre l’ombre et la lumière.',
      it: 'La Luna illuminata per metà, con i crateri nitidi lungo la linea tra luce e ombra.',
      pt: 'A Lua meio iluminada, com as crateras nítidas ao longo da linha entre luz e sombra.',
      ru: 'Луна, освещённая наполовину: кратеры чётко видны вдоль границы света и тени.',
    }),
    band: Object.freeze({ left: 0.2, centerY: 0.5, width: 0.8 }),
  }),
  'mercury-retrograde': Object.freeze({
    alt: Object.freeze({
      en: 'Mercury’s sunlit, cratered horizon under the looping path of its retrograde: a string of bright points that doubles back on itself, with the Milky Way at the upper right.',
      es: 'El horizonte de Mercurio, lleno de cráteres e iluminado por el Sol, bajo el bucle de su retrogradación: una hilera de puntos brillantes que vuelve sobre sí misma, con la Vía Láctea arriba a la derecha.',
      fr: 'L’horizon de Mercure, criblé de cratères et éclairé par le Soleil, sous la boucle de sa rétrogradation : une suite de points brillants qui revient sur elle-même, avec la Voie lactée en haut à droite.',
      it: 'L’orizzonte di Mercurio, fitto di crateri e illuminato dal Sole, sotto l’anello della sua retrogradazione: una fila di punti luminosi che torna su se stessa, con la Via Lattea in alto a destra.',
      pt: 'O horizonte de Mercúrio, coberto de crateras e iluminado pelo Sol, sob o laço de sua retrogradação: uma fileira de pontos brilhantes que volta sobre si mesma, com a Via Láctea no alto à direita.',
      ru: 'Освещённый Солнцем горизонт Меркурия, весь в кратерах, под петлёй его ретроградного движения: цепочка ярких точек, которая поворачивает назад, и Млечный Путь в правом верхнем углу.',
    }),
    band: Object.freeze({ left: 0.13, centerY: 0.33, width: 0.78 }),
    /* From 920px the picture runs across the whole window behind the
       navigation (HeroArt.astro, banner layout; owner-chosen 2026-12-08 in
       place of the side frame). The 3:1 cut is the original's full width,
       centred on 38% of its height: the loop's crown at 26% of the cut and
       the sunlit limb's crest at 64.3%, measured on the owner's file (rows
       68 and 199 of 576, with 111 rows of sky added above). The cut is 843
       rows of the original's 1696, from row 223: the crown at row 442 and
       the crest at row 765. The layout sets the crown 14px under the
       navigation and starts the dissolve into the page just above the
       crest. */
    layout: 'banner',
    banner: Object.freeze({ centerY: 0.38, top: 0.26, horizon: 0.643 }),
  }),
  'full-moon': Object.freeze({
    alt: Object.freeze({
      en: 'A full Moon, its seas and rayed craters in fine detail.',
      es: 'Una Luna llena, con sus mares y sus cráteres radiados en detalle.',
      fr: 'Une pleine Lune, avec ses mers et ses cratères rayonnants dans le moindre détail.',
      it: 'Una Luna piena, con i suoi mari e i crateri raggiati nei minimi dettagli.',
      pt: 'Uma Lua cheia, com seus mares e suas crateras raiadas em detalhe.',
      ru: 'Полная Луна: моря и лучевые кратеры в мельчайших подробностях.',
    }),
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'jupiter-moon-shadow': Object.freeze({
    alt: Object.freeze({
      en: 'Jupiter with its cloud bands and the small round shadow of one of its moons.',
      es: 'Júpiter con sus bandas de nubes y la pequeña sombra redonda de una de sus lunas.',
      fr: 'Jupiter avec ses bandes nuageuses et la petite ombre ronde de l’une de ses lunes.',
      it: 'Giove con le sue bande di nubi e la piccola ombra rotonda di una delle sue lune.',
      pt: 'Júpiter com suas faixas de nuvens e a pequena sombra redonda de uma de suas luas.',
      ru: 'Юпитер с облачными полосами и маленькой круглой тенью одного из его спутников.',
    }),
    band: Object.freeze({ left: 0.15, centerY: 0.5, width: 0.85 }),
  }),
  'star-nursery': Object.freeze({
    alt: Object.freeze({
      en: 'A cloud of gas in soft pink and green with new stars scattered through it.',
      es: 'Una nube de gas en rosa y verde suaves, con estrellas nuevas repartidas por ella.',
      fr: 'Un nuage de gaz d’un rose et d’un vert tendres, parsemé de jeunes étoiles.',
      it: 'Una nube di gas in tenui toni di rosa e verde, punteggiata di stelle nuove.',
      pt: 'Uma nuvem de gás em rosa e verde suaves, com estrelas novas espalhadas por ela.',
      ru: 'Облако газа в мягких розовых и зелёных тонах с рассыпанными по нему молодыми звёздами.',
    }),
    band: Object.freeze({ left: 0.22, centerY: 0.5, width: 0.75 }),
  }),
  'compatibility-wheels': Object.freeze({
    alt: Object.freeze({
      en: 'Two of the site’s chart wheels, a small one set against a large one that runs off the edge.',
      es: 'Dos ruedas de carta del sitio: una pequeña delante de otra grande que se sale del borde.',
      fr: 'Deux roues de thème du site : une petite posée devant une grande qui dépasse du bord.',
      it: 'Due ruote del tema del sito: una piccola davanti a una grande che esce dal bordo.',
      pt: 'Duas rodas de mapa do site: uma pequena diante de outra grande que passa da borda.',
      ru: 'Два круга натальных карт с сайта: маленький на фоне большого, уходящего за край.',
    }),
    band: Object.freeze({ left: 0.45, centerY: 0.62, width: 0.55 }),
  }),
  'group-charts-wheels': Object.freeze({
    alt: Object.freeze({
      en: 'Five of the site’s chart wheels, overlapping.',
      es: 'Cinco ruedas de carta del sitio, superpuestas.',
      fr: 'Cinq roues de thème du site, qui se chevauchent.',
      it: 'Cinque ruote del tema del sito, sovrapposte l’una all’altra.',
      pt: 'Cinco rodas de mapa do site, sobrepostas.',
      ru: 'Пять кругов натальных карт с сайта, наложенных друг на друга.',
    }),
    band: Object.freeze({ left: 0.45, centerY: 0.45, width: 0.55 }),
  }),
  'chart-twins-wheels': Object.freeze({
    alt: Object.freeze({
      en: 'Two of the site’s chart wheels of the same size, side by side, the second running off the edge.',
      es: 'Dos ruedas de carta del sitio del mismo tamaño, una al lado de la otra; la segunda se sale del borde.',
      fr: 'Deux roues de thème du site de même taille, côte à côte, la seconde dépassant du bord.',
      it: 'Due ruote del tema del sito della stessa grandezza, una accanto all’altra; la seconda esce dal bordo.',
      pt: 'Duas rodas de mapa do site do mesmo tamanho, lado a lado; a segunda passa da borda.',
      ru: 'Два одинаковых круга натальных карт с сайта бок о бок; второй уходит за край.',
    }),
    band: Object.freeze({ left: 0.5, centerY: 0.42, width: 0.5 }),
  }),
  'chart-of-the-day-wheel': Object.freeze({
    alt: Object.freeze({
      en: 'One of the site’s chart wheels, large, running off the edge.',
      es: 'Una de las ruedas de carta del sitio, grande, saliéndose del borde.',
      fr: 'Une roue de thème du site, en grand, qui dépasse du bord.',
      it: 'Una ruota del tema del sito, grande, che esce dal bordo.',
      pt: 'Uma roda de mapa do site, grande, passando da borda.',
      ru: 'Круг натальной карты с сайта, крупно, уходящий за край.',
    }),
    band: Object.freeze({ left: 0.5, centerY: 0.5, width: 0.5 }),
    wide: Object.freeze({ right: '-90px' }),
  }),
});

/**
 * The picture's alt text in a page's language.
 * @param {keyof typeof HERO_ART} name
 * @param {string} [locale]
 */
export function heroArtAlt(name, locale = 'en') {
  const alt = HERO_ART[name]?.alt;
  if (!alt) throw new Error(`No hero art: ${name}`);
  const text = alt[/** @type {keyof typeof alt} */ (locale)];
  if (!text) throw new Error(`No ${locale} alt text for hero art: ${name}`);
  return text;
}

/**
 * The cuts a picture ships: the band for phones and, above it, the wide
 * frame or the banner.
 * @param {keyof typeof HERO_ART} name
 * @returns {readonly ('wide' | 'band' | 'banner')[]}
 */
export function heroArtCuts(name) {
  const art = HERO_ART[name];
  return 'layout' in art && art.layout === 'banner' ? ['banner', 'band'] : ['wide', 'band'];
}

/**
 * @param {string} name
 * @param {'wide' | 'band' | 'banner'} cut
 * @param {number} width
 * @param {'avif' | 'webp'} format
 */
export function heroArtSrc(name, cut, width, format) {
  return `/assets/art/hero/${name}-${cut}-${width}.${format}`;
}

/**
 * @param {string} name
 * @param {'wide' | 'band' | 'banner'} cut
 * @param {'avif' | 'webp'} format
 */
export function heroArtSrcset(name, cut, format) {
  const widths = cut === 'wide' ? HERO_ART_WIDE_WIDTHS : cut === 'banner' ? HERO_ART_BANNER_WIDTHS : HERO_ART_BAND_WIDTHS;
  return widths.map((width) => `${heroArtSrc(name, cut, width, format)} ${width}w`).join(', ');
}

/** @param {'wide' | 'band' | 'banner'} cut @param {number} width */
export function heroArtHeight(cut, width) {
  const ratio = cut === 'wide' ? HERO_ART_WIDE_RATIO : cut === 'banner' ? HERO_ART_BANNER_RATIO : HERO_ART_BAND_RATIO;
  return Math.round(width / ratio);
}
