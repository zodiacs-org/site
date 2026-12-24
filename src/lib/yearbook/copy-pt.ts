/**
 * "Seu almanaque de 2027": the Brazilian Portuguese words of the 2027
 * almanac. Importing this module registers them (defineAlmanacWords), so only
 * the Portuguese page and its island carry them. It fills the shape English
 * sets (./copy.ts, AlmanacWords) key for key; nothing here is a word-for-word
 * rendering.
 *
 * Sign names, planet names, the reading confidence label and its note, the
 * forecast line and the line about a missing birth time are Your 2027 sky's
 * own Portuguese (src/lib/year-sky/copy-pt.ts), so the two pages and their
 * calendar files say the same thing the same way. The Moon and Venus are
 * feminine, as there: "sua Lua", "Vênus retrógrada".
 *
 * House rules, as in ./copy.ts: plain, warm and dry; você, as the rest of the
 * Portuguese site; no em or en dashes; no health, money, betting or
 * guarantees; nothing about tokens or markets. No price, payment or locked
 * month: the checkout speaks English only (./edition.ts, ALMANAC_OFFER_LOCALES).
 */
import '../year-sky/copy-pt';
import { yearSkyWords } from '../year-sky/copy';
import type { ScorePoint, SlowPlanet } from '../year-score/core';
import type { DriverTone } from '../year-score/reading';
import type { ScoreTier } from '../year-score/tier';
import { defineAlmanacWords, type AlmanacLead, type AlmanacWords, type MonthCharacter } from './copy';
import { dayLanguage, type DayAspect, type DayClock, type DayEclipse, type DayTemplates, type MoonCourse, type MoonWhen } from './day-words';

const Y = yearSkyWords('pt');
const P = (body: string) => Y.planet(body);
const S = (sign: string) => Y.signName(sign);

const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const decimal = (value: string) => value.replace('.', ',');
const list = (items: readonly string[]) => Y.list([...items]);

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const NUMBERS = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze'];
const NUMBERS_FEMININE: Record<number, string> = { 1: 'uma', 2: 'duas' };
/** "cinco" for 5; "uma" and "duas" before a feminine noun; digits from 13 on. */
const number = (count: number, feminine = false) => (feminine ? NUMBERS_FEMININE[count] : undefined) ?? NUMBERS[count] ?? String(count);

const monthOf = (date: string) => MONTHS[Number(date.slice(5, 7)) - 1];
const dayOf = (date: string) => Number(date.slice(8, 10));
/** The first of a month is "1º", as Brazilian Portuguese writes it. */
const dayNumber = (day: number) => (day === 1 ? '1º' : String(day));

/** "12 de janeiro" for 2027-01-12. */
const dayName = (date: string) => `${dayNumber(dayOf(date))} de ${monthOf(date)}`;
/** "Terça-feira, 12 de janeiro". */
const weekdayName = (date: string) => `${cap(WEEKDAYS[new Date(`${date}T12:00:00Z`).getUTCDay()])}, ${dayName(date)}`;
/** "6, 12 e 25 de janeiro": days of one month, in order. */
function dayList(dates: readonly string[]): string {
  const sorted = [...dates].sort();
  if (!sorted.length) return '';
  return `${list(sorted.map((date) => dayNumber(dayOf(date))))} de ${monthOf(sorted[0])}`;
}
/** "o dia 3 de janeiro", "os dias 3 e 18 de janeiro". */
const daysPhrase = (dates: readonly string[]) => `${dates.length === 1 ? 'o dia' : 'os dias'} ${dayList(dates)}`;

/** Bodies spoken of as feminine in Portuguese astrology, as Your 2027 sky has them. */
const FEMININE = new Set(['Moon', 'Venus']);
/** "retrógrado" or "retrógrada", by the body's gender. */
const agree = (body: string, masculine: string, feminine: string) => (FEMININE.has(body) ? feminine : masculine);

const POINT_WORDS: Record<ScorePoint, string> = {
  Sun: 'seu senso de direção',
  Moon: 'sua vida em casa e seu humor',
  Mercury: 'seus planos e conversas',
  Venus: 'sua proximidade com as pessoas e o que você valoriza',
  Mars: 'sua energia e sua garra',
};

const LEAD_VERB: Record<DriverTone, Record<string, string>> = {
  support: { conjunction: 'encontra', sextile: 'apoia', trine: 'apoia', square: 'encontra', opposition: 'encontra' },
  mixed: { conjunction: 'exige mais de', sextile: 'exige mais de', trine: 'exige mais de', square: 'exige mais de', opposition: 'exige mais de' },
  pressure: { conjunction: 'pressiona', sextile: 'pressiona', trine: 'pressiona', square: 'pressiona', opposition: 'tensiona' },
};

const LEAD_PHRASE: Record<SlowPlanet, Record<DriverTone, string>> = {
  Jupiter: { support: 'espaço para crescer e ajuda que chega com facilidade', mixed: 'um crescimento que pede moderação', pressure: 'um crescimento que pede moderação' },
  Saturn: { support: 'trabalho constante que se sustenta', mixed: 'trabalho constante que se sustenta', pressure: 'uma fase que recompensa a paciência e a persistência' },
  Uranus: { support: 'portas abertas para as mudanças que você escolher', mixed: 'mudanças que pedem planos flexíveis', pressure: 'mudanças que pedem que você mantenha os planos flexíveis' },
  Neptune: { support: 'uma fase mais suave e imaginativa', mixed: 'detalhes que pedem uma segunda conferida', pressure: 'detalhes que pedem uma segunda conferida antes de você se comprometer' },
  Pluto: { support: 'uma mudança constante, desde a base', mixed: 'uma mudança profunda que leva o seu tempo', pressure: 'um momento para soltar o que já não serve' },
};

const REFLECTION: Record<ScorePoint | 'none', Record<DriverTone, string>> = {
  Sun: {
    support: 'Em que você colocaria o seu nome neste mês, se confiasse no momento?',
    mixed: 'Onde um passo menor serviria melhor a você do que um grande?',
    pressure: 'Qual compromisso merece o seu esforço constante, e o que pode esperar?',
  },
  Moon: {
    support: 'O que deixa a sua casa leve agora, e como você pode manter mais disso?',
    mixed: 'Como é uma boa noite em casa neste mês?',
    pressure: 'Onde você precisa de mais descanso, e o que abriria espaço para ele?',
  },
  Mercury: {
    support: 'Qual conversa ou plano está pronto para andar?',
    mixed: 'Qual plano precisa de mais uma conversa antes de andar?',
    pressure: 'O que precisa de uma segunda leitura antes de você enviar?',
  },
  Venus: {
    support: 'A quem ou a que você quer dedicar mais do seu tempo?',
    mixed: 'O que você gosta de fazer e vem deixando para depois?',
    pressure: 'O que você valoriza a ponto de proteger quando o tempo é curto?',
  },
  Mars: {
    support: 'Onde a sua energia vai fazer mais diferença neste mês?',
    mixed: 'Onde um ritmo constante vale mais do que uma arrancada?',
    pressure: 'Onde você pode dosar o esforço em vez de forçar?',
  },
  none: {
    support: 'Que pequeno hábito deixaria este mês mais estável?',
    mixed: 'O que merece um começo neste mês, e o que merece um desfecho?',
    pressure: 'O que você poderia deixar de lado neste mês para abrir espaço?',
  },
};

const CHARACTER_TONE: Record<MonthCharacter, DriverTone> = { focus: 'support', balanced: 'mixed', reset: 'pressure' };

/** "seu Sol", "sua Lua"; "ao seu Sol", "à sua Vênus". */
const your = (point: string) => `${agree(point, 'seu', 'sua')} ${P(point)}`;
const toYour = (point: string) => `${agree(point, 'ao seu', 'à sua')} ${P(point)}`;

/** A contact's name, as Your 2027 sky names one in Portuguese: "Saturno em quadratura com seu Sol". */
const ASPECT_TITLE: Record<string, (point: string) => string> = {
  conjunction: (point) => `encontra ${your(point)}`,
  sextile: (point) => `em sextil com ${your(point)}`,
  square: (point) => `em quadratura com ${your(point)}`,
  trine: (point) => `em trígono com ${your(point)}`,
  opposition: (point) => `em oposição ${toYour(point)}`,
};

// ── The good day finder's sentences (./day-words.ts) ─────────────────────

/** What the Moon or a planet does to another body, as a verb and the preposition it takes. */
const ASPECT_VERB: Record<DayAspect, { verb: string; to: boolean }> = {
  conjunction: { verb: 'se une', to: true },
  sextile: { verb: 'faz sextil', to: false },
  square: { verb: 'faz quadratura', to: false },
  trine: { verb: 'faz trígono', to: false },
  opposition: { verb: 'se opõe', to: true },
};
/** "se une ao Sol", "faz trígono com o Sol", "se opõe a Júpiter". */
const toBody = (aspect: DayAspect, body: string) => {
  const { verb, to } = ASPECT_VERB[aspect];
  if (body === 'Sun') return `${verb} ${to ? 'ao' : 'com o'} Sol`;
  if (body === 'Moon') return `${verb} ${to ? 'à' : 'com a'} Lua`;
  return `${verb} ${to ? 'a' : 'com'} ${P(body)}`;
};
/** "se une ao seu Sol natal", "faz trígono com sua Vênus natal". */
const toNatal = (aspect: DayAspect, point: string) => {
  const { verb, to } = ASPECT_VERB[aspect];
  return `${verb} ${to ? toYour(point) : `com ${your(point)}`} natal`;
};
/** "segunda-feira, 11 de janeiro, às 22:05": a time with its own day named. */
const dated = (at: DayClock & { day: NonNullable<DayClock['day']> }) => `${WEEKDAYS[at.day.weekday]}, ${dayNumber(at.day.date)} de ${MONTHS[at.day.month]}, às ${at.time}`;
const hasDay = (at: DayClock): at is DayClock & { day: NonNullable<DayClock['day']> } => at.day !== null;
/** "às 14:10", "na segunda-feira, 11 de janeiro, às 22:05" ("no sábado", "no domingo"). */
const atHour = (at: DayClock) => (hasDay(at) ? `${at.day.weekday === 0 || at.day.weekday === 6 ? 'no' : 'na'} ${dated(at)}` : `às ${at.time}`);
const untilHour = (at: DayClock) => (hasDay(at) ? `até ${dated(at)}` : `até as ${at.time}`);
const fromHour = (at: DayClock) => (hasDay(at) ? `a partir de ${dated(at)}` : `a partir das ${at.time}`);
/** "das 09:00 às 14:10", "das 20:00 até segunda-feira, 11 de janeiro, às 04:10". */
const fromTo = (from: DayClock, to: DayClock) => {
  const start = hasDay(from) ? `de ${dated(from)}` : `das ${from.time}`;
  const end = hasDay(to) ? `até ${dated(to)}` : hasDay(from) ? `até as ${to.time}` : `às ${to.time}`;
  return `${start} ${end}`;
};
const course = (parts: MoonCourse) => parts.map((part) => `${S(part.sign)}${part.until ? ` ${untilHour(part.until)}` : ''}`).join(', depois em ');
const when = (moon: MoonWhen) => {
  if (moon.from && moon.until) return fromTo(moon.from, moon.until);
  if (moon.from) return fromHour(moon.from);
  return moon.until ? untilHour(moon.until) : '';
};
const longDay = (date: string) => `${dayName(date)} de ${date.slice(0, 4)}`;
/** "um eclipse solar anular em Aquário". */
const eclipse = (found: DayEclipse) => `um ${lower(Y.eclipseTitle(found.type, found.kind))} em ${S(found.sign)}`;
const WHY_GOOD = 'um signo que a tradição lê como ousado e duradouro para um começo';
const WHY_POOR = 'um signo que a tradição deixa de lado para começar algo';
const AROUND_ECLIPSE = 'a tradição mantém os começos importantes longe dos dias em torno dele';
/** After "Mas": everything but a planet's name loses its capital. */
const afterBut = (text: string) => (/^(?:Mercúrio|Vênus|Marte|Júpiter|Saturno|Urano|Netuno|Plutão)(?!\p{L})/u.test(text) ? text : lower(text));

const DAYS: DayTemplates = {
  quietest: 'Nenhum contato forte, nem a favor nem contra; é o dia mais tranquilo deste período.',
  supports: (clauses) => (clauses.length === 1 ? `${cap(clauses[0])}.` : `${cap(clauses[0])} e ${clauses[1]}.`),
  but: (caution) => `Mas ${afterBut(caution)}`,
  waxing: (lit) => `uma Lua crescente (${lit}% iluminada)`,
  moonIn: (parts) => `a Lua em ${course(parts)}`,
  direct: (planet) => `${P(planet)} ${agree(planet, 'direto', 'direta')}`,
  moonAspect: (aspect, body, at) => `a Lua ${toBody(aspect, body)} ${atHour(at)}`,
  inStep: (moon, sun) => {
    const held = moon ? `${[` em ${S(moon.sign)}`, when(moon)].filter(Boolean).join(' ')},` : '';
    return `a Lua${held} em sintonia com seu Sol em ${S(sun)}`;
  },
  natal: (planet, aspect, point) => `${P(planet)} ${toNatal(aspect, point)}`,
  dark: 'A Lua está escura, perto da Lua nova: a tradição espera o primeiro crescente antes de um começo.',
  waning: (lit) => `A Lua está minguante (${lit}% iluminada): a tradição a reserva para terminar, não para começar.`,
  moonSigns: (parts, rated, tail) => {
    const why = (good: boolean) => (good ? WHY_GOOD : WHY_POOR);
    const words = tail ? `, ${why(rated[0].good)}` : `: ${rated.map((entry) => `${S(entry.sign)} é ${why(entry.good)}`).join(', e ')}`;
    return `A Lua está em ${course(parts)}${words}.`;
  },
  eclipseToday: (found) => `Hoje acontece ${eclipse(found)}: a tradição mantém os começos importantes longe dos eclipses.`,
  eclipseNear: (found, gap, away) => (away
    ? `${gap === 1 ? 'Falta 1 dia' : `Faltam ${gap} dias`} para ${eclipse(found)}: ${AROUND_ECLIPSE}.`
    : `${cap(eclipse(found))} aconteceu há ${gap} ${gap === 1 ? 'dia' : 'dias'}: ${AROUND_ECLIPSE}.`),
  station: (planet, turns) => `${P(planet)} estaciona hoje e ${turns === 'retrograde' ? 'começa a retrogradação' : 'volta ao movimento direto'}: a tradição mantém os começos importantes longe de um dia de estação.`,
  retrograde: {
    Mercury: 'Mercúrio está retrógrado, o que a tradição lê como atrasos e hesitações em planos, mensagens e papelada.',
    Venus: 'Vênus está retrógrada, a cautela tradicional da astrologia diante de novos compromissos do coração.',
    Mars: 'Marte está retrógrado, o que a tradição lê como um tempo de segurar os movimentos decisivos.',
  },
  voidMost: (from, to) => `A Lua está fora de curso durante quase todo o dia (${fromTo(from, to)}), quando, segundo a tradição, o que começa perde o rumo.`,
  voidPart: (from, to) => `A Lua está fora de curso ${fromTo(from, to)}; a tradição começaria fora desse intervalo.`,
  moonHard: (aspect, body, at) => `A Lua ${toBody(aspect, body)} ${atHour(at)}, um contato que a tradição lê como atrito.`,
  outOfStep: (moon, sun) => {
    const span = when(moon);
    return `A Lua está em ${S(moon.sign)}${span ? ` ${span}` : ''}, em quadratura ou em oposição ao seu Sol em ${S(sun)} por signo: um dia que a tradição lê como um pouco fora de compasso com você.`;
  },
  natalPressure: (planet, aspect, point, exact) => `${P(planet)} ${toNatal(aspect, point)} hoje${exact ? ` (exato às ${exact})` : ''}, um contato que a tradição lê como pressão no seu próprio mapa.`,
  nothing: 'Nada em particular fala a favor deste dia.',
  retrogradePeriod: (planet, from, before, to, after) => `${P(planet)} está ${agree(planet, 'retrógrado', 'retrógrada')} de ${longDay(from)}${before ? ' (começou antes deste período)' : ''} a ${longDay(to)}${after ? ' (continua depois deste período)' : ''}.`,
  eclipsePeriod: (found, date) => `${Y.eclipseTitle(found.type, found.kind)} em ${S(found.sign)} no dia ${longDay(date)}: a tradição deixa livres de começos o próprio dia, a véspera e o dia seguinte.`,
  messages: {
    'no-time': 'Nenhum horário de nascimento foi informado, então a Lua natal fica de fora da leitura pessoal.',
    'sun-changed': 'O Sol mudou de signo no dia do nascimento, então, sem horário de nascimento, a leitura pessoal deixa de fora o seu signo solar.',
    'untimed-dropped': 'Nenhum horário de nascimento foi informado, então os contatos de Vênus, Marte, Júpiter e Saturno só entram nos raros dias em que a data de nascimento basta para datá-los; a maioria, muitas vezes todos, fica de fora.',
    'none-clear': 'Nenhum dia deste período se lê como claramente bom para isso; estes são os melhores que ele oferece. Um período maior pode trazer dias melhores.',
    'all-avoid': 'Todos os dias deste período caem em um dia que a tradição evitaria. Um período maior pode trazer dias melhores.',
    'others-avoid': 'Todos os outros dias do período caem em um dia que a tradição evitaria.',
    utc: 'Os dias e os horários estão em UTC porque nenhum fuso horário foi informado.',
  },
  fallback: {
    focus: 'Um dia que a tradição lê como livre para um começo.',
    reset: 'Um dia que a tradição mantém livre de começos.',
  },
};

// ── The reading's own sentences ──────────────────────────────────────────

function characterSentence(month: string, character: MonthCharacter, quiet = false): string {
  if (quiet) return `${month} é um mês tranquilo para os planetas lentos: nenhum deles toca o seu Sol, Lua, Mercúrio, Vênus ou Marte.`;
  if (character === 'focus') return `${month} pende a seu favor: o clima dos planetas lentos ajuda mais do que pressiona.`;
  if (character === 'reset') return `${month} pede um ritmo mais lento: o clima dos planetas lentos pressiona mais do que ajuda.`;
  return `${month} é um mês equilibrado: os planetas lentos não ajudam nem pressionam por muito tempo.`;
}

function leadSentence(lead: AlmanacLead | null): string {
  if (!lead) return '';
  const verb = LEAD_VERB[lead.tone][lead.aspect] ?? 'encontra';
  return `${P(lead.planet)} ${verb} ${POINT_WORDS[lead.point]}: ${LEAD_PHRASE[lead.planet][lead.tone]}.`;
}

function daysSentence(focus: readonly string[], reset: readonly string[]): string {
  const clear = focus.length === 1 ? `Seu dia mais claro para começar coisas é ${dayList(focus)}` : `Seus dias mais claros para começar coisas são ${dayList(focus)}`;
  if (focus.length && reset.length) return `${clear}; reserve ${daysPhrase(reset)} para revisar e descansar.`;
  if (focus.length) return `${clear}.`;
  if (reset.length) return `Reserve ${daysPhrase(reset)} para revisar e descansar.`;
  return '';
}

function reflection(lead: { point: ScorePoint; tone: DriverTone } | null, character: MonthCharacter): string {
  return lead ? REFLECTION[lead.point][lead.tone] : REFLECTION.none[CHARACTER_TONE[character]];
}

const FORECAST_FAQ = {
  q: 'Isto é uma previsão do que vai acontecer?',
  a: 'Não. O almanaque lê o ano como a astrologia lê o momento certo das coisas: quais dias a tradição considera bons para começar algo e quais semanas ela lê como melhores para desacelerar. Ele nunca anuncia um acontecimento específico, e o lado prático vem primeiro.',
};

const WORDS: AlmanacWords = {
  pageTitle: 'Seu almanaque de 2027: seu calendário pessoal do ano',
  pageDescription: 'Seu almanaque de 2027, a partir do seu mapa astral: os dias de foco, os pontos de virada e os dias de pausa de janeiro, com um arquivo de calendário e uma edição para imprimir, calculado no seu navegador.',
  kicker: 'O almanaque de 2027',
  heroTitle: 'Seu almanaque de 2027',
  heroLede: 'Um calendário pessoal para janeiro de 2027: seus dias para começar coisas, seus dias para descansar e os pontos de virada entre uns e outros. Lido a partir do seu mapa astral e calculado no seu navegador.',
  heroCta: 'Abra grátis o seu janeiro de 2027',
  noscript: 'O almanaque é calculado na página e precisa de JavaScript. Os doze capítulos abaixo funcionam sem ele.',

  // ── Whose year ───────────────────────────────────────────────────────
  chooserTitle: 'Vamos abrir o ano de quem?',
  chooserSaved: 'Mapa salvo',
  savedLede: (name) => (name ? `Com o seu mapa salvo, ${name}.` : 'Escolha um dos seus mapas salvos.'),
  enterOther: 'Usar outros dados de nascimento',
  useSaved: 'Usar um mapa salvo',
  enterLede: 'Você precisa de uma data e de um local de nascimento. Inclua também o horário de nascimento, se souber.',
  enterButton: 'Digitar os dados de nascimento',
  open: 'Abrir janeiro',
  openFull: 'Abrir o meu 2027',
  working: 'Calculando o ano…',
  cancel: 'Cancelar',
  error: 'Não foi possível calcular o almanaque. Confira os dados e tente de novo.',
  savedRemoved: 'Esse mapa salvo mudou enquanto o ano era lido. Tente de novo.',
  saveHint: 'Salvando um mapa, você pode voltar aqui sem digitar os dados de novo.',
  saveChart: 'Salvar um mapa',
  privacy: 'Seu almanaque é calculado neste aparelho. Seus dados de nascimento não são enviados, não são guardados e não entram em nenhum link.',

  // ── The cover ────────────────────────────────────────────────────────
  coverTitle: 'Seu 2027',
  coverSigns: (signs) => [
    signs.sun ? `Sol em ${S(signs.sun)}` : '',
    signs.moon ? `Lua em ${S(signs.moon)}` : '',
    signs.rising ? `Ascendente em ${S(signs.rising)}` : '',
  ].filter(Boolean).join(' · '),
  coverPlacements: { sun: 'Sol', moon: 'Lua', rising: 'Ascendente' },
  coverEclipses: 'Eclipses',
  yearScoreLabel: 'Pontuação do ano',
  outOfTen: 'de 10',
  coverTier: {
    open: 'Os planetas lentos ajudam o seu mapa durante quase todo 2027. A tradição lê um ano assim como uma boa janela para começar coisas e construir.',
    supportive: 'Em 2027, o clima dos planetas lentos ajuda o seu mapa mais do que o pressiona. Um bom ano para construir sobre o que já funciona.',
    balanced: 'Em 2027, apoio e pressão chegam mais ou menos na mesma medida, e cada um conduz os seus próprios meses.',
    pressure: 'Em 2027, os planetas lentos pedem ao seu mapa mais do que dão. A astrologia lê isso como um ano de paciência e persistência: trabalho constante, planos simples e descanso levado a sério.',
    'heavy-pressure': 'Em 2027, os planetas lentos pressionam o seu mapa com força. A tradição lê isso como um ano exigente: mantenha os compromissos claros e deixe o trabalho paciente ir construindo.',
  } as Record<ScoreTier['key'], string>,
  yearScoreNote: 'A pontuação vai de 0 a 10, e 5 é um ano comum.',
  coverBasis: (confidence, timeKnown) => `Lido a partir dos contatos dos planetas lentos com o seu Sol, ${timeKnown ? 'a sua Lua, ' : ''}Mercúrio, Vênus e Marte ao longo de 2027. ${Y.confidence(confidence)}.`,
  unknownTime: Y.unknownTime,
  briefTitle: 'O ano em resumo',
  allYearTitle: 'O ano todo',
  paceTitle: 'O ritmo mês a mês',
  paceLede: 'Cada mês de 0 a 10. Acima de 6,5, o céu ajuda mais do que pressiona; abaixo de 3,5, pressiona mais do que ajuda.',
  paceLedeJanuary: 'Cada mês de 0 a 10, em que 5 é um mês comum, com os eclipses e as retrogradações de Mercúrio de 2027. A página de janeiro está abaixo; escolha outro mês para ver as datas que todos compartilham nele.',
  ribbonLabel: 'O ritmo mês a mês de 2027, com os eclipses do ano e as retrogradações de Mercúrio',
  ribbonMonths: 'Os meses de 2027',
  ribbonMonth: (name, score, character) => `${name}: ritmo ${score} de 10, ${character}`,
  ribbonShared: (name) => `${name}: as datas que todos compartilham`,
  ribbonKey: {
    focus: 'Mês de foco',
    even: 'Mês equilibrado',
    reset: 'Mês de pausa',
    solar: 'Eclipse solar',
    lunar: 'Eclipse lunar',
    mercury: 'Mercúrio retrógrado',
  },
  season: (sign) => `Temporada de ${S(sign)}`,
  dedicationToggle: 'Adicionar uma dedicatória à capa impressa (opcional)',
  dedicationLabel: 'Uma linha para a capa impressa',
  dedicationHelp: 'Opcional, para um presente impresso. Aparece só na capa.',
  dedicationPlaceholder: 'Para a Sam',
  januaryLabel: 'Edição de janeiro',
  fullLabel: 'Edição completa',
  jumpLabel: 'Atalhos',
  jumpCalendar: 'Adicionar ao calendário',
  jumpPrint: 'Imprimir / PDF',
  jumpShare: 'Compartilhar a capa',

  // ── Calendar and print ───────────────────────────────────────────────
  toolsTitle: 'Calendário e impressão',
  calendarButton: (full) => (full ? 'Adicionar 2027 ao meu calendário' : 'Adicionar janeiro ao meu calendário'),
  printButton: 'Imprimir ou salvar como PDF',
  calendarNote: (filename) => `O arquivo se chama ${filename}. A maioria dos apps de calendário importa o arquivo com um toque duplo ou pelo menu de importação. Os dias de foco, os dias de pausa e os pontos de virada trazem, cada um, um lembrete na véspera.`,
  calendarDone: 'Arquivo de calendário salvo. Abra o arquivo para adicionar os eventos ao seu app de calendário.',
  toolsWaiting: (full) => (full
    ? 'O arquivo de calendário e a edição para imprimir ficam prontos quando os dias de todos os meses estiverem calculados.'
    : 'O arquivo de calendário e a edição para imprimir ficam prontos quando os dias de janeiro estiverem calculados.'),
  printNote: (full) => (full
    ? 'A edição para imprimir é pensada para papel branco: a capa e, depois, cada mês na sua própria página.'
    : 'A edição para imprimir é pensada para papel branco: a capa, depois janeiro na sua própria página e, por fim, as datas que o resto do ano compartilha.'),
  fileNote: 'Nem o arquivo de calendário nem a edição para imprimir levam data, horário ou local de nascimento, e a dedicatória só é impressa se você escrever uma.',

  // ── The cover card to share ──────────────────────────────────────────
  shareTitle: 'Compartilhe a capa do seu 2027',
  shareLede: 'Um card com a pontuação do seu 2027, o emblema do seu céu e os seus signos, pronto para postar ou enviar. Não mostra nome, dedicatória nem dados de nascimento.',
  shareText: (score, tier) => `Meu almanaque de 2027: ${score} de 10, ${tier}`,
  shareImageKicker: 'Almanaque de 2027',
  shareImageTitle: 'Meu 2027',
  shareBasis: (confidence) => `Planetas lentos em 2027 · ${confidence}`,

  // ── A month ──────────────────────────────────────────────────────────
  monthTitle: (name) => `${name} de 2027`,
  character: { focus: 'Um mês de foco', balanced: 'Um mês equilibrado', reset: 'Um mês de pausa' } as Record<MonthCharacter, string>,
  pace: (score) => `Ritmo ${score} de 10`,
  turnsTitle: 'Pontos de virada',
  stripKey: { focus: 'Dia de foco', reset: 'Dia de pausa', turn: 'Ponto de virada' },
  turnsEmpty: 'Nada grande toca o seu mapa neste mês. O céu compartilhado continua valendo.',
  sharedTag: 'Céu compartilhado',
  focusTitle: 'Dias de foco',
  focusLede: 'Os dias mais claros para começar coisas ou dar impulso a elas, segundo as regras tradicionais de escolha de um dia.',
  focusEmpty: 'Nenhum dia deste mês se lê como claramente bom para um começo; a tradição esperaria uma janela melhor.',
  resetTitle: 'Dias de pausa',
  resetLede: 'Dias que a tradição mantém livres de começos. Bons para revisar, descansar e terminar.',
  resetEmpty: 'Nenhum dia deste mês se destaca como um dia a deixar livre.',
  daysPending: 'Calculando os dias deste mês…',
  fillingMonth: (name, done) => `Calculando ${lower(name)}: ${done} de 12 meses prontos.`,
  daysFailed: 'Não foi possível calcular os dias de foco e de pausa deste mês. O resto do mês continua valendo.',
  reflectionTitle: 'Uma pergunta para o mês',
  mechanicsTitle: (name) => `O céu por trás de ${lower(name)}`,
  underWay: Y.underWay,
  sharedTitle: (body, label) => `${P(body)} ${label}`,
  runningHead: 'Seu almanaque de 2027',

  // ── The Meridian Plate ───────────────────────────────────────────────
  plateMonths: 'Os doze meses de 2027',
  plateRest: (eclipses, loops) => `O céu de 2027: ${number(eclipses)} eclipses e ${number(loops, true)} retrogradações de Mercúrio. Escolha um mês para ver as datas dele.`,

  // ── The example January in the hero ──────────────────────────────────
  specimenChip: 'Um exemplo',
  specimenLabel: 'Um janeiro de 2027 de exemplo, tirado do almanaque',
  specimenFocus: 'Bons para começar algo novo.',
  specimenReset: 'Bons para descansar e revisar.',
  specimenTurn: 'Ponto de virada',
  specimenBasis: (signs, confidence) => `${signs}. ${Y.confidence(confidence)}.`,

  // ── The rest of the year ─────────────────────────────────────────────
  appendixTitle: 'O resto de 2027',
  appendixLede: 'As datas que todos compartilham de fevereiro a dezembro, no seu horário local.',
  chaptersLede: 'As datas que todos compartilham em 2027, mês a mês e por dia UTC. Dentro do seu almanaque, elas passam para o seu horário local.',
  chapterJanuary: 'No seu almanaque, janeiro traz também o seu ritmo, os seus dias de foco e de pausa, os pontos de virada que tocam o seu mapa e uma pergunta para o mês.',
  chapterOpen: 'Abra o seu janeiro',
  chapterQuiet: 'Um mês tranquilo no céu compartilhado.',

  // ── The page's questions ─────────────────────────────────────────────
  faq: [
    {
      q: 'O que vem no seu janeiro de 2027?',
      a: 'O seu janeiro completo: o ritmo do mês, os pontos de virada que tocam o seu mapa, três dias de foco, os dias de pausa, uma pergunta para o mês, um arquivo de calendário e uma edição para imprimir.',
    },
    {
      q: 'Meus dados de nascimento saem deste aparelho?',
      a: 'Não. Seu almanaque é calculado neste aparelho, a partir de um mapa salvo neste navegador ou dos dados que você digita. Seus dados de nascimento não são enviados, não são guardados e não entram em nenhum link.',
    },
    { q: 'E se eu não souber meu horário de nascimento?', a: `Deixe o horário em branco: uma data e um local de nascimento bastam. ${Y.unknownTime}` },
    {
      q: 'Posso imprimir ou adicionar ao meu calendário?',
      a: 'Sim. Imprima ou salve como PDF pelo navegador, em um formato pensado para papel branco: a capa, depois janeiro na sua própria página e, por fim, as datas que o resto do ano compartilha. O arquivo de calendário coloca no seu app de calendário o ritmo de janeiro, os dias de foco, os dias de pausa e os pontos de virada. Nenhum dos dois leva data, horário ou local de nascimento.',
    },
    FORECAST_FAQ,
  ],
  yearScoreSection: {
    title: 'Seu janeiro de 2027',
    text: 'lê o seu janeiro de 2027 com esta pontuação e acrescenta os pontos de virada que tocam o seu mapa, os seus dias de foco e de pausa, um arquivo de calendário e uma edição para imprimir, calculado no seu navegador.',
  },

  // ── The calendar file ────────────────────────────────────────────────
  calendarName: 'Zodiacs.org · Meu almanaque de 2027',
  monthEvent: (name, score) => `${name}: ritmo ${score} de 10`,
  focusEvent: 'Dia de foco',
  resetEvent: 'Dia de pausa',
  calendarForecast: Y.calendarForecast,
  calendarMore: (url) => `Mais: ${url}`,

  // ── The sky behind the month ─────────────────────────────────────────
  mechanicsPace: (score, support, pressure) => `Ritmo ${score} de 10, a partir dos contatos diários dos planetas lentos com o seu Sol, Lua, Mercúrio, Vênus e Marte: apoio médio ${decimal(support)}, pressão média ${decimal(pressure)}. Um mês comum fica em torno de 5.`,
  mechanicsLead: (title, span) => (span
    ? `Contato mais forte: ${title}, em orbe de ${span.from} a ${span.to} e mais próximo em ${span.peak}.`
    : `Contato mais forte: ${title}.`),
  mechanicsNoLead: 'Nenhum planeta lento entra em orbe com o seu Sol, Lua, Mercúrio, Vênus ou Marte neste mês.',
  mechanicsPersonal: 'O seu mapa acrescenta o signo da Lua em relação ao seu signo solar e os contatos exatos de Vênus, Marte, Júpiter e Saturno com o seu Sol e a sua Vênus, e com a sua Lua quando o horário de nascimento é conhecido.',
  mechanicsZone: (zone) => `Os dias seguem o seu horário local, no fuso horário ${zone}.`,
  mechanicsTurns: 'Os planetas lentos ficam por perto por semanas antes e depois de uma data exata, então leia cada ponto de virada como uma temporada com um pico.',

  // ── The language itself ──────────────────────────────────────────────
  locale: 'pt',
  monthNames: MONTHS.map(cap),
  monthShort: MONTHS_SHORT,
  monthInitials: MONTHS.map((month) => month.charAt(0).toUpperCase()),
  dayName,
  weekdayName,
  dayList,
  list,
  shortDay: (date) => `${dayOf(date)} ${MONTHS_SHORT[Number(date.slice(5, 7)) - 1]}`,
  cursorPattern: '{day} {month}',
  decimal,
  signName: S,

  // ── The reading's own sentences ──────────────────────────────────────
  characterSentence,
  leadSentence,
  daysSentence,
  reflection,
  driverTitle: (lead) => `${P(lead.planet)} ${ASPECT_TITLE[lead.aspect]?.(lead.point) ?? `${lead.aspect} ${your(lead.point)}`}`,
  tierLabel: {
    open: 'Um ano bem aberto',
    supportive: 'Um ano favorável',
    balanced: 'Um ano equilibrado',
    pressure: 'Um ano de pressão constante',
    'heavy-pressure': 'Um ano de muita pressão',
  } as Record<ScoreTier['key'], string>,
  tierInline: {
    open: 'um ano bem aberto',
    supportive: 'um ano favorável',
    balanced: 'um ano equilibrado',
    pressure: 'um ano de pressão constante',
    'heavy-pressure': 'um ano de muita pressão',
  } as Record<ScoreTier['key'], string>,
  characterInline: { focus: 'um mês de foco', balanced: 'um mês equilibrado', reset: 'um mês de pausa' } as Record<MonthCharacter, string>,
  confidence: (value) => Y.confidence(value),
  confidenceNote: Y.confidenceNote,
  confidenceQuestion: 'O que significa a confiança da leitura?',

  // ── The good day finder's sentences ──────────────────────────────────
  focusCaution: 'Um dia misto',
  goodDaysNote: 'Dias lidos pelas regras tradicionais da astrologia eletiva: a Lua, a Lua fora de curso, as retrogradações, os eclipses e os aspectos da Lua naquele dia.',
  ...dayLanguage(DAYS),
  days: DAYS,
  minorRules: [
    ['diversão, romance e criar coisas', 'diversão e criar coisas'],
    ['intimidade, confiança e o que você divide', 'confiança e o que você divide'],
    ['compromissos do coração', 'compromissos pessoais'],
    ['jeito de amar', 'jeito de cuidar'],
    ['românticos', 'pessoais'],
    ['românticas', 'pessoais'],
    ['romântico', 'pessoal'],
    ['romântica', 'pessoal'],
    ['romance', 'diversão'],
    ['atração', 'interesse'],
    ['intimidade', 'confiança'],
    ['apaixonado', 'próximo'],
    ['apaixonada', 'próxima'],
    ['sexuais', 'particulares'],
    ['sexual', 'particular'],
    ['química', 'afinidade'],
  ],
  minorRulesAlsoEnglish: false,

  // ── The page around the almanac ──────────────────────────────────────
  chaptersTitle: 'Os doze capítulos',
  methodTitle: 'Como o almanaque é feito',
  methodLede: 'Três cálculos que o site já publica, lidos para um único mapa. Cada mês abre com uma conclusão simples, e os planetas por trás dela ficam a um toque de distância.',
  methodSteps: [
    {
      title: 'O ritmo de cada mês',
      text: 'De 0 a 10, quanto do céu ajuda o seu mapa naquele mês e quanto o pressiona.',
      from: ['Da ', { to: 'year-score', text: 'pontuação do ano que vem' }],
    },
    {
      title: 'Seus pontos de virada',
      text: 'As datas em que os planetas mais lentos do ano chegam aos pontos do seu próprio mapa astral.',
      from: ['De ', { to: 'year-sky', text: 'Seu céu de 2027' }],
    },
    {
      title: 'Dias de foco e de pausa',
      text: 'Os dias que a tradição favorece para começar e os que ela reserva para terminar e descansar.',
      from: ['Do ', { to: 'good-days', text: 'buscador de dias favoráveis' }],
    },
  ],
  methodMoreTitle: 'De onde vêm as datas',
  methodMore: [
    'As mudanças de signo e as estações retrógradas do céu compartilhado trazem os mesmos horários que as páginas de eventos do site mostram.',
    'As suas próprias datas, pontuações e dias são calculados neste aparelho pelo motor de mapas do site, a partir das posições planetárias do seu mapa.',
    'O ritmo de um mês vem dos planetas lentos, de Júpiter a Plutão, ao encontrarem o seu Sol, Lua, Mercúrio, Vênus e Marte; os dias de foco e de pausa vêm da fase e do signo da Lua, da Lua fora de curso, das retrogradações, dos eclipses e dos contatos da Lua naquele dia, com o seu próprio mapa somado.',
  ],
  faqTitle: 'Perguntas e respostas',
  moreTitle: 'Mais sobre 2027',
  moreLinks: {
    yearSky: 'Seu céu de 2027: os grandes momentos do ano para o seu mapa',
    yearScore: 'A pontuação dos seus próximos doze meses',
    goodDays: 'O buscador de dias favoráveis',
    eclipses: 'Os eclipses de 2027',
    mercury: 'Mercúrio retrógrado em 2027',
    transits: 'Trânsitos, dia a dia',
  },
  printTitle: 'Zodiacs.org Almanaque 2027',
  printGiftTitle: 'Zodiacs.org Almanaque 2027, cartão de presente',

  // ── The cover card's own buttons and notes ───────────────────────────
  shareCard: {
    note: 'Feito neste aparelho. Não mostra nome nem data de nascimento.',
    make: 'Criar card',
    making: 'Criando…',
    share: 'Compartilhar o card',
    save: 'Salvar',
    copyLink: 'Copiar link',
    preparing: 'Criando o card…',
    ready: 'Pronto. Compartilhe ou salve no seu aparelho.',
    failed: 'Não foi possível criar o card neste navegador. O link abaixo continua funcionando.',
    shared: 'Compartilhado.',
    saved: 'Salvo no seu aparelho.',
    notShared: 'Não foi compartilhado.',
    linkShared: 'Link compartilhado.',
    linkCopied: 'Link copiado.',
    linkIs: (url) => `O link é ${url}`,
  },
};

export const ALMANAC_WORDS_PT = defineAlmanacWords(WORDS);
