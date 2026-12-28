/**
 * The home page's charts to play with, before any form: a row of famous
 * people (src/lib/famous-charts.ts), and the chart of the one picked. The
 * wheel is the chart reader's own (src/lib/chart-words), in plain words and
 * put in by src/home/plain-chart.ts as the section comes near; its Advanced
 * view writes the chart the way astrologers do.
 *
 * Server-rendered with the first person's chart. Without JavaScript that
 * chart stands here as a plain wheel, with no row of names.
 *
 * Layout: the wheel beside the Sun, Moon and rising sign as three rows, one
 * "What it means" note that the rows update, and the call to action. The page
 * sets the section heading, and `.demo` uses display: contents so the wheel
 * and the guide sit in the page's own grid.
 */
import ActionArrow from '../components/ActionArrow';
import { t } from '../lib/i18n';
import Wheel from '../lib/wheel/Wheel';
import type { FamousChart } from '../lib/famous-charts';

/** As page data: a "<" in it can never close its script. */
const pageData = (value: unknown) => JSON.stringify(value).replace(/</gu, '\\u003c');

export default function FamousCharts({ people }: { people: readonly FamousChart[] }) {
  const first = people[0];
  const { bodies, aspects } = first.chart;
  return (
    <div class="demo" data-demo-preview>
      <div class="demo__wheel">
        <div class="demo__people" role="group" aria-label="Whose chart to show">
          {people.map(({ slug, name, short, sun }, index) => (
            <button type="button" class="demo__person" key={slug} aria-pressed={index === 0 ? 'true' : 'false'}
              aria-label={name} data-demo-person={slug}>
              <img data-src={`/assets/zodiac-icons/48/${sun}.webp`} width="22" height="22" alt="" decoding="async" />
              {short}
            </button>
          ))}
        </div>
        <p class="demo__who" aria-live="polite">{`${first.name}. ${first.who}`}</p>
        <div class="demo__plain-wheel" role="group" aria-label={`${first.name}’s chart in plain words. Each symbol opens its card.`} data-demo-plain />
        <div class="demo__wheel-stage">
          <Wheel bodies={[...bodies]} aspects={[...aspects]} size={430} deferIcons ariaLabel={`${first.name}’s chart`} />
        </div>
        <p class="demo__plain-hint">Pick any symbol to read what it means.</p>
        <script type="application/json" data-demo-people-data dangerouslySetInnerHTML={{ __html: pageData(people) }} />
      </div>

      <div class="demo__guide">
        <div class="demo__jumps" role="group" aria-label={`${first.name}’s big three`}>
          {first.rows.map(({ title, copy, sign, hue }, index) => (
            <button type="button" class="demo__jump" style={`--sign:${hue}`} data-open={sign ? undefined : ''}
              aria-pressed={index === 0 ? 'true' : 'false'} data-demo-jump={index} key={title}>
              <img class="demo__jump-disc" data-src={`/assets/zodiac-icons/128/${sign ?? first.sun}.webp`}
                width="44" height="44" alt="" decoding="async" />
              <span class="demo__jump-text">
                <strong>{title}</strong>
                <span class="demo__jump-copy">{copy}</span>
              </span>
            </button>
          ))}
        </div>

        <article class="demo__insight" style={`--demo-hue:${first.rows[0].hue}`} aria-live="polite" aria-atomic="true">
          <p class="kicker">What it means</p>
          <h3 data-demo-title-output>{first.rows[0].title}</h3>
          <p data-demo-caption>{first.rows[0].note}</p>
        </article>

        <div class="demo__actions">
          <a class="btn btn--primary demo__cta" href="/birth-chart/">
            <span>See my birth chart</span><ActionArrow />
          </a>
          <a class="textlink" href="/methodology/" data-check-our-math>{t('en', 'trustMath')} <span class="arr" aria-hidden="true">→</span></a>
        </div>

        <p class="demo__receipt">
          <span>{first.receipt}</span>
          <a href={first.source} target="_blank" rel="noopener noreferrer">birth date source</a>
          . Nobody in this row is connected with Zodiacs.
        </p>
      </div>
    </div>
  );
}
