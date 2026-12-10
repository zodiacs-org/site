/**
 * The site's own record of which languages publish a page, for the browser
 * drives that run in plain Node (tests/locale-discovery-drive.mjs).
 *
 *   npx vite-node --script tests/locale-record.ts -- /today/ /horoscopes/
 *
 * Prints one JSON object: each English path given, with the language codes
 * availableLocalesForPath (src/lib/i18n) lists for it, in the order the pages
 * print them. A path the record does not know prints an empty list. Nothing
 * here is kept by hand, so a language that is released or withdrawn changes
 * the answer with no edit to a test.
 */
import { availableLocalesForPath } from '../src/lib/i18n';

const paths = process.argv.slice(2).filter((value) => value.startsWith('/'));
if (!paths.length) throw new Error('locale-record: name at least one English path, such as /today/');
process.stdout.write(`${JSON.stringify(Object.fromEntries(
  paths.map((path) => [path, [...(availableLocalesForPath(path) ?? [])]]),
))}\n`);
