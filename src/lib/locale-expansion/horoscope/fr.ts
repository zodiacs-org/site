/**
 * Horoscopes par période en français : demain, semaine, mois, amour, travail
 * et année. Écrit en français à partir des faits (./types.ts), sans traduire
 * l’anglais ni l’espagnol. Registre : tutoiement, phrases simples, ton posé ;
 * aucune promesse sur la santé, l’argent ou le destin. Aucun tiret long.
 * Typographie : apostrophe typographique ; les gabarits écrivent une espace
 * simple avant « : ; ? ! % », et frenchSpacing la rend fine et insécable
 * (U+202F) dans tout ce que le module rend, comme daily-copy/fr.ts.
 */
import { SIGNS, signBySlug, signName } from '../../signs';
import { aspectLabel, planetLabel } from '../../i18n/astrology';
import { aspectMeaning } from './fresh';
import { cap, dayMonth, dayMonthYear, loveByPlanet, monthName, monthYear, pick, utcClock, weekday, workSky } from './format';
import type {
  EventFact,
  Fact,
  HoroscopeLocaleModule,
  LocalizedPassage,
  MonthlyContext,
  PeriodContext,
  PeriodSurface,
  PositionFact,
} from './types';

const L = 'fr' as const;
const SIGN_ORDER = ['aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces'];
const idx = (slug: string) => SIGN_ORDER.indexOf(slug);

const sign = (slug: string) => signName(signBySlug(slug), L);
const planet = (body: string) => planetLabel(L, body);
/** Le Soleil et la Lune prennent l’article ; les planètes, non. */
const subject = (body: string) => (body === 'Sun' ? 'le Soleil' : body === 'Moon' ? 'la Lune' : planet(body));
/** "du Soleil", "de la Lune", "de Mercure", "d’Uranus" */
const ofBody = (body: string) => (body === 'Sun' ? 'du Soleil' : body === 'Moon' ? 'de la Lune'
  : /^[AEIOUYÉÈ]/u.test(planet(body)) ? `d’${planet(body)}` : `de ${planet(body)}`);

/** L’article de chaque signe : le Bélier, la Vierge, les Gémeaux. */
const ARTICLE: Record<string, 'le' | 'la' | 'les'> = {
  aries: 'le', taurus: 'le', gemini: 'les', cancer: 'le', leo: 'le', virgo: 'la',
  libra: 'la', scorpio: 'le', sagittarius: 'le', capricorn: 'le', aquarius: 'le', pisces: 'les',
};
const SLUG_BY_NAME = new Map(SIGNS.map((entry) => [signName(entry, L), entry.slug]));
/** Le slug d’un signe donné par son slug ou par son nom affiché ; undefined pour un nom inconnu. */
const slugOf = (key: string) => (ARTICLE[key] ? key : SLUG_BY_NAME.get(key));
/** Élision devant une voyelle ou un h : "d’Aries", "de Leo". */
const deName = (name: string) => (/^[aeiouyhâàéèêîôûAEIOUYHÂÀÉÈÊÎÔÛ]/u.test(name) ? `d’${name}` : `de ${name}`);
/** "le Bélier", "la Vierge", "les Gémeaux", à partir du slug ou du nom ; un nom inconnu reste tel quel. */
export const the = (key: string) => {
  const slug = slugOf(key);
  return slug ? `${ARTICLE[slug]} ${sign(slug)}` : key;
};
const The = (key: string) => cap(the(key));
/** "du Bélier", "de la Vierge", "des Gémeaux" ; "de Leo" pour un nom inconnu. */
export const of = (key: string) => {
  const slug = slugOf(key);
  return slug ? `${({ le: 'du', la: 'de la', les: 'des' } as const)[ARTICLE[slug]]} ${sign(slug)}` : deName(key);
};

/** "9 novembre", avec "1er" pour le premier du mois, comme l’écrit le français. */
const firstDay = (text: string) => text.replace(/^1 /, '1er ');
const date = (at: string) => firstDay(dayMonth(L, at));
const dateYear = (at: string) => firstDay(dayMonthYear(L, at));
const dayNum = (at: string) => (Number(at.slice(8, 10)) === 1 ? '1er' : String(Number(at.slice(8, 10))));
/** "du 2 au 8 novembre", ou "du 30 novembre au 6 décembre". */
const range = (from: string, through: string) => (from.slice(0, 7) === through.slice(0, 7)
  ? `du ${dayNum(from)} au ${date(through)}`
  : `du ${date(from)} au ${date(through)}`);

/**
 * Contractions et élisions obligatoires : "de le" devient "du", "à les"
 * devient "aux", "de" devant une voyelle devient "d’". Les gabarits ci-dessous
 * n’emploient jamais "le" ou "les" comme pronoms après "de" ou "à".
 */
const tidy = (text: string) => text
  .replace(/(?<!\p{L})à le (?=\p{L})/gu, 'au ')
  .replace(/(?<!\p{L})à les (?=\p{L})/gu, 'aux ')
  .replace(/(?<!\p{L})de le (?=\p{L})/gu, 'du ')
  .replace(/(?<!\p{L})de les (?=\p{L})/gu, 'des ')
  .replace(/(?<!\p{L})([Dd])e (?=[aeiouyéèêàâîôûAEIOUYÉÈÊÀÂÎÔÛ])/gu, '$1’')
  .replace(/(?<!\p{L})([Qq])ue (?=[aeiouéèêAEIOUÉÈÊ])/gu, '$1u’')
  .replace(/\s+/g, ' ')
  .trim();

const ORDINAL = ['', 'première', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième', 'neuvième', 'dixième', 'onzième', 'douzième'];

/** Ce que chaque maison solaire met sur la table, élément par élément, avec l’article. */
const THEME_PARTS: Record<number, string[]> = {
  1: ['ton image', 'tes initiatives', 'ta façon de te présenter'],
  2: ['tes valeurs', 'ce que tu possèdes', 'ce qui te rassure'],
  3: ['les échanges', 'les démarches', 'ton entourage proche'],
  4: ['le foyer', 'la famille', 'ta vie privée'],
  5: ['le plaisir', 'les amours', 'ce que tu crées par goût'],
  6: ['le travail quotidien', 'les habitudes', 'l’organisation'],
  7: ['le couple', 'les accords d’égal à égal'],
  8: ['les ressources partagées', 'les dettes', 'la confiance intime'],
  9: ['les voyages', 'les études', 'tes convictions'],
  10: ['la carrière', 'la réputation', 'ce que l’on voit de toi'],
  11: ['les amitiés', 'les groupes', 'tes projets d’avenir'],
  12: ['le repos', 'le retrait', 'ce qui travaille en silence'],
};
const joinAnd = (items: string[]) => (items.length > 1 ? `${items.slice(0, -1).join(', ')} et ${items.at(-1)}` : items.join(''));
/** "le repos, le retrait et ce qui travaille en silence" */
export const THEME: Record<number, string> = Object.fromEntries(
  Object.entries(THEME_PARTS).map(([house, parts]) => [house, joinAnd(parts)]),
);
/** "du repos, du retrait et de ce qui travaille en silence": le français répète la préposition. */
const deTheme = (house: number) => joinAnd(THEME_PARTS[house].map((part) => `de ${part}`));
/** "au repos, au retrait et à ce qui travaille en silence" */
const aTheme = (house: number) => joinAnd(THEME_PARTS[house].map((part) => `à ${part}`));

/** Le même domaine en bref, pour l’ouverture de la semaine, qui en nomme trois. */
const FOCUS_PARTS: Record<number, string[]> = {
  1: ['ton image'],
  2: ['tes valeurs'],
  3: ['les échanges'],
  4: ['le foyer', 'la famille'],
  5: ['le plaisir', 'la créativité'],
  6: ['le quotidien'],
  7: ['le couple'],
  8: ['les ressources partagées'],
  9: ['les études', 'les voyages'],
  10: ['la carrière'],
  11: ['les amitiés'],
  12: ['le repos'],
};
/** "du foyer et de la famille" */
const deFocus = (house: number) => joinAnd(FOCUS_PARTS[house].map((part) => `de ${part}`));

/** Titres courts pour les intertitres de l’année. */
const SHORT: Record<number, string> = {
  1: 'Image et initiatives',
  2: 'Valeurs et stabilité',
  3: 'Échanges et entourage',
  4: 'Foyer et famille',
  5: 'Plaisir et créativité',
  6: 'Quotidien et organisation',
  7: 'Couple et accords',
  8: 'Ressources partagées et intimité',
  9: 'Études et horizons',
  10: 'Carrière et réputation',
  11: 'Amitiés et projets',
  12: 'Repos et retrait',
};

/** Un premier geste concret par maison. */
const ADVICE: Record<number, string> = {
  1: 'Dis ce que tu veux lancer avant de réagir à ce que proposent les autres.',
  2: 'Demande-toi ce qui compte vraiment pour toi en ce moment, et protège-le.',
  3: 'Réponds au message en attente et mets par écrit ce qui a été convenu.',
  4: 'Regarde ce dont tu as besoin chez toi et prends le temps de t’en occuper avant d’accepter autre chose.',
  5: 'Accorde-toi un moment pour une activité faite par plaisir, sans viser de résultat.',
  6: 'Reprends la liste du jour et retires-en une tâche qui ne te revient pas.',
  7: 'Parle clairement à l’autre et pose la question au lieu de supposer.',
  8: 'Fais la part entre ce qui est à toi, ce qui est commun et ce qui est dû.',
  9: 'Lis, renseigne-toi ou prépare un déplacement : de quoi sortir de tes habitudes de pensée.',
  10: 'Termine ce que d’autres vont voir, et fais savoir qui l’a fait.',
  11: 'Écris à cet ami ou à ce groupe et fixe une date.',
  12: 'Garde une heure sans écran et laisse la journée ralentir.',
};

/** Un second regard sur la même maison, pour ne pas répéter le conseil. */
const REFINE: Record<number, string> = {
  1: 'Un petit changement dans ta façon de te présenter en dit plus qu’une grande annonce.',
  2: 'Avant de t’engager, demande-toi si ce choix aura encore du sens dans une semaine.',
  3: 'Relis ce que tu envoies : un mot mal placé peut coûter un après-midi.',
  4: 'Répare une chose précise à la maison plutôt que de planifier de grands travaux.',
  5: 'Laisse le jeu rester un jeu : tout n’a pas à devenir un projet.',
  6: 'Regarde une habitude devenue automatique et décide si tu veux la garder.',
  7: 'Un accord juste se reconnaît à ce que chacun sait ce qui lui revient.',
  8: 'Une conversation un peu inconfortable sur l’argent ou la confiance évite bien des soupçons.',
  9: 'Une idée nouvelle prend de la valeur quand tu la mets à l’épreuve dans du concret.',
  10: 'Choisis un objectif visible et mesure tes progrès sur des faits, pas sur des impressions.',
  11: 'Regarde quels groupes t’apportent vraiment quelque chose et lesquels tu suis par habitude.',
  12: 'Bien dormir et refermer des dossiers en suspens, c’est aussi avancer.',
};

/**
 * L’angle affectif de chaque maison. La page amour le lit juste après le
 * domaine de la même maison (« Le climat affectif se tourne vers le couple… »)
 * ou à côté de la phrase du signe : aucune ligne ne reprend un mot de l’un ou
 * de l’autre (ZOD-492).
 */
const LOVE: Record<number, string> = {
  1: 'Reste toi-même, sans mise en scène : c’est le naturel qui touche en ce moment.',
  2: 'La tendresse se voit dans le concret : un coup de main, un message, un moment réservé à l’autre.',
  3: 'Quelques mots simples valent mieux qu’une grande déclaration.',
  4: 'Le calme à la maison sert de socle : prends soin de l’espace que vous partagez.',
  5: 'L’envie de profiter est là : propose un moment qui vous fasse rire.',
  6: 'Partager les tâches sans tenir les comptes, c’est aussi une façon d’aimer.',
  7: 'Écouter l’autre jusqu’au bout compte plus qu’avoir le dernier mot.',
  8: 'La complicité grandit quand tu parles de ce qui compte vraiment pour toi.',
  9: 'Apporte du nouveau dans la relation : un lieu, une idée, un sujet inhabituel.',
  10: 'Veille à ce que le travail ne déborde pas sur vos soirées.',
  11: 'Les sorties à plusieurs font du bien à la relation en ce moment.',
  12: 'Certaines choses se disent mieux en tête-à-tête, sans se presser.',
};

/** L’angle professionnel de chaque maison ; comme LOVE, sans reprendre les mots du domaine ni ceux du signe (ZOD-492). */
const WORK: Record<number, string> = {
  1: 'Prends les devants sur une tâche qui porte ton nom.',
  2: 'Clarifie ce que tu apportes et ce sur quoi tu ne transiges pas.',
  3: 'Mails, appels et formalités demandent de l’ordre et des réponses rapides.',
  4: 'Organise l’endroit où tu travailles pour qu’il ne te vide pas de ton énergie.',
  5: 'Un projet créatif ou une proposition personnelle mérite ta meilleure heure.',
  6: 'Mets de l’ordre dans tes procédures et ton calendrier : la régularité porte plus loin qu’un coup de collier.',
  7: 'Négocie clairement avec associés, clients et partenaires.',
  8: 'Vérifie les budgets communs et ce qui dépend des autres.',
  9: 'Te former, publier ou élargir ton public porte ses fruits sur la durée.',
  10: 'Ce que tu livres parle pour toi : termine d’abord ce qui se voit le plus.',
  11: 'Les contacts et les collaborations ouvrent des portes.',
  12: 'Avance sur ce qui ne se voit pas encore, sans attendre d’applaudissements trop tôt.',
};

/** Un troisième conseil par maison, quand les deux premiers sont déjà sur la page. */
const EXTRA: Record<number, string> = {
  1: 'Choisis une seule chose à mettre en avant et laisse le reste attendre.',
  2: 'Repère ce qui te donne une vraie stabilité et appuie-toi dessus.',
  3: 'Pose la question directement plutôt que de la faire passer par quelqu’un d’autre.',
  4: 'Garde une soirée pour toi et pour les tiens, sans autre programme.',
  5: 'Fais une chose pour le plaisir de la faire, sans la montrer à personne.',
  6: 'Commence par la tâche la plus courte : elle dégage la suite.',
  7: 'Écoute la réponse jusqu’au bout avant de proposer la tienne.',
  8: 'Dis clairement ce que tu peux partager et ce que tu gardes pour toi.',
  9: 'Note une question qui t’intéresse vraiment et cherche une première réponse.',
  10: 'Fais le point sur ce qu’on attend de toi et sur ce que tu peux tenir.',
  11: 'Propose un projet commun simple, avec une date.',
  12: 'Referme un dossier en attente avant d’en ouvrir un autre.',
};

/** Un second angle professionnel par maison, pour la page travail. */
const WORK2: Record<number, string> = {
  1: 'Montre clairement ce que tu apportes, sans attendre qu’on le remarque.',
  2: 'Rappelle-toi ce qui donne du sens à ton travail et tiens-y.',
  3: 'Un message clair au bon moment évite une réunion de plus.',
  4: 'Protège ton espace de travail des interruptions inutiles.',
  5: 'Garde une place pour une idée à toi dans le projet en cours.',
  6: 'Simplifie une méthode qui te fait perdre du temps chaque jour.',
  7: 'Mets par écrit ce qui a été convenu avec un collègue ou un client.',
  8: 'Clarifie qui dépend de qui avant de promettre un délai.',
  9: 'Une formation courte ou une lecture ciblée peut éclairer la suite.',
  10: 'Dis à qui de droit où tu en es, sans attendre l’échéance.',
  11: 'Un échange avec une personne d’un service voisin peut débloquer la situation.',
  12: 'Termine sans bruit ce qui doit l’être : les résultats parleront ensuite.',
};

/** La première ligne de la liste qui n’est pas encore sur la page ; aucune ligne de conseil ne paraît deux fois. */
const fresh = (used: Set<string>, ...options: string[]) => {
  const line = options.find((option) => !used.has(option)) ?? options[0];
  used.add(line);
  return line;
};
const adviceFor = (used: Set<string>, h: number) => fresh(used, ADVICE[h], REFINE[h], EXTRA[h]);

/** Ce qui réussit le mieux à chaque signe, en une phrase. */
const KEY: Record<string, string> = {
  aries: `${The('aries')} gagne à faire un premier pas net plutôt qu’à courir dans tous les sens.`,
  taurus: `${The('taurus')} avance mieux à son rythme, sans céder ce qui le rassure vraiment.`,
  gemini: `Pour ${the('gemini')}, la clarté vient d’une seule conversation, choisie et menée jusqu’au bout.`,
  cancer: `Pour ${the('cancer')}, prendre soin des autres ne veut pas dire tout porter : tes propres besoins comptent aussi.`,
  leo: `${The('leo')} rayonne davantage quand le fond est prêt avant la mise en scène.`,
  virgo: `${The('virgo')} n’a pas besoin de tout corriger : une seule chose bien faite suffit.`,
  libra: `Pour ${the('libra')}, l’équilibre arrive quand tu dis ce que tu préfères au lieu de deviner ce que veulent les autres.`,
  scorpio: `La force ${of('scorpio')}, c’est de savoir quoi garder et quoi lâcher, sans drame.`,
  sagittarius: `${The('sagittarius')} tire plus d’une direction claire que de dix pistes ouvertes.`,
  capricorn: `Pour ${the('capricorn')}, le progrès se mesure en pas que l’on peut tenir.`,
  aquarius: `Pour ${the('aquarius')}, une idée prend sa valeur quand elle trouve un endroit concret où s’appliquer.`,
  pisces: `Pour ${the('pisces')}, des limites claires protègent la sensibilité au lieu de l’éteindre.`,
};

/** Le fil de chaque signe pour l’année. */
const YEAR: Record<string, string> = {
  aries: 'Cette année récompense l’élan qui dure : commencer te vient facilement, c’est finir qui compte.',
  taurus: 'Cette année te demande de revoir ce qui te donne vraiment de la sécurité et de lâcher ce qui n’est qu’habitude.',
  gemini: 'Cette année tourne autour du choix : moins de fronts ouverts, plus de conversations qui aboutissent.',
  cancer: 'Cette année parle de prendre soin sans t’épuiser, et de faire de ton chez-toi un refuge plutôt qu’une corvée.',
  leo: 'Cette année t’apprend à distinguer être vu et être reconnu, et met en valeur ce qui aurait du sens même sans public.',
  virgo: 'Cette année demande de l’ordre sans perfectionnisme : améliorer ce qui compte et laisser filer le reste.',
  libra: 'Cette année met tes accords à l’épreuve : lesquels sont justes, lesquels tiennent seulement pour éviter un conflit.',
  scorpio: 'Cette année parle de confiance : à qui tu l’accordes, ce que tu partages et ce que tu choisis de garder pour toi.',
  sagittarius: 'Cette année t’invite à transformer ta curiosité en un plan, avec des dates.',
  capricorn: 'Cette année confirme ce que tu as construit et montre quelle structure ne te sert plus.',
  aquarius: 'Cette année relie tes idées aux bonnes personnes : les projets grandissent à plusieurs.',
  pisces: 'Cette année t’aide à donner forme à ce que tu pressens, avec des limites qui te protègent.',
};

/**
 * La dernière phrase de l’année, propre à chaque signe : les trois dates du
 * point final sont les mêmes pour les douze signes, la consigne ne l’est pas
 * (ZOD-492).
 */
const YEAR_CLOSE: Record<string, string> = {
  aries: 'L’exercice de l’année pour le Bélier : commencer par ce qui est faisable et laisser de côté le grand geste.',
  taurus: 'L’exercice de l’année pour le Taureau : conserver ce qui tient et ne changer que ce qui ne marche plus.',
  gemini: 'L’exercice de l’année pour les Gémeaux : formuler la question avant de demander un avis de plus.',
  cancer: 'L’exercice de l’année pour le Cancer : distinguer ce qui mérite d’être protégé de ce qui est seulement familier.',
  leo: 'L’exercice de l’année pour le Lion : soigner ce que tu fais plus que la façon dont on le regarde.',
  virgo: 'L’exercice de l’année pour la Vierge : régler l’erreur qui revient et s’arrêter avant que l’exigence ne tourne à la sévérité.',
  libra: 'L’exercice de l’année pour la Balance : faire une offre juste, une seule fois, puis laisser la réponse parler.',
  scorpio: 'L’exercice de l’année pour le Scorpion : partir des faits connus avant de prêter un sens à ce qui reste caché.',
  sagittarius: 'L’exercice de l’année pour le Sagittaire : rattacher la grande idée à un rendez-vous, un brouillon ou une étape mesurable.',
  capricorn: 'L’exercice de l’année pour le Capricorne : définir la base indispensable avant d’accepter une obligation de plus.',
  aquarius: 'L’exercice de l’année pour le Verseau : expliquer ton expérience de façon que quelqu’un d’autre puisse la refaire.',
  pisces: 'L’exercice de l’année pour les Poissons : traduire un ressenti en une demande, une esquisse ou une pause.',
};

const KIND_LOVE: Record<string, string> = {
  aries: `En amour, ${the('aries')} a besoin de franchise et de place pour bouger.`,
  taurus: `En amour, ${the('taurus')} fait davantage confiance à la constance qu’aux promesses.`,
  gemini: `En amour, ${the('gemini')} ont besoin de conversation et de surprise à parts égales.`,
  cancer: `En amour, ${the('cancer')} s’ouvre quand il se sent en lieu sûr.`,
  leo: `En amour, ${the('leo')} brille quand l’admiration circule dans les deux sens.`,
  virgo: `En amour, ${the('virgo')} s’exprime par des attentions qui tombent juste.`,
  libra: `En amour, ${the('libra')} cherche la réciprocité, pas seulement l’harmonie.`,
  scorpio: `En amour, ${the('scorpio')} a besoin de vérité avant d’intensité.`,
  sagittarius: `En amour, ${the('sagittarius')} veut faire route à deux sans perdre sa liberté.`,
  capricorn: `En amour, ${the('capricorn')} croit ce qui se prouve avec le temps.`,
  aquarius: `En amour, ${the('aquarius')} a besoin d’amitié au sein du couple.`,
  pisces: `En amour, ${the('pisces')} donnent beaucoup : il est juste qu’ils reçoivent aussi.`,
};

const KIND_WORK: Record<string, string> = {
  aries: `Au travail, ${the('aries')} donne le meilleur quand il peut ouvrir la voie.`,
  taurus: `Au travail, ${the('taurus')} est à l’aise avec des délais réalistes et des moyens clairs.`,
  gemini: `Au travail, ${the('gemini')} excellent quand ils peuvent expliquer et faire le lien.`,
  cancer: `Au travail, ${the('cancer')} s’investit pleinement quand l’équipe se sent soutenue.`,
  leo: `Au travail, la visibilité sert ${the('leo')} quand le dossier est solide.`,
  virgo: `Au travail, ${the('virgo')} est efficace quand elle peut améliorer une méthode précise.`,
  libra: `Au travail, ${the('libra')} est à son meilleur quand elle arbitre et équilibre les intérêts.`,
  scorpio: `Au travail, ${the('scorpio')} excelle quand il peut creuser un sujet à fond.`,
  sagittarius: `Au travail, ${the('sagittarius')} tient la distance quand il voit le but.`,
  capricorn: `Au travail, ${the('capricorn')} s’appuie sur des objectifs mesurables.`,
  aquarius: `Au travail, ${the('aquarius')} apporte le plus quand il propose une autre façon de faire.`,
  pisces: `Au travail, ${the('pisces')} s’engagent quand ce qu’ils font a un sens clair.`,
};

/**
 * Le cadre d’un aspect : les maisons qu’il relie. Chaque tournure ouvre sur
 * d’autres mots, pour que les aspects d’un même mois ne commencent pas pareil.
 */
const ASPECT_FRAMES = (h1: number, h2: number) => [
  `Deux domaines sont en jeu : d’un côté ${THEME[h1]}, de l’autre ${THEME[h2]}.`,
  `L’aspect relie ${THEME[h1]} ${aTheme(h2)}.`,
  `D’une part ${THEME[h1]}, d’autre part ${THEME[h2]} : les deux sont concernés.`,
  `Le lien se fait entre ${FOCUS_PARTS[h1][0]} et ${FOCUS_PARTS[h2][0]}.`,
];
/** Les deux corps dans la même maison. */
const ASPECT_FRAMES_ONE = (h: number) => [
  `Tout se joue autour ${deTheme(h)}.`,
  `L’aspect reste dans un seul domaine : ${THEME[h]}.`,
  `Un seul domaine est concerné : ${THEME[h]}.`,
];
/** Le ton de chaque type d’aspect, en trois tournures qui se suffisent à elles-mêmes. */
const ASPECT_TONES: Record<string, string[]> = {
  conjunction: [
    'Les deux forces agissent ensemble.',
    'Leurs effets s’additionnent : un seul geste peut compter double.',
    'Ce qui bouge à un endroit entraîne le reste.',
  ],
  sextile: [
    'C’est une ouverture discrète : saisis-la en faisant un petit pas concret.',
    'Une occasion modeste se présente : un pas concret suffit à en profiter.',
    'Une porte s’entrouvre ; il suffit d’un petit geste pour la franchir.',
  ],
  square: [
    'Ça frotte : ajuste un point avant de forcer le reste.',
    'Une tension demande un réglage plutôt qu’un passage en force.',
    'Mieux vaut corriger un détail que pousser plus fort.',
  ],
  trine: [
    'Les choses circulent bien : bon moment pour avancer sans forcer.',
    'Tout s’enchaîne plus facilement que d’habitude : profites-en pour avancer.',
    'Le terrain est favorable : un effort modeste porte loin.',
  ],
  opposition: [
    'Chaque élan tire de son côté : cherche le juste milieu.',
    'Il faut trouver l’équilibre entre deux demandes contraires.',
    'Plutôt que de choisir un camp, cherche ce qui peut satisfaire l’un et l’autre.',
  ],
};

/** Quatre façons de dire le tournant d’une éclipse, chacune avec sa propre fin. */
const ECLIPSE_LINES: Array<(theme: string) => string> = [
  (theme) => `Un tournant pour ${theme} : mieux vaut ne rien trancher ce jour-là.`,
  (theme) => `Ce jour-là marque un tournant pour ${theme} : laisse les décisions mûrir quelques jours.`,
  (theme) => `Une étape se ferme ou s’ouvre pour ${theme} : observe avant d’agir.`,
  (theme) => `Quelque chose bascule pour ${theme}, sans qu’il faille décider sur-le-champ.`,
];

const SLOW_YEARS = new Set(['Saturn', 'Uranus', 'Neptune', 'Pluto']);

function houseIn(house: number): string {
  return `ta ${ORDINAL[house]} maison`;
}

/** "la Lune est en Scorpion, dans ta troisième maison" */
function positionClause(fact: PositionFact): string {
  const rx = fact.retrograde ? ' rétrograde' : '';
  return `${subject(fact.body)} est${rx} en ${sign(fact.sign)}, dans ${houseIn(fact.house)}`;
}

/** Une phrase sur l’événement, sans la date. */
function eventClause(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  switch (fact.eventKind) {
    case 'ingress':
      return `${subject(fact.body!)} entre en ${where}`;
    case 'station':
      return fact.eventType === 'retrograde'
        ? `${subject(fact.body!)} devient rétrograde en ${where}`
        : `${subject(fact.body!)} reprend sa marche directe en ${where}`;
    case 'lunation':
      return fact.eventType === 'full' ? `c’est la Pleine Lune en ${where}` : `c’est la Nouvelle Lune en ${where}`;
    case 'eclipse':
      return fact.eventType === 'solar' ? `une éclipse de Soleil a lieu en ${where}` : `une éclipse de Lune a lieu en ${where}`;
    case 'aspect': {
      const a = subject(fact.a!);
      const b = subject(fact.b!);
      const type = fact.eventType ?? 'conjunction';
      if (type === 'conjunction') return `${a} forme une conjonction avec ${b}`;
      if (type === 'opposition') return `${a} s’oppose à ${b}`;
      return `${a} forme un ${aspectLabel(L, type)} avec ${b}`;
    }
  }
}

/** Le même événement en titre court, pour la liste du ciel et les dates à noter. */
function eventTitle(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  switch (fact.eventKind) {
    // Des noms, comme le reste de la liste : "Entrée du Soleil en Capricorne", "Station directe de Saturne en Bélier".
    case 'ingress': return `Entrée ${ofBody(fact.body!)} en ${where}`;
    case 'station': return `Station ${fact.eventType === 'retrograde' ? 'rétrograde' : 'directe'} ${ofBody(fact.body!)} en ${where}`;
    case 'lunation': return `${fact.eventType === 'full' ? 'Pleine Lune' : 'Nouvelle Lune'} en ${where}`;
    case 'eclipse': return `Éclipse ${fact.eventType === 'solar' ? 'solaire' : 'lunaire'} en ${where}`;
    case 'aspect': return `${cap(planet(fact.a!))} ${aspectLabel(L, fact.eventType ?? 'conjunction')} ${planet(fact.b!)}`;
  }
}

/**
 * Les variantes du sens de l’événement dans la maison où il tombe. La première
 * lue dépend du jour ; freshMeaning passe à la suivante quand la tournure est
 * déjà sur la page, pour qu’un même paragraphe ne répète pas une phrase.
 */
function meaningVariants(fact: EventFact): string[] {
  const h = fact.houses[0];
  if (!h) return [];
  const theme = THEME[h];
  switch (fact.eventKind) {
    case 'ingress':
      if (fact.body === 'Jupiter') {
        return [
          `Pendant un an environ, l’accent se porte sur ${theme}.`,
          `Une année s’ouvre pour ${theme}.`,
        ];
      }
      if (fact.body && SLOW_YEARS.has(fact.body)) {
        return [
          `Une longue période s’ouvre pour ${theme}.`,
          `Pendant plusieurs années, l’accent revient souvent sur ${theme}.`,
          `C’est le début d’un long chapitre pour ${theme}.`,
        ];
      }
      return [
        `Pendant les semaines qui suivent, l’attention se porte sur ${theme}.`,
        `Les projecteurs se tournent vers ${theme}.`,
        `Pendant quelques semaines, tes journées font plus de place ${aTheme(h)}.`,
        `Jusqu’au prochain changement de signe, l’accent est mis sur ${theme}.`,
        `Pour quelques semaines, ${theme} passent au premier plan.`,
      ];
    case 'station':
      return fact.eventType === 'retrograde'
        ? [
          `C’est le moment de revoir ${theme} avant de t’engager dans du neuf.`,
          `Reviens sans te presser sur ce qui touche ${aTheme(h)}.`,
          `Réexamine ${theme}, et corrige ce qui doit l’être.`,
        ]
        : [
          `Ce qui était à l’arrêt du côté ${deTheme(h)} se remet en mouvement.`,
          `L’élan revient pour ${theme}.`,
          `Les décisions reportées sur ${theme} peuvent de nouveau avancer.`,
        ];
    case 'lunation':
      return fact.eventType === 'full'
        ? [
          `Ce qui mûrissait du côté ${deTheme(h)} arrive à son terme.`,
          `Un aboutissement se dessine pour ${theme}.`,
        ]
        : [
          `Bon point de départ pour ${theme}.`,
          `Un nouveau cycle commence pour ${theme}.`,
        ];
    case 'eclipse':
      return ECLIPSE_LINES.map((line) => line(theme));
    case 'aspect':
      // Le cadre et le ton se choisissent à part (aspectMeaningFor).
      return [];
  }
}

/** La tournure d’une variante, sans le domaine : deux événements de même genre ne la répètent pas. */
const variantKey = (fact: EventFact, index: number) => `${fact.eventKind}:${fact.eventKind === 'ingress'
  ? (fact.body === 'Jupiter' ? 'jupiter' : SLOW_YEARS.has(fact.body ?? '') ? 'slow' : 'fast')
  : fact.eventKind === 'eclipse' ? 'any' : fact.eventType}:${index}`;

const daySeed = (fact: EventFact, shift: number) => Number(fact.at.slice(8, 10)) + Number(fact.at.slice(5, 7)) + shift;

/** Un aspect : le cadre (ses maisons) et le ton (son type), chacun dans une tournure pas encore lue sur la page. */
function aspectMeaningFor(fact: EventFact, used: Set<string> | undefined, shift: number): string {
  const [h1, h2] = fact.houses;
  if (!h1) return '';
  const two = Boolean(h2 && h2 !== h1);
  const type = fact.eventType ?? 'conjunction';
  return aspectMeaning(two ? ASPECT_FRAMES(h1, h2) : ASPECT_FRAMES_ONE(h1), ASPECT_TONES[type] ?? [], type, two, daySeed(fact, shift), used);
}

/** Ce que l’événement veut dire, dans la variante que donne le jour. */
function eventMeaning(fact: EventFact, shift = 0): string {
  if (fact.eventKind === 'aspect') return aspectMeaningFor(fact, undefined, shift);
  const variants = meaningVariants(fact);
  if (!variants.length) return '';
  return pick(variants, daySeed(fact, shift));
}

/** Le sens de l’événement, dans une tournure pas encore lue sur la page ; sinon rien, le fait daté suffit. */
function freshMeaning(fact: EventFact, used: Set<string> | undefined, shift = 0): string {
  if (!used) return eventMeaning(fact, shift);
  if (fact.eventKind === 'aspect') return aspectMeaningFor(fact, used, shift);
  const variants = meaningVariants(fact);
  const day = daySeed(fact, shift);
  for (let k = 0; k < variants.length; k += 1) {
    const index = (((day + k) % variants.length) + variants.length) % variants.length;
    const key = variantKey(fact, index);
    if (!used.has(key)) {
      used.add(key);
      return variants[index];
    }
  }
  return '';
}

const timed = (fact: EventFact) => fact.eventKind === 'lunation' || fact.eventKind === 'eclipse' || fact.eventKind === 'aspect';

function factSentence(fact: Fact, when: 'today' | 'tomorrow' | 'dated', used?: Set<string>): string {
  if (fact.kind === 'position') {
    // Une position déjà dite sur la page ne se répète pas.
    const key = `position:${fact.body}:${fact.at}`;
    if (used?.has(key)) return '';
    used?.add(key);
    return when === 'tomorrow' ? `Demain, ${positionClause(fact)}.` : `${cap(positionClause(fact))}.`;
  }
  const at = timed(fact) ? `Le ${date(fact.at)}, à ${utcClock(fact.at)},` : `Le ${date(fact.at)},`;
  return `${at} ${eventClause(fact)}. ${freshMeaning(fact, used)}`.trim();
}

const firstHouse = (facts: Fact[]) => facts.find((fact) => fact.kind === 'position')?.house
  ?? (facts.find((fact) => fact.kind === 'event') as EventFact | undefined)?.houses[0] ?? 1;

// ── Les surfaces ──

/**
 * Le domaine du jour sur la page de demain, juste avant le conseil de la même
 * maison : THEME, sauf là où THEME et ce conseil partagent un mot (« le
 * plaisir » puis « par plaisir », « les groupes » puis « ce groupe »). La
 * semaine et le mois gardent THEME (ZOD-492).
 */
const DAY_THEME: Record<number, string> = {
  ...THEME,
  5: 'les amours, la créativité et les loisirs',
  10: 'la carrière, la réputation et ta place au travail',
  11: 'tes réseaux et tes projets d’avenir',
};

/** Un mot par domaine pour relier deux positions déjà dites, choisi pour ne pas reprendre le conseil voisin. */
const LINK: Record<number, string> = {
  1: 'ton image', 2: 'tes valeurs', 3: 'les échanges', 4: 'la famille', 5: 'la créativité', 6: 'le quotidien',
  7: 'le couple', 8: 'les ressources partagées', 9: 'les voyages', 10: 'la carrière', 11: 'tes projets d’avenir', 12: 'le repos',
};

const CLOSE_TOMORROW = [
  'Prépare dès ce soir le premier geste : la journée démarrera plus légèrement.',
  'Note ce soir ce que tu ne veux pas oublier demain.',
  'Ce qui peut attendre après-demain attendra.',
  'Commence par ce qui ne dépend que de toi.',
  'Garde une marge dans ton agenda pour l’imprévu.',
];

function tomorrow(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  // « Demain » ouvre la première position de la page, pas chacune : la page dit déjà de quel jour il s’agit (ZOD-492).
  let opened = false;
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const advice = adviceFor(used, h);
    const sentences = facts.map((fact) => {
      if (fact.kind !== 'position') return factSentence(fact, 'dated', used);
      const line = factSentence(fact, opened ? 'dated' : 'tomorrow', used);
      if (line) opened = true;
      return line;
    }).filter(Boolean);
    if (!sentences.length) {
      // Tous les faits du passage sont déjà dits, et leurs domaines aussi : on les relie en bref, sans redonner leur liste (ZOD-492).
      const houses = [...new Set(facts.map((fact) => (fact.kind === 'position' ? fact.house : fact.houses[0])).filter(Boolean))];
      sentences.push(houses.length > 1
        ? `Pour finir, fais le lien entre ${LINK[houses[0]]} et ${LINK[houses[1]]}.`
        : `Tout tourne encore autour de ${LINK[h]}.`);
    }
    if (index === 0) {
      return { text: `${sentences.join(' ')} Cela met au premier plan ${DAY_THEME[h]}. ${advice} ${KEY[s]}` };
    }
    if (index === ctx.passages.length - 1) {
      return { text: `${sentences.join(' ')} ${advice} ${pick(CLOSE_TOMORROW, idx(s))}` };
    }
    return { text: `${sentences.join(' ')} ${advice}` };
  });
}

const CLOSE_WEEK = [
  'Pour le bilan du dimanche, retiens une chose qui a fonctionné et une autre que tu changerais.',
  'Avant que la semaine suivante commence, décide ce que tu ne referas pas.',
  'Termine la semaine sur quelque chose de fini, même petit.',
  'Garde le dimanche soir pour remettre de l’ordre, pas pour rattraper tout le retard.',
];

function weekly(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  const last = ctx.passages.length - 1;
  return ctx.passages.map(({ facts, index }) => {
    const moons = facts.filter((fact): fact is PositionFact => fact.kind === 'position');
    if (index === 0 && moons.length >= 2) {
      const [start, ...rest] = moons;
      const end = rest.at(-1)!;
      const mid = rest.length > 1 ? rest[0] : undefined;
      // Positions de midi UTC, pas l’heure du changement de signe : elles disent où est la Lune ce jour-là, jamais le jour où elle entre.
      // La Lune reste le sujet de chaque phrase ; les domaines sont dits en bref, les passages suivants les détaillent.
      const midText = mid ? ` ${cap(weekday(L, mid.at))}, elle est déjà dans le secteur ${deFocus(mid.house)}.` : '';
      return {
        text: `La semaine ${range(ctx.from, ctx.through)} s’ouvre avec la Lune en ${sign(start.sign)}, dans le secteur ${deFocus(start.house)}.${midText} La semaine s’achève avec la Lune dans le secteur ${deFocus(end.house)}. ${KEY[s]}`,
      };
    }
    const h = firstHouse(facts);
    const event = facts.find((fact): fact is EventFact => fact.kind === 'event');
    if (event) return { text: factSentence(event, 'dated', used) };
    const advice = adviceFor(used, h);
    if (index === 1) return { text: `Les premiers jours, porte ton attention sur ${THEME[h]}. ${advice}` };
    if (index === last) return { text: `La semaine se referme sur ${THEME[h]}. ${advice} ${pick(CLOSE_WEEK, idx(s))}` };
    return { text: `En milieu de semaine, l’attention se déplace vers ${THEME[h]}. ${advice}` };
  });
}

const LOVE_CLOSE = [
  'Une question sincère éclaire plus qu’une supposition.',
  'Remarque ce qui rend vos moments ensemble plus légers.',
  'Pas besoin de tout régler aujourd’hui : il suffit de ne rien cacher.',
  'Dis ce dont tu as besoin en une phrase simple.',
  'Un geste tenu vaut mieux qu’une promesse de plus.',
];

function love(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  return loveByPlanet(ctx.passages, (facts, venus) => {
    const h = firstHouse(facts);
    const sentences = facts.map((fact) => factSentence(fact, 'dated', used)).join(' ');
    if (venus) return { text: `${sentences} ${fresh(used, LOVE[h])} ${KIND_LOVE[s]}` };
    // La ligne de la maison vers laquelle va le climat, propre à chaque signe ; si elle est déjà sur la page, une ligne
    // de fin qui tourne avec le signe. Avant, la fin tournait avec signe et maison ensemble, et la Lune, dans un même
    // signe pour tous, donnait la même phrase aux douze signes (ZOD-492).
    const start = idx(s) % LOVE_CLOSE.length;
    const closers = [...LOVE_CLOSE.slice(start), ...LOVE_CLOSE.slice(0, start)];
    return { text: `${sentences} Le climat affectif se tourne vers ${THEME[h]}. ${fresh(used, LOVE[h], ...closers)}` };
  });
}

const WORK_CLOSE = [
  'Une tâche bouclée vaut mieux que trois commencées.',
  'Note où tu en es avant de passer à autre chose.',
  'Demande une précision plutôt que de deviner ce qu’on attend de toi.',
];

function career(ctx: PeriodContext): LocalizedPassage[] {
  const s = ctx.sign;
  const used = new Set<string>();
  return ctx.passages.map(({ facts, index }) => {
    const h = firstHouse(facts);
    const sentences = workSky(facts, (fact) => factSentence(fact, 'dated', used), (sun, other) =>
      `Le Soleil et ${subject(other.body)}${other.retrograde ? ' rétrograde' : ''} sont en ${sign(sun.sign)}, dans ${houseIn(sun.house)}.`);
    if (index === 0) return { text: `${sentences} ${fresh(used, WORK[h], WORK2[h])} ${KIND_WORK[s]}` };
    // « L’autre point d’attention » seulement s’il y en a un autre : dans la même maison que le premier passage, le domaine reste le même (ZOD-492).
    const focus = h === firstHouse(ctx.passages[0]?.facts ?? [])
      ? `Le même domaine reste en tête : ${THEME[h]}.`
      : `L’autre point d’attention : ${THEME[h]}.`;
    return { text: `${sentences} ${focus} ${fresh(used, WORK2[h], WORK[h])} ${pick(WORK_CLOSE, idx(s))}` };
  });
}

// ── L’année ──

const QUARTERS: Array<[number, number]> = [[1, 3], [4, 6], [7, 9], [10, 12]];

/** Les maisons d’un passage, de la plus citée à la moins citée. */
function rankedHouses(facts: Fact[]): number[] {
  const counts = new Map<number, number>();
  for (const fact of facts) {
    const houses = fact.kind === 'position' ? [fact.house] : fact.houses;
    for (const house of houses) counts.set(house, (counts.get(house) ?? 0) + 1);
  }
  return [...counts.entries()].sort((left, right) => right[1] - left[1] || left[0] - right[0]).map(([house]) => house);
}

/** "au foyer et à la famille", "à ton image" (tidy contracte). */
const aFocus = (house: number) => joinAnd(FOCUS_PARTS[house].map((part) => `à ${part}`));

/**
 * Où tombe un événement de l’année, en bref et en quatre tournures qui tournent
 * sur la page. Le domaine complet n’est dit qu’une fois, en tête du trimestre ;
 * un événement dans le secteur qui vient d’être nommé dit « dans ce même
 * secteur » au lieu de le redonner (ZOD-492).
 */
const SECTOR_TAILS: Array<(house: number) => string> = [
  (house) => `, dans le secteur ${deFocus(house)}`,
  (house) => `, du côté ${deFocus(house)}`,
  (house) => ` : cela concerne ${joinAnd(FOCUS_PARTS[house])}`,
  (house) => `, ce qui touche ${aFocus(house)}`,
];

/**
 * Ce que l’on peut faire dans ce secteur, sans le renommer : la phrase suit la
 * date, qui vient de le situer. Chaque ligne paraît au plus une fois par page ;
 * quand le genre de l’événement n’en a plus, la date et son secteur suffisent
 * (ZOD-492).
 */
const YEAR_ACTIONS: Record<string, string[]> = {
  'station:retrograde': [
    'Prends le temps d’y revenir avant d’aller plus loin.',
    'Là, mieux vaut vérifier que foncer.',
    'Reprends ce qui y a été fait trop vite.',
  ],
  'station:direct': [
    'Ce qui y coinçait peut se débloquer.',
    'Tu peux y reprendre le fil.',
    'Les décisions en attente y retrouvent de l’élan.',
  ],
  eclipse: [
    'Un tournant s’y prépare ; inutile de trancher dans la foulée.',
    'Quelques jours de recul valent mieux qu’une décision à chaud.',
  ],
  'ingress:jupiter': ['L’accent y reste pendant environ un an.'],
  'ingress:slow': ['C’est là que l’accent se pose pour des années.'],
  'ingress:fast': ['Pour quelques semaines, l’attention s’y porte.'],
  'lunation:full': ['Une étape s’y achève.'],
  'lunation:new': ['Un nouveau départ s’y dessine.'],
};

const actionKind = (fact: EventFact) => (fact.eventKind === 'ingress'
  ? `ingress:${fact.body === 'Jupiter' ? 'jupiter' : SLOW_YEARS.has(fact.body ?? '') ? 'slow' : 'fast'}`
  : fact.eventKind === 'eclipse' ? 'eclipse' : `${fact.eventKind}:${fact.eventType}`);

/**
 * Les événements d’un trimestre : la date, le fait, son secteur en bref, puis,
 * s’il en reste une, une ligne d’action. `named` est la maison que la phrase
 * précédente vient de nommer.
 */
function quarterEvents(events: EventFact[], named: number, used: Set<string>, turn: { n: number }): string {
  let previous = named;
  let same = 0;
  const tailed = new Set<number>();
  let leadBack = 0;
  let again = 0;
  return events.map((fact) => {
    const house = fact.houses[0];
    let where = '';
    if (house && house === previous) {
      // Deux fois de suite dans le même secteur : la seconde dit « toujours », pas « même » une deuxième fois.
      where = same % 2 === 0 ? ', dans ce même secteur' : ', toujours dans ce secteur';
      same += 1;
    } else if (house && house === named) {
      // Le secteur que la tête du trimestre vient de détailler : on y renvoie sans redonner ses mots.
      where = leadBack === 0 ? ', dans le secteur du trimestre' : ', là encore dans le secteur du trimestre';
      leadBack += 1;
    } else if (house && tailed.has(house)) {
      // Un secteur déjà situé plus haut dans le paragraphe : « à nouveau », pas la même tournure une deuxième fois.
      where = again % 2 === 0 ? `, à nouveau dans le secteur ${deFocus(house)}` : `, encore du côté ${deFocus(house)}`;
      again += 1;
    } else if (house) {
      where = SECTOR_TAILS[turn.n % SECTOR_TAILS.length](house);
      turn.n += 1;
      tailed.add(house);
    }
    if (house) previous = house;
    const action = (YEAR_ACTIONS[actionKind(fact)] ?? []).find((line) => !used.has(line));
    if (action) used.add(action);
    return `Le ${date(fact.at)}, ${eventClause(fact)}${where}.${action ? ` ${action}` : ''}`;
  }).join(' ');
}

/** L’événement en bref, dans une phrase : "station rétrograde de Mars en Vierge", "éclipse de Soleil en Verseau". */
function eventShort(fact: EventFact): string {
  const where = fact.sign ? sign(fact.sign) : '';
  switch (fact.eventKind) {
    case 'ingress': return `entrée ${ofBody(fact.body!)} en ${where}`;
    case 'station': return `station ${fact.eventType === 'retrograde' ? 'rétrograde' : 'directe'} ${ofBody(fact.body!)} en ${where}`;
    case 'eclipse': return `éclipse ${fact.eventType === 'solar' ? 'de Soleil' : 'de Lune'} en ${where}`;
    // La Pleine Lune, la Nouvelle Lune et les aspects commencent par un nom propre : leur titre convient tel quel.
    case 'lunation':
    case 'aspect': return eventTitle(fact);
  }
}

/** "le 10 janvier (station rétrograde de Mars en Vierge), … et le 24 décembre (…)" */
function dateRun(events: EventFact[]): string {
  const dates = events.map((fact) => `le ${date(fact.at)} (${eventShort(fact)})`);
  return dates.length > 1 ? `${dates.slice(0, -1).join(', ')} et ${dates.at(-1)}` : dates.join('');
}

const THEMED_HEADINGS = [
  'Amour, amitié et accords clairs',
  'Travail, argent et autorité durable',
  'Foyer, repos et vie privée',
  'Ton propre cap',
];

const THEMED_LEADS = [
  'Dans tes relations, fie-toi aux actes : une parole tenue, un coup de main, une soirée gardée pour l’autre.',
  'Pour la carrière et l’argent, tiens compte de tes forces, du temps dont tu disposes et de ce que tu livres, pas seulement de l’envie.',
  'Chez toi, protège l’essentiel : le sommeil, l’espace et du temps sans obligation.',
  'Sur le plan personnel, grandir n’a de sens que si cela change une décision concrète.',
];

/** L’entrée des dates de chaque section, chacune la sienne : la même formule quatre fois de suite se remarque. */
const THEMED_DATES = ['À retenir', 'Côté calendrier', 'Les repères de l’année', 'Dans ton agenda'];

const COUNT = ['', 'une', 'deux', 'trois', 'quatre'];

function yearly(ctx: PeriodContext, year: string): LocalizedPassage[] {
  const s = ctx.sign;
  const headed = new Set<number>();
  const used = new Set<string>();
  const turn = { n: idx(s) };
  return ctx.passages.map(({ facts, index }) => {
    const events = facts.filter((fact): fact is EventFact => fact.kind === 'event');
    if (index === 0) {
      // La date seule : le premier trimestre la redonne avec son secteur, inutile de l’expliquer deux fois (ZOD-492).
      const first = events[0];
      const firstText = first ? ` La première date à noter est le ${date(first.at)} : ${eventClause(first)}.` : '';
      return { heading: `L’année ${year} ${of(s)}`, text: `${YEAR[s]}${firstText}` };
    }
    if (index >= 1 && index <= 4) {
      const [from, to] = QUARTERS[index - 1];
      // Deux trimestres ne partagent jamais un intertitre : on prend la maison suivante la plus citée.
      const ranked = rankedHouses(facts);
      const h = ranked.find((house) => !headed.has(house)) ?? ranked[0] ?? 1;
      headed.add(h);
      const lead = pick([
        `Ce trimestre tourne autour ${deTheme(h)}.`,
        `Ces mois-ci, l’accent porte sur ${THEME[h]}.`,
        `Ce trimestre met l’accent sur ${THEME[h]}.`,
        `Sur ces trois mois, tout ramène ${aTheme(h)}.`,
      ], index, idx(s));
      return {
        heading: tidy(`De ${monthName(L, from)} à ${monthName(L, to)} : ${SHORT[h].toLowerCase()}`),
        text: `${lead} ${quarterEvents(events, h, used, turn)} ${fresh(used, REFINE[h], EXTRA[h])}`.trim(),
      };
    }
    if (index >= 5 && index <= 8) {
      const k = index - 5;
      const extra = k === 0 ? KIND_LOVE[s] : k === 1 ? KIND_WORK[s] : k === 3 ? KEY[s] : '';
      // Ces dates ont déjà été données, avec leur secteur, dans les trimestres : ici, une seule phrase, sans les répéter (ZOD-448).
      const dates = events.length ? `${THEMED_DATES[k]} : ${dateRun(events)}.` : '';
      return { heading: THEMED_HEADINGS[k], text: `${THEMED_LEADS[k]} ${extra} ${dates}` };
    }
    // Le compte suit les dates données : trois dans le programme, moins si deux coïncident (ZOD-492).
    const count = COUNT[events.length] ?? String(events.length);
    return {
      heading: `${cap(count)} date${events.length > 1 ? 's' : ''} pour faire le point`,
      text: `Note ${count} date${events.length > 1 ? 's' : ''} pour voir où en est ton année : ${dateRun(events)}. ${events.length > 1 ? 'À chacune' : 'Ce jour-là'}, écris ce qui a changé et ce que tu veux garder. ${YEAR_CLOSE[s]}`,
    };
  });
}

function periodRaw(ctx: PeriodContext): LocalizedPassage[] {
  switch (ctx.surface) {
    case 'tomorrow': return tomorrow(ctx);
    case 'weekly': return weekly(ctx);
    case 'love': return love(ctx);
    case 'career': return career(ctx);
    case 'yearly-2027': return yearly(ctx, '2027');
  }
}

function period(ctx: PeriodContext): LocalizedPassage[] {
  return periodRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

// ── Le mois ──

const CLOSE_MONTH = [
  'En fin de mois, retiens une chose qui a fonctionné et une autre que tu changerais.',
  'Avant le mois suivant, décide ce que tu ne veux pas répéter.',
  'Termine le mois sur quelque chose de fini, même petit.',
];

function monthlyRaw(ctx: MonthlyContext): LocalizedPassage[] {
  const s = ctx.sign;
  const label = monthYear(L, ctx.month);
  const lunations = ctx.events.filter((fact) => fact.eventKind === 'lunation' || fact.eventKind === 'eclipse');
  const stations = ctx.events.filter((fact) => fact.eventKind === 'station');
  const ingresses = ctx.events.filter((fact) => fact.eventKind === 'ingress');
  const aspects = ctx.events.filter((fact) => fact.eventKind === 'aspect').slice(0, 4);
  const lead = lunations[0];
  const used = new Set<string>();
  const passages: LocalizedPassage[] = [{
    text: `${cap(label)} pour ${the(s)}. Les maisons sont comptées depuis ton signe solaire, qui occupe la première maison. ${lead ? `Le mois tourne autour ${deTheme(lead.houses[0])}.` : ''} ${KEY[s]}`,
  }];
  if (lunations.length) passages.push({ heading: 'Les lunaisons du mois', text: lunations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (stations.length) passages.push({ heading: 'Planètes qui changent de sens', text: stations.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (ingresses.length) passages.push({ heading: 'Changements de signe', text: ingresses.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  if (aspects.length) passages.push({ heading: 'Aspects exacts', text: aspects.map((fact) => factSentence(fact, 'dated', used)).join(' ') });
  const close = lead ? ADVICE[lead.houses[0]] : REFINE[1];
  passages.push({ heading: 'Pour finir le mois', text: `${close} ${pick(CLOSE_MONTH, idx(s))}` });
  return passages;
}

function monthly(ctx: MonthlyContext): LocalizedPassage[] {
  return monthlyRaw(ctx).map((passage) => ({ ...passage, text: tidy(passage.text) }));
}

/** Une espace fine insécable (U+202F) avant « : ; ? ! % », dans chaque texte que rend le module. */
export function frenchSpacing<T>(value: T): T {
  if (typeof value === 'string') return value.replace(/ ([:;?!%])/gu, '\u202f$1') as T;
  if (Array.isArray(value)) return value.map((item) => frenchSpacing(item)) as T;
  if (typeof value === 'function') {
    const render = value as (...args: unknown[]) => unknown;
    return ((...args: unknown[]) => frenchSpacing(render(...args))) as T;
  }
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, frenchSpacing(item)])) as T;
  }
  return value;
}

// ── La page ──

type ChromeCtx = { surface: PeriodSurface | 'monthly'; from: string; through: string; month?: string };

/** "Horoscope Bélier de demain, 9 novembre", la tête de la description. */
function headline(name: string, ctx: ChromeCtx): string {
  switch (ctx.surface) {
    case 'tomorrow': return `Horoscope ${name} de demain, ${date(ctx.from)}`;
    case 'weekly': return `Horoscope ${name} de la semaine ${range(ctx.from, ctx.through)}`;
    case 'monthly': return `Horoscope ${name} de ${monthYear(L, ctx.month!)}`;
    case 'love': return `Horoscope amour ${name} du ${date(ctx.from)}`;
    case 'career': return `Horoscope travail ${name} du ${date(ctx.from)}`;
    case 'yearly-2027': return `Horoscope ${name} 2027`;
  }
}

export const fr: HoroscopeLocaleModule = {
  locale: L,
  period: frenchSpacing(period),
  monthly: frenchSpacing(monthly),
  chrome: frenchSpacing<HoroscopeLocaleModule['chrome']>({
    title: (name, ctx) => {
      switch (ctx.surface) {
        case 'tomorrow': return `Horoscope ${name} de demain, ${date(ctx.from)}`;
        case 'weekly': return `Horoscope ${name} de la semaine du ${date(ctx.from)}`;
        case 'monthly': return `Horoscope mensuel ${name}, ${monthYear(L, ctx.month!)}`;
        case 'love': return `Horoscope amour ${name} du jour`;
        case 'career': return `Horoscope travail ${name} du jour`;
        case 'yearly-2027': return `Horoscope ${name} 2027`;
      }
    },
    h1: (name, ctx) => {
      switch (ctx.surface) {
        case 'tomorrow': return `Horoscope ${name} de demain`;
        case 'weekly': return `Horoscope ${name} de la semaine`;
        case 'monthly': return `Horoscope ${name} du mois`;
        case 'love': return `Horoscope amour ${name}`;
        case 'career': return `Horoscope travail ${name}`;
        case 'yearly-2027': return `Horoscope ${name} 2027`;
      }
    },
    description: (name, ctx) => tidy(`${headline(name, ctx)} : écrit à partir du ciel calculé, avec les positions, les lunaisons et les dates exactes. Les maisons sont comptées depuis ton signe solaire.`),
    periodLabel: {
      today: 'Aujourd’hui', tomorrow: 'Demain', weekly: 'Semaine', monthly: 'Mois', love: 'Amour', career: 'Travail', 'yearly-2026': '2026', 'yearly-2027': '2027',
    },
    crumbs: 'Horoscopes',
    switchAria: 'Choisis la période',
    skyHeading: 'Le ciel derrière cette lecture',
    skyIntro: 'Chaque phrase s’appuie sur ces données, calculées pour midi UTC ou à la minute exacte de l’événement.',
    skyRow: (fact) => (fact.kind === 'position'
      ? `${cap(planet(fact.body))}${fact.retrograde ? ' rétrograde' : ''} en ${sign(fact.sign)}, maison ${fact.house} · ${dateYear(fact.at)}`
      : `${eventTitle(fact)} · ${dateYear(fact.at)}, ${utcClock(fact.at)}`),
    moreHeading: 'Plus pour ton signe',
    signGuide: (name) => `Guide ${of(name)}`,
    pairs: (name) => `Compatibilité ${of(name)}`,
    calculator: 'Calcule ton thème astral',
    otherSigns: 'Les autres signes',
    method: 'Les maisons sont comptées depuis ton signe solaire (maisons solaires en signes entiers). Les heures sont en UTC.',
    // A narrow no-break space keeps the number and "%" on one line (owner-approved, ZOD-416).
    confidence: (value) => `Confiance de lecture ${value} %`,
    confidenceNote: 'Le chiffre dit à quel point les données de la lecture sont détaillées (ici, le signe solaire seul), pas la probabilité que quelque chose arrive.',
    faq: (name, surface) => [
      {
        q: `D’où vient l’horoscope ${of(name)} ?`,
        a: 'Des positions calculées des planètes et de la Lune pour ces dates. Chaque phrase s’appuie sur une donnée du ciel, et la liste qui suit la lecture les donne toutes ; les maisons sont comptées depuis ton signe solaire.',
      },
      {
        q: surface === 'weekly' ? 'Quelle semaine couvre-t-il ?'
          : surface === 'monthly' ? 'Quel mois couvre-t-il ?'
            : surface === 'yearly-2027' ? 'Quelle période couvre-t-il ?'
              : 'Quand est-il mis à jour ?',
        a: surface === 'weekly'
          ? 'La semaine va du lundi au dimanche, en heure UTC, et se renouvelle chaque lundi.'
          : surface === 'monthly'
            ? 'Le mois civil, en UTC. Celui du mois suivant paraît le 1er.'
            : surface === 'yearly-2027'
              // La réponse nomme l’année et ses bornes (ZOD-492).
              ? 'Toute l’année 2027, du 1er janvier au 31 décembre. Les dates et les heures sont données en UTC.'
              : 'Il est recalculé chaque jour, avec le même ciel que l’édition quotidienne.',
      },
      {
        q: 'Est-ce utile si je ne connais pas mon heure de naissance ?',
        a: 'Oui. Cette lecture n’utilise que le signe solaire. Avec ta date, ton heure et ton lieu de naissance, tu peux calculer ton thème astral complet et connaître ton ascendant.',
      },
    ],
  }),
};
