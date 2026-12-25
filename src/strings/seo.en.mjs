/**
 * English source catalogue for build-time social cards and additive schema.
 *
 * Keep keys and tool IDs stable so localized card generation can replace this
 * catalogue without scraping copy from Astro templates or generated HTML.
 */
// Consumer Organization identity only. Registry channels remain contained on
// the Registry's own static surfaces and must not enter consumer JSON-LD.
export const ORGANIZATION_NAME = 'Zodiacs.org';
export const SOCIAL_PROFILES = Object.freeze([
  'https://github.com/zodiacs-org/engine',
  'https://www.npmjs.com/package/@zodiacs/engine',
  'https://pypi.org/project/zodiacs/',
]);

// English-only build descriptors for the Phase 1 route family. Keeping this
// array outside OG_EN prevents the additive-locale manifest from mistaking a
// collection of build instructions for one translatable string.
export const HOROSCOPE_OG_SURFACES = Object.freeze([
  { key: 'today', suffix: '', kicker: 'Daily horoscope', subtitle: 'What matters today, with one useful move.' },
  { key: 'tomorrow', suffix: 'tomorrow', kicker: 'Tomorrow’s horoscope', subtitle: 'An early look at tomorrow’s tone and priorities.' },
  { key: 'weekly', suffix: 'weekly', kicker: 'Weekly horoscope', subtitle: 'The choices and themes developing across seven days.' },
  { key: 'monthly', suffix: 'monthly', kicker: 'Monthly horoscope', subtitle: 'The month’s turning points, read in sequence.' },
  { key: 'love', suffix: 'love', kicker: 'Love horoscope', subtitle: 'Relationships, reciprocity, boundaries, and repair.' },
  { key: 'career', suffix: 'career', kicker: 'Career horoscope', subtitle: 'Work, resources, collaboration, and direction.' },
  { key: 'year', suffix: '2027', kicker: '2027 horoscope', subtitle: 'The year’s major cycles and practical checkpoints.' },
]);

export const OG_EN = Object.freeze({
  fallbackAlt: 'Zodiacs.org: free birth charts, sign guides, and astrology tools.',
  site: 'zodiacs.org',
  signNames: Object.freeze({
    aries: 'Aries',
    taurus: 'Taurus',
    gemini: 'Gemini',
    cancer: 'Cancer',
    leo: 'Leo',
    virgo: 'Virgo',
    libra: 'Libra',
    scorpio: 'Scorpio',
    sagittarius: 'Sagittarius',
    capricorn: 'Capricorn',
    aquarius: 'Aquarius',
    pisces: 'Pisces',
  }),
  share: {
    title: 'Your whole chart, not just your sign.',
    subtitle: 'Free birth charts, sign guides, and astrology tools.',
  },
  signGuide: {
    kicker: 'Sign guide',
  },
  registryLot: {
    kicker: 'The Registry',
    numberLine: 'Nº {number} / 12 · Lot {lot} of XII',
    subtitle: 'Official record · native Solana origin · bridged Base representation',
  },
  wing: {
    kicker: 'Zodiacs.org',
    title: 'The Twelve',
    subtitle: 'Official records and public market context for the twelve Zodiac signs.',
    data: 'Astrofolio · Registry · Terminal',
  },
  astrofolio: {
    path: '/astrofolio/',
    image: '/assets/og/astrofolio/v6/faces.jpg',
    alt: 'Astrofolio: the collection of twelve official Zodiac tokens.',
  },
  // Your 2027 sky's own card (npm run data:og -- --only-year-sky-card): the
  // page's headline and a line, with the twelve sign discs as the year's wheel.
  // A new design takes a new folder; this one stays published once shared.
  yearSky: {
    path: '/your-2027-sky/',
    image: '/assets/og/year-sky/v1/2027.jpg',
    title: 'Your 2027 sky',
    line: 'The year’s eclipses, returns and slow planets, read for your own chart.',
    alt: 'Your 2027 sky: the year’s eclipses, returns and slow planets, read for your own chart, beside a ring of the twelve sign discs.',
  },
  // The good day finder's own card (npm run data:og -- --only-good-days-card):
  // the page's headline and a line, with a month of hairline days and three of
  // them marked by sign discs. Built like the art cards, in its own folder so
  // the v8 family stays as published; a new design takes a new folder.
  goodDays: {
    path: '/good-days/',
    image: '/assets/og/good-days/v1/card.jpg',
    title: 'Good day finder',
    line: 'The best days ahead to launch, sign, move, travel or marry.',
    alt: 'Good day finder: the best days ahead to launch, sign, move, travel or marry, beside a month of days with three marked by sign discs.',
  },
  // The 2027 almanac's own card (npm run data:og -- --only-yearbook-card): the
  // page's headline and a line beside the almanac's plate drawn as a globe
  // (src/components/yearbook/AlmanacEmblemPrint.tsx), ringed by the twelve
  // sign discs, on the midnight sky of the almanac's cover (2026-12-25). In its
  // own folder; a new design takes a new folder, and v1/2027.jpg and
  // v2/2027.jpg stay published for links already shared. The translated pages'
  // cards are OG_YEARBOOK_LOCALES in og-yearbook.mjs.
  yearbook: {
    path: '/2027-yearbook/',
    image: '/assets/og/yearbook/v3/2027.jpg',
    title: 'Your 2027 almanac',
    line: 'Your days to start, your days to rest, and the turning points between them.',
    alt: 'Your 2027 almanac: your days to start, your days to rest and the turning points between them, beside a globe of the year’s sky ringed by the twelve zodiac sign discs.',
  },
  terminal: {
    path: '/terminal/',
    image: '/assets/og/v7/terminal.png',
    alt: 'Terminal: expert market context and reviewed research for the twelve official Zodiac tokens.',
  },
  thesis: {
    kicker: 'The Thesis',
    title: 'Why Zodiacs Matter',
    footer: 'zodiacs.org · The Registry · An essay on twelve zodiac coins · Nº 10',
    path: '/thesis/',
    image: '/assets/og/v2/thesis.png',
    alt: 'Why Zodiacs Matter, an essay on twelve zodiac coins · Nº 10.',
  },
  disclosure: {
    kicker: 'Registry disclosure',
    title: 'The facts, including the unresolved ones.',
    subtitle: 'Operator, economic-interest, provenance, separation, and read-only disclosures.',
    path: '/disclosure/',
    image: '/assets/og/v2/disclosure.png',
    alt: 'Registry disclosure — verified facts and dated operator attestations.',
  },
  horoscope: {
    kicker: 'Horoscope',
    subtitle: 'Daily through yearly readings with clear themes and one useful next move.',
  },
  rising: {
    kicker: 'Rising signs',
    title: '{sign}<br/>rising',
    subtitle: 'How the world first meets you — and the planet that steers your chart.',
    data: 'the ascendant changes sign about every two hours',
  },
  placements: {
    kicker: 'Placements',
    title: '{planet} through<br/>the signs',
    subtitle: 'All twelve {planet} placements, read closely.',
  },
  compatibility: {
    kicker: 'Compatibility',
    title: '{a}<br/>and {b}',
    data: 'What works · what strains · what makes it last',
  },
  planetNames: Object.freeze({
    sun: 'Sun',
    moon: 'Moon',
    mercury: 'Mercury',
    venus: 'Venus',
    mars: 'Mars',
    jupiter: 'Jupiter',
    saturn: 'Saturn',
    uranus: 'Uranus',
    neptune: 'Neptune',
    pluto: 'Pluto',
  }),
  pin: {
    signGuide: {
      kicker: 'Sign guide',
    },
    horoscope: {
      kicker: 'Horoscope',
      title: '{sign}, your forecast',
      subtitle: 'Daily, weekly, monthly, love, career, and yearly readings for every sign.',
    },
    howTo: {
      kicker: 'Learn astrology',
      title: 'How to read a birth chart.',
      steps: {
        bigThree: '1 · The big three',
        rooms: '2 · Planets, room by room',
        aspects: '3 · The working aspects',
        weather: '4 · The chart’s weather',
      },
    },
  },
  tools: Object.freeze([
    { key: 'birth-chart', path: '/birth-chart/', kicker: 'Free calculator', title: 'Your birth chart', sub: 'See your Sun, Moon, rising sign, houses, and the patterns that connect them.' , artCard: '/assets/og/v8/tool/birth-chart-20261128.jpg' },
    { key: 'moon-sign', path: '/moon-sign/', kicker: 'Free calculator', title: 'Your moon sign', sub: 'How you feel and what soothes you — from your date, time, and place of birth.' , artCard: '/assets/og/v8/tool/moon-sign.jpg' },
    { key: 'rising-sign', path: '/rising-sign/', kicker: 'Free calculator', title: 'Your rising sign', sub: 'How people first read you — from your birth time and place.' , artCard: '/assets/og/v8/tool/rising-sign-20261128.jpg' },
    { key: 'moon-phase', path: '/moon-phase/', kicker: 'Free calculator', title: 'The moon, any night', sub: 'Tonight’s phase, and the moon of any date that matters to you.' , artCard: '/assets/og/v8/tool/moon-phase.jpg' },
    { key: 'saturn-return', path: '/saturn-return/', kicker: 'Free calculator', title: 'Your Saturn return', sub: 'The exact dates, every pass and retrograde loop included.' , artCard: '/assets/og/v8/tool/saturn-return-20261128.jpg' },
    { key: 'solar-return', englishOnly: true, path: '/solar-return/', kicker: 'Free calculator', title: 'Your solar return', sub: 'The chart of your next birthday, and the year’s main themes.' , artCard: '/assets/og/v8/tool/solar-return.jpg' },
    { key: 'year-score', englishOnly: true, path: '/year-score/', kicker: 'Free calculator', title: 'Your year ahead, scored', sub: 'The next twelve months from 0 to 10, with your best and hardest months.' },
    { key: 'birthday-report', englishOnly: true, path: '/birthday-report/', kicker: 'For your birthday', title: 'Your birthday report', sub: 'Solar return, Year Ahead Score, numerology and a tarot card, on one page.' },
    { key: 'mercury-retrograde', path: '/mercury-retrograde/', kicker: 'The calendar', title: 'Mercury retrograde', sub: 'Every window through 2030, with station dates and the themes to watch.' , artCard: '/assets/og/v8/tool/mercury-retrograde-20261208.jpg' },
    { key: 'compatibility', path: '/compatibility/', kicker: 'Compatibility', title: 'Two charts, compared', sub: 'Whole-chart synastry — plus guides to all 78 sign pairings.' , artCard: '/assets/og/v8/tool/compatibility.jpg' },
    { key: 'horoscopes', path: '/horoscopes/', kicker: 'Horoscopes', title: 'All twelve signs', sub: 'Daily through yearly readings with clear themes and one useful next move.' , artCard: '/assets/og/v8/tool/horoscopes.jpg' },
    { key: 'learn', path: '/learn/', kicker: 'Learn astrology', title: 'Read your chart', sub: 'The signs, the planets, the houses, and the aspects — and how they fit together.' , artCard: '/assets/og/v8/tool/learn-20261130.jpg' },
    { key: 'how-to-read-a-birth-chart', path: '/learn/how-to-read-a-birth-chart/', kicker: 'Learn astrology', title: 'How to read a birth chart', sub: 'Big three, planets room by room, the working aspects, then the weather — in order.' , artCard: '/assets/og/v8/tool/how-to-read-a-birth-chart.jpg' },
    { key: 'tools', path: '/tools/', kicker: 'Free astrology tools', title: 'Calculators, no signup', sub: 'Birth chart, compatibility, moon sign, rising sign, and more — free to use.' , artCard: '/assets/og/v8/tool/tools-20261128.jpg' },
    { key: 'transits', path: '/transits/', kicker: 'Free tracker', title: 'Your transits, today', sub: 'The current sky aspected to your birth chart, within 3° of exact.' , artCard: '/assets/og/v8/tool/transits-20261128.jpg' },
    { key: 'eclipses', path: '/eclipses/', kicker: 'The calendar', title: 'Eclipses, dated', sub: 'Every solar and lunar eclipse through 2030, with exact peak times and signs.' , artCard: '/assets/og/v8/tool/eclipses.jpg' },
    { key: 'full-moon-calendar', path: '/full-moon-calendar/', kicker: 'The calendar', title: 'Every full moon', sub: 'Exact instants through 2030, with each moon’s sign, degree, and name.' , artCard: '/assets/og/v8/tool/full-moon-calendar.jpg' },
    { key: 'retrogrades', path: '/retrogrades/', kicker: 'The calendar', title: 'Every retrograde', sub: 'All eight planets, with every station window through 2030.' , artCard: '/assets/og/v8/tool/retrogrades.jpg' },
    { key: 'baby-zodiac', path: '/baby-zodiac/', kicker: 'Free calculator', title: 'What sign will the baby be?', sub: 'The due date’s near-certain Sun, the week’s possible Moons, and what waits for the clock.' , artCard: '/assets/og/v8/tool/baby-zodiac-20261128.jpg' },
    { key: 'birthday', path: '/birthday/', kicker: 'Birthday astrology', title: 'Your birthday, read closely', sub: 'Character, love, work, growth, and an exact cusp answer when the year matters.' , artCard: '/assets/og/v8/tool/birthday-20261128.jpg' },
    { key: 'ask', path: '/ask/', kicker: 'Astrology guide', title: 'Guide', sub: 'Ask about this site, astrology, or your own chart.' },
    { key: 'today', path: '/today/', kicker: 'Your daily brief', title: 'Today, against your chart', sub: 'A personal daily focus drawn from the latest chart saved on this device.' , artCard: '/assets/og/v8/tool/today-20261128.jpg' },
    { key: 'group-charts', path: '/group-charts/', kicker: 'Free group reading', title: 'Who’s the spark, who’s the glue?', sub: 'Three to eight charts, each given a role: the spark, the anchor, the connector, or the glue.' , artCard: '/assets/og/v8/tool/group-charts.jpg' },
    { key: 'chart-twins', path: '/chart-twins/', kicker: 'Sourced directory', title: 'Your chart twins', sub: 'Public figures who share your verified Sun and Moon signs.' },
    { key: 'big-three', path: '/big-three/', kicker: 'Sun · Moon · Rising', title: 'Your big three', sub: 'Three signs in seconds, with a portrait card made in your browser.' , artCard: '/assets/og/v8/tool/big-three-20261128.jpg' },
    { key: 'compatibility-private-invite', path: '/compatibility/invite/', kicker: 'Compatibility', title: 'Invite a friend to compare', sub: 'Send a link. They add their chart, and you both see how the two connect.' },
    { key: 'sky-calendar', path: '/sky-calendar/', kicker: 'The calendar', title: 'The sky, in your calendar', sub: 'New and full moons, eclipse peaks, and retrograde windows, 2026–2030.' , artCard: '/assets/og/v8/tool/sky-calendar-20261128.jpg' },
    { key: 'chart-of-the-day', path: '/chart-of-the-day/', kicker: 'In the news', title: 'Chart of the day', sub: 'A public figure’s chart, with sourced birth data and its limits stated.' , artCard: '/assets/og/v8/tool/chart-of-the-day.jpg' },
    { key: 'your-sky-wrapped', path: '/your-sky-wrapped/', kicker: 'Your year', title: 'Your sky, wrapped', sub: 'The year’s Jupiter and Saturn contacts to your chart, on one card.' , artCard: '/assets/og/v8/tool/your-sky-wrapped.jpg' },
    { key: 'astrologer-kit', path: '/astrologer-kit/', kicker: 'For astrologers', title: 'A client-ready chart', sub: 'Chart wheel, placements, aspects, and the calculation receipt as a PDF.' },
  ]),
});

export const WEB_APPLICATION_PATHS = Object.freeze([
  '/birth-chart/',
  '/compatibility/',
  '/transits/',
  '/moon-sign/',
  '/rising-sign/',
  '/moon-phase/',
  '/lunar-return/',
  '/numerology/',
  '/tarot/',
  '/void-of-course-moon/',
  '/saturn-return/',
  '/birthday/',
  '/today/',
  '/baby-zodiac/',
  '/full-moon-calendar/',
  '/eclipses/',
  '/retrogrades/',
  '/mercury-retrograde/',
]);

export const SCHEMA_EN = Object.freeze({
  organizationName: ORGANIZATION_NAME,
  organizationAlternateName: 'Zodiacs.org',
  websiteName: 'Zodiacs.org',
  websiteDescription: 'Free birth charts, moon signs, compatibility, horoscopes, and sign guides, private in your browser.',
  breadcrumbHome: 'Zodiacs.org',
  applicationCategory: 'LifestyleApplication',
  operatingSystem: 'Any device with a modern web browser',
  browserRequirements: 'Requires a modern web browser.',
  freePrice: '0',
  currency: 'USD',
});

export const BREADCRUMB_LABELS = Object.freeze({
  about: 'About',
  archive: 'Archive',
  'baby-zodiac': 'Baby zodiac',
  'birth-chart': 'Birth chart',
  birthday: 'Birthday astrology',
  compatibility: 'Compatibility',
  disclosure: 'Disclosure',
  eclipses: 'Eclipses',
  es: 'Español',
  feeds: 'Feeds',
  'full-moon-calendar': 'Full moon calendar',
  horoscopes: 'Horoscopes',
  houses: 'Houses',
  learn: 'Learn astrology',
  markets: 'Terminal venue route',
  'mercury-retrograde': 'Mercury retrograde',
  methodology: 'Methodology',
  'moon-phase': 'Moon phase',
  'moon-sign': 'Moon sign',
  placements: 'Placements',
  planets: 'Planets',
  privacy: 'Privacy',
  profile: 'Profile',
  registry: 'Zodiacs Registry',
  research: 'Markets Research',
  retrogrades: 'Retrogrades',
  'rising-sign': 'Rising sign',
  'saturn-return': 'Saturn return',
  sdk: 'SDK',
  terms: 'Terms',
  astrofolio: 'Astrofolio',
  terminal: 'Terminal',
  thesis: 'The Thesis',
  today: 'Today',
  tools: 'Astrology tools',
  transits: 'Transits',
  widgets: 'Widgets',
});

function normalizedPath(path) {
  const value = String(path || '/').split(/[?#]/, 1)[0];
  return value === '/' ? value : `/${value.replace(/^\/+|\/+$/g, '')}/`;
}

const TERMINAL_OG_PREFIXES = Object.freeze([
  '/terminal/',
  '/terminal/markets/',
  '/terminal/research/',
]);

/** Resolve route-specific copy while the two products share one neutral card asset. */
export function ogSpecialForPath(path) {
  const normalized = normalizedPath(path);
  if (normalized === OG_EN.astrofolio.path) {
    return { key: 'astrofolio', value: OG_EN.astrofolio };
  }
  if (TERMINAL_OG_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return { key: 'terminal', value: OG_EN.terminal };
  }
  for (const key of ['thesis', 'disclosure']) {
    const value = OG_EN[key];
    if (value.path === normalized) return { key, value };
  }
  return null;
}

/** Return a generated card for a known page, or null for the global fallback. */
export function ogImageForPath(path) {
  const normalized = normalizedPath(path);
  const tool = OG_EN.tools.find((entry) => entry.path === normalized);
  // The pages with an art card of their own (2026-11-27, src/lib/og-art-cards.mjs,
  // which og-art-cards.test.ts holds equal) show it; the v2 cards stay published.
  if (tool) return tool.artCard ?? `/assets/og/v2/tool/${tool.key}.png`;
  return ogSpecialForPath(normalized)?.value.image ?? null;
}

export function ogAltForPath(path) {
  const normalized = normalizedPath(path);
  const tool = OG_EN.tools.find((entry) => entry.path === normalized);
  if (tool) return `${tool.title} | Zodiacs.org`;
  return ogSpecialForPath(normalized)?.value.alt ?? OG_EN.fallbackAlt;
}

export function breadcrumbLabel(segment) {
  const key = decodeURIComponent(String(segment || '')).toLowerCase();
  return BREADCRUMB_LABELS[key]
    ?? key.replaceAll('-', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
