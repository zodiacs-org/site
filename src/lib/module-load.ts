/** A failed code download is different from invalid birth details. */
export class ModuleLoadError extends Error {
  constructor(cause: unknown) {
    super('Calculation module unavailable', { cause });
    this.name = 'ModuleLoadError';
  }
}

/**
 * The `ref` of a form field that is on screen before the form's own module has loaded.
 *
 * Hydration leaves what a visitor has already entered there alone, but the component has not heard of it: its button
 * stays off, and its next render writes its own empty value over the entry. So while the island hydrates (Astro's
 * `ssr` mark is still on it), an entry goes to the field's own `onInput` or `onChange`, as if made now. A field
 * that is mounted later, or is still as the server drew it, is left alone: client:interaction takes any event here for
 * the visitor's own, and puts that field back after a shared chart has filled the form in. Not for radio buttons, where
 * the default one would answer after it was left.
 *
 * It lives here because most forms already load this module, so on a slow connection there is no extra file to wait for.
 */
export function keepEarlyEntry(field: HTMLElement | null) {
  const input = field as (HTMLInputElement & Pick<HTMLSelectElement, 'options' | 'selectedIndex'>) | null;
  if (!input?.closest('[ssr]')) return;
  // A checkbox is compared by its tick alone: its value is "on" where its default value is empty.
  const entry = input.options ? !input.options[input.selectedIndex]?.defaultSelected && 'change'
    : input.type === 'checkbox' ? input.checked !== input.defaultChecked && 'change'
      : input.value !== input.defaultValue && 'input';
  if (entry) input.dispatchEvent(new Event(entry));
}

export async function loadModule<T>(load: () => Promise<T>): Promise<T> {
  try {
    return await load();
  } catch (cause) {
    throw new ModuleLoadError(cause);
  }
}

/** Share successful imports without retaining a rejected application promise.
 * Native module caches may still require the explicit reload shown by callers. */
export function createModuleLoader<T>(importModule: () => Promise<T>): () => Promise<T> {
  let modulePromise: Promise<T> | null = null;
  return () => {
    if (!modulePromise) {
      const pending = loadModule(importModule);
      modulePromise = pending;
      // Optional focus warm-ups must observe their own rejection too.
      void pending.catch(() => {
        if (modulePromise === pending) modulePromise = null;
      });
    }
    return modulePromise;
  };
}
