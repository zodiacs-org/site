/** Datas dos signos em português do Brasil. */
import { dayMonth, dayMonthYear } from '../horoscope/format';
import { ariesIngress, wallClock } from './aries';
import type { ZodiacDatesCopy } from './types';

/** "às 14:45", mas "à 01:15". */
const atClock = (clock: string) => `${clock.startsWith('01:') ? 'à' : 'às'} ${clock}`;
/** "11:45", com o dia quando ele muda em relação ao UTC: "23:24 do dia 19 de março". */
function localClock(at: string, timeZone: string): string {
  const local = wallClock(at, timeZone);
  return local.day === at.slice(0, 10) ? local.clock : `${local.clock} do dia ${dayMonth('pt', `${local.day}T12:00:00Z`)}`;
}

export const pt: ZodiacDatesCopy = {
  locale: 'pt',
  title: (current, next) => `Datas dos signos do zodíaco em ${current} e ${next}`,
  h1: 'Datas dos signos do zodíaco',
  description: (current, next) => `Os doze signos com suas datas, elemento, modalidade e regente, e o minuto exato em UTC em que o Sol entra em cada signo em ${current} e ${next}.`,
  lede: (current, next) => `As datas que costumam aparecer para cada signo são aproximadas: o Sol muda de signo em um momento diferente a cada ano. Aqui está o minuto exato, em UTC, de cada entrada em ${current} e ${next}.`,
  crumbs: 'Aprender',
  tableHeading: 'Os doze signos em uma tabela',
  tableCaption: (current, next) => `Datas, correspondências e entrada exata do Sol em cada signo, ${current} e ${next}`,
  columns: {
    sign: 'Signo', dates: 'Datas habituais', longitude: 'Longitude', element: 'Elemento', modality: 'Modalidade',
    ruler: 'Regente', seasons: 'Estação', ingress: (year) => `Entrada do Sol em ${year}`,
  },
  north: 'Norte',
  south: 'Sul',
  season: { Spring: 'primavera', Summer: 'verão', Autumn: 'outono', Winter: 'inverno' },
  explainerHeading: 'O que as datas exatas querem dizer',
  explainer: [
    'O zodíaco tropical começa em Áries, no grau 0 de longitude eclíptica, e divide o círculo em doze signos iguais de 30 graus. Esses limites não mudam; o que muda é a data e a hora em que o Sol passa por eles, porque o ano não tem um número inteiro de dias.',
    'Por isso, duas pessoas nascidas no mesmo dia do calendário, em anos diferentes, podem ter signos solares diferentes se nasceram perto da mudança. O que muita gente chama de “cúspide” não é um signo misturado: o Sol está sempre em um signo ou no outro.',
    'As estações aparecem para os dois hemisférios. No Brasil, que fica no hemisfério sul, a entrada do Sol em Áries marca o começo do outono, e a entrada em Libra, o da primavera; em Portugal, é o contrário.',
    'Se você nasceu perto de uma dessas datas, confira o seu signo com a data, a hora e o local de nascimento. A hora local depende do fuso horário daquele dia, e o cálculo do mapa astral leva isso em conta.',
  ],
  calculatorLink: 'Faça seu mapa astral grátis',
  methodLink: 'Como as datas são calculadas',
  csvLink: 'Baixar a tabela (CSV, em inglês)',
  faqHeading: 'Perguntas frequentes',
  faq: (current) => [
    {
      q: 'Por que as datas dos signos mudam todo ano?',
      a: 'Porque o ano do calendário e o ano solar não coincidem minuto a minuto. O Sol passa pelo mesmo ponto do céu todo ano, mas em uma hora diferente, e às vezes em um dia diferente.',
    },
    {
      q: `Quando começa Áries em ${current}?`,
      a: (() => {
        const at = ariesIngress(current);
        if (!at) return 'A tabela dá o minuto exato em UTC. No horário de Brasília, tire três horas; em Portugal continental, o horário é o mesmo do UTC no inverno e uma hora a mais no verão.';
        return `O Sol entra em Áries em ${dayMonthYear('pt', at)}, ${atClock(at.slice(11, 16))} UTC. No horário de Brasília, são ${localClock(at, 'America/Sao_Paulo')}; em Portugal continental, ${localClock(at, 'Europe/Lisbon')}.`;
      })(),
    },
    {
      q: 'E se eu nasci em uma cúspide?',
      a: 'Seu Sol está em um signo só. Calcule o seu mapa astral com a hora e o local de nascimento para saber qual.',
    },
  ],
};
