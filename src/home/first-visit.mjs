/**
 * First visit gives before it asks (ZOD-470, idea 8 of ZOD-462).
 *
 * The first visit adds a sign choice after the homepage hero. Its twelve
 * plain links each open Today on that sign's three cards. They use the
 * hand-off the shared card's landing already uses (`/today/?sun=leo`,
 * src/server/horoscope-landing.ts): Today takes the sign as the one picked
 * there and drops it from the address at once, so it is never copied on.
 * A sign is not a birth detail. Birth date, time and place are asked for
 * after the ending card, never before it.
 *
 * Everyone keeps the same hero and both main actions. A known visitor
 * skips the extra sign choice. Known means a saved chart (the
 * greeting's own first-paint hint from HomeReturningPrepaint, set just
 * before this runs, including a saved profile whose values are still
 * locked), a chart calculated in this visit and not saved (ZOD-571,
 * src/lib/profile/visit-navigation.js) or a sign chosen here before: "Make
 * Leo my sign" on a horoscope page, or a sign picked on Today. The sign last
 * read in a guide is only a hint and never counts as chosen, so it does not
 * count here either.
 *
 * The script sets `data-home-known` before the hero paints and checks it
 * again when the browser restores Home after a sign was chosen or forgotten.
 * It stores nothing. It reads whether those keys hold a sign, and only the
 * name of the key a chart travels under, never the chart. Without
 * it (no script, or storage refused), the page shows the first visit.
 */

/** The address each sign opens: Today on that sign, at its cards. */
export const FIRST_VISIT_SIGN_HREF = (slug) => `/today/?sun=${slug}#signs`;

/** Signs this device has chosen before (src/lib/my-sign.ts and Today's picker). */
export const CHOSEN_SIGN_KEYS = Object.freeze(['zodiacs.my-sign.v1', 'zodiacs:today-sun-sign:v1']);

/** The start of the session key an unsaved chart travels under between two pages. */
export const VISIT_CHART_KEY_PREFIX = 'zodiacs.visit-chart.v1.';

/** The attribute a known visitor's page carries from the first paint. */
export const HOME_KNOWN_ATTRIBUTE = 'data-home-known';

const SIGN_PATTERN = '^(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)$';

export const FIRST_VISIT_SCRIPT = `(function () {
  var root = document.documentElement;
  function sync() {
    try {
      var known = root.hasAttribute('data-home-returning') || root.hasAttribute('data-home-access-pending');
      var sign = /${SIGN_PATTERN}/;
      var keys = ${JSON.stringify(CHOSEN_SIGN_KEYS)};
      for (var index = 0; !known && index < keys.length; index++) {
        known = sign.test(localStorage.getItem(keys[index]) || '');
      }
      for (var entry = 0; !known && entry < sessionStorage.length; entry++) {
        known = (sessionStorage.key(entry) || '').indexOf('${VISIT_CHART_KEY_PREFIX}') === 0;
      }
      if (known) root.setAttribute('${HOME_KNOWN_ATTRIBUTE}', '');
      else root.removeAttribute('${HOME_KNOWN_ATTRIBUTE}');
    } catch (error) {}
  }
  sync();
  window.addEventListener('pageshow', function (event) { if (event.persisted) sync(); });
})();`;
