/**
 * The English /birth-chart/ page folds its birth form away once a chart is on
 * the page, from 960px up: one button, "Birth details · … Edit" (`.bc-edit`
 * in ChartCalculator, aria-controls="bc-birth-details"), stands in for the
 * fields and the submit button until the reader opens it. Any edit clears the
 * chart, and a new result folds the form again.
 *
 * Drives that edit or resubmit the form after a result call openBirthDetails()
 * first, as a reader would, and it checks that the button opens the form. Where
 * no button shows (no chart yet, a positions-only link, another page or a
 * narrower window) the form is already open and it does nothing.
 */
const EDIT = '.calc__form > .bc-edit';

/** Opens the folded birth form. Resolves true when it had to, false when the form was already open. */
export async function openBirthDetails(page, { timeout = 10_000 } = {}) {
  const edit = page.locator(EDIT);
  if (!await edit.isVisible() || await edit.getAttribute('aria-expanded') !== 'false') return false;
  await edit.click();
  try {
    await page.waitForFunction((selector) => {
      const button = document.querySelector(selector);
      const form = document.getElementById(button?.getAttribute('aria-controls') ?? '');
      const shown = (node) => Boolean(node && node.getClientRects().length > 0);
      return button?.getAttribute('aria-expanded') === 'true'
        && form?.matches('.calc__core:not([data-collapsed])')
        && shown(form.querySelector('#birth-date'))
        && shown(form.querySelector('button[type="submit"]'));
    }, EDIT, { timeout });
  } catch {
    throw new Error('The birth details button did not open the birth form');
  }
  return true;
}

/** Whether the form is folded behind the birth details button right now. */
export async function birthDetailsFolded(page) {
  return page.evaluate((selector) => {
    const button = document.querySelector(selector);
    return Boolean(button && button.getClientRects().length > 0)
      && button.getAttribute('aria-expanded') === 'false'
      && Boolean(document.querySelector('.calc__core[data-collapsed]'));
  }, EDIT);
}
