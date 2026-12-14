/**
 * The Spanish, Portuguese, French and Italian Learn hubs (planets, houses,
 * placements and aspects): their words. The pages are
 * src/pages/{locale}/learn/{section}/index.astro, all drawn by
 * src/components/learn/LocalizedLearnHub.astro on the English hubs' layout.
 * Which rows link to a translated article and which to the English one is
 * read from src/data/learn-translations.json, so the hubs follow each batch.
 */
import type { LearnTranslationLocale, LearnTranslationSection } from './learn-translations';

export const LEARN_HUB_SECTIONS = ['planets', 'houses', 'placements', 'aspects'] as const satisfies readonly LearnTranslationSection[];

/** The closing line: "{lead} [chart]{after} {next} [first] {and} [second]." */
export interface LearnHubNote {
  lead: string;
  chart: string;
  after: string;
  next: string;
}

export interface LearnHubSectionCopy {
  title: string;
  description: string;
  h1: string;
  intro: string;
  note: LearnHubNote;
  /** The two hubs the closing line continues to. */
  continueTo: readonly [LearnTranslationSection, LearnTranslationSection];
}

export interface LearnHubCopy {
  /** The Learn crumb, as on the translated articles. */
  learn: string;
  /** Each hub in running text, for the closing line: "las casas". */
  inText: Record<LearnTranslationSection, string>;
  and: string;
  /** A house in the list: "Casa 1". */
  house: (n: number) => string;
  /** The placements hub's lead, with its count of combinations. */
  placementsIntro: (count: number) => string;
  /** The line above a hub's list when some of its rows carry the English-only tag. */
  englishKey: string;
  /** The line above a hub's list when every one of its guides is English only, so no row repeats the tag. */
  englishAll: string;
  sections: Record<Exclude<LearnTranslationSection, 'placements'>, LearnHubSectionCopy>
    & Record<'placements', Omit<LearnHubSectionCopy, 'intro'>>;
}

/** French sets a narrow no-break space before a semicolon, a colon, a question or an exclamation mark. */
const frenchSpacing = (text: string) => text.replace(/ ([;:?!])/gu, ' $1');
function french(copy: LearnHubCopy): LearnHubCopy {
  const fix = (value: unknown): unknown => typeof value === 'string'
    ? frenchSpacing(value)
    : typeof value === 'function'
      ? (...args: unknown[]) => frenchSpacing((value as (...a: unknown[]) => string)(...args))
      : Array.isArray(value)
        ? value
        : value && typeof value === 'object'
          ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'continueTo' ? v : fix(v)]))
          : value;
  return fix(copy) as LearnHubCopy;
}

export const LEARN_HUB_COPY: Record<LearnTranslationLocale, LearnHubCopy> = {
  es: {
    learn: 'Aprende',
    inText: { planets: 'los planetas', houses: 'las casas', placements: 'las posiciones', aspects: 'los aspectos' },
    and: 'y',
    house: (n) => `Casa ${n}`,
    placementsIntro: (count) => `Una carta son diez planetas repartidos entre doce signos: ${count} combinaciones, cada una con su propio estilo. Busca las tuyas abajo y mira cómo se comporta cada planeta en cada signo.`,
    englishKey: 'Las guías marcadas con EN están por ahora en inglés.',
    englishAll: 'Estas guías están por ahora en inglés.',
    sections: {
      planets: {
        title: 'Los planetas en astrología: qué significa cada uno | Zodiacs.org',
        description: 'Qué significa cada planeta en una carta natal, del Sol a Plutón: diez guías en lenguaje sencillo, con su ciclo y sus regencias.',
        h1: 'Los planetas',
        intro: 'Una carta natal empieza con diez cuerpos en movimiento, y cada uno tiene una función distinta. El Sol describe la identidad y el rumbo; la Luna, el instinto y lo que te da calma. Mercurio se ocupa del pensamiento y el lenguaje, Venus de la atracción y el gusto, y Marte del esfuerzo y el deseo. Júpiter y Saturno amplían el marco hacia el crecimiento, los límites, el tiempo y las consecuencias. Urano, Neptuno y Plutón se mueven tan despacio que marcan a una generación, y se vuelven personales por la casa que ocupan y los aspectos que forman en una carta concreta. Un planeta nunca es una lectura completa por sí solo: su signo describe cómo actúa, su casa muestra dónde se nota y sus aspectos dicen qué partes de la carta lo apoyan o lo complican. Cada guía empieza por la función básica del planeta y sigue con su ciclo y sus regencias.',
        note: { lead: 'Cada uno tiene un signo, una casa y aspectos en tu carta.', chart: 'Calcula la tuya', after: ' para ver dónde cayeron.', next: 'O sigue con' },
        continueTo: ['houses', 'aspects'],
      },
      houses: {
        title: 'Las 12 casas en astrología: qué significa cada una | Zodiacs.org',
        description: 'Las doce casas de la carta natal explicadas con sencillez: dinero, hogar, trabajo, pareja, carrera y el resto de la vida, casa por casa.',
        h1: 'Las doce casas',
        intro: 'Las casas dividen una carta natal en doce áreas de la vida. En los sistemas de cuadrantes, como Placidus, la cúspide de la casa 1 es el grado exacto del ascendente. En las casas de signo entero, todo el signo del ascendente es la casa 1 y el ángulo cae en algún punto dentro de él. La casa 1 habla de ti y de tu manera de empezar; la secuencia sigue con el dinero, los hermanos, el hogar, la creatividad, el trabajo diario, la pareja, los recursos compartidos, las creencias, la reputación, la comunidad y el retiro. Los planetas describen qué ocurre, los signos describen cómo y las casas dicen dónde. Por eso un mismo Venus puede hablar de pareja, de carrera o de familia según la casa en la que esté. A diferencia de los signos de los planetas, las casas dependen de una hora y un lugar de nacimiento exactos, porque el horizonte recorre todo el zodiaco cada día. Ninguna casa es más afortunada ni más difícil que las demás: léelas como una rueda en la que cada casa responde a la que tiene enfrente.',
        note: { lead: 'Las casas necesitan tu hora de nacimiento.', chart: 'Calcula tu carta', after: ' para ver las doce con sus planetas.', next: 'O sigue con' },
        continueTo: ['planets', 'aspects'],
      },
      placements: {
        title: 'Posiciones: cada planeta en cada signo | Zodiacs.org',
        description: 'Las 120 posiciones de planeta en signo: cómo se comporta cada planeta en cada signo, con fechas de tránsito calculadas y las dignidades clásicas.',
        h1: 'Las posiciones',
        note: { lead: 'Las posiciones salen de tu fecha, hora y lugar de nacimiento.', chart: 'Calcula tu carta', after: ' para leer las que tienes.', next: 'O sigue con' },
        continueTo: ['planets', 'aspects'],
      },
      aspects: {
        title: 'Aspectos en astrología: conjunción, cuadratura, trígono y más | Zodiacs.org',
        description: 'Los cinco aspectos mayores de la carta natal explicados con sencillez: conjunción, sextil, cuadratura, trígono y oposición.',
        h1: 'Los aspectos',
        intro: 'Los aspectos son ángulos medidos entre planetas, y describen cómo se encuentran dos funciones de una carta. Una conjunción las pone en el mismo lugar; un sextil o un trígono les da un camino más fácil de una a otra; una cuadratura o una oposición crean una tensión que hay que manejar. Ninguno es una promesa simple de algo bueno o malo. La facilidad puede quedarse sin usar, y la fricción a menudo se convierte en una fuerza practicada. Cuanto más cerca está un aspecto de su ángulo exacto, menor es su orbe y más peso le suelen dar los astrólogos. El Sol y la Luna reciben orbes algo más amplios porque organizan una parte mayor de la carta. Empieza por los aspectos más cerrados de tu carta: suelen decir más que una larga lista de conexiones sueltas.',
        note: { lead: 'Mira los tuyos:', chart: 'la carta natal', after: ' muestra cada aspecto mayor con su orbe exacto.', next: 'O sigue con' },
        continueTo: ['planets', 'houses'],
      },
    },
  },
  pt: {
    learn: 'Aprenda astrologia',
    inText: { planets: 'os planetas', houses: 'as casas', placements: 'os posicionamentos', aspects: 'os aspectos' },
    and: 'e',
    house: (n) => `Casa ${n}`,
    placementsIntro: (count) => `Um mapa são dez planetas distribuídos por doze signos: ${count} combinações, cada uma com seu próprio jeito. Encontre as suas abaixo e veja como cada planeta age em cada signo.`,
    englishKey: 'Os guias marcados com EN estão por enquanto em inglês.',
    englishAll: 'Estes guias estão por enquanto em inglês.',
    sections: {
      planets: {
        title: 'Os planetas na astrologia: o que cada um significa | Zodiacs.org',
        description: 'O que cada planeta significa no mapa astral, do Sol a Plutão: dez guias em linguagem simples, com ciclos e regências.',
        h1: 'Os planetas',
        intro: 'Um mapa astral começa com dez corpos em movimento, e cada um tem uma função diferente. O Sol descreve a identidade e o rumo; a Lua, o instinto e o que traz conforto. Mercúrio cuida do pensamento e da linguagem, Vênus da atração e do gosto, e Marte do esforço e do desejo. Júpiter e Saturno ampliam o quadro para o crescimento, os limites, o tempo e as consequências. Urano, Netuno e Plutão andam tão devagar que marcam uma geração, e se tornam pessoais pela casa que ocupam e pelos aspectos que formam em um mapa específico. Um planeta nunca é uma leitura completa sozinho: o signo descreve como ele age, a casa mostra onde isso aparece e os aspectos dizem quais partes do mapa o apoiam ou o complicam. Cada guia começa pela função básica do planeta e segue com o ciclo e as regências.',
        note: { lead: 'Cada um tem um signo, uma casa e aspectos no seu mapa.', chart: 'Faça o seu', after: ' para ver onde eles caíram.', next: 'Ou continue com' },
        continueTo: ['houses', 'aspects'],
      },
      houses: {
        title: 'As 12 casas na astrologia: o que cada uma significa | Zodiacs.org',
        description: 'As doze casas do mapa astral explicadas de forma simples: dinheiro, lar, trabalho, parceria, carreira e o resto da vida, casa por casa.',
        h1: 'As doze casas',
        intro: 'As casas dividem o mapa astral em doze áreas da vida. Em sistemas de quadrantes, como o Placidus, a cúspide da casa 1 é o grau exato do ascendente. Nas casas de signo inteiro, o signo inteiro do ascendente é a casa 1 e o ângulo fica em algum ponto dentro dele. A casa 1 fala de você e do seu jeito de começar; a sequência segue com dinheiro, irmãos, lar, criatividade, trabalho do dia a dia, parceria, recursos compartilhados, crenças, reputação, comunidade e recolhimento. Os planetas descrevem o que acontece, os signos descrevem como e as casas dizem onde. Por isso a mesma Vênus pode falar de parceria, de carreira ou de família, conforme a casa em que está. Diferente dos signos dos planetas, as casas dependem de hora e local de nascimento exatos, porque o horizonte percorre o zodíaco inteiro todo dia. Nenhuma casa é mais sortuda ou mais difícil que as outras: leia as doze como uma roda em que cada casa responde à que fica à sua frente.',
        note: { lead: 'As casas precisam da sua hora de nascimento.', chart: 'Faça seu mapa', after: ' para ver as doze com os planetas dentro.', next: 'Ou continue com' },
        continueTo: ['planets', 'aspects'],
      },
      placements: {
        title: 'Posicionamentos: cada planeta em cada signo | Zodiacs.org',
        description: 'Os 120 posicionamentos de planeta em signo: como cada planeta age em cada signo, com datas de trânsito calculadas e as dignidades clássicas.',
        h1: 'Os posicionamentos',
        note: { lead: 'Os posicionamentos saem da sua data, hora e local de nascimento.', chart: 'Faça seu mapa', after: ' para ler os que você tem.', next: 'Ou continue com' },
        continueTo: ['planets', 'aspects'],
      },
      aspects: {
        title: 'Aspectos na astrologia: conjunção, quadratura, trígono e mais | Zodiacs.org',
        description: 'Os cinco aspectos maiores do mapa astral explicados de forma simples: conjunção, sextil, quadratura, trígono e oposição.',
        h1: 'Os aspectos',
        intro: 'Aspectos são ângulos medidos entre planetas, e descrevem como duas funções do mapa se encontram. Uma conjunção coloca as duas no mesmo lugar; um sextil ou um trígono abre um caminho mais fácil entre elas; uma quadratura ou uma oposição cria uma tensão que precisa ser administrada. Nenhum aspecto é uma promessa simples de bom ou ruim. A facilidade pode ficar sem uso, e o atrito muitas vezes vira uma força treinada. Quanto mais perto um aspecto está do ângulo exato, menor é o orbe e mais peso os astrólogos costumam dar a ele. O Sol e a Lua recebem orbes um pouco maiores porque organizam uma parte maior do mapa. Comece pelos aspectos mais fechados do seu mapa: eles costumam dizer mais do que uma lista longa de conexões soltas.',
        note: { lead: 'Veja os seus:', chart: 'o mapa astral', after: ' mostra cada aspecto maior com o orbe exato.', next: 'Ou continue com' },
        continueTo: ['planets', 'houses'],
      },
    },
  },
  fr: french({
    learn: 'Comprendre l’astrologie',
    inText: { planets: 'les planètes', houses: 'les maisons', placements: 'les placements', aspects: 'les aspects' },
    and: 'et',
    house: (n) => `Maison ${n}`,
    placementsIntro: (count) => `Un thème, ce sont dix planètes réparties dans douze signes : ${count} combinaisons, chacune avec sa propre manière. Trouve les tiennes ci-dessous et vois comment chaque planète agit dans chaque signe.`,
    englishKey: 'Les guides marqués EN sont pour l’instant en anglais.',
    englishAll: 'Ces guides sont pour l’instant en anglais.',
    sections: {
      planets: {
        title: 'Les planètes en astrologie : ce que signifie chacune | Zodiacs.org',
        description: 'Ce que signifie chaque planète dans un thème astral, du Soleil à Pluton : dix guides en mots simples, avec leur cycle et leurs maîtrises.',
        h1: 'Les planètes',
        intro: 'Un thème astral commence par dix corps en mouvement, et chacun a une fonction différente. Le Soleil décrit l’identité et la direction ; la Lune, l’instinct et ce qui rassure. Mercure s’occupe de la pensée et du langage, Vénus de l’attirance et du goût, Mars de l’effort et du désir. Jupiter et Saturne élargissent le cadre à la croissance, aux limites, au temps et aux conséquences. Uranus, Neptune et Pluton avancent si lentement qu’ils marquent une génération, puis deviennent personnels par la maison qu’ils occupent et les aspects qu’ils forment dans un thème précis. Une planète n’est jamais une lecture complète à elle seule : son signe décrit sa manière d’agir, sa maison montre où cela se voit, et ses aspects disent quelles parties du thème la soutiennent ou la compliquent. Chaque guide part de la fonction de base de la planète, puis passe à son cycle et à ses maîtrises.',
        note: { lead: 'Chacune a un signe, une maison et des aspects dans ton thème.', chart: 'Calcule le tien', after: ' pour voir où elles se trouvent.', next: 'Ou continue avec' },
        continueTo: ['houses', 'aspects'],
      },
      houses: {
        title: 'Les 12 maisons en astrologie : ce que signifie chacune | Zodiacs.org',
        description: 'Les douze maisons du thème astral expliquées simplement : argent, foyer, travail, couple, carrière et le reste de la vie, maison par maison.',
        h1: 'Les douze maisons',
        intro: 'Les maisons divisent un thème astral en douze domaines de la vie. Dans les systèmes par quadrants, comme Placidus, la pointe de la maison 1 est le degré exact de l’ascendant. En maisons en signes entiers, tout le signe de l’ascendant forme la maison 1 et l’angle se trouve quelque part à l’intérieur. La maison 1 parle de toi et de ta façon d’aborder les choses ; la suite passe par l’argent, la fratrie, le foyer, la créativité, le travail quotidien, le couple, les ressources partagées, les convictions, la réputation, les amis et le retrait. Les planètes décrivent ce qui se passe, les signes décrivent comment, et les maisons disent où. La même Vénus peut donc parler de couple, de carrière ou de famille selon la maison qu’elle occupe. Contrairement aux signes des planètes, les maisons dépendent d’une heure et d’un lieu de naissance exacts, parce que l’horizon parcourt tout le zodiaque chaque jour. Aucune maison n’est plus chanceuse ni plus difficile que les autres : lis-les comme une roue où chaque maison répond à celle d’en face.',
        note: { lead: 'Les maisons demandent ton heure de naissance.', chart: 'Calcule ton thème', after: ' pour voir les douze avec leurs planètes.', next: 'Ou continue avec' },
        continueTo: ['planets', 'aspects'],
      },
      placements: {
        title: 'Placements : chaque planète dans chaque signe | Zodiacs.org',
        description: 'Les 120 placements de planète en signe : comment chaque planète agit dans chaque signe, avec des dates de transit calculées et les dignités classiques.',
        h1: 'Les placements',
        note: { lead: 'Les placements viennent de ta date, de ton heure et de ton lieu de naissance.', chart: 'Calcule ton thème', after: ' pour lire ceux que tu as.', next: 'Ou continue avec' },
        continueTo: ['planets', 'aspects'],
      },
      aspects: {
        title: 'Les aspects en astrologie : conjonction, carré, trigone et plus | Zodiacs.org',
        description: 'Les cinq aspects majeurs du thème astral expliqués simplement : conjonction, sextile, carré, trigone et opposition.',
        h1: 'Les aspects',
        intro: 'Les aspects sont des angles mesurés entre les planètes, et ils décrivent la façon dont deux fonctions d’un thème se rencontrent. Une conjonction les place au même endroit ; un sextile ou un trigone leur ouvre un chemin plus facile l’une vers l’autre ; un carré ou une opposition crée une tension qu’il faut gérer. Aucun n’est une simple promesse de bien ou de mal. La facilité peut rester inutilisée, et la friction devient souvent une force exercée. Plus un aspect est proche de son angle exact, plus son orbe est petit et plus les astrologues lui donnent de poids. Le Soleil et la Lune reçoivent des orbes un peu plus larges, parce qu’ils organisent une plus grande part du thème. Commence par les aspects les plus serrés de ton thème : ils en disent souvent plus qu’une longue liste de liens lâches.',
        note: { lead: 'Regarde les tiens :', chart: 'le thème astral', after: ' donne chaque aspect majeur avec son orbe exact.', next: 'Ou continue avec' },
        continueTo: ['planets', 'houses'],
      },
    },
  }),
  it: {
    learn: 'Impara l’astrologia',
    inText: { planets: 'i pianeti', houses: 'le case', placements: 'le posizioni', aspects: 'gli aspetti' },
    and: 'e',
    house: (n) => `Casa ${n}`,
    placementsIntro: (count) => `Un tema sono dieci pianeti distribuiti in dodici segni: ${count} combinazioni, ognuna con il suo modo di fare. Trova le tue qui sotto e guarda come agisce ogni pianeta in ogni segno.`,
    englishKey: 'Le guide segnate con EN sono per ora in inglese.',
    englishAll: 'Queste guide sono per ora in inglese.',
    sections: {
      planets: {
        title: 'I pianeti in astrologia: cosa significa ognuno | Zodiacs.org',
        description: 'Cosa significa ogni pianeta nel tema natale, dal Sole a Plutone: dieci guide in parole semplici, con il ciclo e i domicili di ciascuno.',
        h1: 'I pianeti',
        intro: 'Un tema natale comincia da dieci corpi in movimento, e ognuno ha una funzione diversa. Il Sole descrive l’identità e la direzione; la Luna, l’istinto e ciò che dà conforto. Mercurio si occupa del pensiero e del linguaggio, Venere dell’attrazione e del gusto, Marte dello sforzo e del desiderio. Giove e Saturno allargano il quadro alla crescita, ai limiti, al tempo e alle conseguenze. Urano, Nettuno e Plutone si muovono così lentamente da segnare una generazione, e diventano personali attraverso la casa che occupano e gli aspetti che formano in un tema preciso. Un pianeta non è mai una lettura completa da solo: il segno descrive come agisce, la casa mostra dove si vede e gli aspetti dicono quali parti del tema lo sostengono o lo complicano. Ogni guida parte dalla funzione di base del pianeta, poi passa al suo ciclo e ai suoi domicili.',
        note: { lead: 'Ognuno ha un segno, una casa e degli aspetti nel tuo tema.', chart: 'Calcola il tuo', after: ' per vedere dove sono caduti.', next: 'Oppure continua con' },
        continueTo: ['houses', 'aspects'],
      },
      houses: {
        title: 'Le 12 case in astrologia: cosa significa ognuna | Zodiacs.org',
        description: 'Le dodici case del tema natale spiegate in modo semplice: denaro, casa, lavoro, coppia, carriera e il resto della vita, casa per casa.',
        h1: 'Le dodici case',
        intro: 'Le case dividono il tema natale in dodici aree della vita. Nei sistemi a quadranti, come Placidus, la cuspide della casa 1 è il grado esatto dell’ascendente. Nelle case a segno intero, tutto il segno dell’ascendente è la casa 1 e l’angolo cade in un punto al suo interno. La casa 1 parla di te e del tuo modo di cominciare; la sequenza prosegue con il denaro, i fratelli, la famiglia, la creatività, il lavoro quotidiano, la coppia, le risorse condivise, le convinzioni, la reputazione, gli amici e il ritiro. I pianeti descrivono cosa succede, i segni descrivono come e le case dicono dove. Per questo la stessa Venere può parlare di coppia, di carriera o di famiglia a seconda della casa in cui si trova. A differenza dei segni dei pianeti, le case dipendono da un’ora e da un luogo di nascita esatti, perché l’orizzonte attraversa tutto lo zodiaco ogni giorno. Nessuna casa è più fortunata o più difficile delle altre: leggile come una ruota in cui ogni casa risponde a quella che ha di fronte.',
        note: { lead: 'Le case richiedono l’ora di nascita.', chart: 'Calcola il tuo tema', after: ' per vederle tutte e dodici con i loro pianeti.', next: 'Oppure continua con' },
        continueTo: ['planets', 'aspects'],
      },
      placements: {
        title: 'Posizioni: ogni pianeta in ogni segno | Zodiacs.org',
        description: 'Le 120 posizioni di pianeta in segno: come agisce ogni pianeta in ogni segno, con date di transito calcolate e le dignità classiche.',
        h1: 'Le posizioni',
        note: { lead: 'Le posizioni vengono dalla tua data, ora e luogo di nascita.', chart: 'Calcola il tuo tema', after: ' per leggere quelle che hai.', next: 'Oppure continua con' },
        continueTo: ['planets', 'aspects'],
      },
      aspects: {
        title: 'Gli aspetti in astrologia: congiunzione, quadratura, trigono e altri | Zodiacs.org',
        description: 'I cinque aspetti maggiori del tema natale spiegati in modo semplice: congiunzione, sestile, quadratura, trigono e opposizione.',
        h1: 'Gli aspetti',
        intro: 'Gli aspetti sono angoli misurati tra i pianeti, e descrivono come si incontrano due funzioni del tema. Una congiunzione le mette nello stesso punto; un sestile o un trigono offrono loro una strada più facile l’una verso l’altra; una quadratura o un’opposizione creano una tensione da gestire. Nessuno è una semplice promessa di bene o di male. La facilità può restare inutilizzata, e l’attrito spesso diventa una forza allenata. Più un aspetto è vicino al suo angolo esatto, più piccola è la sua orbita e più peso gli danno di solito gli astrologi. Il Sole e la Luna ricevono orbite un po’ più ampie perché organizzano una parte più grande del tema. Comincia dagli aspetti più stretti del tuo tema: di solito dicono più di un lungo elenco di legami deboli.',
        note: { lead: 'Guarda i tuoi:', chart: 'il tema natale', after: ' mostra ogni aspetto maggiore con la sua orbita esatta.', next: 'Oppure continua con' },
        continueTo: ['planets', 'houses'],
      },
    },
  },
};
