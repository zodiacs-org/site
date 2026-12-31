/** Profile sections above the account island are filled independently. Follow
 * the requested fragment through those changes, until the visitor takes over. */
export function followProfileSync() {
  let stop = () => {};
  function follow() {
    stop();
    if (location.hash !== '#profile-sync') return;
    const page = document.querySelector('.pf-page');
    if (!page) return;
    const events = new AbortController();
    const options = { signal: events.signal, passive: true };
    let frame = 0;
    let focused: HTMLElement | null = null;
    function align() {
      frame = 0;
      const target = document.getElementById('profile-sync');
      if (!target?.offsetHeight) return;
      const heading = target.querySelector<HTMLElement>('[role="heading"], strong') ?? target;
      const nav = document.querySelector('[data-nav]')?.getBoundingClientRect();
      // The header retracts while scrolling. Reserve its full height even
      // when retracted, so it cannot cover the heading on a slight scroll up.
      const offset = nav ? Math.max(nav.height, nav.bottom) : 0;
      const delta = target.getBoundingClientRect().top - offset - 12;
      if (Math.abs(delta) > 1) window.scrollBy({ top: delta, behavior: 'instant' });
      if (focused !== heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
        focused = heading;
      }
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(align);
    }
    const size = new ResizeObserver(schedule);
    size.observe(page);
    const content = new MutationObserver(schedule);
    content.observe(page, { childList: true, subtree: true });
    stop = () => {
      size.disconnect();
      content.disconnect();
      events.abort();
      cancelAnimationFrame(frame);
    };
    for (const event of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'pagehide']) {
      window.addEventListener(event, stop, options);
    }
    window.addEventListener('resize', schedule, options);
    window.addEventListener('load', schedule, options);
    schedule();
  }
  follow();
  window.addEventListener('hashchange', follow);
}
