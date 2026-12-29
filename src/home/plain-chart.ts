/**
 * The home page's charts to play with, in plain words, before any form
 * (src/islands/FamousCharts.tsx): the row of names brings up each famous
 * person's chart (src/lib/famous-charts.ts) in the same frame. The wheel is
 * the chart reader's own (src/lib/chart-words): a tap on a symbol opens that
 * symbol's card.
 *
 * The code is fetched as the section comes near, so the first screen pays
 * nothing for it, and the frame has its size from the start, so nothing moves
 * when a wheel is put in. If it cannot be fetched the page shows the first
 * person's wheel, which is in the page already. Nothing is stored or sent.
 */
import type { Chart } from '../lib/engine/types';
import type { FamousChart } from '../lib/famous-charts';
import type { ChartWords } from '../lib/chart-words/sheet';

const root = document.querySelector<HTMLElement>('[data-demo-preview]');
const place = root?.querySelector<HTMLElement>('[data-demo-plain]');
const data = root?.querySelector('[data-demo-people-data]')?.textContent;

if (root && 'demoShows' in root.dataset && place && data) {
  root.dataset.demoReady = '';
  const $ = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const people = JSON.parse(data) as FamousChart[];
  const picker = $('.demo__people');
  const names = [...picker.querySelectorAll<HTMLButtonElement>('[data-demo-person]')];
  const jumps = $('.demo__jumps');
  const rows = [...jumps.querySelectorAll<HTMLButtonElement>('[data-demo-jump]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  /** One reader for each person looked at, so what was read stays lit when they are picked again. */
  const readers = new Map<string, ChartWords>();
  let person = people[0];
  let drawn = '';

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
        subject: 'famous',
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

  /** One of the three rows, and the note under them. */
  const choose = (index: number) => {
    const { title, note, sign, hue } = person.rows[index];
    rows.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    $('[data-demo-title-output]').textContent = title;
    $('[data-demo-caption]').textContent = note;
    $('.demo__insight').style.setProperty('--demo-hue', sign ? hue : person.rows[0].hue);
  };
  rows.forEach((button, index) => button.addEventListener('click', () => choose(index)));

  const pick = (next: FamousChart) => {
    person = next;
    root.toggleAttribute('data-demo-other', next !== people[0]);
    for (const button of names) button.setAttribute('aria-pressed', String(button.dataset.demoPerson === next.slug));
    $('.demo__who').textContent = `${next.name}. ${next.who}`;
    jumps.setAttribute('aria-label', `${next.name}’s big three`);
    rows.forEach((button, i) => {
      const { title, copy, sign, hue } = next.rows[i];
      button.style.setProperty('--sign', hue);
      button.toggleAttribute('data-open', !sign);
      if (sign) button.querySelector('img')!.src = `/assets/zodiac-icons/128/${sign}.webp`;
      button.querySelector('strong')!.textContent = title;
      button.querySelector('.demo__jump-copy')!.textContent = copy;
    });
    choose(0);
    $('.demo__receipt span').textContent = next.receipt;
    $<HTMLAnchorElement>('.demo__receipt a').href = next.source;
  };

  const failed = () => {
    if (!picker.isConnected) return;
    if (person !== people[0]) pick(people[0]);
    const focused = picker.contains(document.activeElement);
    picker.remove();
    delete root.dataset.demoShows;
    if (focused) rows[0].focus({ preventScroll: true });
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
