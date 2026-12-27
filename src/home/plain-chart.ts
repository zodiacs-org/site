/**
 * The home page's chart to play with: Frida Kahlo's, in plain words, before
 * any form (src/islands/DemoChart.tsx). Its wheel is the chart reader's own
 * (src/lib/chart-words): a tap on a symbol opens that symbol's card.
 *
 * The code is fetched as the section comes near, so the first screen pays
 * nothing for it, and the frame has its size from the start, so nothing moves
 * when the wheel is put in. If it cannot be fetched the page shows the full
 * wheel, which is in the page already. Nothing is stored or sent.
 */
const root = document.querySelector<HTMLElement>('[data-demo-preview]');
const place = root?.querySelector<HTMLElement>('[data-demo-plain]');

if (root?.dataset.demoShows && place) {
  root.dataset.demoReady = '';
  const views = [...root.querySelectorAll<HTMLButtonElement>('[data-demo-view]')];
  const show = (view: string) => {
    root.dataset.demoShows = view;
    for (const button of views) button.setAttribute('aria-pressed', String(button.dataset.demoView === view));
  };
  for (const button of views) button.addEventListener('click', () => show(button.dataset.demoView!));

  const watch = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    watch.disconnect();
    import('../lib/chart-words/sheet').then(({ createChartWords }) => {
      createChartWords({
        chart: JSON.parse(place.dataset.demoPlain!),
        name: place.dataset.demoName,
        subject: 'other',
        young: false,
        onProgress: () => {},
        onOwn: () => { location.href = '/birth-chart/'; },
      }).page(place);
    }).catch(() => {
      show('wheel');
      root.querySelector('.demo__views')?.remove();
    });
  }, { rootMargin: '700px 0px' });
  watch.observe(root.querySelector('.demo__wheel')!);
}
