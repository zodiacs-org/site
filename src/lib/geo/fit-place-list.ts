/** Keep the phone's active list clear of the submit button, dock and keyboard. */
export function fitPlaceList(field: HTMLInputElement, list: HTMLUListElement) {
  if (!field.closest('.bc-main')) return;
  const view = window.visualViewport;
  const nav = document.querySelector('[data-nav]');
  const dock = document.querySelector('[data-mobile-dock]');

  const phone = window.matchMedia('(width < 920px)');
  function fit() {
    if (!phone.matches) {
      list.removeAttribute('data-below');
      list.removeAttribute('data-above');
      list.style.removeProperty('--place-room');
      return;
    }
    const box = field.getBoundingClientRect();
    const top = view?.offsetTop ?? 0;
    const bottom = top + (view?.height ?? window.innerHeight);
    const dockBox = dock?.getBoundingClientRect();
    const ceiling = Math.max(top, nav?.getBoundingClientRect().bottom ?? 0);
    const floor = Math.min(bottom, dockBox?.height ? dockBox.top : bottom);
    // Leave the field label visible above the input. Prefer that side so a
    // short result list never sits on the action immediately below the help.
    const above = box.top - ceiling - 36 - 8;
    const below = floor - box.bottom - 6 - 8;
    const up = above >= 110 || above >= below;
    list.toggleAttribute('data-above', up);
    list.toggleAttribute('data-below', !up);
    list.style.setProperty('--place-room', Math.max(76, Math.floor(up ? above : below)) + 'px');
  }

  fit();
  view?.addEventListener('resize', fit);
  view?.addEventListener('scroll', fit);
  window.addEventListener('resize', fit);
  return () => {
    view?.removeEventListener('resize', fit);
    view?.removeEventListener('scroll', fit);
    window.removeEventListener('resize', fit);
  };
}
