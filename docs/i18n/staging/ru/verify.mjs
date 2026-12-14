/**
 * ZOD-565: the checks the Russian staging drafts are held to.
 *
 *   npx vite-node --script docs/i18n/staging/ru/verify.mjs
 *
 * vite-node, not plain node, only because the almanac check imports the
 * English ALMANAC_WORDS table (src/lib/yearbook/copy.ts) to hold the Russian
 * file to its keys and placeholders. Nothing here writes anything.
 *
 *   1. almanac-words.json has every English key, the same branches and the
 *      same {placeholders} (the {name:case} marks read as {name}).
 *   2. The chapters and the Moon and retrograde pages rebuild byte for byte
 *      from their sources (the two generators' --check).
 *   3. Style gates over every Russian file: no dash characters, "во Льве" and
 *      never "в Льве", "в квадратуре" and never "в квадрате", the
 *      consumer-register banned words, «ёлочки» only, "ты" only, links under
 *      /ru/, draft: true and locale 'ru', title 60 and description 155 at most.
 *   4. Every number in an English page's words is in its Russian twin, and
 *      every number in the authored Russian is in the English twin.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
let failures = 0;
const fail = (where, what) => { failures += 1; console.error(`FAIL ${where}: ${what}`); };
const ok = (what) => console.log(`ok   ${what}`);

// ------------------------------------------------------------ files
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const files = walk(here).filter((f) => /\.(md|json|mjs)$/u.test(f));
const rel = (f) => path.relative(here, f);
const isSnapshot = (f) => /\.snapshot\.json$/u.test(f);

// ------------------------------------------------------------ 1. almanac parity
const { ALMANAC_WORDS } = await import(path.join(root, 'src/lib/yearbook/copy.ts'));
const ru = JSON.parse(fs.readFileSync(path.join(here, 'yearbook-2027/almanac-words.json'), 'utf8'));
const marks = (s) => new Set([...String(s).matchAll(/\{(\w+)(?::\w+)?\}/gu)].map((m) => m[1]));
const fnParams = (fn) => {
  const src = fn.toString();
  const m = /^\s*(?:async\s*)?\(?([^)=]*?)\)?\s*=>/u.exec(src);
  const names = (m?.[1] ?? '').split(',').map((x) => x.trim().split(':')[0].trim()).filter(Boolean);
  // A placeholder may also name a property the function reads off a parameter (signs.sun, span.from).
  const props = [...src.matchAll(/\.(\w+)/gu)].map((x) => x[1]);
  return new Set([...names, ...props]);
};
function compare(where, en, r) {
  if (r === undefined) return fail(where, 'missing in Russian');
  if (typeof en === 'function') {
    const params = fnParams(en);
    const walkStrings = (v, at) => {
      if (typeof v === 'string') {
        for (const mark of marks(v)) if (!params.has(mark)) fail(at, `placeholder {${mark}} is not a parameter of the English function (${[...params].join(', ')})`);
      } else if (v && typeof v === 'object') {
        for (const [k, x] of Object.entries(v)) walkStrings(x, `${at}.${k}`);
      } else fail(at, 'function value needs a string or branches');
    };
    walkStrings(r, where);
    return;
  }
  if (typeof en === 'string') {
    if (typeof r !== 'string') return fail(where, 'must be a string');
    const a = marks(en); const b = marks(r);
    if ([...a].sort().join() !== [...b].sort().join()) fail(where, `placeholders differ: en {${[...a]}} ru {${[...b]}}`);
    return;
  }
  if (Array.isArray(en)) {
    if (!Array.isArray(r) || r.length !== en.length) return fail(where, `needs ${en.length} items`);
    en.forEach((x, i) => compare(`${where}[${i}]`, x, r[i]));
    return;
  }
  if (en && typeof en === 'object') {
    if (!r || typeof r !== 'object') return fail(where, 'must be an object');
    for (const k of Object.keys(en)) compare(`${where}.${k}`, en[k], r[k]);
    for (const k of Object.keys(r)) if (!(k in en)) fail(`${where}.${k}`, 'key not in English');
  }
}
{
  const before = failures;
  for (const k of Object.keys(ALMANAC_WORDS)) compare(`almanac-words.${k}`, ALMANAC_WORDS[k], ru[k]);
  const extra = Object.keys(ru).filter((k) => !(k in ALMANAC_WORDS) && !['_meta', 'sentences', 'pointWords', 'leadVerb', 'leadPhrase', 'reflection', 'forecastFaq', 'forms'].includes(k));
  for (const k of extra) fail(`almanac-words.${k}`, 'key not in English');
  if (ru._meta?.draft !== true || ru._meta?.locale !== 'ru') fail('almanac-words._meta', 'needs draft true and locale ru');
  if (failures === before) ok(`almanac-words.json: all ${Object.keys(ALMANAC_WORDS).length} English keys, branches and placeholders`);
}

// ------------------------------------------------------------ 2. generators
for (const [script, label] of [['build-chapters.mjs', 'chapters'], ['build-moons-retrogrades.mjs', 'Moon and retrograde pages']]) {
  const r = spawnSync(process.execPath, [path.join(here, script), '--check'], { encoding: 'utf8', cwd: root });
  if (r.status !== 0) fail(script, `${r.stdout}${r.stderr}`.trim());
  else ok(`${label}: ${r.stdout.trim()}`);
}

// ------------------------------------------------------------ 3. style gates
const BANNED = /(инвест\p{L}*|ставк\p{L}*|лотере\p{L}*|гарант\p{L}*|крипто\p{L}*|токен\p{L}*|рын\p{L}*|бирж\p{L}*|диагноз\p{L}*|болезн\p{L}*)/iu;
const VY = /(?<![\p{L}])(вы|вас|вам|вами|ваш\p{L}*)(?![\p{L}])/iu;
const L = '\\p{Script=Cyrillic}';
const straightQuote = new RegExp(`"(?=${L})|(?<=${L})"`, 'u');
const dashes = /[‐-―−]/u;
// "X это Y" needs a dash in Russian, and dashes are out, so it has to be reworded.
// A word before " это " that is a verb, a particle, a question word or a preposition
// is fine ("читают это как", "Какое это затмение", "отражает ли это"); a noun is not.
// "это не" and "это значит" pass. Extend NOT_NOUN if a true sentence is flagged.
const NOT_NOUN = new Set(['и', 'а', 'но', 'что', 'как', 'ли', 'же', 'бы', 'да', 'нет', 'ведь', 'когда', 'где', 'какое', 'какой', 'какая', 'какие', 'чей', 'чья', 'чьё', 'кто', 'зачем', 'почему', 'сравни', 'посмотреть', 'отследить', 'читают', 'читает', 'значит', 'значат', 'считают', 'называют', 'видишь', 'увидишь', 'только', 'именно', 'всё', 'все', 'тоже', 'про', 'в', 'на', 'с', 'к', 'о', 'об', 'от', 'до', 'за', 'для']);
function copulaWithoutDash(text) {
  const hits = [];
  for (const m of text.matchAll(/(?<![\p{L}])(\p{L}+) это (\p{L}+)/giu)) {
    if (NOT_NOUN.has(m[1].toLowerCase()) || m[2].toLowerCase() === 'не' || m[2].toLowerCase() === 'значит') continue;
    hits.push(m[0]);
  }
  return hits;
}
const stringsOf = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(stringsOf) : []);
const linksIn = (text) => [...text.matchAll(/\]\(([^)]+)\)/gu)].map((m) => m[1]);

for (const f of files) {
  const name = rel(f);
  const text = fs.readFileSync(f, 'utf8');
  if (!isSnapshot(f) && name !== 'verify.mjs') {
    if (dashes.test(text)) fail(name, `a dash character: ${JSON.stringify(text.match(dashes)[0])}`);
    if (/(?<![\p{L}])в Льве/u.test(text)) fail(name, '"в Льве" (must be "во Льве")');
    if (/в квадрате/iu.test(text)) fail(name, '"в квадрате" (must be "в квадратуре")');
    if (BANNED.test(text.replace(/recommended|\bsrc\/[^\s)]*/gu, ''))) fail(name, `banned consumer word: ${text.match(BANNED)[0]}`);
    for (const hit of copulaWithoutDash(text)) fail(name, `noun + « это » without a dash: «${hit}»`);
    if (/[„“”]/u.test(text)) fail(name, 'curly or low quotes: use «ёлочки»');
    if ((text.match(/«/gu) ?? []).length !== (text.match(/»/gu) ?? []).length) fail(name, 'unbalanced «ёлочки»');
    if (/\.mjs$/u.test(f) === false && VY.test(text)) fail(name, `"вы" register: ${text.match(VY)[0]}`);
  }
  if (f.endsWith('.md')) {
    const m = /^---\n([\s\S]*?)\n---\n/u.exec(text);
    if (!m) { fail(name, 'no front matter'); continue; }
    const unq = (v) => { try { return JSON.parse(v); } catch { return v; } };
    const fm = Object.fromEntries(m[1].split('\n').map((l) => { const i = l.indexOf(':'); return [l.slice(0, i), l.slice(i + 1).trim()]; }));
    if (fm.draft !== 'true') fail(name, 'front matter needs draft: true');
    if (fm.locale !== "'ru'") fail(name, "front matter needs locale: 'ru'");
    const title = fm.title ? unq(fm.title) : null;
    const description = fm.description ? unq(fm.description) : null;
    if (name.startsWith('moons-retrogrades/') || name.endsWith('ALMANAC-PAGE.md')) {
      if (!title || title.length > 60) fail(name, `title ${title?.length} chars (60 at most)`);
      if (!description || description.length > 155) fail(name, `description ${description?.length} chars (155 at most)`);
      if (!fm.route?.startsWith('/ru/')) fail(name, 'route must be under /ru/');
    }
    const body = text.slice(m[0].length);
    if (straightQuote.test(body)) fail(name, 'straight double quote next to Cyrillic: use «ёлочки»');
    for (const href of linksIn(body)) if (!href.startsWith('/ru/') && !href.startsWith('#')) fail(name, `link outside /ru/: ${href}`);
    if (/https?:\/\//u.test(body)) fail(name, 'absolute URL in the body');
  }
  if (f.endsWith('.json') && !isSnapshot(f)) {
    let data;
    try { data = JSON.parse(text); } catch (e) { fail(name, `invalid JSON: ${e.message}`); continue; }
    for (const s of stringsOf(data)) {
      if (straightQuote.test(s)) fail(name, `straight double quote next to Cyrillic: ${s.slice(0, 60)}`);
      for (const href of linksIn(s)) if (!href.startsWith('/ru/') && !href.startsWith('#')) fail(name, `link outside /ru/: ${href}`);
    }
    const hrefs = [];
    (function scan(v) { if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { if (k === 'href' && typeof x === 'string') hrefs.push(x); else scan(x); } })(data);
    for (const href of hrefs) if (!href.startsWith('/ru/') && !href.startsWith('#')) fail(name, `href outside /ru/: ${href}`);
    if (!/chapters-2027\.json$|authored-ru\.json$/u.test(f) && data._meta && (data._meta.draft !== true || data._meta.locale !== 'ru')) fail(name, '_meta needs draft true and locale ru');
  }
}
ok(`style gates over ${files.length} files`);

// ------------------------------------------------------------ 4. the numbers
const norm = (s) => s.replace(/ /gu, '').replace(/(\d),(\d{3})(?!\d)/gu, '$1$2').replace(/(\d),(\d)/gu, '$1.$2');
const numbers = (s) => new Set([...norm(s).matchAll(/\d+(?:\.\d+)?/gu)].map((m) => String(Number(m[0]))));
const snap = JSON.parse(fs.readFileSync(path.join(here, 'moons-retrogrades/en-pages.snapshot.json'), 'utf8')).pages;
const authored = JSON.parse(fs.readFileSync(path.join(here, 'moons-retrogrades/authored-ru.json'), 'utf8')).pages;
const before = failures;
for (const p of snap) {
  const mdPath = path.join(here, 'moons-retrogrades', `${p.path.replace(/^\/|\/$/gu, '').split('/').join('-')}.md`);
  const md = fs.readFileSync(mdPath, 'utf8');
  const enText = [p.interpretation.lead, ...(p.interpretation.body ?? []), ...(p.interpretation.reflections ?? []),
    p.interpretation.styleGuide?.why, p.interpretation.styleGuide?.tryIt, p.interpretation.styleGuide?.comeBack,
    ...p.faq.flatMap((x) => [x.q, x.a]), p.metaDescription, p.facts.title].filter(Boolean).join(' ');
  const enNums = numbers(enText);
  const ruNums = numbers(md);
  for (const n of enNums) if (!ruNums.has(n)) fail(rel(mdPath), `number ${n} is in the English twin and not in the Russian`);
  const a = authored[p.path];
  const authoredNums = numbers(stringsOf({ ...a, nextTitle: undefined }).join(' ').replace(/\{\{[^}]*\}\}/gu, ''));
  const allEn = numbers([enText, JSON.stringify(p.relations), JSON.stringify(p.clock ?? '')].join(' '));
  for (const n of authoredNums) if (!allEn.has(n)) fail(rel(mdPath), `authored number ${n} is not in the English twin`);
}
if (failures === before) ok(`numbers: ${snap.length} pages agree with their English twins`);

console.log(failures ? `\n${failures} failure(s)` : '\nall checks passed');
process.exit(failures ? 1 : 0);
