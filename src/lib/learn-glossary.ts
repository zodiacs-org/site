/**
 * The Spanish, Portuguese, French and Italian glossaries (ZOD-546): the
 * page's words here, each term's words in src/data/glossary-i18n/{locale}.json.
 * The pages are src/pages/{locale}/learn/glossary/[...glossary].astro, drawn
 * by src/components/learn/LocalizedGlossary.astro on the English glossary's
 * layout (src/components/learn/GlossaryBrowser.astro). A language's glossary
 * goes live with its Learn hubs, at its first published Learn article
 * (learnGlossaryLocales in src/lib/learn-translations.ts).
 *
 * Every term keeps the English slug as its anchor, so /es/learn/glossary/#orb
 * names the same term as /learn/glossary/#orb.
 */
import type { GlossaryCategory } from '../data/context-help';
import type { LearnTranslationLocale } from './learn-translations';
import es from '../data/glossary-i18n/es.json';
import pt from '../data/glossary-i18n/pt.json';
import fr from '../data/glossary-i18n/fr.json';
import it from '../data/glossary-i18n/it.json';

/** One term's words in a language. The fields follow the English entry: a plain line, a receipt and a link label exactly where it has them. */
export interface LocalizedGlossaryTerm {
  term: string;
  plainDefinition?: string;
  definition: string;
  receipt?: string;
  linkLabel?: string;
  /** Other spellings in this language the search box should find; the English words are searched too. */
  aliases?: readonly string[];
}

export const GLOSSARY_TRANSLATIONS: Readonly<Record<LearnTranslationLocale, Readonly<Record<string, LocalizedGlossaryTerm>>>> = { es, pt, fr, it };

export interface GlossaryPageCopy {
  /** The page title, with the count of terms. */
  title: (count: number) => string;
  description: string;
  headline: string;
  /** The breadcrumb's last step. */
  crumb: string;
  termSetName: string;
  /** "{lead} Rx, ASC {or} MC{after}", each abbreviation linked to its term. */
  lede: { lead: string; or: string; after: string };
  countLine: (count: number) => string;
  finderHeading: string;
  shown: string;
  searchLabel: string;
  placeholder: string;
  filterLabel: string;
  allTopics: string;
  moreTopics: string;
  clear: string;
  starterHeading: string;
  starterNote: string;
  azHeading: string;
  jump: string;
  empty: string;
  precise: string;
  related: string;
  categories: Record<GlossaryCategory, string>;
}

/** French sets a narrow no-break space before a semicolon, a colon, a question or an exclamation mark. */
const frenchSpacing = (text: string) => text.replace(/ ([;:?!])/gu, ' $1');
function french(copy: GlossaryPageCopy): GlossaryPageCopy {
  const fix = (value: unknown): unknown => typeof value === 'string'
    ? frenchSpacing(value)
    : typeof value === 'function'
      ? (...args: unknown[]) => frenchSpacing((value as (...a: unknown[]) => string)(...args))
      : value && typeof value === 'object'
        ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, fix(v)]))
        : value;
  return fix(copy) as GlossaryPageCopy;
}

export const GLOSSARY_PAGE_COPY: Record<LearnTranslationLocale, GlossaryPageCopy> = {
  es: {
    title: (count) => `Glosario de astrología: ${count} términos definidos | Zodiacs.org`,
    description: 'Las palabras de la astrología en lenguaje sencillo, con definiciones precisas de signos, partes de la carta, aspectos, ciclos, casas, planetas y sinastría.',
    headline: 'El glosario de astrología',
    crumb: 'Glosario',
    termSetName: 'Glosario de astrología de Zodiacs.org',
    lede: {
      lead: 'Empieza por la explicación sencilla y abre la definición precisa cuando la quieras. También puedes buscar abreviaturas como',
      or: 'o',
      after: '.',
    },
    countLine: (count) => `${count} términos · Español`,
    finderHeading: '¿Qué palabra has encontrado?',
    shown: 'términos visibles',
    searchLabel: 'Busca una palabra o una abreviatura',
    placeholder: 'Prueba sextil, Rx, ASC…',
    filterLabel: 'Filtra por tema',
    allTopics: 'Todos los temas',
    moreTopics: 'Más términos de astrología',
    clear: 'Borrar filtros',
    starterHeading: 'Empieza por estos términos',
    starterNote: 'Estos quince explican casi todo lo que encontrarás en tu primera carta natal.',
    azHeading: 'Referencia de la A a la Z',
    jump: 'Salta a una letra',
    empty: 'Ningún término coincide con esos filtros. Prueba con una palabra más corta o elige todos los temas.',
    precise: 'Definición precisa',
    related: 'Relacionados',
    categories: {
      setup: 'Datos de la carta',
      anatomy: 'Partes de la carta',
      aspect: 'Aspectos',
      dignity: 'Dignidades',
      timing: 'Ciclos y momentos',
      'sign-quality': 'Cualidades de los signos',
    },
  },
  pt: {
    title: (count) => `Glossário de astrologia: ${count} termos definidos | Zodiacs.org`,
    description: 'As palavras da astrologia em linguagem simples, com definições precisas de signos, partes do mapa, aspectos, ciclos, casas, planetas e sinastria.',
    headline: 'O glossário de astrologia',
    crumb: 'Glossário',
    termSetName: 'Glossário de astrologia do Zodiacs.org',
    lede: {
      lead: 'Comece pela explicação simples e abra a definição precisa quando quiser. Você também pode buscar abreviações como',
      or: 'ou',
      after: '.',
    },
    countLine: (count) => `${count} termos · Português`,
    finderHeading: 'Que palavra você encontrou?',
    shown: 'termos exibidos',
    searchLabel: 'Busque uma palavra ou uma abreviação',
    placeholder: 'Tente sextil, Rx, ASC…',
    filterLabel: 'Filtre por tema',
    allTopics: 'Todos os temas',
    moreTopics: 'Mais termos de astrologia',
    clear: 'Limpar filtros',
    starterHeading: 'Comece por estes termos',
    starterNote: 'Estes quinze explicam quase tudo o que você vai encontrar no seu primeiro mapa astral.',
    azHeading: 'Referência de A a Z',
    jump: 'Vá para uma letra',
    empty: 'Nenhum termo corresponde a esses filtros. Tente uma palavra mais curta ou escolha todos os temas.',
    precise: 'Definição precisa',
    related: 'Relacionados',
    categories: {
      setup: 'Dados do mapa',
      anatomy: 'Partes do mapa',
      aspect: 'Aspectos',
      dignity: 'Dignidades',
      timing: 'Ciclos e momentos',
      'sign-quality': 'Qualidades dos signos',
    },
  },
  fr: french({
    title: (count) => `Glossaire d’astrologie : ${count} termes définis | Zodiacs.org`,
    description: 'Les mots de l’astrologie en langage simple, avec des définitions précises des signes, du thème, des aspects, des cycles, des maisons et de la synastrie.',
    headline: 'Le glossaire d’astrologie',
    crumb: 'Glossaire',
    termSetName: 'Glossaire d’astrologie de Zodiacs.org',
    lede: {
      lead: 'Commence par l’explication simple, puis ouvre la définition précise quand tu en as besoin. Tu peux aussi chercher des abréviations comme',
      or: 'ou',
      after: '.',
    },
    countLine: (count) => `${count} termes · Français`,
    finderHeading: 'Quel mot cherches-tu ?',
    shown: 'termes affichés',
    searchLabel: 'Cherche un mot ou une abréviation',
    placeholder: 'Essaie sextile, Rx, ASC…',
    filterLabel: 'Filtrer par sujet',
    allTopics: 'Tous les sujets',
    moreTopics: 'Autres termes d’astrologie',
    clear: 'Effacer les filtres',
    starterHeading: 'Commence par ces termes',
    starterNote: 'Ces quinze termes expliquent l’essentiel de ce que tu croiseras dans un premier thème natal.',
    azHeading: 'Index de A à Z',
    jump: 'Aller à une lettre',
    empty: 'Aucun terme ne correspond à ces filtres. Essaie un mot plus court ou choisis tous les sujets.',
    precise: 'Définition précise',
    related: 'Voir aussi',
    categories: {
      setup: 'Données du thème',
      anatomy: 'Anatomie du thème',
      aspect: 'Aspects',
      dignity: 'Dignités',
      timing: 'Cycles et moments',
      'sign-quality': 'Qualités des signes',
    },
  }),
  it: {
    title: (count) => `Glossario di astrologia: ${count} termini definiti | Zodiacs.org`,
    description: 'Le parole dell’astrologia in linguaggio semplice, con definizioni precise di segni, parti del tema, aspetti, cicli, case, pianeti e sinastria.',
    headline: 'Il glossario di astrologia',
    crumb: 'Glossario',
    termSetName: 'Glossario di astrologia di Zodiacs.org',
    lede: {
      lead: 'Parti dalla spiegazione semplice, poi apri la definizione precisa quando ti serve. Puoi cercare anche abbreviazioni come',
      or: 'o',
      after: '.',
    },
    countLine: (count) => `${count} termini · Italiano`,
    finderHeading: 'Quale parola hai incontrato?',
    shown: 'termini visibili',
    searchLabel: 'Cerca una parola o un’abbreviazione',
    placeholder: 'Prova sestile, Rx, ASC…',
    filterLabel: 'Filtra per argomento',
    allTopics: 'Tutti gli argomenti',
    moreTopics: 'Altri termini di astrologia',
    clear: 'Cancella i filtri',
    starterHeading: 'Comincia da questi termini',
    starterNote: 'Questi quindici spiegano quasi tutto ciò che incontrerai in un primo tema natale.',
    azHeading: 'Riferimento dalla A alla Z',
    jump: 'Vai a una lettera',
    empty: 'Nessun termine corrisponde a questi filtri. Prova una parola più corta o scegli tutti gli argomenti.',
    precise: 'Definizione precisa',
    related: 'Correlati',
    categories: {
      setup: 'Dati del tema',
      anatomy: 'Anatomia del tema',
      aspect: 'Aspetti',
      dignity: 'Dignità',
      timing: 'Cicli e momenti',
      'sign-quality': 'Qualità dei segni',
    },
  },
};
