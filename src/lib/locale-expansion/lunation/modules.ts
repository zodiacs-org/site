import type { ExpansionLocale } from '../horoscope/types';
import type { LunationCopy, LunationFacts } from './types';

const found = import.meta.glob<Record<string, LunationCopy>>(['./es.ts', './pt.ts', './fr.ts', './it.ts', './ru.ts'], { eager: true });

export const LUNATION_COPY: Partial<Record<ExpansionLocale, LunationCopy>> = Object.fromEntries(
  Object.entries(found).map(([path, mod]) => [path.slice(2, -3), mod[path.slice(2, -3)]]),
);

export function lunationCopy(locale: ExpansionLocale): LunationCopy {
  const copy = LUNATION_COPY[locale];
  if (!copy) throw new Error(`No full and new Moon copy is written for ${locale}`);
  return copy;
}

/**
 * The method line a page prints: NASA JPL's where the exact moment it prints
 * is NASA's, as the English page says under the time, and the engine's
 * otherwise. Russian (held) has no NASA line yet and keeps its one line.
 */
export function lunationMethod(copy: LunationCopy, facts: LunationFacts): string {
  return facts.nasaTime && copy.nasaMethod ? copy.nasaMethod : copy.method;
}
