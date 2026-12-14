/**
 * The Spanish, Portuguese, French and Italian Learn index (/{locale}/learn/):
 * its words (ZOD-527). The pages are src/pages/{locale}/learn/[...index].astro,
 * all drawn by src/components/learn/LocalizedLearnIndex.astro on the English
 * index's layout (src/pages/learn/index.astro, src/styles/learn-index.css).
 * A language's index goes live with its four hubs and its first published
 * article (learnHubLocales in src/lib/learn-translations.ts).
 * The hubs' own names (Los planetas, Las doce casas...) come from
 * src/lib/learn-hubs.ts, so a hub is called the same thing on both pages.
 */
import type { Element, Modality } from './signs';
import type { LearnTranslationLocale } from './learn-translations';

type Planet = 'Sun' | 'Moon' | 'Mercury' | 'Venus' | 'Mars' | 'Jupiter' | 'Saturn' | 'Uranus' | 'Neptune' | 'Pluto';
type Aspect = 'conjunction' | 'sextile' | 'square' | 'trine' | 'opposition';
export type LearnIndexLesson = 'signs' | 'planets' | 'planets-houses' | 'aspects' | 'big-three';
export type LearnIndexExtra = 'chinese-zodiac' | 'how-to-read' | 'communication' | 'glossary';

export interface LearnIndexCopy {
  title: string;
  description: string;
  kicker: string;
  h1: string;
  lede: string;
  start: string;
  chartLink: string;
  /** The cover's facts: five lessons, the library's size, free. */
  facts: { lessons: string; guides: (count: number) => string; free: string };
  coverAlt: string;
  coverCaption: string;
  lessonsKicker: string;
  lessonsTitle: string;
  lessonsLede: string;
  lessons: Record<LearnIndexLesson, { title: string; body: string }>;
  /** The houses and big three lessons' line of detail. */
  housesLine: string;
  bigThreeLine: string;
  /** "12 guías". */
  guides: (count: number) => string;
  pathEnd: { title: string; body: string; action: string };
  library: { title: string; lede: string; toc: string; more: string };
  toc: { signs: string; planets: string; houses: string; aspects: string; placements: string };
  signs: { title: string; lede: string; dates: string; now: string; line: (element: Element, modality: Modality) => string };
  planets: { lede: string; all: string; roles: Record<Planet, string> };
  houses: { lede: string; all: string; wheel: string; you: string; themes: readonly string[] };
  aspects: { lede: string; all: string; themes: Record<Aspect, string> };
  placements: { lede: string; all: string; count: (count: number) => string; rising: (count: number) => string; name: (planet: string, sign: string) => string; risingName: (sign: string) => string };
  more: { title: string; lede: string; links: Record<LearnIndexExtra, string> };
  closing: { kicker: string; title: string; body: string; chart: string; rising: string; reassure: string };
}

/** French sets a no-break space before a semicolon, a colon, a question or an exclamation mark. */
const frenchSpacing = (text: string) => text.replace(/ ([;:?!])/gu, ' $1');
function french<T>(copy: T): T {
  const fix = (value: unknown): unknown => typeof value === 'string'
    ? frenchSpacing(value)
    : typeof value === 'function'
      ? (...args: unknown[]) => frenchSpacing((value as (...a: unknown[]) => string)(...args))
      : Array.isArray(value)
        ? value.map(fix)
        : value && typeof value === 'object'
          ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fix(v)]))
          : value;
  return fix(copy) as T;
}

const ES_ELEMENT: Record<Element, string> = { fire: 'fuego', earth: 'tierra', air: 'aire', water: 'agua' };
const ES_MODALITY: Record<Modality, string> = { cardinal: 'cardinal', fixed: 'fijo', mutable: 'mutable' };
const PT_ELEMENT: Record<Element, string> = { fire: 'fogo', earth: 'terra', air: 'ar', water: 'água' };
const PT_MODALITY: Record<Modality, string> = { cardinal: 'cardinal', fixed: 'fixo', mutable: 'mutável' };
const FR_ELEMENT: Record<Element, string> = { fire: 'feu', earth: 'terre', air: 'air', water: 'eau' };
const FR_MODALITY: Record<Modality, string> = { cardinal: 'cardinal', fixed: 'fixe', mutable: 'mutable' };
const IT_ELEMENT: Record<Element, string> = { fire: 'fuoco', earth: 'terra', air: 'aria', water: 'acqua' };
const IT_MODALITY: Record<Modality, string> = { cardinal: 'cardinale', fixed: 'fisso', mutable: 'mobile' };

export const LEARN_INDEX_COPY: Record<LearnTranslationLocale, LearnIndexCopy> = {
  es: {
    title: 'Aprende astrología: signos, planetas, casas y aspectos | Zodiacs.org',
    description: 'Cinco lecciones cortas sobre los signos, los planetas, las casas, los aspectos y tus tres grandes, y después una biblioteca con cada guía.',
    kicker: 'Aprende astrología',
    h1: '¿Qué dice tu carta de ti?',
    lede: 'Guías cortas sobre los signos, los planetas, las casas y los aspectos. Empieza con cinco lecciones y luego lee tu propia carta.',
    start: 'Empieza por la primera lección',
    chartLink: 'O calcula gratis tu carta natal',
    facts: { lessons: '5 lecciones cortas', guides: (n) => `${n} guías en la biblioteca`, free: 'Gratis, sin registro' },
    coverAlt: 'Una rueda de carta natal con sus cuatro partes señaladas: signos, planetas, casas y aspectos',
    coverCaption: 'Las cuatro partes de una carta: signos, planetas, casas y aspectos.',
    lessonsKicker: 'Empieza aquí',
    lessonsTitle: 'Cinco lecciones cortas, en orden',
    lessonsLede: '¿Empiezas con la astrología? Cada lección se lee en pocos minutos. Juntas te enseñan a leer cualquier carta natal, empezando por la tuya.',
    lessons: {
      signs: { title: 'Los signos', body: 'Doce caracteres, y el que ya conoces. Cómo es cada signo, y el elemento, la modalidad y el planeta que hay detrás.' },
      planets: { title: 'Los planetas', body: 'Diez partes de ti, cada una con su función. El Sol es quién eres, la Luna lo que necesitas y Venus cómo amas.' },
      'planets-houses': { title: 'Las casas', body: 'En qué parte de tu vida se nota cada planeta: el hogar, el dinero, el trabajo, el amor, los amigos y lo que guardas para ti.' },
      aspects: { title: 'Los aspectos', body: 'Cómo se hablan los planetas entre sí. Un ángulo puede describir un talento natural, una tensión conocida o una decisión que vuelve una y otra vez.' },
      'big-three': { title: 'Tus tres grandes', body: 'Júntalo todo: tu Sol, tu Luna y tu ascendente. Por qué la versión de ti que ven los demás no siempre coincide con lo que sientes por dentro.' },
    },
    housesLine: 'Doce áreas de la vida, contadas desde tu ascendente',
    bigThreeLine: 'Sol, Luna y ascendente, calculados en segundos',
    guides: (n) => `${n} guías`,
    pathEnd: {
      title: 'Después, lee tu propia carta',
      body: 'Tu Sol, tu Luna, tu ascendente, tus planetas, tus casas y tus aspectos, calculados con tu fecha, hora y lugar de nacimiento. El cálculo se hace en privado, en tu navegador.',
      action: 'Calcula gratis tu carta natal',
    },
    library: { title: 'La biblioteca', lede: 'Cada guía de Zodiacs, ordenada como se lee una carta. Empieza por donde quieras.', toc: 'Secciones de la biblioteca', more: 'Más guías' },
    toc: { signs: 'Signos', planets: 'Planetas', houses: 'Casas', aspects: 'Aspectos', placements: 'Posiciones' },
    signs: {
      title: 'Los doce signos',
      lede: 'Cada guía habla de la personalidad, el amor, las fortalezas y los retos, y de lo que significa el signo como Sol, Luna o ascendente.',
      dates: 'Fechas, elementos y regentes',
      now: 'El Sol está aquí ahora',
      line: (element, modality) => `Signo de ${ES_ELEMENT[element]}, ${ES_MODALITY[modality]}`,
    },
    planets: {
      lede: 'Qué función cumple cada planeta en una carta, del Sol a Plutón, con su ciclo y sus regencias.',
      all: 'Todas las guías de planetas',
      roles: {
        Sun: 'Tu identidad de fondo, tu energía y el rumbo hacia el que se inclina el resto de la carta.',
        Moon: 'Tus necesidades, tus instintos y cómo recargas energía cuando nadie te ve.',
        Mercury: 'Cómo piensas, cómo hablas y cómo unes los puntos.',
        Venus: 'Lo que te atrae, lo que valoras y cómo atraes a los demás.',
        Mars: 'El impulso, el deseo y aquello por lo que pelearías.',
        Jupiter: 'El crecimiento, las creencias y el beneficio de la duda.',
        Saturn: 'La estructura, los límites y lo que se gana por el camino lento.',
        Uranus: 'Ruptura, independencia y la salida repentina del guion.',
        Neptune: 'La imaginación, el anhelo y el desenfoque justo donde debería estar el límite.',
        Pluto: 'El poder, los finales y la reconstrucción que viene después.',
      },
    },
    houses: {
      lede: 'Las doce áreas de la vida, del yo con el que te presentas a lo que guardas para ti, contadas desde el ascendente.',
      all: 'Todas las guías de casas',
      wheel: 'Las doce casas alrededor de una carta natal, contadas desde el ascendente, a la izquierda',
      you: 'tú',
      themes: [
        'El yo con el que te presentas.',
        'Lo que tienes, y lo que vale para ti.',
        'El tráfico cotidiano de palabras y recados.',
        'De dónde vienes y dónde aterrizas.',
        'Lo que haces por puro gusto.',
        'Los días, tal como se viven.',
        'La persona al otro lado de la mesa.',
        'Lo que se comparte, se debe y se sobrevive.',
        'El borde más lejano de lo que sabes.',
        'Aquello por lo que se te conoce.',
        'La compañía que eliges.',
        'Lo que haces cuando nadie te ve.',
      ],
    },
    aspects: {
      lede: 'Los cinco ángulos mayores entre planetas, y lo que dice cada uno sobre cómo se llevan dos partes de una carta.',
      all: 'Todas las guías de aspectos',
      themes: {
        conjunction: 'Dos impulsos, una sola voz.',
        sextile: 'Una facilidad que espera a que la uses.',
        square: 'Una fricción que construye.',
        trine: 'Un flujo que no pide nada.',
        opposition: 'Una tensión que encuentras en los demás.',
      },
    },
    placements: {
      lede: 'Cada planeta en cada signo. Estos son los del cielo de hoy: dónde están ahora el Sol, la Luna, Mercurio, Venus y Marte.',
      all: 'Ver todas las posiciones',
      count: (n) => `${n} posiciones`,
      rising: (n) => `${n} ascendentes`,
      name: (planet, sign) => `${planet} en ${sign}`,
      risingName: (sign) => `Ascendente en ${sign}`,
    },
    more: {
      title: 'Más guías',
      lede: 'El zodiaco chino, el método para leer cualquier carta, un tema seguido de principio a fin y un glosario.',
      links: {
        'chinese-zodiac': 'El zodiaco chino',
        'how-to-read': 'Cómo leer una carta natal',
        communication: 'La comunicación en tu carta',
        glossary: 'Glosario de astrología',
      },
    },
    closing: {
      kicker: 'Cuando quieras',
      title: 'Ahora lee tu propia carta.',
      body: 'Todo lo de esta biblioteca, aplicado a ti. Tu fecha, hora y lugar de nacimiento, calculados en privado en tu navegador.',
      chart: 'Calcula gratis tu carta natal',
      rising: 'Descubre tu ascendente',
      reassure: 'Gratis y sin registro. Tus datos de nacimiento se quedan en tu dispositivo.',
    },
  },
  pt: {
    title: 'Aprenda astrologia: signos, planetas, casas e aspectos | Zodiacs.org',
    description: 'Cinco lições curtas sobre os signos, os planetas, as casas, os aspectos e os seus três signos, e depois uma biblioteca com todos os guias.',
    kicker: 'Aprenda astrologia',
    h1: 'O que o seu mapa diz sobre você?',
    lede: 'Guias curtos sobre os signos, os planetas, as casas e os aspectos. Comece com cinco lições e depois leia o seu próprio mapa.',
    start: 'Comece pela primeira lição',
    chartLink: 'Ou faça seu mapa astral grátis',
    facts: { lessons: '5 lições curtas', guides: (n) => `${n} guias na biblioteca`, free: 'Grátis, sem cadastro' },
    coverAlt: 'Uma roda de mapa astral com as quatro partes indicadas: signos, planetas, casas e aspectos',
    coverCaption: 'As quatro partes de um mapa: signos, planetas, casas e aspectos.',
    lessonsKicker: 'Comece aqui',
    lessonsTitle: 'Cinco lições curtas, em ordem',
    lessonsLede: 'Começando na astrologia? Cada lição se lê em poucos minutos. Juntas, elas ensinam você a ler qualquer mapa astral, a começar pelo seu.',
    lessons: {
      signs: { title: 'Os signos', body: 'Doze personalidades, e a que você já conhece. Como é cada signo, e o elemento, a modalidade e o planeta por trás dele.' },
      planets: { title: 'Os planetas', body: 'Dez partes de você, cada uma com sua função. O Sol é quem você é, a Lua é do que você precisa e Vênus é como você ama.' },
      'planets-houses': { title: 'As casas', body: 'Em que parte da sua vida cada planeta aparece: a casa, o dinheiro, o trabalho, o amor, os amigos e o que você guarda para si.' },
      aspects: { title: 'Os aspectos', body: 'Como os planetas conversam entre si. Um ângulo pode descrever um talento natural, uma tensão conhecida ou uma escolha que sempre volta.' },
      'big-three': { title: 'Seus três signos', body: 'Junte tudo: o seu Sol, a sua Lua e o seu ascendente. Por que a versão de você que as pessoas conhecem nem sempre combina com o que você sente por dentro.' },
    },
    housesLine: 'Doze áreas da vida, contadas a partir do seu ascendente',
    bigThreeLine: 'Sol, Lua e ascendente, calculados em segundos',
    guides: (n) => `${n} guias`,
    pathEnd: {
      title: 'Depois, leia o seu próprio mapa',
      body: 'Seu Sol, sua Lua, seu ascendente, seus planetas, suas casas e seus aspectos, calculados com a sua data, hora e local de nascimento. O cálculo é feito com privacidade, no seu navegador.',
      action: 'Faça seu mapa astral grátis',
    },
    library: { title: 'A biblioteca', lede: 'Todos os guias do Zodiacs, na ordem em que se lê um mapa. Comece por onde quiser.', toc: 'Seções da biblioteca', more: 'Mais guias' },
    toc: { signs: 'Signos', planets: 'Planetas', houses: 'Casas', aspects: 'Aspectos', placements: 'Posicionamentos' },
    signs: {
      title: 'Os doze signos',
      lede: 'Cada guia fala de personalidade, amor, pontos fortes e desafios, e do que o signo significa como Sol, Lua ou ascendente.',
      dates: 'Datas, elementos e regentes',
      now: 'O Sol está aqui agora',
      line: (element, modality) => `Signo de ${PT_ELEMENT[element]}, ${PT_MODALITY[modality]}`,
    },
    planets: {
      lede: 'A função de cada planeta no mapa, do Sol a Plutão, com o ciclo e as regências de cada um.',
      all: 'Todos os guias de planetas',
      roles: {
        Sun: 'A identidade de fundo, a energia e o rumo para onde o resto do mapa se inclina.',
        Moon: 'As necessidades, os instintos e o jeito de recarregar quando ninguém está olhando.',
        Mercury: 'Como você pensa, fala e liga os pontos.',
        Venus: 'O que atrai você, o que você valoriza e como você atrai as pessoas.',
        Mars: 'O impulso, o desejo e aquilo por que você luta.',
        Jupiter: 'O crescimento, as crenças e o benefício da dúvida.',
        Saturn: 'A estrutura, os limites e o que se conquista pelo caminho lento.',
        Uranus: 'A ruptura, a independência e a saída repentina do roteiro.',
        Neptune: 'A imaginação, o anseio e o borrão onde deveria estar o limite.',
        Pluto: 'O poder, os finais e a reconstrução que vem depois.',
      },
    },
    houses: {
      lede: 'As doze áreas da vida, do jeito como você se apresenta ao que guarda para si, contadas a partir do ascendente.',
      all: 'Todos os guias de casas',
      wheel: 'As doze casas ao redor de um mapa astral, contadas a partir do ascendente, à esquerda',
      you: 'você',
      themes: [
        'O jeito como você se apresenta.',
        'O que você tem, e quanto isso vale para você.',
        'O vaivém diário de conversas e tarefas.',
        'De onde você vem, e onde você pousa.',
        'O que você faz pelo puro prazer.',
        'Os dias, do jeito que são vividos.',
        'A pessoa do outro lado da mesa.',
        'O que se divide, se deve e se atravessa.',
        'O limite mais distante do que você sabe.',
        'Aquilo pelo que as pessoas conhecem você.',
        'As companhias que você escolhe.',
        'O que você faz quando ninguém está olhando.',
      ],
    },
    aspects: {
      lede: 'Os cinco ângulos maiores entre planetas, e o que cada um diz sobre como duas partes do mapa se entendem.',
      all: 'Todos os guias de aspectos',
      themes: {
        conjunction: 'Dois impulsos, uma só voz.',
        sextile: 'Uma facilidade esperando para ser usada.',
        square: 'Um atrito que constrói.',
        trine: 'Um fluxo que não pede nada.',
        opposition: 'Uma tensão que você encontra nos outros.',
      },
    },
    placements: {
      lede: 'Cada planeta em cada signo. Estes são os do céu de hoje: onde estão agora o Sol, a Lua, Mercúrio, Vênus e Marte.',
      all: 'Ver todos os posicionamentos',
      count: (n) => `${n} posicionamentos`,
      rising: (n) => `${n} ascendentes`,
      name: (planet, sign) => `${planet} em ${sign}`,
      risingName: (sign) => `Ascendente em ${sign}`,
    },
    more: {
      title: 'Mais guias',
      lede: 'O zodíaco chinês, o método para ler qualquer mapa, um tema seguido do começo ao fim e um glossário.',
      links: {
        'chinese-zodiac': 'O zodíaco chinês',
        'how-to-read': 'Como ler um mapa astral',
        communication: 'A comunicação no seu mapa',
        glossary: 'Glossário de astrologia',
      },
    },
    closing: {
      kicker: 'Quando quiser',
      title: 'Agora leia o seu próprio mapa.',
      body: 'Tudo o que está nesta biblioteca, aplicado a você. Sua data, hora e local de nascimento, calculados com privacidade no seu navegador.',
      chart: 'Faça seu mapa astral grátis',
      rising: 'Descubra seu ascendente',
      reassure: 'Grátis e sem cadastro. Seus dados de nascimento ficam no seu aparelho.',
    },
  },
  fr: french<LearnIndexCopy>({
    title: 'Comprendre l’astrologie : signes, planètes, maisons et aspects | Zodiacs.org',
    description: 'Cinq courtes leçons sur les signes, les planètes, les maisons, les aspects et tes trois signes, puis une bibliothèque avec tous les guides.',
    kicker: 'Comprendre l’astrologie',
    h1: 'Que dit ton thème de toi ?',
    lede: 'De courts guides sur les signes, les planètes, les maisons et les aspects. Commence par cinq leçons, puis lis ton propre thème.',
    start: 'Commencer par la première leçon',
    chartLink: 'Ou calcule ton thème astral gratuitement',
    facts: { lessons: '5 courtes leçons', guides: (n) => `${n} guides dans la bibliothèque`, free: 'Gratuit, sans inscription' },
    coverAlt: 'Une roue de thème astral avec ses quatre parties indiquées : signes, planètes, maisons et aspects',
    coverCaption: 'Les quatre parties d’un thème : signes, planètes, maisons et aspects.',
    lessonsKicker: 'Commence ici',
    lessonsTitle: 'Cinq courtes leçons, dans l’ordre',
    lessonsLede: 'Tu découvres l’astrologie ? Chaque leçon se lit en quelques minutes. Ensemble, elles t’apprennent à lire n’importe quel thème astral, à commencer par le tien.',
    lessons: {
      signs: { title: 'Les signes', body: 'Douze caractères, dont celui que tu connais déjà. Ce qui fait chaque signe, et l’élément, le mode et la planète qui se trouvent derrière.' },
      planets: { title: 'Les planètes', body: 'Dix parts de toi, chacune avec sa fonction. Le Soleil dit qui tu es, la Lune ce dont tu as besoin, Vénus ta façon d’aimer.' },
      'planets-houses': { title: 'Les maisons', body: 'Où chaque planète se manifeste dans ta vie : le foyer, l’argent, le travail, l’amour, les amis et ce que tu gardes pour toi.' },
      aspects: { title: 'Les aspects', body: 'Comment les planètes se parlent. Un angle peut décrire un talent naturel, une tension familière ou un choix qui revient sans cesse.' },
      'big-three': { title: 'Tes trois signes', body: 'Rassemble tout : ton Soleil, ta Lune et ton ascendant. Pourquoi la version de toi que les autres rencontrent ne correspond pas toujours à ce que tu ressens.' },
    },
    housesLine: 'Douze domaines de la vie, comptés à partir de ton ascendant',
    bigThreeLine: 'Soleil, Lune et ascendant, calculés en quelques secondes',
    guides: (n) => `${n} guides`,
    pathEnd: {
      title: 'Ensuite, lis ton propre thème',
      body: 'Ton Soleil, ta Lune, ton ascendant, tes planètes, tes maisons et tes aspects, calculés à partir de ta date, de ton heure et de ton lieu de naissance. Le calcul se fait en toute confidentialité, dans ton navigateur.',
      action: 'Calcule ton thème astral gratuitement',
    },
    library: { title: 'La bibliothèque', lede: 'Tous les guides de Zodiacs, rangés dans l’ordre où l’on lit un thème. Commence où tu veux.', toc: 'Sections de la bibliothèque', more: 'Autres guides' },
    toc: { signs: 'Signes', planets: 'Planètes', houses: 'Maisons', aspects: 'Aspects', placements: 'Placements' },
    signs: {
      title: 'Les douze signes',
      lede: 'Chaque guide parle de la personnalité, de l’amour, des forces et des défis, et de ce que le signe signifie comme Soleil, Lune ou ascendant.',
      dates: 'Dates, éléments et maîtres',
      now: 'Le Soleil y est en ce moment',
      line: (element, modality) => `Signe de ${FR_ELEMENT[element]}, ${FR_MODALITY[modality]}`,
    },
    planets: {
      lede: 'La fonction de chaque planète dans un thème, du Soleil à Pluton, avec son cycle et ses maîtrises.',
      all: 'Tous les guides des planètes',
      roles: {
        Sun: 'L’identité profonde, la vitalité, et la direction vers laquelle penche le reste du thème.',
        Moon: 'Les besoins, les instincts, et ta façon de recharger les batteries quand personne ne regarde.',
        Mercury: 'Ta façon de penser, de parler et de faire des liens.',
        Venus: 'Ce qui t’attire, ce à quoi tu tiens, et ta façon d’attirer les autres.',
        Mars: 'L’énergie, le désir, et ce pour quoi tu acceptes de te battre.',
        Jupiter: 'La croissance, la foi et le bénéfice du doute.',
        Saturn: 'La structure, les limites, et ce qu’on gagne à la longue.',
        Uranus: 'La rupture, l’indépendance et la sortie soudaine du scénario.',
        Neptune: 'L’imagination, l’aspiration, et le flou là où devrait passer la limite.',
        Pluto: 'Le pouvoir, les fins, et la reconstruction qui suit.',
      },
    },
    houses: {
      lede: 'Les douze domaines de la vie, de ce que tu montres de toi en premier à ce que tu gardes pour toi, comptés à partir de l’ascendant.',
      all: 'Tous les guides des maisons',
      wheel: 'Les douze maisons autour d’un thème astral, comptées à partir de l’ascendant, à gauche',
      you: 'toi',
      themes: [
        'Ce que tu montres de toi en premier.',
        'Ce que tu as, et ce que ça vaut à tes yeux.',
        'La circulation quotidienne des mots et des courses.',
        'D’où tu viens, et où tu te poses.',
        'Ce que tu fais pour le plaisir.',
        'Les jours, tels qu’on les vit vraiment.',
        'La personne en face de toi.',
        'Ce qu’on partage, ce qu’on doit et ce qu’on traverse.',
        'La lisière lointaine de ce que tu sais.',
        'Ce pour quoi on te connaît.',
        'La compagnie que tu choisis.',
        'Ce que tu fais quand personne ne regarde.',
      ],
    },
    aspects: {
      lede: 'Les cinq angles majeurs entre les planètes, et ce que chacun dit de la façon dont deux parts d’un thème s’entendent.',
      all: 'Tous les guides des aspects',
      themes: {
        conjunction: 'Deux pulsions, une seule voix.',
        sextile: 'Une facilité qui attend qu’on s’en serve.',
        square: 'La friction qui construit.',
        trine: 'Un courant qui ne demande rien.',
        opposition: 'La tension que tu rencontres chez les autres.',
      },
    },
    placements: {
      lede: 'Chaque planète dans chaque signe. Voici ceux du ciel d’aujourd’hui : où se trouvent en ce moment le Soleil, la Lune, Mercure, Vénus et Mars.',
      all: 'Voir tous les placements',
      count: (n) => `${n} placements`,
      rising: (n) => `${n} ascendants`,
      name: (planet, sign) => `${planet} en ${sign}`,
      risingName: (sign) => `Ascendant ${sign}`,
    },
    more: {
      title: 'Autres guides',
      lede: 'Le zodiaque chinois, la méthode pour lire n’importe quel thème, un sujet suivi de bout en bout et un glossaire.',
      links: {
        'chinese-zodiac': 'Le zodiaque chinois',
        'how-to-read': 'Comment lire un thème astral',
        communication: 'La communication dans ton thème',
        glossary: 'Glossaire d’astrologie',
      },
    },
    closing: {
      kicker: 'Quand tu veux',
      title: 'Maintenant, lis ton propre thème.',
      body: 'Tout ce qui se trouve dans cette bibliothèque, appliqué à toi. Ta date, ton heure et ton lieu de naissance, calculés en toute confidentialité dans ton navigateur.',
      chart: 'Calcule ton thème astral gratuitement',
      rising: 'Trouve ton ascendant',
      reassure: 'Gratuit et sans inscription. Tes données de naissance restent sur ton appareil.',
    },
  }),
  it: {
    title: 'Impara l’astrologia: segni, pianeti, case e aspetti | Zodiacs.org',
    description: 'Cinque brevi lezioni sui segni, i pianeti, le case, gli aspetti e i tuoi tre segni principali, poi una biblioteca con tutte le guide.',
    kicker: 'Impara l’astrologia',
    h1: 'Cosa dice di te il tuo tema?',
    lede: 'Brevi guide sui segni, i pianeti, le case e gli aspetti. Comincia con cinque lezioni, poi leggi il tuo tema.',
    start: 'Comincia dalla prima lezione',
    chartLink: 'Oppure calcola gratis il tuo tema natale',
    facts: { lessons: '5 brevi lezioni', guides: (n) => `${n} guide nella biblioteca`, free: 'Gratis, senza registrazione' },
    coverAlt: 'Una ruota del tema natale con le sue quattro parti indicate: segni, pianeti, case e aspetti',
    coverCaption: 'Le quattro parti di un tema: segni, pianeti, case e aspetti.',
    lessonsKicker: 'Comincia da qui',
    lessonsTitle: 'Cinque brevi lezioni, in ordine',
    lessonsLede: 'Sei agli inizi con l’astrologia? Ogni lezione si legge in pochi minuti. Insieme ti insegnano a leggere qualsiasi tema natale, a partire dal tuo.',
    lessons: {
      signs: { title: 'I segni', body: 'Dodici caratteri, compreso quello che conosci già. Com’è ogni segno, e l’elemento, la modalità e il pianeta che ci sono dietro.' },
      planets: { title: 'I pianeti', body: 'Dieci parti di te, ognuna con il suo compito. Il Sole è chi sei, la Luna è ciò di cui hai bisogno, Venere è come ami.' },
      'planets-houses': { title: 'Le case', body: 'In quale parte della tua vita si vede ogni pianeta: la casa, il denaro, il lavoro, l’amore, gli amici e ciò che tieni per te.' },
      aspects: { title: 'Gli aspetti', body: 'Come i pianeti si parlano tra loro. Un angolo può descrivere un talento naturale, una tensione familiare o una scelta che torna sempre.' },
      'big-three': { title: 'I tuoi tre segni', body: 'Metti tutto insieme: il tuo Sole, la tua Luna e il tuo ascendente. Perché la versione di te che gli altri incontrano non sempre coincide con ciò che senti dentro.' },
    },
    housesLine: 'Dodici aree della vita, contate a partire dal tuo ascendente',
    bigThreeLine: 'Sole, Luna e ascendente, calcolati in pochi secondi',
    guides: (n) => `${n} guide`,
    pathEnd: {
      title: 'Poi leggi il tuo tema',
      body: 'Il tuo Sole, la tua Luna, il tuo ascendente, i tuoi pianeti, le tue case e i tuoi aspetti, calcolati dalla tua data, ora e luogo di nascita. Il calcolo avviene in modo riservato, nel tuo browser.',
      action: 'Calcola gratis il tuo tema natale',
    },
    library: { title: 'La biblioteca', lede: 'Tutte le guide di Zodiacs, ordinate come si legge un tema. Comincia da dove vuoi.', toc: 'Sezioni della biblioteca', more: 'Altre guide' },
    toc: { signs: 'Segni', planets: 'Pianeti', houses: 'Case', aspects: 'Aspetti', placements: 'Posizioni' },
    signs: {
      title: 'I dodici segni',
      lede: 'Ogni guida parla di personalità, amore, punti di forza e sfide, e di cosa significa il segno come Sole, Luna o ascendente.',
      dates: 'Date, elementi e pianeti governatori',
      now: 'Il Sole è qui adesso',
      line: (element, modality) => `Segno di ${IT_ELEMENT[element]}, ${IT_MODALITY[modality]}`,
    },
    planets: {
      lede: 'Il compito di ogni pianeta in un tema, dal Sole a Plutone, con il suo ciclo e i suoi domicili.',
      all: 'Tutte le guide dei pianeti',
      roles: {
        Sun: 'L’identità profonda, la vitalità e la direzione verso cui pende il resto del tema.',
        Moon: 'I bisogni, l’istinto e il modo in cui ricarichi le energie quando nessuno ti guarda.',
        Mercury: 'Come pensi, come parli e come colleghi i punti.',
        Venus: 'Ciò che ti attrae, ciò a cui dai valore e come attrai gli altri.',
        Mars: 'La spinta, il desiderio e ciò per cui vale la pena combattere.',
        Jupiter: 'La crescita, le convinzioni e il beneficio del dubbio.',
        Saturn: 'La struttura, i limiti e ciò che si conquista con calma.',
        Uranus: 'La rottura, l’indipendenza e l’uscita improvvisa dal copione.',
        Neptune: 'L’immaginazione, la nostalgia e la sfocatura dove dovrebbe esserci il confine.',
        Pluto: 'Il potere, le fini e la ricostruzione che viene dopo.',
      },
    },
    houses: {
      lede: 'Le dodici aree della vita, dal modo in cui ti presenti a ciò che tieni per te, contate a partire dall’ascendente.',
      all: 'Tutte le guide delle case',
      wheel: 'Le dodici case attorno a un tema natale, contate a partire dall’ascendente, a sinistra',
      you: 'tu',
      themes: [
        'Il modo in cui ti presenti.',
        'Ciò che hai, e quanto vale per te.',
        'Il traffico quotidiano di parole e commissioni.',
        'Da dove vieni, e dove approdi.',
        'Ciò che fai per il puro piacere di farlo.',
        'Le giornate, come le vivi davvero.',
        'La persona dall’altra parte del tavolo.',
        'Ciò che si condivide, si deve e si attraversa.',
        'Il confine più lontano di ciò che sai.',
        'Ciò per cui gli altri ti conoscono.',
        'La compagnia che scegli.',
        'Ciò che fai quando nessuno ti guarda.',
      ],
    },
    aspects: {
      lede: 'I cinque angoli maggiori tra i pianeti, e cosa dice ognuno sul modo in cui due parti di un tema vanno d’accordo.',
      all: 'Tutte le guide degli aspetti',
      themes: {
        conjunction: 'Due spinte, una sola voce.',
        sextile: 'Una facilità che aspetta di essere usata.',
        square: 'Un attrito che costruisce.',
        trine: 'Un flusso che non chiede nulla.',
        opposition: 'Una tensione che incontri negli altri.',
      },
    },
    placements: {
      lede: 'Ogni pianeta in ogni segno. Ecco quelli del cielo di oggi: dove si trovano adesso il Sole, la Luna, Mercurio, Venere e Marte.',
      all: 'Vedi tutte le posizioni',
      count: (n) => `${n} posizioni`,
      rising: (n) => `${n} ascendenti`,
      name: (planet, sign) => `${planet} in ${sign}`,
      risingName: (sign) => `Ascendente in ${sign}`,
    },
    more: {
      title: 'Altre guide',
      lede: 'Lo zodiaco cinese, il metodo per leggere qualsiasi tema, un argomento seguito dall’inizio alla fine e un glossario.',
      links: {
        'chinese-zodiac': 'Lo zodiaco cinese',
        'how-to-read': 'Come leggere un tema natale',
        communication: 'La comunicazione nel tuo tema',
        glossary: 'Glossario di astrologia',
      },
    },
    closing: {
      kicker: 'Quando vuoi',
      title: 'Ora leggi il tuo tema.',
      body: 'Tutto quello che c’è in questa biblioteca, applicato a te. La tua data, ora e luogo di nascita, calcolati in modo riservato nel tuo browser.',
      chart: 'Calcola gratis il tuo tema natale',
      rising: 'Scopri il tuo ascendente',
      reassure: 'Gratis e senza registrazione. I tuoi dati di nascita restano sul tuo dispositivo.',
    },
  },
};
