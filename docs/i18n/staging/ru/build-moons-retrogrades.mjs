#!/usr/bin/env node
/**
 * ZOD-565: builds the Russian staging drafts of the dated Moon, eclipse and
 * retrograde pages (docs/i18n/staging/ru/moons-retrogrades/).
 *
 *   node docs/i18n/staging/ru/build-moons-retrogrades.mjs           write
 *   node docs/i18n/staging/ru/build-moons-retrogrades.mjs --check   no write, fail on drift
 *
 * Plain node, no dependencies, nothing from src/ imported. It reads
 *   moons-retrogrades/en-pages.snapshot.json  the English twin's facts and shape
 *   moons-retrogrades/event-labels.json       the words every page shares
 *   moons-retrogrades/authored-ru.json        the words of each page
 * and writes one Markdown draft per page. The five clocks, the longitudes, the
 * day counts and the table cells are computed here from the instants, never
 * typed by hand, so the draft cannot disagree with the sky data it was cut from.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(here, 'moons-retrogrades');
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
const snap = readJson('en-pages.snapshot.json');
const L = readJson('event-labels.json');
const A = readJson('authored-ru.json').pages;
const check = process.argv.includes('--check');

// ---------------------------------------------------------------- words
const SIGNS = {
  aries: ['Овен', 'Овна', 'в Овне'],
  taurus: ['Телец', 'Тельца', 'в Тельце'],
  gemini: ['Близнецы', 'Близнецов', 'в Близнецах'],
  cancer: ['Рак', 'Рака', 'в Раке'],
  leo: ['Лев', 'Льва', 'во Льве'],
  virgo: ['Дева', 'Девы', 'в Деве'],
  libra: ['Весы', 'Весов', 'в Весах'],
  scorpio: ['Скорпион', 'Скорпиона', 'в Скорпионе'],
  sagittarius: ['Стрелец', 'Стрельца', 'в Стрельце'],
  capricorn: ['Козерог', 'Козерога', 'в Козероге'],
  aquarius: ['Водолей', 'Водолея', 'в Водолее'],
  pisces: ['Рыбы', 'Рыб', 'в Рыбах'],
};
const SIGN_ORDER = Object.keys(SIGNS);
const sign = (slug, form = 'nom') => SIGNS[slug][{ nom: 0, gen: 1, in: 2 }[form]];
const opposite = (slug) => SIGN_ORDER[(SIGN_ORDER.indexOf(slug) + 6) % 12];
const signOfLongitude = (lon) => SIGN_ORDER[Math.floor((((lon % 360) + 360) % 360) / 30)];

const PLANET = { Mars: 'Марс', Mercury: 'Меркурий', Venus: 'Венера', Jupiter: 'Юпитер', Saturn: 'Сатурн', Uranus: 'Уран', Neptune: 'Нептун', Pluto: 'Плутон' };
const PLANET_GEN = { Mars: 'Марса', Mercury: 'Меркурия', Venus: 'Венеры', Jupiter: 'Юпитера', Saturn: 'Сатурна', Uranus: 'Урана', Neptune: 'Нептуна', Pluto: 'Плутона' };

const MONTH_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTH_PREP = ['январе', 'феврале', 'марте', 'апреле', 'мае', 'июне', 'июле', 'августе', 'сентябре', 'октябре', 'ноябре', 'декабре'];
const MONTH_NOM = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
const MONTH_ADJ = ['январское', 'февральское', 'мартовское', 'апрельское', 'майское', 'июньское', 'июльское', 'августовское', 'сентябрьское', 'октябрьское', 'ноябрьское', 'декабрьское'];
const MONTH_ADJ_GEN = ['январского', 'февральского', 'мартовского', 'апрельского', 'майского', 'июньского', 'июльского', 'августовского', 'сентябрьского', 'октябрьского', 'ноябрьского', 'декабрьского'];
const MONTH_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const WEEKDAY_SHORT = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const WEEKDAY_LONG = ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'];

const p2 = (n) => String(n).padStart(2, '0');
const NBSP = ' ';
const km = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);

function days(n) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return 'день';
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'дня';
  return 'дней';
}

// ---------------------------------------------------------------- time
const ZONES = [
  { zone: 'UTC', key: 'UTC' },
  { zone: 'America/New_York', key: 'New York' },
  { zone: 'Europe/London', key: 'London' },
  { zone: 'Asia/Kolkata', key: 'Kolkata' },
  { zone: 'Australia/Sydney', key: 'Sydney' },
];
const CITY_PREP = { 'New York': 'Нью-Йорке', London: 'Лондоне', Kolkata: 'Калькутте', Sydney: 'Сиднее' };
const CITY_NOM = { UTC: 'UTC', 'New York': 'Нью-Йорк', London: 'Лондон', Kolkata: 'Калькутта', Sydney: 'Сидней' };

const fmts = new Map();
function local(iso, zone) {
  if (!fmts.has(zone)) {
    fmts.set(zone, new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: '2-digit', minute: '2-digit', weekday: 'short', timeZoneName: 'longOffset',
    }));
  }
  const parts = Object.fromEntries(fmts.get(zone).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  const m = /^GMT(?:([+-])(\d{2}):(\d{2}))?$/u.exec(parts.timeZoneName);
  const offset = zone === 'UTC' ? 'UTC' : !m[1] ? 'UTC+0' : `UTC${m[1]}${Number(m[2])}${m[3] === '00' ? '' : `:${m[3]}`}`;
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return {
    year: Number(parts.year), mon: Number(parts.month) - 1, day: Number(parts.day),
    time: `${parts.hour}:${parts.minute}`, wd, offset,
    ymd: `${parts.year}-${p2(parts.month)}-${p2(parts.day)}`,
  };
}
const utc = (iso) => local(iso, 'UTC');
const dm = (t) => `${t.day} ${MONTH_GEN[t.mon]}`;
const dmy = (iso) => { const t = utc(iso); return `${t.day} ${MONTH_GEN[t.mon]} ${t.year} года`; };
const dayShort = (iso) => { const t = utc(iso); return `${t.day} ${MONTH_GEN[t.mon]} ${t.year}`; };
const clock = (iso) => `${utc(iso).time} UTC`;

/** "12:17 UTC 22 января, то есть 07:17 в Нью-Йорке, 12:17 в Лондоне, 17:47 в Калькутте и 23:17 в Сиднее". */
function five(iso) {
  const u = utc(iso);
  const items = ZONES.slice(1).map(({ zone, key }) => {
    const t = local(iso, zone);
    return `${t.time}${t.ymd === u.ymd ? '' : ` ${dm(t)}`} в ${CITY_PREP[key]}`;
  });
  return `${u.time} UTC ${dm(u)}, то есть ${items.slice(0, -1).join(', ')} и ${items[items.length - 1]}`;
}
function dateMove(iso) {
  const u = utc(iso);
  const diff = ZONES.slice(1).filter(({ zone }) => local(iso, zone).ymd !== u.ymd).map(({ key }) => CITY_PREP[key]);
  if (!diff.length) return 'Во всех пяти часовых поясах дата одна и та же.';
  const list = diff.length === 1 ? diff[0] : `${diff.slice(0, -1).join(', ')} и ${diff[diff.length - 1]}`;
  return `Календарная дата другая в ${list}.`;
}
function lon(deg) {
  const within = ((deg % 360) + 360) % 360 % 30;
  const d = Math.floor(within + 1e-9);
  const m = Math.floor((within - d) * 60 + 1e-9);
  return `${d}°${p2(m)}′`;
}
const lonText = (deg) => `${lon(deg)} ${sign(signOfLongitude(deg), 'gen')}`;
const dec = (n, d) => n.toFixed(d).replace('.', ',');

// ---------------------------------------------------------------- tokens
function tokens(text) {
  return text
    .replace(/\{\{five:([^}]+)\}\}/gu, (_, iso) => five(iso))
    .replace(/\{\{t:([^}]+)\}\}/gu, (_, iso) => clock(iso))
    .replace(/\{\{d:([^}]+)\}\}/gu, (_, iso) => dm(utc(iso)))
    .replace(/\{\{lon:([^}]+)\}\}/gu, (_, v) => lonText(Number(v)));
}

// ---------------------------------------------------------------- titles of linked events
const ECLIPSE_KIND = { total: 'Полное', annular: 'Кольцеобразное', partial: 'Частное', penumbral: 'Полутеневое' };
const ECLIPSE_TYPE = { solar: 'солнечное затмение', lunar: 'лунное затмение' };
const eclipseLabel = (kind, type) => `${ECLIPSE_KIND[kind]} ${ECLIPSE_TYPE[type]}`.replace(/^./u, (c) => c);
const lc = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const ASPECT = { conjunction: 'Соединение', sextile: 'Секстиль', square: 'Квадратура', trine: 'Трин', opposition: 'Оппозиция' };
const ASPECT_PAIR = (a, b) => `${PLANET_GEN[a]} и ${PLANET_GEN[b]}`;

function cycleTitle(planet, startIso) {
  const t = utc(startIso);
  return `Ретроградность ${PLANET_GEN[planet]}, ${MONTH_NOM[t.mon]} ${t.year}`;
}

function targetTitle(t) {
  const at = t.at ?? t.start;
  const day = dayShort(at);
  const s = t.signs?.[0];
  if (t.family === 'lunation') return `${t.subtype === 'full' ? 'Полнолуние' : 'Новолуние'} ${sign(s, 'in')}, ${day}`;
  if (t.family === 'eclipse') return `${eclipseLabel(t.eclipseKind, t.subtype)} ${sign(s, 'in')}, ${day}`;
  if (t.family === 'station') {
    return `${PLANET[t.bodies[0]]}: ${t.direction === 'direct' ? 'возврат к прямому движению' : 'начало ретроградности'}, ${day}`;
  }
  if (t.family === 'retrograde') return cycleTitle(t.bodies[0], t.start);
  if (t.family === 'aspect') {
    const m = /^(\w+) (conjunction|sextile|square|trine|opposition) (\w+),/u.exec(t.title);
    return `${ASPECT[m[2]]} ${ASPECT_PAIR(m[1], m[3])}, ${day}`;
  }
  throw new Error(`No Russian title rule for ${t.id}`);
}
function targetPath(t) {
  if (t.path.startsWith('/retrogrades/#')) return `/ru${t.path}`;
  return `/ru${t.path}`;
}

function distance(text) {
  // "3 days away" / "one day away"
  if (/^one day away$/u.test(text)) return 'в одном дне от этой даты';
  const m = /^(\d+) days away$/u.exec(text);
  return `в ${m[1]} днях от этой даты`;
}

function reasonRu(reason) {
  const fixed = {
    'The new moon before this one': 'Новолуние перед этим',
    'The next new moon': 'Следующее новолуние',
    'The full moon before this one': 'Полнолуние перед этим',
    'The next full moon': 'Следующее полнолуние',
    'The solar eclipse before this one': 'Солнечное затмение перед этим',
    'The next solar eclipse': 'Следующее солнечное затмение',
    'The lunar eclipse before this one': 'Лунное затмение перед этим',
    'The next lunar eclipse': 'Следующее лунное затмение',
    'This new moon is also a solar eclipse. The fuller story is there': 'Это новолуние ещё и солнечное затмение. Полная история на его странице',
    'This full moon is also a lunar eclipse. The fuller story is there': 'Это полнолуние ещё и лунное затмение. Полная история на его странице',
    "This eclipse is that day's new moon, crossing the Sun": 'Это затмение и есть новолуние того дня, когда Луна проходит по Солнцу',
    "This eclipse is that day's full moon, entering Earth's shadow": 'Это затмение и есть полнолуние того дня, когда Луна входит в земную тень',
  };
  if (fixed[reason]) return fixed[reason];
  let m;
  if ((m = /^(\w+)'s (previous|next) retrograde cycle$/u.exec(reason))) {
    return `${m[2] === 'previous' ? 'Предыдущая' : 'Следующая'} ретроградность ${PLANET_GEN[m[1]]}`;
  }
  if ((m = /^(\w+) turns direct (.+?)\. A stalled thread starts moving$/u.exec(reason))) {
    return `${PLANET[m[1]]} возвращается к прямому движению ${distance(m[2])}. Застрявшая нить снова приходит в движение`;
  }
  if ((m = /^(\w+) turns retrograde (.+?)\. Its review colors this moment$/u.exec(reason))) {
    return `${PLANET[m[1]]} начинает ретроградное движение ${distance(m[2])}. Пересмотр окрашивает этот момент`;
  }
  if ((m = /^The new moon (.+?) opens the next chapter of this story$/u.exec(reason))) {
    return `Новолуние ${distance(m[1])} открывает следующую главу этой истории`;
  }
  if ((m = /^The solar eclipse (.+?) makes this an eclipse-season moment$/u.exec(reason))) {
    return `Солнечное затмение ${distance(m[1])} делает этот момент частью сезона затмений`;
  }
  if ((m = /^(\w+) and (\w+) are exact (.+?), part of the same sky$/u.exec(reason))) {
    return `${PLANET[m[1]]} и ${PLANET[m[2]]} точны ${distance(m[3])}, это часть того же неба`;
  }
  throw new Error(`No Russian rule for relation: ${reason}`);
}

// ---------------------------------------------------------------- derived strings
function derivedRu(text) {
  let m;
  if (text === 'station signs and degrees read from the engine at the committed instants') {
    return 'знаки и градусы стоянок считаны движком в зафиксированные моменты';
  }
  if ((m = /^exact stations from NASA JPL Horizons \(DE441\), (\S+); the engine catalog gave (\S+) and (\S+)$/u.exec(text))) {
    return `точные стоянки из NASA JPL Horizons (DE441), ${m[1]}; каталог движка дал ${m[2]} и ${m[3]}`;
  }
  if ((m = /^exact instant from NASA JPL Horizons \(DE441\), (\S+); the engine catalog gave (\S+)$/u.exec(text))) {
    return `точный момент из NASA JPL Horizons (DE441), ${m[1]}; каталог движка дал ${m[2]}`;
  }
  throw new Error(`No Russian rule for derived text: ${text}`);
}

// ---------------------------------------------------------------- FAQ
const confidenceQa = () => ({ q: L.confidenceFaq.q, a: L.confidenceFaq.a });

function faqLunation(p, ex) {
  const f = p.facts;
  const u = utc(f.at);
  const phase = f.subtype === 'full' ? 'полнолуние' : 'новолуние';
  const s = f.signs[0];
  const out = [];
  out.push({
    q: `Во сколько ${phase} ${u.day} ${MONTH_GEN[u.mon]} ${u.year} года?`,
    a: `${five(f.at)}. ${dateMove(f.at)} Полнолуние наступает в один момент для всей планеты, поэтому меняются только показания часов. Для любого другого места прибавь или вычти своё смещение от UTC.`,
  });
  out.push({
    q: `В каком знаке ${MONTH_ADJ[u.mon]} полнолуние ${u.year} года?`,
    a: `${sign(s)}. Луна стоит на ${lonText(f.longitude)}, а Солнце напротив неё, ${sign(opposite(s), 'in')}.`,
  });
  out.push({
    q: `Как называется ${MONTH_ADJ[u.mon]} полнолуние?`,
    a: `${L.moonNames[f.moonName]}, североамериканское альманашное название ${MONTH_ADJ_GEN[u.mon]} полнолуния. Название относится к месяцу, а не к знаку.`,
  });
  const eclipse = p.relations.eclipse?.target;
  out.push({
    q: `Будет ли затмение в полнолуние ${u.day} ${MONTH_GEN[u.mon]}?`,
    a: eclipse
      ? `Да. Это ещё и ${lc(eclipseLabel(eclipse.eclipseKind, eclipse.subtype))}. Пик затмения: ${five(eclipse.at)}.`
      : 'Нет. В этот раз Луна проходит выше или ниже земной тени, как при большинстве полнолуний.',
  });
  out.push({
    q: 'Сколько длится полнолуние?',
    a: 'Само полнолуние наступает в один миг, который в таблице записан минутой. На глаз Луна выглядит полной и в ночь до, и в ночь после.',
  });
  const next = p.relations.next.target;
  out.push({
    q: 'Когда следующее полнолуние?',
    a: `${dmy(next.at)}, ${sign(next.signs[0], 'in')}: ${five(next.at)}.`,
  });
  out.push(confidenceQa());
  return out;
}

function faqEclipse(p, ex) {
  const f = p.facts;
  const u = utc(f.at);
  const solar = f.subtype === 'solar';
  const s = f.signs[0];
  const out = [];
  out.push({
    q: `Во сколько затмение ${u.day} ${MONTH_GEN[u.mon]} ${u.year} года?`,
    a: `Пик: ${five(f.at)}. ${dateMove(f.at)} Пик приходится на один момент для всей планеты. Увидишь ли ты затмение в эту минуту, зависит от того, где ты стоишь, а не от твоих часов.`,
  });
  const kindAnswer = {
    'solar:annular': 'Кольцеобразное солнечное затмение: Луна проходит перед Солнцем, но слишком далека от Земли, чтобы закрыть его целиком, поэтому остаётся яркое кольцо.',
    'lunar:penumbral': `Полутеневое лунное затмение: полная Луна проходит через слабую внешнюю часть земной тени и минует тёмный центр.${ex.magnitude ? ` По данным NASA, полутеневая величина этого затмения ${ex.magnitude}.` : ''}`,
  }[`${f.subtype}:${f.eclipseKind}`];
  if (!kindAnswer) throw new Error(`No kind answer for ${f.subtype}:${f.eclipseKind}`);
  out.push({ q: 'Какое это затмение?', a: kindAnswer });
  out.push({ q: 'Где его видно?', a: ex.where });
  out.push({
    q: 'В каком знаке затмение?',
    a: solar
      ? `${sign(s)}, Солнце на ${lonText(f.longitude)}. Солнечное затмение берёт знак, в котором Солнце и Луна вместе.`
      : `${sign(s)}, Луна на ${lonText(f.longitude)}. Лунное затмение берёт знак, в котором Луна. Солнце напротив, ${sign(opposite(s), 'in')}.`,
  });
  out.push({
    q: 'Безопасно ли на него смотреть?',
    a: solar
      ? 'Не без защиты. Возьми очки для затмений по стандарту ISO 12312-2 или камеру-обскуру. Только внутри полосы полного затмения и только в минуты полной фазы можно смотреть без защиты.'
      : 'Да. За лунным затмением безопасно наблюдать невооружённым глазом, в бинокль или в телескоп.',
  });
  out.push({
    q: 'Какие ещё затмения идут вместе с ним?',
    a: `Затмения приходят по два или три вместе, примерно с разницей в две недели. Это затмение идёт вместе с ${ex.seasonWith}.`,
  });
  // The next eclipse of either kind: the guide's next page when it is an eclipse, else the same-kind next.
  const same = p.relations.next.target;
  if (solar) {
    const g = p.guideNext;
    out.push({
      q: 'Когда следующее затмение?',
      a: `${eclipseLabel(g.eclipseKind, g.subtype)} ${dmy(g.at)}, ${sign(g.signs[0], 'in')}. Пик: ${five(g.at)}. Следующее солнечное затмение: ${lc(eclipseLabel(same.eclipseKind, same.subtype))} ${dmy(same.at)}.`,
    });
  } else {
    out.push({
      q: 'Когда следующее затмение?',
      a: `${eclipseLabel(same.eclipseKind, same.subtype)} ${dmy(same.at)}, ${sign(same.signs[0], 'in')}. Пик: ${five(same.at)}.`,
    });
  }
  out.push(confidenceQa());
  return out;
}

function retroSigns(p) {
  // facts.signs is listed [where it turns direct, where it turns retrograde].
  const f = p.facts;
  const start = signOfLongitude(f.longitude);
  const end = f.signs.find((x) => x !== start) ?? start;
  return { start, end };
}

function faqRetrograde(p) {
  const f = p.facts;
  const planet = f.bodies[0];
  const P = PLANET[planet];
  const G = PLANET_GEN[planet];
  const a = utc(f.start);
  const b = utc(f.end);
  const { start, end } = retroSigns(p);
  const span = Math.round((Date.parse(f.end) - Date.parse(f.start)) / 86400000);
  const shadow = Math.round((Date.parse(f.postShadowEnd) - Date.parse(f.preShadowStart)) / 86400000);
  const next = p.relations.next.target;
  const out = [];
  out.push({
    q: `Когда ${P} ретроградный в ${MONTH_PREP[a.mon]} ${a.year} года?`,
    a: `С ${dm(a)} по ${dm(b)} ${b.year} года. Поворот к ретроградности: ${five(f.start)}.`,
  });
  out.push({
    q: `Когда ${P} возвращается к прямому движению?`,
    a: `В ${five(f.end)}. Для любого другого места прибавь или вычти своё смещение от UTC.`,
  });
  out.push({
    q: `Сколько длится эта ретроградность ${G}?`,
    a: `${span} ${days(span)} от стоянки до стоянки. С тенью с обеих сторон ${P} проводит ${shadow} ${days(shadow)} на одном и том же участке зодиака.`,
  });
  out.push({
    q: `Через какие знаки проходит ${P}?`,
    a: start === end
      ? `Только через ${sign(start, 'gen')}. Обе стоянки приходятся на этот знак.`
      : `Поворот к ретроградности происходит ${sign(start, 'in')}, затем ${P} пятится в знак ${sign(end, 'gen')}, где возвращается к прямому движению.`,
  });
  out.push({
    q: 'Когда период тени?',
    a: `${P} проходит одни и те же градусы три раза: вперёд, назад и снова вперёд. Тенью называют проходы вперёд с обеих сторон. Она начинается ${dmy(f.preShadowStart)}, когда ${P} впервые достигает градуса, на котором позже вернётся к прямому движению, и заканчивается ${dmy(f.postShadowEnd)}, когда проходит градус, где началась ретроградность.`,
  });
  out.push({
    q: `Правда ли, что ${P} движется назад?`,
    a: `Нет. В орбите ничего не меняется. ${planet === 'Mars' ? 'Земля, на более быстрой внутренней дорожке, обгоняет Марс' : `${P} на более быстрой внутренней дорожке обгоняет Землю`}, и вид с движущейся планеты создаёт впечатление разворота.`,
  });
  out.push({
    q: `Когда следующая ретроградность ${G}?`,
    a: `С ${dmy(next.start)} по ${dmy(next.end)}. Поворот к ретроградности в ${five(next.start)}.`,
  });
  out.push(confidenceQa());
  return out;
}

// ---------------------------------------------------------------- clock table
function clockRows(p) {
  const f = p.facts;
  if (f.family === 'lunation') return [{ label: f.subtype === 'full' ? 'Полнолуние, точный момент' : 'Новолуние, точный момент', at: f.at }];
  if (f.family === 'eclipse') return [{ label: 'Пик затмения', at: f.at }];
  const P = PLANET[f.bodies[0]];
  const { start, end } = retroSigns(p);
  return [
    { label: 'Тень начинается', at: f.preShadowStart },
    { label: `${P} начинает ретроградное движение ${sign(start, 'in')}`, at: f.start },
    { label: `${P} возвращается к прямому движению ${sign(end, 'in')}`, at: f.end },
    { label: 'Тень заканчивается', at: f.postShadowEnd },
  ];
}
function cell(iso, zone) {
  const t = local(iso, zone);
  return `${WEEKDAY_SHORT[t.wd]} ${t.day} ${MONTH_SHORT[t.mon]}, ${t.time}${zone === 'UTC' ? '' : ` (${t.offset})`}`;
}
function clockTable(p, rows) {
  const head = `| ${L.clockTable.eventColumn} | ${ZONES.map(({ key }) => CITY_NOM[key]).join(' | ')} |`;
  const sep = `| --- |${ZONES.map(() => ' --- |').join('')}`;
  const lines = rows.map((r) => `| ${r.label} | ${ZONES.map(({ zone }) => cell(r.at, zone)).join(' | ')} |`);
  return [head, sep, ...lines].join('\n');
}

// ---------------------------------------------------------------- facts band
function factsBand(p) {
  const f = p.facts;
  const B = L.factsBand;
  const rows = [];
  const dayClock = (iso) => `${dayShort(iso)} · ${clock(iso)}`;
  if (f.family === 'lunation' || f.family === 'eclipse') {
    rows.push([f.family === 'eclipse' ? B.peakUniversal : B.exactUniversal, clock(f.at)]);
    rows.push([B.inSign, sign(f.signs[0])]);
    if (f.longitude !== undefined) {
      rows.push([f.family === 'eclipse' && f.subtype === 'solar' ? B.sunStandsAt : B.moonStandsAt, lonText(f.longitude)]);
    }
    if (f.family === 'lunation' && f.moonName) {
      rows.push([B.traditionalName, L.moonNames[f.moonName]]);
    }
    if (f.family === 'eclipse' && f.obscuration !== undefined && Math.round(f.obscuration * 100) > 0) {
      rows.push([B.covered, B.coveredValue.replace('{percent}', String(Math.round(f.obscuration * 100)))]);
    }
  }
  if (f.family === 'retrograde') {
    const plain = p.guide;
    const { start, end } = retroSigns(p);
    if (f.preShadowStart) rows.push([plain ? B.shadowBegins : B.preShadowBegins, dayClock(f.preShadowStart)]);
    rows.push([plain ? B.turnsRetrograde : B.stationsRetrograde, dayClock(f.start)]);
    rows.push([plain ? B.turnsDirect : B.stationsDirect, dayClock(f.end)]);
    if (f.postShadowEnd) rows.push([plain ? B.shadowEnds : B.postShadowEnds, dayClock(f.postShadowEnd)]);
    rows.push(start === end
      ? [B.entirelyWithin, sign(start)]
      : [B.crossesBackFrom, B.crossesBackValue.replace('{from}', sign(start, 'gen')).replace('{to}', sign(end, 'gen'))]);
  }
  let note = null;
  if (f.committed && (f.family === 'lunation' || f.family === 'eclipse')) note = B.noteNasa;
  else if (f.committed && f.family === 'retrograde') note = p.guide ? B.noteNasaStations : B.noteNasaStationsLong;
  return { rows, note };
}

function timesLine(p) {
  const f = p.facts;
  const T = L.clockTable.timesLine;
  if (f.family === 'lunation') return [f.subtype === 'full' ? T.lunationNasa : T.newMoonNasa, T.signDegree];
  if (f.family === 'eclipse') return [f.subtype === 'solar' ? T.eclipseSolarNasa : T.eclipseLunarNasa, T.eclipseCheck];
  return [T.retrogradeNasa, T.degrees];
}

// ---------------------------------------------------------------- the page
function render(p) {
  const ex = A[p.path];
  if (!ex) throw new Error(`No authored Russian for ${p.path}`);
  const f = p.facts;
  const S = L.sections;
  const route = `/ru${p.path}`;
  const heading = ex.h1;
  const out = [];

  const updated = utc(`${p.updated.day}T00:00:00Z`);
  out.push('---');
  out.push('draft: true');
  out.push("locale: 'ru'");
  out.push('ticket: ZOD-565');
  out.push(`route: ${route}`);
  out.push(`en: ${p.path}`);
  out.push(`title: ${JSON.stringify(ex.metaTitle)}`);
  out.push(`description: ${JSON.stringify(ex.metaDescription)}`);
  out.push(`updated: ${p.updated.day}`);
  out.push('---', '');

  out.push(`[${S.crumb}](/ru/events/)`, '');
  out.push(`# ${heading}`, '');
  if (f.at) {
    const t = utc(f.at);
    out.push(`${WEEKDAY_LONG[t.wd].replace(/^./u, (c) => c.toUpperCase())}, ${t.day} ${MONTH_GEN[t.mon]} ${t.year} · ${clock(f.at)}`, '');
  } else {
    out.push(`с ${dayShort(f.start)} по ${dayShort(f.end)}`, '');
  }
  out.push(tokens(ex.lead), '');
  out.push(S.updated.replace('{date}', `${updated.day} ${MONTH_GEN[updated.mon]} ${updated.year}`), '');

  const confidence = `**${L.confidence.label}**. ${L.confidence.sky} ${L.confidence.note}`;
  if (p.guide) {
    out.push(`**${S.why}** ${tokens(ex.why)}`, '');
    out.push(`**${S.tryIt}** ${tokens(ex.tryIt)}`, '');
    const nextPath = `/ru${p.guideNext.path}`;
    out.push(`${tokens(ex.comeBack)} ${S.next.replace('{link}', `[${ex.nextTitle}](${nextPath})`)}`, '');
    out.push(confidence, '');
  }

  const band = factsBand(p);
  for (const [label, value] of band.rows) out.push(`- **${label}:** ${value}`);
  out.push('');
  if (band.note) out.push(band.note, '');

  if (p.clock) {
    const kind = f.family === 'retrograde' ? 'retrograde' : f.family === 'eclipse' ? 'eclipse' : 'lunation';
    const H = L.clockTable.heading[kind];
    out.push(`## ${H.title}`, '', H.lead, '');
    out.push(clockTable(p, clockRows(p)), '');
    out.push(`<!-- caption: ${H.caption.replace('{title}', heading)} -->`, '');
    for (const line of timesLine(p)) out.push(line);
    out.push('', `[${L.clockTable.timesLine.howWeCheck}](/ru/methodology/)`, '');
  }

  out.push(`## ${S.countdown.heading}`, '', `${S.countdown.exactAt} ${f.at ? clock(f.at) : clock(f.start)}`, '');

  if (!p.guide) {
    for (const para of ex.body) out.push(tokens(para), '');
    out.push(confidence, '');
    if (ex.reflections?.length) {
      out.push(`## ${S.reflections}`, '');
      for (const r of ex.reflections) out.push(`- ${r}`);
      out.push('');
    }
  }

  out.push(`## ${S.nextAction.title}`, '', S.nextAction.body, '', `[${S.nextAction.button}](/ru${p.transitHref})`, '');

  const rel = p.relations;
  const relLines = [];
  for (const key of ['previous', 'next', 'lunation', 'eclipse']) {
    const r = rel[key];
    if (r) relLines.push(`- ${reasonRu(r.reason)}. [${targetTitle(r.target)}](${targetPath(r.target)})`);
  }
  const nearby = (rel.nearby ?? []).map((r) => `- ${reasonRu(r.reason)}. [${targetTitle(r.target)}](${targetPath(r.target)})`);
  out.push(`## ${S.related}`, '', ...relLines, '');
  if (nearby.length) out.push(`### ${S.nearby}`, '', ...nearby, '');

  const faq = f.family === 'lunation' && p.guide ? faqLunation(p, ex)
    : f.family === 'eclipse' && p.guide ? faqEclipse(p, ex)
      : f.family === 'retrograde' && p.guide ? faqRetrograde(p)
        : [confidenceQa()];
  if (faq.length !== p.faq.length) throw new Error(`${p.path}: ${faq.length} Russian questions for ${p.faq.length} English`);
  out.push(`## ${S.questions}`, '');
  for (const { q, a } of faq) out.push(`### ${q}`, '', a, '');

  out.push(`## ${S.follow}`, '');
  const F = L.followLinks;
  const follow = [
    ...F[f.family === 'eclipse' ? 'eclipse' : f.family === 'retrograde' ? 'retrograde' : 'lunation'].filter((x) => !x.only || x.only === f.bodies[0]),
    ...f.signs.slice(0, 1).map((s) => ({ href: `/ru/${s}/`, label: F.signGuide.replace('{sign}', sign(s)) })),
    ...F.glossary[f.family === 'lunation' ? f.subtype : f.family === 'eclipse' ? 'eclipse' : 'retrograde'],
    ...F.always,
  ];
  for (const x of follow) out.push(`- [${x.label}](${x.href})`);
  out.push('');

  out.push(`## ${S.evidence.label}`, '', `${S.evidence.description}.`, '');
  const E = L.evidence.rows;
  const instant = (label, iso) => out.push(`- **${label}:** ${iso.slice(0, 10)} ${clock(iso)}`);
  if (f.at) instant(E.exactInstant, f.at);
  if (f.start) instant(E.retrogradeStation, f.start);
  if (f.end) instant(E.directStation, f.end);
  if (f.preShadowStart) instant(E.preShadow, f.preShadowStart);
  if (f.postShadowEnd) instant(E.postShadow, f.postShadowEnd);
  if (f.longitude !== undefined) out.push(`- **${E.longitude}:** ${dec(f.longitude, 2)}° · ${lonText(f.longitude)}`);
  if (f.degree !== undefined && f.longitude === undefined) out.push(`- **${E.degreeInSign}:** ${dec(f.degree, 2)}°`);
  if (f.obscuration !== undefined) out.push(`- **${E.obscuration}:** ${dec(f.obscuration, 3)}`);
  const gen = f.provenance.generatedAt ? `${f.provenance.source}, ${L.evidence.generated} ${f.provenance.generatedAt.slice(0, 10)}` : f.provenance.source;
  out.push(`- **${E.factSource}:** ${gen}`);
  for (const d of f.provenance.derived ?? []) out.push(`- **${E.derived}:** ${derivedRu(d)}`);
  out.push('');
  const nasaMoon = f.committed && (f.family === 'lunation' || f.family === 'eclipse');
  out.push(L.evidence.paragraph.replace('{nasaMoon}', nasaMoon ? L.evidence.nasaMoon : ''), '');

  return `${out.join('\n').replace(/\n{3,}/gu, '\n\n').trimEnd()}\n`;
}

// ---------------------------------------------------------------- run
const outputs = [];
for (const p of snap.pages) {
  const rel = p.path.replace(/^\/|\/$/gu, '').split('/');
  outputs.push([path.join(dir, `${rel.join('-')}.md`), render(p)]);
}

// ---------------------------------------------------------------- the Void-of-Course Moon page
function renderVoc() {
  const V = readJson('voc-ru.json');
  const W = readJson('en-voc-windows.snapshot.json').windows;
  const T = V.table;
  const cellTime = (iso) => { const t = utc(iso); return `${WEEKDAY_SHORT[t.wd]} ${t.day} ${MONTH_SHORT[t.mon]} · ${t.time}`; };
  const length = (w) => {
    const minutes = Math.round((Date.parse(w.to) - Date.parse(w.from)) / 60000);
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;
    if (hours >= 24) return `${Math.floor(hours / 24)} ${T.units.d} ${hours % 24} ${T.units.h}`;
    if (hours === 0) return `${rest} ${T.units.m}`;
    return rest === 0 ? `${hours} ${T.units.h}` : `${hours} ${T.units.h} ${rest} ${T.units.m}`;
  };
  const aspect = (w) => {
    if (!w.lastAspect) return T.noAspect;
    const [dat, inst] = V.bodies[w.lastAspect.body];
    return T.aspect[w.lastAspect.aspect].replace('{inst}', inst).replace('{dat}', dat);
  };
  const noun = (n) => {
    const a = n % 10; const b = n % 100;
    return a === 1 && b !== 11 ? 'период без курса' : a >= 2 && a <= 4 && (b < 12 || b > 14) ? 'периода без курса' : 'периодов без курса';
  };
  const byMonth = new Map();
  for (const w of W) {
    const t = utc(w.to);
    const key = `${t.year}-${p2(t.mon + 1)}`;
    if (!byMonth.has(key)) byMonth.set(key, { label: `${MONTH_NOM[t.mon].replace(/^./u, (c) => c.toUpperCase())} ${t.year}`, rows: [] });
    byMonth.get(key).rows.push(w);
  }
  const out = [];
  out.push('---', 'draft: true', "locale: 'ru'", 'ticket: ZOD-565', `route: ${V.route}`, `en: ${V.en}`,
    `title: ${JSON.stringify(V.title)}`, `description: ${JSON.stringify(V.description)}`, '---', '');
  out.push(`# ${V.h1}`, '', V.intro, '');
  out.push(`## ${V.now.label}`, '');
  out.push('Три формы строки, как у английской страницы (страница собирает одну из них при сборке и в браузере):', '');
  for (const k of ['inVoid', 'notVoid', 'none']) out.push(`- ${V.now[k]}`);
  out.push('', V.now.note.replace('{zone}', V.now.zone), '');
  for (const m of byMonth.values()) {
    out.push(`## ${m.label}`, '', T.count.replace('{n}', String(m.rows.length)).replace('{noun}', noun(m.rows.length)).replace('{zone}', V.now.zone), '');
    out.push(`| ${T.begins} | ${T.lastAspect} | ${T.ends} | ${T.enters} | ${T.length} |`, '| --- | --- | --- | --- | --- |');
    for (const w of m.rows) out.push(`| ${cellTime(w.from)} | ${aspect(w)} | ${cellTime(w.to)} | ${sign(w.nextSign)} | ${length(w)} |`);
    out.push('');
  }
  for (const s of V.sections) out.push(`## ${s.h}`, '', s.p, '');
  out.push(`## ${V.faqHeading}`, '');
  for (const { q, a } of V.faq) out.push(`### ${q}`, '', a, '');
  return `${out.join('\n').trimEnd()}\n`;
}
outputs.push([path.join(dir, 'void-of-course-moon.md'), renderVoc()]);

let drift = 0;
for (const [file, text] of outputs) {
  const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (check) {
    if (current !== text) { drift += 1; console.error(`drift: ${path.relative(process.cwd(), file)}`); }
  } else if (current !== text) {
    fs.writeFileSync(file, text);
  }
}
if (check) {
  if (drift) process.exit(1);
  console.log(`moons-retrogrades: ${outputs.length} pages match their sources`);
} else {
  console.log(`moons-retrogrades: ${outputs.length} pages written`);
}
