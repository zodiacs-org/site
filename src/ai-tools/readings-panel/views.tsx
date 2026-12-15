/**
 * The readings panel's five cards: a birth chart, a period horoscope, the
 * Chinese zodiac, personal transits and an explainer. The art is chosen
 * here. No link is labelled Share, and chartUrl does not carry birth details.
 * A forecast shows the tool's own "Reading confidence NN%" label
 * (src/ai-tools/reading-confidence.ts); an explainer shows none.
 */
import { Actions, artOf, Card, Chips, CopyCard, Data, Facts, FinePrint, Fold, Head, Hero, Keepsake, NextStep, NextSteps, Section, SignDisc, type Fact } from '../card-kit/parts';
import { hueOf } from '../card-kit/hue';
import { ChartSigns, SignPair } from './chart-art';
import { natalChips } from '../card-kit/chips';
import { capital, clockLabelFor, dateRange, firstSentence, fullDate, list, plain, signName, splitConfidence } from '../card-kit/words';
import type { NatalChartData } from '../features/natal-chart';
import type { HoroscopePeriodData } from '../features/horoscope-period';
import type { ChineseZodiacData } from '../features/chinese-zodiac';
import type { PersonalTransitsData } from '../features/personal-transits';
import type { ExplainData } from '../features/explain';
import './style.css';

declare const READINGS_ICONS: Record<string, string>;
const icon = (slug: string | null | undefined) => (slug ? READINGS_ICONS[slug] : undefined);
const holds = (parts: (string | false | null | undefined | '')[]) => capital(list(parts.filter((part): part is string => !!part)));

function chip(slug: string | null, name: string, detail?: string) {
  return { icon: icon(slug), name: slug ? `${signName(slug)} ${name}` : name, detail };
}

export function NatalChart({ data }: { data: NatalChartData }) {
  const sun = data.sun.sign;
  const moon = data.moon.sign;
  const rising = data.rising.sign;
  const title = sun ? `${signName(sun)} Sun` : 'Birth chart';
  const planets = data.planets.filter((row) => row.body !== 'Sun' && row.body !== 'Moon');
  const text = [title, data.headline ? plain(data.headline) : '', data.moon.sign ? `${signName(data.moon.sign)} Moon` : '', rising ? `${signName(rising)} rising` : '', ...data.unknown, ...data.aspects.map((aspect) => plain(aspect.line)), data.note, 'zodiacs.org/birth-chart'].filter(Boolean).join('\n');
  return <Card hue={hueOf(sun)} hue2={hueOf(moon)} front={sun}>
    <ChartSigns signs={[sun, moon, rising]} possibleMoon={data.moon.possibleSigns}/>
    <Keepsake kicker="Birth chart" title={title}
      meta={<>{data.timeKnown ? 'Birth time given' : 'No birth time'}{data.placed ? ', place given' : ''}</>}/>
    <Hero verdict={rising ? `${signName(rising)} rising` : 'Rising sign unknown'} summary={data.headline ? plain(data.headline) : data.sun.meaning ? plain(data.sun.meaning) : data.unknown[0]}/>
    <NextSteps chips={natalChips(data)}/>
    <Fold hint={holds(['the big three', 'the planets', data.aspects.length > 0 && 'the closest aspects', 'the balance'])}>
      {data.nextStep && <NextStep>{plain(data.nextStep)}</NextStep>}
      <Chips chips={[
        chip(sun, 'Sun', data.planets[0]?.position ?? undefined),
        chip(moon, 'Moon', data.moon.possibleSigns.length > 1 ? data.moon.possibleSigns.map(signName).join(' or ') : data.planets[1]?.position ?? undefined),
        chip(rising, 'rising'),
      ]}/>
      {data.headline && data.sun.meaning && <p class="insight">{plain(data.sun.meaning)}</p>}
      {data.unknown.length > 0 && data.unknown.map((line) => <p class="quiet" key={line}>{line}</p>)}
      {data.timeNote && <p class="quiet">{data.timeNote.text}</p>}
      <Section title="The planets">
        <Facts rows={planets.map((row) => [row.body, <span class="sign-value">{row.sign ? <><SignDisc src={icon(row.sign)} size="row"/>{signName(row.sign)} {row.position && <Data>{row.position}</Data>}{row.house ? `, house ${row.house}` : ''}</> : row.possibleSigns.map(signName).join(' or ')}</span>] as Fact)}/>
      </Section>
      {data.aspects.length > 0 && <Section title="The closest aspects"><ul class="reading-list">{data.aspects.map((aspect) => <li key={`${aspect.a}-${aspect.b}`}>{plain(aspect.line)}</li>)}</ul></Section>}
      {data.balance.lines.length > 0 && <Section title="Balance"><ul class="reading-list">{data.balance.lines.map((line) => <li key={line}>{plain(line)}</li>)}</ul></Section>}
      <CopyCard text={text} label="Copy the reading"/>
    </Fold>
    <Actions primary={{ label: 'Open the chart page', href: data.chartUrl }}/>
    <FinePrint>{plain(data.note)}</FinePrint>
  </Card>;
}

export function HoroscopePeriod({ data }: { data: HoroscopePeriodData }) {
  const reading = data.reading?.paragraphs.map((paragraph) => paragraph.text).join(' ') ?? data.message ?? 'No reading is published for this period. The sky is below.';
  const text = [data.signName, data.label, data.confidenceLabel, reading, ...data.sky.map((event) => plain(event.line)), data.pageUrl].join('\n');
  return <Card hue={hueOf(data.sign)} front={data.sign}>
    <Keepsake kicker={capital(data.period)} title={`${data.signName}`} art={[{ src: artOf(data.sign) }]} signs={[icon(data.sign)]}
      meta={<>{data.label}, <strong>{data.confidenceLabel}</strong></>}/>
    <Hero verdict={data.reading?.paragraphs[0] ? plain(firstSentence(data.reading.paragraphs[0].text)) : 'Sky only'} summary={data.reading ? undefined : data.message ? plain(firstSentence(data.message)) : undefined}/>
    <Fold hint={holds([data.reading && 'the reading', data.sky.length > 0 && 'the sky', 'the page'])}>
      {data.reading?.paragraphs.map((paragraph, index) => <p class="insight" key={index}>{paragraph.heading ? <strong>{paragraph.heading}. </strong> : null}{plain(paragraph.text)}</p>)}
      {data.message && <p class="quiet">{data.message}</p>}
      {data.focusReadings.length > 0 && <Section title="This week's days"><ul class="reading-list">{data.focusReadings.map((day) => <li key={day.date}><strong>{day.date}</strong> {plain(day.paragraphs[0]?.text ?? '')}</li>)}</ul></Section>}
      {data.sky.length > 0 && <Section title="The sky"><ul class="reading-list">{data.sky.map((event) => <li key={event.utc}>{plain(event.line)}</li>)}</ul></Section>}
      <CopyCard text={text} label="Copy the reading"/>
    </Fold>
    <Actions primary={{ label: 'Open the horoscope', href: data.pageUrl }}/>
    <FinePrint>{plain(data.disclosure)}</FinePrint>
  </Card>;
}

export function ChineseZodiac({ data }: { data: ChineseZodiacData }) {
  const animal = data.person?.animal ?? data.current.animal;
  const year = data.person ?? data.current;
  return <Card hue={null}>
    <Keepsake kicker="Chinese zodiac" title={year.label} art={[{ src: artOf(`chinese-${animal.slug}`) }]}
      meta={<>{fullDate(year.starts)} to {fullDate(year.ends)}</>}/>
    <Hero verdict={firstSentence(data.person?.association ?? data.current.label)} summary={data.boundary?.text}/>
    <Fold hint={holds(['the pairings', 'this year', 'the guide'])}>
      {data.person && <p class="insight">{data.person.association} {data.person.context}</p>}
      {data.person && <p class="quiet">{data.person.pairings.text}</p>}
      {data.zoneNote && <p class="quiet">{data.zoneNote}</p>}
      <p class="quiet">This year: {data.current.label}.</p>
      <CopyCard text={[year.label, data.boundary?.text ?? '', data.person?.pairings.text ?? '', data.guideUrl].filter(Boolean).join('\n')} label="Copy the reading"/>
    </Fold>
    <Actions primary={{ label: data.person ? `Open the ${animal.name}` : 'Open the guide', href: data.person?.animal.pageUrl ?? data.guideUrl }} secondary={data.person ? { label: 'All twelve animals', href: data.guideUrl } : false}/>
    <FinePrint>{plain(data.note)}</FinePrint>
  </Card>;
}

export function PersonalTransits({ data }: { data: PersonalTransitsData }) {
  // Each row keeps its "Reading confidence NN%" label in its own field; the lead row's shows bold in the meta line.
  const rows = data.mode === 'year-ahead'
    ? data.highlights.map((item) => ({ key: `${item.kind}-${item.date}-${item.planet}`, date: item.endDate ? `${item.date} to ${item.endDate}` : item.date, heading: item.date, line: item.line, confidenceLabel: item.confidenceLabel }))
    : data.contacts.map((item) => ({ key: `${item.exactUtc}-${item.planet}-${item.point}`, date: item.date, heading: item.title, line: item.line, confidenceLabel: item.confidenceLabel }));
  // The lead row's "Reading confidence NN%" label shows bold in the meta line, apart from its sentence (0.7.4).
  const [leadLine, ownLabel] = rows[0] ? splitConfidence(rows[0].line) : ['', null];
  const leadConfidence = rows[0]?.confidenceLabel ?? ownLabel;
  return <Card hue={hueOf(data.sun)} front={data.sun}>
    <Keepsake kicker={data.mode === 'year-ahead' ? 'Year ahead' : 'Transits'} title={data.sun ? `${signName(data.sun)} Sun` : 'Your transits'} art={[{ src: artOf(data.sun ?? 'chart') }]} signs={[icon(data.sun)]}
      meta={<>{capital(dateRange(data.from, data.to))}, {clockLabelFor(data.zone)}{leadConfidence && <><br/><strong>{leadConfidence}</strong></>}</>}/>
    <Hero verdict={rows[0] ? rows[0].heading : 'Nothing in this window'} summary={data.skyAlert ? plain(data.skyAlert) : rows[0] ? plain(firstSentence(leadLine)) : 'No exact contacts fall in these dates.'}/>
    <Fold hint={holds([rows.length > 0 && 'the dates', 'what was left out'])}>
      {rows.length > 0 && <ul class="reading-list">{rows.map((row) => <li key={row.key}><strong>{row.date}</strong> {plain(row.line)}</li>)}</ul>}
      {data.limits.map((line) => <p class="quiet" key={line}>{line}</p>)}
      <CopyCard text={[`${data.from} to ${data.to}`, ...rows.map((row) => `${row.date}: ${plain(row.line)}`), data.pageUrl].join('\n')} label="Copy the reading"/>
    </Fold>
    <Actions primary={{ label: 'Open transits', href: data.pageUrl }}/>
    <FinePrint>{plain(data.note)}</FinePrint>
  </Card>;
}

/** The picture an explainer about retrogrades shows: Mercury's for Mercury's retrograde, the retrograde loop for any other; null for every other topic. */
export function explainerArt(topic: string | null | undefined, query: string | null | undefined): string | null {
  if (topic === 'mercury-retrograde') return 'mercury-retrograde';
  if (topic === 'retrogrades' || topic === 'stations') return /\bmercury\b/iu.test(query ?? '') ? 'mercury-retrograde' : 'retrograde';
  return null;
}

export function Explainer({ data }: { data: ExplainData }) {
  const sign = data.topic && hueOf(data.topic) ? data.topic : null;
  if (!data.found) return <Card hue={null}>
    <Head kicker="Astrology explained" title="Not a topic Zodiacs explains" art={[{ src: artOf('chart') }]}/>
    <p class="insight">{data.message}</p>
    <Fold hint="The topics Zodiacs does explain">
      <ul class="reading-list">{data.topics.map((topic) => <li key={topic}>{topic}</li>)}</ul>
    </Fold>
    <FinePrint>{plain(data.note)}</FinePrint>
  </Card>;
  const page = data.pages[0];
  // A Sun-sign pair uses the same orbit illustration as the pair page.
  const pair = data.topic?.match(/^([a-z]+)-([a-z]+)$/u);
  const signs = pair && hueOf(pair[1]) && hueOf(pair[2]) ? [pair[1], pair[2]] : sign ? [sign] : [];
  // A retrograde explainer shows the retrograde pictures the feature cards show: Mercury's own for Mercury (0.7.4).
  const artKey = explainerArt(data.topic, data.query);
  const art = signs.length === 2 ? undefined : [{ src: artOf(artKey ?? sign ?? 'chart') }];
  // The first sentence leads; the rest of the first paragraph sits under it, and every later one in the fold.
  const paragraph = plain(data.paragraphs[0] ?? '');
  const repeatedTitle = data.title + '. ';
  const opening = signs.length === 2 && data.title && paragraph.startsWith(repeatedTitle)
    ? paragraph.slice(repeatedTitle.length).trim() || paragraph : paragraph;
  const first = firstSentence(opening);
  // Keep a short pair label such as "Steam." with the line it introduces.
  const next = firstSentence(opening.slice(first.length));
  const lead = signs.length === 2 && first.length < 18 && next
    ? opening.slice(0, opening.indexOf(next, first.length) + next.length) : first;
  return <Card hue={hueOf(signs[0])} hue2={hueOf(signs[1])} front={sign}>
    {signs.length === 2 && <SignPair a={signs[0]} b={signs[1]}/>}
    <Keepsake kicker="Astrology explained" title={data.title ?? 'Explained'} art={art} signs={signs.length === 2 ? [] : signs.map(icon)}/>
    <Hero verdict={lead} summary={opening.slice(lead.length).trim() || undefined}/>
    <Fold hint={holds(['the rest', data.terms.length > 0 && 'terms', page && 'the page'])}>
      {data.paragraphs.slice(1).map((paragraph, index) => <p class="insight" key={index}>{plain(paragraph)}</p>)}
      {data.message && <p class="quiet">{data.message}</p>}
      {data.terms.length > 0 && <Facts rows={data.terms.map((term) => [term.term, plain(term.definition)] as Fact)}/>}
      <CopyCard text={[data.title ?? '', ...data.paragraphs.map(plain), page?.url ?? ''].filter(Boolean).join('\n')} label="Copy the explainer"/>
    </Fold>
    {page && <Actions primary={{ label: 'Open the page', href: page.url }}/>}
    <FinePrint>{plain(data.note)}</FinePrint>
  </Card>;
}
