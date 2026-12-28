/**
 * The home page's chart to play with: a famous person's, in plain words,
 * before any form (src/islands/DemoChart.tsx). It opens on Frida Kahlo's, and
 * the row of names above it brings up somebody else's (src/lib/famous-charts.ts).
 * The wheel is the chart reader's own (src/lib/chart-words): a tap on a symbol
 * opens that symbol's card.
 *
 * The code is fetched as the section comes near, so the first screen pays
 * nothing for it, and the frame has its size from the start, so nothing moves
 * when a wheel is put in. If it cannot be fetched the page shows Frida Kahlo's
 * full wheel, which is in the page already. Nothing is stored or sent.
 */
import type { Chart } from '../lib/engine/types';
import type { FamousChart } from '../lib/famous-chart-shape';
import type { ChartWords } from '../lib/chart-words/sheet';

const root = document.querySelector<HTMLElement>('[data-demo-preview]');
const place = root?.querySelector<HTMLElement>('[data-demo-plain]');
const data = root?.querySelector('[data-demo-people-data]')?.textContent;

if (root?.dataset.demoShows && place && data) {
  root.dataset.demoReady = '';
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const people = JSON.parse(data) as FamousChart[];
  const picker = $('.demo__people');
  const names = [...picker.querySelectorAll<HTMLButtonElement>('[data-demo-person]')];
  const views = [...root.querySelectorAll<HTMLButtonElement>('[data-demo-view]')];
  const jumps = $('.demo__jumps');
  const rows = [...jumps.querySelectorAll<HTMLButtonElement>('[data-demo-jump]')];
  const full = $<HTMLAnchorElement>('.demo__full-chart');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  /** One reader for each person looked at, so what was read stays lit when they are picked again. */
  const readers = new Map<string, ChartWords>();
  let person = people[0];
  let drawn = '';

  const show = (view: string) => {
    root.dataset.demoShows = view;
    for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.demoView === view));
  };
  for (const button of views) button.addEventListener('click', () => show(button.dataset.demoView!));

  /** Put the picked person's wheel in the frame. Called again, it changes nothing. */
  const draw = () => import('../lib/chart-words/sheet').then(({ createChartWords }) => {
    const { slug, name, chart } = person;
    if (drawn === slug) return;
    const again = Boolean(drawn);
    drawn = slug;
    let reader = readers.get(slug);
    if (!reader) {
      reader = createChartWords({
        chart: chart as unknown as Chart,
        name,
        subject: 'other',
        young: false,
        onProgress: () => {},
        onOwn: () => { location.href = '/birth-chart/'; },
      });
      readers.set(slug, reader);
    }
    place.replaceChildren();
    place.setAttribute('aria-label', `${name}’s chart in plain words. Each symbol opens its card.`);
    reader.page(place);
    if (again && !reduced.matches) place.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
  });

  /** The note under the rows. Frida Kahlo's own rows also move the full wheel, so the page's script writes hers. */
  const note = (index: number) => {
    const row = person.rows[index];
    rows.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    $('[data-demo-kind-output]').textContent = row.kind;
    $('[data-demo-title-output]').textContent = row.title;
    $('[data-demo-caption]').textContent = row.note;
  };
  jumps.addEventListener('click', (event) => {
    if (person === people[0]) return;
    const index = rows.findIndex((button) => button.contains(event.target as Node));
    if (index < 0) return;
    event.stopPropagation();
    note(index);
  }, true);

  const pick = (next: FamousChart) => {
    person = next;
    const first = next === people[0];
    for (const button of names) button.setAttribute('aria-pressed', String(button.dataset.demoPerson === next.slug));
    $('.demo__who').textContent = `${next.name}. ${next.who}`;
    show('plain');
    $('.demo__views').hidden = !first;
    full.hidden = first;
    if (next.page) {
      full.href = next.page;
      full.querySelector('span')!.textContent = `${next.name}’s full chart`;
    }
    jumps.setAttribute('aria-label', `${next.name}’s big three`);
    rows.forEach((button, i) => {
      const { title, copy, sign, hue, degree } = next.rows[i];
      button.style.setProperty('--sign', hue);
      button.toggleAttribute('data-open', !sign);
      if (sign) button.querySelector('img')!.src = `/assets/zodiac-icons/128/${sign}.webp`;
      button.querySelector('strong')!.textContent = title;
      button.querySelector('.demo__jump-copy')!.textContent = copy;
      button.querySelector('.demo__jump-degree')!.textContent = degree;
    });
    $('.demo__insight').style.setProperty('--demo-hue', next.rows[0].hue);
    if (first) rows[0].click();
    else note(0);
    const receipt = $('.demo__receipt');
    const source = receipt.querySelector('a')!;
    receipt.firstChild!.textContent = next.receipt;
    source.href = next.source.href;
    source.textContent = next.source.label;
  };

  const failed = () => {
    if (!picker.isConnected) return;
    if (person !== people[0]) pick(people[0]);
    picker.remove();
    show('wheel');
    $('.demo__views').remove();
  };
  for (const button of names) {
    button.addEventListener('click', () => {
      const next = people.find(({ slug }) => slug === button.dataset.demoPerson);
      if (!next || next === person) return;
      pick(next);
      picker.scrollTo({
        left: button.offsetLeft - (picker.clientWidth - button.offsetWidth) / 2,
        behavior: reduced.matches ? 'auto' : 'smooth',
      });
      draw().catch(failed);
    });
  }

  const watch = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watch.disconnect();
    draw().catch(failed);
  }, { rootMargin: '700px 0px' });
  watch.observe($('.demo__wheel'));
}
