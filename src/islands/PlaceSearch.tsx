/** Birthplace typeahead over the offline GeoNames index. */
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { City } from '../lib/geo/search';
import { t, type CatalogLocale as Locale } from '../lib/i18n';
import { loadModule } from '../lib/module-load';
import CalculationReload, { calculationError } from './CalculationReload';

const loadSearch = () => loadModule(() => import('../lib/geo/search'));
const loadLabels = () => loadModule(() => import('../lib/geo/place-label'));

/** What tells an option apart from the others listed with it (distinctLabels): its place id and, when needed, its coordinates. */
interface Distinction { id: string; extra: string }

interface Props {
  onSelect: (city: City | null) => void;
  selected: City | null;
  id?: string;
  locale?: Locale;
  validationError?: string;
  selectionHint?: string;
  fitList?: (field: HTMLInputElement, list: HTMLUListElement) => void | (() => void);
  required?: boolean;
  /** Load the whole index on focus and search it, so no request depends on what is typed (src/lib/geo/search.ts). */
  wholeIndex?: boolean;
  /**
   * Tell same-named options apart: an option whose name, region and country another option shares also shows its
   * coordinates, and the choice keeps them (src/lib/geo/place-label.ts). Off by default.
   */
  distinctLabels?: boolean;
}

export default function PlaceSearch({
  onSelect,
  selected,
  id = 'place',
  locale = 'en',
  validationError,
  selectionHint,
  fitList,
  required = false,
  wholeIndex = false,
  distinctLabels = false,
}: Props) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<City[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [distinctions, setDistinctions] = useState<Distinction[]>([]);
  const [chosen, setChosen] = useState<{ city: City; extra: string } | null>(null);
  const debounce = useRef<ReturnType<typeof setTimeout>>();
  const requestToken = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const chipRef = useRef<HTMLInputElement>(null);
  const focusChip = useRef(false);
  const focusSearch = useRef(false);

  // WebKit can send a mousemove when keyboard scrolling moves a row
  // under a stationary pointer. Its movementX/Y can also be zero on real moves.
  const lastPointer = useRef<{ x: number; y: number } | null>(null);

  // Fit the list before revealing its active row. The keyboard can resize
  // the visual viewport without changing the page's layout viewport.
  useLayoutEffect(() => {
    if (open && inputRef.current && listRef.current) return fitList?.(inputRef.current, listRef.current);
  }, [open, fitList]);

  // Only on opening. A background lookup must not scroll an unfocused form,
  // and later navigation or a manual scroll belongs to the visitor.
  useLayoutEffect(() => {
    if (!open || !results.length || !inputRef.current || inputRef.current.ownerDocument?.activeElement !== inputRef.current) return;
    listRef.current?.firstElementChild?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
  }, [open, results]);

  // The selection and the search field replace one another. Hand off focus
  // before paint, so a delayed lookup cannot appear to move it after an edit.
  useLayoutEffect(() => {
    if (!selected && focusSearch.current) {
      focusSearch.current = false;
      inputRef.current?.focus();
    }
    if (!selected || !focusChip.current) return;
    focusChip.current = false;
    chipRef.current?.focus();
  }, [selected]);
  const pickHint = validationError || (!selected && query.trim() ? selectionHint : '');

  useEffect(() => {
    // Continue a query already entered into the visible server form.
    const draft = inputRef.current?.value;
    if (draft && !requestToken.current) onInput(draft);
    return () => {
      clearTimeout(debounce.current);
      ++requestToken.current;
    };
  }, []);

  useEffect(() => {
    if (selected) {
      clearTimeout(debounce.current);
      ++requestToken.current;
      setOpen(false);
      setLoading(false);
    }
  }, [selected]);

  function onInput(value: string) {
    const token = ++requestToken.current;
    setQuery(value);
    onSelect(null);
    clearTimeout(debounce.current);
    setOpen(false);
    setError('');
    value = value.trim();
    setLoading(value.length >= 2);

    if (!value[1]) return;

    debounce.current = setTimeout(async () => {
      try {
        const search = await loadSearch();
        if (token !== requestToken.current) return;
        const cities = await (wholeIndex ? search.searchWholeIndex(value) : search.searchCities(value));
        const labels = distinctLabels ? await loadLabels() : null;
        if (token === requestToken.current) {
          if (labels) {
            const extras = labels.placeDistinctions(cities);
            setDistinctions(cities.map((city, i) => ({ id: labels.placeId(city), extra: extras[i] })));
          }
          setResults(cities);
          setActive(0);
          setOpen(true);
        }
      } catch (cause) {
        if (token === requestToken.current) setError(calculationError(cause, locale, t(locale, 'placeError')));
      } finally {
        if (token === requestToken.current) setLoading(false);
      }
    }, 120);
  }

  function choose(city: City) {
    if (distinctLabels) setChosen({ city, extra: distinctions[results.indexOf(city)]?.extra ?? '' });
    clearTimeout(debounce.current);
    ++requestToken.current;
    focusChip.current = true;
    onSelect(city);
    setQuery('');
    setOpen(false);
    setLoading(false);
  }

  function trackPointer({ clientX: x, clientY: y, movementX, movementY }: MouseEvent) {
    const previous = lastPointer.current;
    lastPointer.current = { x, y };
    // With keyboard focus the pointer can already be over a future row.
    // A first event with no movement only establishes its coordinates.
    return previous ? previous.x !== x || previous.y !== y : Boolean(movementX || movementY);
  }

  function onKeyDown(e: KeyboardEvent) {
    if (!open) return;
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length) {
      e.preventDefault();
      const next = Math.max(0, Math.min(active + (e.key === 'ArrowDown' ? 1 : -1), results.length - 1));
      // The pointer may have moved outside the field before the list scrolled.
      lastPointer.current = null;
      setActive(next);
      // Focus stays in the combobox. Reveal its active descendant in the list
      // and, when needed, above the phone dock (the page's scroll padding).
      listRef.current?.children[next]?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    } else if (e.key === 'Enter') { e.preventDefault(); if (results[active]) choose(results[active]); }
    else if (e.key === 'Escape') setOpen(false);
  }

  if (selected) {
    // A real (read-only) input keeps the page's <label for> association
    // alive in the selected state and gives the value back to AT.
    const extra = distinctLabels && chosen?.city === selected ? chosen.extra : '';
    const chipValue = [selected.name, [selected.admin1, selected.country].filter(Boolean).join(', ') + (extra ? ` (${extra})` : '')]
      .filter(Boolean)
      .join(' · ');
    return (
      <div class="place place--selected">
        <span class="place__chip">
          <input id={id} ref={chipRef} class="place__chip-value sr-only" readOnly value={chipValue} />
          <span class="place__chip-label" aria-hidden="true">{chipValue}</span>
          <button type="button" class="place__clear" aria-label={t(locale, 'placeChange')} onClick={() => {
            focusSearch.current = true;
            onSelect(null);
          }}>×</button>
        </span>
      </div>
    );
  }

  return (
    <div class="place" onFocusOut={(event) => {
      if (!(event.currentTarget as HTMLDivElement).contains(event.relatedTarget as Node | null)) {
        clearTimeout(debounce.current);
        ++requestToken.current;
        setOpen(false);
        setLoading(false);
      }
    }}>
      <input
        id={id}
        ref={inputRef}
        class="field__input"
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        aria-controls={`${id}-list`}
        aria-activedescendant={open && results[active] ? `${id}-opt-${active}` : undefined}
        aria-describedby={pickHint ? `${id}-pick-hint` : undefined}
        aria-invalid={validationError ? 'true' : undefined}
        aria-required={required || undefined}
        placeholder={t(locale, 'placePlaceholder')}
        autocomplete="off"
        // Leave an empty first render alone so hydration preserves early input.
        value={query || undefined}
        onFocus={() => { void loadSearch().then((search) => { void (wholeIndex ? search.preloadWholeIndex() : search.preloadIndex()); }, () => {}); }}
        onInput={(e) => onInput((e.target as HTMLInputElement).value)}
        onPointerDown={trackPointer}
        onMouseMove={trackPointer}
        onKeyDown={onKeyDown}
      />
      {pickHint && (
        <p
          id={`${id}-pick-hint`}
          class={validationError ? 'place__error' : 'place__hint'}
          role={validationError ? 'alert' : undefined}
        >
          {pickHint}
        </p>
      )}
      {loading && <p class="place__hint" role="status">{t(locale, 'placeSearching')}</p>}
      {error && (
        <div class="place__error">
          <p role="alert">{error}</p>
          <button class="btn btn--glass" type="button" onClick={() => {
            inputRef.current?.focus();
            onInput(query);
          }}>{t(locale, 'calculationRetry')}</button>
          <CalculationReload error={error} locale={locale} />
        </div>
      )}
      {open && (
        <ul ref={listRef} class="place__list" id={`${id}-list`} role="listbox">
          {results.length ? (
            results.map((c, i) => {
              const distinction = distinctLabels ? distinctions[i] : undefined;
              return (
              <li key={distinction?.id ?? c.name + c.lat + c.lon} role="none" data-place-id={distinction?.id}>
                <button
                  type="button"
                  id={`${id}-opt-${i}`}
                  role="option"
                  aria-selected={i === active}
                  tabIndex={-1}
                  class={i === active ? 'place__option is-active' : 'place__option'}
                  onMouseMove={(event) => {
                    if (trackPointer(event)) setActive(i);
                  }}
                  onClick={() => choose(c)}
                >
                  <span class="place__name">{c.name}</span>
                  <span class="place__meta">{[c.admin1, c.country].filter(Boolean).join(', ')}{distinction?.extra ? ` (${distinction.extra})` : ''}</span>
                </button>
              </li>
              );
            })
          ) : (
            <li class="place__empty" role="option" aria-disabled={true}>
              {t(locale, 'placeNoResults')}
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
