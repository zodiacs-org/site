/**
 * The sitemap must cover BOTH wings — Astro routes and the legacy pages
 * served verbatim from public/ — which is why this is a custom endpoint
 * rather than @astrojs/sitemap (which only sees Astro routes and would
 * move the sitemap URL robots.txt points at).
 */
import { NATAL_ASPECT_PAIRS, natalAspectsPublished } from '../lib/natal-aspect-pairs';
import natalAspectsPublication from '../data/natal-aspects-publication.json';
import { HOROSCOPE_TEMPLATE_LASTMOD, SHARED_HOROSCOPE_TEMPLATE_LASTMOD, SIGN_PAINTING_LASTMOD, YEAR_2027_PAGES_LASTMOD, laterDate, withSignPainting } from '../lib/horoscope-template-revision.mjs';
import { READING_CONFIDENCE_UPDATED } from '../lib/reading-confidence-note';
import type { APIRoute } from 'astro';
import { ACCURACY_PATH, accuracyPublished } from '../accuracy/publication.mjs';
import accuracyReceipt from '../data/accuracy/latest.json';
import accuracyHistory from '../data/accuracy/history.json';
import type { Receipt, ReceiptHistory } from '../accuracy/receipt';
import { LIFE_PATH_NUMBERS, LIFE_PATH_PAGES } from '../data/numerology-pages';
import { getCollection } from 'astro:content';
import { LEGACY_URLS } from '../lib/legacy/urls';
import { DEFAULT_LOCALE, LOCALE_META, alternatePathEntries, alternatePaths } from '../lib/i18n';
import { CHINESE_ZODIAC_PATHS } from '../lib/programmatic-paths';
import { registryAuraSitemapEntry } from '../lib/registry-aura-entry.mjs';
import { currentHoroscopeMonth, utcMonth } from '../lib/horoscope-month.mjs';
import { INDEXABLE_PEOPLE, PEOPLE_DIRECTORY_INDEXABLE, peopleForBirthday } from '../lib/people';
import {
  BIRTHDAY_CUSP_OG_MODIFIED_AT,
  BIRTHDAY_FAMOUS_LINE_MODIFIED_AT,
  LOCALIZED_JANUARY_MOON_PAGES,
  LOCALIZED_MOON_RELEASE_LASTMOD,
  PEOPLE_TEMPLATE_MODIFIED_AT,
  RETROGRADE_SIGN_ORDER_PATHS,
  RETROGRADE_SIGN_ORDER_UPDATED,
  de440UpdatedDate,
  lastmodDate,
  latestModifiedAt,
  terminalResearchLastmod,
} from '../lib/seo-lastmod';
import { dailyEditions } from '../lib/return-visits/chart-of-day';
import { SIGNS } from '../lib/signs';
import { pairAngle } from '../lib/pair-angle';
import birthdayFactsData from '../data/birthdays.json';
import { BIRTHDAY_PRECISE_DEGREES_MODIFIED_AT, birthdayDegreesChanged, birthdayPaintingDates } from '../lib/birthday-degrees';
import {
  BIRTHDAY_DAY_UPDATED, BIRTHDAY_HUB_UPDATED, ECLIPSES_2027_UPDATED, EVENT_GUIDE_NOTE_UPDATED, FULL_MOON_CALENDAR_2027_UPDATED,
  MERCURY_RETROGRADE_2027_UPDATED, updatedIso,
} from '../world-times/updated';
import { PEOPLE_DEGREES_MODIFIED_AT, peopleDegreesChanged } from '../lib/people-degrees';
import daily from '../data/daily.json';
import developerGuides from '../data/developer-guides.json';
import horoscopeProgram from '../data/horoscope-program.json';
import registryResearchPublicationData from '../data/registry-research/publication.json';
import registryResearchPause from '../data/registry-research/pause.json';
import { eventsPublication } from '../lib/events/site-publication';
import { ECLIPSE_2027_08_02_ID, ECLIPSE_2027_08_02_UPDATED } from '../lib/events/eclipse-2027-08-02';
import { EVENT_READINGS_2027_UPDATED, STYLE_GUIDE_READING_IDS } from '../lib/events/readings-2027';

import { EDITORIAL_METADATA } from '../lib/editorial-metadata.mjs';
import { isHiddenAlmanacSlug, isHiddenChildPage } from '../data/hidden-child-pages.mjs';
import { isPastPageHidden } from '../lib/indexing/past-pages-hidden-list';
import { WATCH_FAMILIES } from '../lib/events/watch';
import { WINDOW_READING_IDS, WINDOW_READINGS_UPDATED } from '../lib/events/window-readings';
import { launchFlagOn } from '../lib/launch-flags';

// English explainer answers on four thin tool pages (src/lib/seo/tool-explainers.ts).
const TOOL_EXPLAINERS_LASTMOD = '2026-11-16';
const SITE = 'https://zodiacs.org';
type RegistryResearchPublication = {
  generatedAt: string;
  items: Array<{ url: string; status: 'published' | 'scheduled'; visibleAt: string; publishedAt: string }>;
};
const registryResearchPublication = registryResearchPublicationData as unknown as RegistryResearchPublication;
const birthdayFacts = birthdayFactsData as unknown as { days: Record<string, { cusp?: unknown }> };
// /terminal/research/ says publishing is paused while
// src/data/registry-research/pause.json says so; the notice went up on this date.
const TERMINAL_RESEARCH_PAUSE_LASTMOD = '2026-11-12';
const researchLastmod = terminalResearchLastmod(
  registryResearchPublication,
  registryResearchPause.status === 'paused' ? TERMINAL_RESEARCH_PAUSE_LASTMOD : undefined,
);
// Both yearly pages last changed when their planet ingress, station and
// aspect times were taken from NASA JPL Horizons (src/lib/nasa-instants.ts).
const YEARLY_HOROSCOPE_LASTMOD = '2026-11-06';
const YEARLY_2026_HOROSCOPE_LASTMOD = '2026-11-06';
const AUDIT_REMEDIATION_LASTMOD = '2026-08-23';
// A missing saved price now shows as unavailable, not $0 (same change as the roster pages).
const REGISTRY_SIGN_LASTMOD = '2026-11-22';
// A missing saved price now shows as unavailable, not $0.
const REGISTRY_ROSTER_LASTMOD = '2026-11-22';
// The transmission figure became the eight-form timeline plate (rendered content).
const THESIS_LASTMOD = '2026-11-24';
const LEGAL_IDENTITY_LASTMOD = '2026-08-29';
const YEAR_PAGES_LASTMOD = '2026-09-01';
const SKY_HEADS_UP_LASTMOD = '2026-11-12';
// The sign-season pages and their hub were published together.
const SEASON_PAGES_LASTMOD = '2026-11-05';
// The Spanish, Portuguese, French and Italian editions of Your 2027 sky, the Moon journal, the sign-season hub
// and its twelve season pages, published together, and the translated tools hubs that list them. Their English
// pages only gained hreflang alternates, which the rendered-content dates leave out.
const TRANSLATED_NEW_PAGES_LASTMOD = '2026-11-06';
const TRANSLATED_NEW_PAGES_ROUTES = (['es', 'pt', 'fr', 'it'] as const).flatMap((locale) => [
  `/${locale}/your-2027-sky/`,
  `/${locale}/moon-journal/`,
  `/${locale}/seasons/`,
  ...SIGNS.map((sign) => `/${locale}/seasons/${sign.slug}/`),
  `/${locale}/tools/`,
]);
// The numerology calculator; the tools hub and methodology page changed with
// it. Each Life Path page dates itself from its own `updated` field, the same
// date its Article markup carries.
const NUMEROLOGY_LASTMOD = '2026-09-07';
// The void-of-course Moon calendar shipped in the same review cycle.
const VOID_OF_COURSE_LASTMOD = '2026-09-07';
// Phase 1 of the engine brief and the claims ledger's corrections (step 1.14)
// changed the rendered copy of these routes: birthplace local mean time, the
// pinned zone history, event timing, and privacy wording held to the code.
// The events hub dates itself from its publication data and the rising-sign
// profiles from their Learn content, so neither is listed; the experimental
// preview under /developers/ is kept out of the sitemap altogether.
const ENGINE_PHASE1_LASTMOD = '2026-09-23';
const ENGINE_PHASE1_ROUTES = [
  '/', '/about/', '/ask/', '/birth-chart/', '/birth-chart/three-dimensions/', '/developers/',
  '/developers/compare/', '/developers/engine/', '/developers/examples/', '/developers/support/',
  '/full-moon-calendar/', '/mercury-retrograde/', '/methodology/', '/moon-sign/', '/privacy/', '/race/',
  '/retrogrades/', '/solar-return/', '/void-of-course-moon/', '/ru/birth-chart/', '/ru/methodology/',
  '/ru/moon-sign/', '/ru/privacy/',
] as const;
// The privacy audit of 2026-09-28 (findings F-17, F-18, F-19, F-27, F-40)
// changed what these routes say about shared chart codes, Guide's chart
// attachment, sign pictures and request logs.
const PRIVACY_AUDIT_LASTMOD = '2026-09-28';
const PRIVACY_AUDIT_ROUTES = [
  '/about/', '/ask/', '/birth-chart/someone-else/', '/methodology/', '/privacy/', '/tools/',
  '/es/methodology/', '/es/privacy/', '/pt/methodology/', '/pt/privacy/', '/fr/methodology/',
  '/fr/privacy/', '/it/methodology/', '/it/privacy/', '/ru/methodology/', '/ru/privacy/',
] as const;
// The share-image review of 2026-09-29 changed what the privacy pages say
// about images, downloaded calendar files and older links, and what the
// solar return page says about an unknown birth time.
const SHARE_IMAGE_REVIEW_LASTMOD = '2026-09-29';
const SHARE_IMAGE_REVIEW_ROUTES = [
  '/privacy/', '/es/privacy/', '/pt/privacy/', '/fr/privacy/', '/it/privacy/', '/ru/privacy/',
  '/solar-return/',
] as const;
// The ΔT attribution of 2026-09-29 (finding F-50) changed what the terms and
// methodology pages say about the ΔT values the chart code carries.
const DELTAT_ATTRIBUTION_LASTMOD = '2026-09-29';
const DELTAT_ATTRIBUTION_ROUTES = ['/methodology/', '/terms/'] as const;
// The compute API of 2026-09-29: its own page, the developer pages that
// called it planned, the birth chart FAQ that said no chart API exists, and
// the privacy page's section on it.
const COMPUTE_API_LASTMOD = '2026-09-29';
const COMPUTE_API_ROUTES = [
  '/developers/', '/developers/compute/', '/developers/support/', '/birth-chart/', '/ru/birth-chart/',
] as const;
// Its review of 2026-09-30 changed what these say about availability, logs,
// memory and citations, and the four translated birth chart FAQs.
const COMPUTE_API_REVIEW_LASTMOD = '2026-09-30';
const COMPUTE_API_REVIEW_ROUTES = [
  '/developers/', '/developers/compute/', '/developers/support/', '/privacy/',
  '/es/birth-chart/', '/fr/birth-chart/', '/it/birth-chart/', '/pt/birth-chart/',
] as const;
// Keep these dates source-controlled: build environments may have shallow or
// absent Git history. When an evergreen page's rendered source changes, update
// its entry here in the same commit.
const OWNER_TRUST_LASTMOD = '2026-10-03';
const OWNER_TRUST_ROUTES = ['/', '/privacy/', '/terms/', '/methodology/', '/astrofolio/how-to-buy/'] as const;
// MCP adapter 0.1.0-rc.16.2 of 2026-10-05: its page gains the three tools
// that run the compute API's calculations, and the compute API's page now
// says which UTC offsets a date without a zone is read in. rc.16.3, the same
// day, changes only the version and download the MCP page names.
const MCP_COMPUTE_TOOLS_LASTMOD = '2026-10-05';
const MCP_COMPUTE_TOOLS_ROUTES = ['/developers/mcp/', '/developers/compute/'] as const;
// The sky-fact benchmark of 2026-10-05: its own page, and the developer hub's
// card for it.
const SKY_BENCHMARK_LASTMOD = '2026-10-05';
const SKY_BENCHMARK_ROUTES = ['/developers/', '/developers/sky-benchmark/'] as const;
// The elections endpoint of 2026-10-05: its section on the compute API's page,
// the endpoints the developer hub and support page list, and what the privacy
// page says the compute API calculates.
const ELECTIONS_LASTMOD = '2026-10-05';
const ELECTIONS_ROUTES = ['/developers/', '/developers/compute/', '/developers/support/', '/privacy/'] as const;
// Engine 1.0.0-rc.2 adoption of 2026-10-07, and MCP adapter 0.1.0-rc.18: the pages that name the
// engine's version, how to install it and whether npm carries it, and the adapter's version and download.
const ENGINE_RC2_LASTMOD = '2026-10-07';
const ENGINE_RC2_ROUTES = [
  '/developers/', '/developers/ai/', '/developers/compare/', '/developers/compute/', '/developers/conformance/',
  '/developers/engine/', '/developers/mcp/', '/developers/support/',
] as const;
// The privacy page of 2026-10-09: it names the host's 30-day request-log
// retention for the hosted MCP server.
const MCP_HOST_LOGS_LASTMOD = '2026-10-09';
const MCP_HOST_LOGS_ROUTES = ['/privacy/'] as const;
// The privacy page names the ?ref= on links from the Zodiacs app, and its 0.5.0 tools' wording.
const ASSISTANT_REF_LASTMOD = '2026-10-14';
const ASSISTANT_REF_ROUTES = ['/privacy/'] as const;
// Engine 1.0.0, published on npm, adopted 2026-10-11 with MCP adapter 0.1.0-rc.19 and developer plugin 0.3.7:
// the same pages, which name the engine's version, how to install it and that npm carries it.
const ENGINE_100_LASTMOD = '2026-10-11';
const ENGINE_100_ROUTES = ENGINE_RC2_ROUTES;
// The developer guides: their index and one page per guide in the shared catalogue, and the developer hub's
// link to them.
const DEVELOPER_GUIDES_LASTMOD = '2026-10-12';
// Local times read by @zodiacs/engine/geo across the site: the compute API page's account of it, and the
// MCP page's adapter, now 0.1.0-rc.24 with resolve_birth_time and search_places.
const ENGINE_GEO_LASTMOD = '2026-10-12';
const ENGINE_GEO_ROUTES = ['/developers/compute/', '/developers/mcp/'] as const;
// The aspect facts of #740 (merged 2026-10-13): the compare page's section linking the guides that compare the
// engine with other software.
const ASPECT_FACTS_LASTMOD = '2026-10-13';
const ASPECT_FACTS_ROUTES = ['/developers/compare/'] as const;
// The birth-time tools of #742 (merged 2026-10-14): the compute API page's atlasPlace rules and the MCP page's
// search_places and resolve_birth_time.
const BIRTH_TIME_TOOLS_LASTMOD = '2026-10-14';
const BIRTH_TIME_TOOLS_ROUTES = ['/developers/compute/', '/developers/mcp/'] as const;
// Pages that changed without a new date, as the Sitemap Dates check (F-97) found them on 2026-10-15 by building
// each day's merges: the developer hub names the MCP adapter, 0.1.0-rc.23 with #740 and 0.1.0-rc.24 with #742;
// the MCP guide gained the birth-time tools with #742; the guide index listed #735's seven guides; and
// #737's pt-BR first-day ordinal ("1º de maio") changed the dates these Portuguese pages print.
const ADAPTER_RC24_LASTMOD = '2026-10-14';
const ADAPTER_RC24_ROUTES = ['/developers/', '/developers/docs/astrology-mcp-server/'] as const;
const QUERY_GUIDES_INDEX_LASTMOD = '2026-10-13';
const QUERY_GUIDES_INDEX_ROUTES = ['/developers/docs/'] as const;
const PT_FIRST_DAY_LASTMOD = '2026-10-13';
const PT_FIRST_DAY_ROUTES = ['/pt/eclipses/', '/pt/full-moon-calendar/', '/pt/mercury-retrograde/', '/pt/retrogrades/'] as const;
// The October 16 design sweep: decorative labels above headlines removed or
// turned into back-links and datelines, tool discs added to the tools hubs, and
// em and en dashes in the copy rewritten as commas, periods and range words.
const DESIGN_SWEEP_LASTMOD = '2026-10-16';
const ASTROCARTOGRAPHY_LASTMOD = '2026-11-09';
const DESIGN_SWEEP_ROUTES = [
  '/',
  '/about/',
  '/almanac/',
  '/ask/',
  '/big-three/',
  '/birth-chart/',
  '/birth-chart/someone-else/',
  '/birth-chart/three-dimensions/',
  '/birthday/',
  '/compatibility/',
  '/corrections/',
  '/developers/',
  '/developers/compare/',
  '/eclipses/',
  '/eclipses/2027/',
  '/es/',
  '/es/birth-chart/',
  '/es/chart-of-the-day/',
  '/es/compatibility/',
  '/es/eclipses/',
  '/es/full-moon-calendar/',
  '/es/mercury-retrograde/',
  '/es/methodology/',
  '/es/profile/',
  '/es/retrogrades/',
  '/es/rising-sign/',
  '/es/sky-calendar/',
  '/es/tools/',
  '/es/transits/',
  '/events/',
  '/feeds/',
  '/fr/',
  '/fr/birth-chart/',
  '/fr/chart-of-the-day/',
  '/fr/compatibility/',
  '/fr/eclipses/',
  '/fr/full-moon-calendar/',
  '/fr/mercury-retrograde/',
  '/fr/methodology/',
  '/fr/profile/',
  '/fr/retrogrades/',
  '/fr/rising-sign/',
  '/fr/sky-calendar/',
  '/fr/tools/',
  '/fr/transits/',
  '/full-moon-calendar/',
  '/full-moon-calendar/2027/',
  '/it/',
  '/it/birth-chart/',
  '/it/chart-of-the-day/',
  '/it/compatibility/',
  '/it/eclipses/',
  '/it/full-moon-calendar/',
  '/it/mercury-retrograde/',
  '/it/methodology/',
  '/it/profile/',
  '/it/retrogrades/',
  '/it/rising-sign/',
  '/it/sky-calendar/',
  '/it/tools/',
  '/it/transits/',
  '/learn/communication/',
  '/learn/glossary/',
  '/learn/how-to-read-a-birth-chart/',
  '/learn/zodiac-dates/',
  '/mercury-retrograde/',
  '/mercury-retrograde/2027/',
  '/methodology/',
  '/moon-phase/',
  '/moon-sign/',
  '/occasions/',
  '/occasions/milestones/',
  '/privacy/',
  '/profile/',
  '/pt/',
  '/pt/birth-chart/',
  '/pt/chart-of-the-day/',
  '/pt/compatibility/',
  '/pt/eclipses/',
  '/pt/full-moon-calendar/',
  '/pt/mercury-retrograde/',
  '/pt/methodology/',
  '/pt/profile/',
  '/pt/retrogrades/',
  '/pt/rising-sign/',
  '/pt/sky-calendar/',
  '/pt/tools/',
  '/pt/transits/',
  '/retrogrades/',
  '/rising-sign/',
  '/ru/',
  '/ru/birth-chart/',
  '/ru/chart-of-the-day/',
  '/ru/compatibility/',
  '/ru/methodology/',
  '/ru/moon-phase/',
  '/ru/moon-sign/',
  '/ru/profile/',
  '/ru/rising-sign/',
  '/ru/saturn-return/',
  '/ru/sky-calendar/',
  '/ru/tools/',
  '/ru/transits/',
  '/saturn-return/',
  '/sky-calendar/',
  '/solar-return/',
  '/tools/',
  '/transits/',
  '/void-of-course-moon/',
  '/widgets/',
  '/fr/aquarius/',
  '/fr/aries/',
  '/fr/cancer/',
  '/fr/capricorn/',
  '/fr/gemini/',
  '/fr/leo/',
  '/fr/libra/',
  '/fr/pisces/',
  '/fr/sagittarius/',
  '/fr/scorpio/',
  '/fr/taurus/',
  '/fr/virgo/',
  '/it/aquarius/',
  '/it/aries/',
  '/it/cancer/',
  '/it/capricorn/',
  '/it/gemini/',
  '/it/leo/',
  '/it/libra/',
  '/it/pisces/',
  '/it/sagittarius/',
  '/it/scorpio/',
  '/it/taurus/',
  '/it/virgo/',
  '/pt/aquarius/',
  '/pt/aries/',
  '/pt/cancer/',
  '/pt/capricorn/',
  '/pt/gemini/',
  '/pt/leo/',
  '/pt/libra/',
  '/pt/pisces/',
  '/pt/sagittarius/',
  '/pt/scorpio/',
  '/pt/taurus/',
  '/pt/virgo/',
] as const;
// November 6: a Trophy Hall season that ended level on points says it was won
// on the zodiac-order tiebreak (Virgo 2026: Aries and Capricorn on 100 each),
// not "won by 0 points".
const TROPHY_HALL_TIE_LASTMOD = '2026-11-06';
// The compute API playground (P3.8): the page, and the developer index and compute API page that link to it.
const PLAYGROUND_LASTMOD = '2026-10-16';
const PLAYGROUND_ROUTES = ['/developers/playground/', '/developers/', '/developers/compute/'] as const;
// The design sweep's change to /developers/ (the dash in its sky embed's title)
// arrives after the playground dated that page 2026-10-16, so it takes the next day.
const DESIGN_SWEEP_DEVELOPERS_LASTMOD = '2026-10-17';
// The top-ten redesign reaches the translated homes, birth chart and rising
// sign pages (their Today and horoscope pages date with the edition).
const TOP10_LOCALES_LASTMOD = '2026-10-17';
const TOP10_LOCALES_ROUTES = ['es', 'pt', 'fr', 'it', 'ru']
  .flatMap((locale) => ['/', '/birth-chart/', '/rising-sign/'].map((path) => `/${locale}${path}`));
// The profile redesign reaches /profile/ and its five translations.
const PROFILE_REDESIGN_LASTMOD = '2026-10-18';
const PROFILE_REDESIGN_ROUTES = ['', '/es', '/pt', '/fr', '/it', '/ru'].map((locale) => `${locale}/profile/`);
// The conventions registry (R44): its page, and the developer index and conformance page that link to it.
const CONVENTIONS_LASTMOD = '2026-10-27';
const CONVENTIONS_ROUTES = ['/developers/conventions/', '/developers/', '/developers/conformance/'] as const;
// Engine 1.1.0-rc.1 adopted 2026-10-27; the routes are listed where it is applied, last.
const ENGINE_110_RC1_LASTMOD = '2026-10-27';
// Engine 3.0.0 adopted 2026-11-27, with DE440 installed on the server, and MCP adapter
// 0.1.0-rc.30: the developer pages, methodology page, and guides that describe the engine.
const ENGINE_300_LASTMOD = '2026-11-27';
const ENGINE_300_ROUTES = [
  '/developers/', '/developers/compare/', '/developers/compute/', '/developers/conformance/', '/developers/conventions/',
  '/developers/demo/', '/developers/engine/', '/developers/mcp/', '/developers/playground/', '/developers/support/',
  '/methodology/',
] as const;
const DEVELOPER_GUIDES_ROUTES = [
  '/developers/docs/',
  ...developerGuides.map((guide) => `/developers/docs/${guide.slug}/`),
];
// The time atlas dataset (B3.c): its page, and the developer index's card for it, on the day of the
// daily edition they were built with; listed after the earlier developer entries in EVERGREEN_LASTMOD so
// the index's date wins over theirs.
const TIME_ATLAS_LASTMOD = '2026-11-01';
const TIME_ATLAS_ROUTES = ['/developers/time-atlas/', '/developers/'] as const;
// Engine 1.1.0-rc.2 adopted 2026-11-05, the day of the daily edition it was built with: the pages the
// Sitemap Dates comparison found changed (the engine's version, its time and lite entries, the conventions
// registry's time-band namespace, MCP adapter 0.1.0-rc.26, the playground's engine and answers, the demo's
// receipts, the guides).
// Every event page gained its countdown, what to look for in the sky and Guide questions. Dated here, not
// in events-publication.json, which the published developer plugin bundles byte for byte.
const EVENT_WATCH_LASTMOD = '2026-11-05';
const NASA_WINDOW_PLACEMENTS_LASTMOD = '2026-11-07';
const NASA_WINDOW_PLACEMENTS = [
  'jupiter-in-scorpio', 'neptune-in-aquarius', 'neptune-in-aries', 'neptune-in-cancer', 'neptune-in-capricorn',
  'neptune-in-libra', 'neptune-in-sagittarius', 'neptune-in-scorpio', 'neptune-in-taurus', 'pluto-in-aries',
  'pluto-in-pisces', 'pluto-in-taurus', 'uranus-in-aquarius', 'uranus-in-capricorn',
];
// Every event page says where its times come from, and the planets' ingress, station and aspect times are
// NASA JPL's (src/lib/nasa-instants.ts). Dated here for the same reason as EVENT_WATCH_LASTMOD.
const EVENT_NASA_TIMES_LASTMOD = '2026-11-06';
// "Behind this event" prints its instants to the minute, as the rest of each event page does.
const EVENT_EVIDENCE_MINUTE_LASTMOD = '2026-11-13';
const SOLAR_ECLIPSE_DEGREE_LASTMOD = '2026-11-14';
const ACCURACY_AUDIT_REST_LASTMOD = '2026-11-07';
const ACCURACY_AUDIT_REST_ROUTES = [
  '/', '/events/', '/moon-phase/', '/tools/',
  ...['', '/es', '/pt', '/fr', '/it'].flatMap((prefix) => [
    `${prefix}/eclipses/`, `${prefix}/full-moon-calendar/`, `${prefix}/mercury-retrograde/`, `${prefix}/retrogrades/`,
  ]),
  '/eclipses/2027/',
];
const ENGINE_110_RC2_LASTMOD = '2026-11-05';
const ENGINE_110_RC2_ROUTES = [
  '/developers/', '/developers/compare/', '/developers/compute/', '/developers/conformance/',
  '/developers/conventions/', '/developers/demo/', '/developers/engine/', '/developers/mcp/',
  '/developers/playground/', '/developers/support/', ...DEVELOPER_GUIDES_ROUTES,
];

const CONNECTOR_PAGE_LASTMOD = '2026-11-11';
const CONNECTOR_PAGE_ROUTES = [
  '/developers/ai/', '/developers/docs/', '/developers/docs/astrology-mcp-server/', '/developers/support/',
] as const;

// The /people/ hub began linking the Fortune 500 CEO sign study (2026-11-17), then took the photograph behind
// its headline (src/components/art/HeroArt.astro, 2026-11-29), whose edges fade on wide screens since 2026-11-30;
// the hub alone, not each person page.
const PEOPLE_HUB_MODIFIED_AT = '2026-11-30T00:00:00.000Z';
// The tool's icon was added beside the hero heading on these twelve tool pages (rendered content). The day of
// the daily edition it was built with; listed last in EVERGREEN_LASTMOD so this date wins over older ones.
const TOOL_MARKS_LASTMOD = '2026-11-24';
const TOOL_MARKS_ROUTES = [
  '/big-three/', '/moon-sign/', '/rising-sign/', '/solar-return/', '/lunar-return/', '/saturn-return/',
  '/transits/', '/eclipses/', '/full-moon-calendar/', '/retrogrades/', '/mercury-retrograde/',
  '/void-of-course-moon/',
] as const;
// Without a birth time the calculator names the Moon's sign from the birth date's own limits, both signs of a day
// the Moon changed sign, and otherwise marks it unverified: what all six language sets now say about an unknown
// birth time (rendered content). The day of the daily edition it was built with; listed last in EVERGREEN_LASTMOD
// so this date wins (coordinate tail with #1210 on /moon-sign/ and #1167 on / if either lands first).
const UNKNOWN_TIME_MOON_LASTMOD = '2026-11-26';
const UNKNOWN_TIME_MOON_ROUTES = [
  '/', '/methodology/', '/moon-sign/', '/birth-chart/', '/big-three/',
  '/es/', '/es/methodology/', '/es/moon-sign/', '/es/birth-chart/',
  '/pt/', '/pt/methodology/', '/pt/moon-sign/', '/pt/birth-chart/',
  '/fr/', '/fr/methodology/', '/fr/moon-sign/', '/fr/birth-chart/',
  '/it/', '/it/methodology/', '/it/moon-sign/', '/it/birth-chart/',
  '/ru/', '/ru/methodology/', '/ru/moon-sign/', '/ru/birth-chart/',
] as const;

// The Big Three page gained its twelve share cards (src/components/share/); the
// day of the daily edition it was built with, listed after TOOL_MARKS so it wins.
const BIG_THREE_CARDS_LASTMOD = '2026-11-25';

const EVERGREEN_LASTMOD = new Map<string, string>([
  [eventsPublication.hub.path, eventsPublication.lastModified] as const,
  // The moon and alignment pages of the coming twelve months carry fuller readings (ZOD-221, decision J).
  ...eventsPublication.pages.filter((event) => WINDOW_READING_IDS.includes(event.id))
    .map((event) => [event.path, WINDOW_READINGS_UPDATED] as const),
  ...[
    '/', '/birth-chart/', '/compatibility/', '/moon-sign/', '/rising-sign/',
    '/moon-phase/', '/saturn-return/', '/solar-return/', '/mercury-retrograde/', '/transits/', '/ask/',
    '/eclipses/', '/full-moon-calendar/', '/retrogrades/', '/today/', '/learn/', '/tools/',
    '/profile/', '/learn/how-to-read-a-birth-chart/', '/learn/communication/', '/learn/zodiac-dates/', '/learn/glossary/', '/learn/planets/',
    '/learn/houses/', '/learn/aspects/', '/learn/placements/', '/birthday/',
    '/widgets/', '/methodology/', '/about/', '/corrections/', '/privacy/',
    '/terms/', '/feeds/', '/almanac/',
    '/es/', '/es/birth-chart/', '/es/compatibility/', '/es/moon-sign/',
    '/es/rising-sign/', '/es/moon-phase/', '/es/saturn-return/', '/es/transits/',
    '/es/tools/', '/es/profile/', '/es/methodology/', '/es/privacy/',
  ].map((loc) => [
    loc,
    [
      '/solar-return/', '/tools/', '/almanac/', '/learn/', '/learn/communication/',
      '/privacy/', '/es/privacy/',
    ].includes(loc)
      ? '2026-07-14'
      : ['/today/', '/about/', '/methodology/', '/corrections/'].includes(loc)
      ? '2026-07-19'
      : ['/', '/learn/zodiac-dates/', '/learn/glossary/'].includes(loc) ? '2026-07-11' : '2026-07-10',
  ] as const),
  // Developer pages date from the last commit that changed their content, not
  // from the review cycle that first shipped the section; these had drifted a
  // fortnight behind edits that were live.
  ['/developers/', '2026-10-01'] as const,
  ['/developers/ai/', '2026-10-01'] as const,
  ['/developers/support/', '2026-09-20'] as const,
  ['/developers/engine/', '2026-09-20'] as const,
  ['/developers/examples/', '2026-09-17'] as const,
  ['/developers/compare/', '2026-09-18'] as const,
  ['/developers/mcp/', '2026-09-18'] as const,
  ['/developers/conformance/', '2026-09-28'] as const,
  ['/lunar-return/', '2026-11-16'] as const,
  // The Vedic signs page, first published 2026-11-09, once PUBLIC_VEDIC_SIGNS_ENABLED is on.
  ...(launchFlagOn('PUBLIC_VEDIC_SIGNS_ENABLED') ? [['/vedic-signs/', '2026-11-09'] as const] : []),
  // The personal day: one day's transits to your own chart, first published 2026-11-09, once PUBLIC_YOUR_DAY_ENABLED is on.
  ...(launchFlagOn('PUBLIC_YOUR_DAY_ENABLED') ? [['/your-day/', '2026-11-20'] as const] : []),
  // The occasion cards, first published 2026-10-11 (the baby shower card was hidden on 2026-11-12).
  ['/occasions/', '2026-10-17'] as const,
  ['/occasions/milestones/', '2026-10-11'] as const,
  // The good day finder, first published 2026-11-09.
  ...(launchFlagOn('PUBLIC_GOOD_DAYS_ENABLED') ? [['/good-days/', '2026-11-09'] as const] : []),
  ['/tools/', '2026-09-06'] as const,
  // Astrofolio on the Fomo app: the consumer landing page for the twelve.
  ['/fomo/', '2026-11-20'] as const,
  // Phase 4 re-exposes the already-reviewed Big Three share card from the
  // birth-chart result sheet.
  ['/birth-chart/', '2026-07-24'],
  ['/privacy/', '2026-10-01'],
  ['/registry/technical/', '2026-08-02'],
  ['/terminal/research/', researchLastmod],
  ...LEGACY_URLS.map((url) => [url.path, '2026-07-10'] as const),
  ['/thesis/', THESIS_LASTMOD],
  // Astrofolio, the Terminal market desk, and the Registry's twelve plain-language token records. Astrofolio opens
  // on its film and the Zodiac Cup since 2026-12-23.
  ['/astrofolio/', '2026-12-23'],
  ['/terminal/', AUDIT_REMEDIATION_LASTMOD],
  ['/registry/', AUDIT_REMEDIATION_LASTMOD],
  ...[
    'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
    'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
  ].map((sign) => [
    `/registry/${sign}/`,
    sign === 'scorpio' ? REGISTRY_SIGN_LASTMOD : REGISTRY_ROSTER_LASTMOD,
  ] as const),
  ...[
    '/disclosure/',
    ...CHINESE_ZODIAC_PATHS,
  ].map((loc) => [loc, '2026-07-15'] as const),
  ['/birth-chart/someone-else/', '2026-07-18'],
  ['/birth-chart/three-dimensions/', AUDIT_REMEDIATION_LASTMOD],
  ...[
    '/pt/', '/pt/birth-chart/', '/pt/compatibility/', '/pt/moon-sign/',
    '/pt/rising-sign/', '/pt/moon-phase/', '/pt/saturn-return/', '/pt/transits/',
    '/pt/tools/', '/pt/profile/', '/pt/methodology/', '/pt/privacy/',
    ...[
      'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
      'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
    ].map((sign) => `/pt/${sign}/`),
  ].map((loc) => [loc, '2026-07-15'] as const),
  ...[
    '/fr/', '/fr/birth-chart/', '/fr/compatibility/', '/fr/moon-sign/',
    '/fr/rising-sign/', '/fr/moon-phase/', '/fr/saturn-return/', '/fr/transits/',
    '/fr/tools/', '/fr/profile/', '/fr/methodology/', '/fr/privacy/',
    ...[
      'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
      'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
    ].map((sign) => `/fr/${sign}/`),
  ].map((loc) => [loc, '2026-07-15'] as const),
  ...[
    '/it/', '/it/birth-chart/', '/it/compatibility/', '/it/moon-sign/',
    '/it/rising-sign/', '/it/moon-phase/', '/it/saturn-return/', '/it/transits/',
    '/it/tools/', '/it/profile/', '/it/methodology/', '/it/privacy/',
    ...[
      'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
      'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
    ].map((sign) => `/it/${sign}/`),
  ].map((loc) => [loc, '2026-07-15'] as const),
  ...[
    '/ru/', '/ru/birth-chart/', '/ru/compatibility/', '/ru/moon-sign/',
    '/ru/rising-sign/', '/ru/moon-phase/', '/ru/saturn-return/', '/ru/transits/',
    '/ru/tools/', '/ru/profile/', '/ru/methodology/',
    '/ru/privacy/', '/ru/disclosure/',
    ...[
      'aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo',
      'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces',
    ].map((sign) => `/ru/${sign}/`),
  ].map((loc) => [loc, '2026-07-22'] as const),
  // Full-audit remediation changed rendered copy, disclosures, navigation, or
  // source receipts on these evergreen routes. Keep this explicit so a build
  // does not manufacture freshness from its wall-clock time.
  ...[
    '/', '/learn/', '/learn/houses/', '/learn/zodiac-dates/', '/learn/glossary/',
    '/methodology/', '/about/', '/privacy/', '/terms/', '/es/', '/disclosure/',
    '/ru/disclosure/', '/registry/technical/', '/sdk/',
  ].map((loc) => [loc, AUDIT_REMEDIATION_LASTMOD] as const),
  ...['/', '/about/', '/privacy/', '/terms/'].map((loc) => [loc, LEGAL_IDENTITY_LASTMOD] as const),
  ...dailyEditions.flatMap((edition) => ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => [`${locale === 'en' ? '' : '/' + locale}/chart-of-the-day/${edition.day}/`, edition.ownerApproval.approvedAt.slice(0, 10)] as const)),
  ...(dailyEditions.length ? ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => [`${locale === 'en' ? '' : '/' + locale}/chart-of-the-day/`, [...dailyEditions.map((edition) => edition.ownerApproval.approvedAt.slice(0, 10)), ...(locale === 'en' ? [TOOL_EXPLAINERS_LASTMOD] : [])].sort().at(-1)!] as const) : []),
  ...['/sky-calendar/', '/astrologer-kit/', '/your-sky-wrapped/'].flatMap((path) => ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => [`${locale === 'en' ? '' : '/' + locale}${path}`, locale === 'en' && path === '/your-sky-wrapped/' ? TOOL_EXPLAINERS_LASTMOD : '2026-10-04'] as const)),
  ...['/big-three/', '/compatibility/invite/', '/group-charts/', '/chart-twins/'].flatMap((path) => ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => [`${locale === 'en' ? '' : '/' + locale}${path}`, locale === 'en' && (path === '/group-charts/' || path === '/chart-twins/') ? TOOL_EXPLAINERS_LASTMOD : '2026-10-03'] as const)),
  ...['/full-moon-calendar/2027/', '/eclipses/2027/', '/mercury-retrograde/2027/']
    .map((loc) => [loc, YEAR_PAGES_LASTMOD] as const),
  ...['/numerology/', '/tools/', '/methodology/'].map((loc) => [loc, NUMEROLOGY_LASTMOD] as const),
  ...LIFE_PATH_PAGES.map((page) => [`/numerology/life-path/${page.number}/`, page.updated] as const),
  ['/void-of-course-moon/', VOID_OF_COURSE_LASTMOD] as const,
  // The astrocartography map (2026-11-09), and the pages that link to it: the tools hub, the solar return's relocation answer and the rising sign's.
  // Only while PUBLIC_ASTROCARTOGRAPHY_ENABLED is on: off, those pages keep their own dates.
  ...(launchFlagOn('PUBLIC_ASTROCARTOGRAPHY_ENABLED')
    ? ['/astrocartography/', '/tools/', '/solar-return/', '/rising-sign/'].map((loc) => [loc, ASTROCARTOGRAPHY_LASTMOD] as const)
    : []),
  // The ephemeris section now carries a measured comparison against Swiss
  // Ephemeris in place of the upstream library's own arcminute target. Last,
  // so it wins over the numerology cycle's date for the same page.
  ['/methodology/', '2026-09-20'] as const,
  // Last, so it wins over each route's earlier date.
  ...ENGINE_PHASE1_ROUTES.map((loc) => [loc, ENGINE_PHASE1_LASTMOD] as const),
  // After that, the privacy audit's fixes, which won over it for these.
  ...PRIVACY_AUDIT_ROUTES.map((loc) => [loc, PRIVACY_AUDIT_LASTMOD] as const),
  // Then the share-image review.
  ...SHARE_IMAGE_REVIEW_ROUTES.map((loc) => [loc, SHARE_IMAGE_REVIEW_LASTMOD] as const),
  // Then the ΔT attribution.
  ...DELTAT_ATTRIBUTION_ROUTES.map((loc) => [loc, DELTAT_ATTRIBUTION_LASTMOD] as const),
  // Then the compute API, and its review last of all.
  ...COMPUTE_API_ROUTES.map((loc) => [loc, COMPUTE_API_LASTMOD] as const),
  ...COMPUTE_API_REVIEW_ROUTES.map((loc) => [loc, COMPUTE_API_REVIEW_LASTMOD] as const),
  ...OWNER_TRUST_ROUTES.map((loc) => [loc, OWNER_TRUST_LASTMOD] as const),
  ...MCP_COMPUTE_TOOLS_ROUTES.map((loc) => [loc, MCP_COMPUTE_TOOLS_LASTMOD] as const),
  ...SKY_BENCHMARK_ROUTES.map((loc) => [loc, SKY_BENCHMARK_LASTMOD] as const),
  ...ELECTIONS_ROUTES.map((loc) => [loc, ELECTIONS_LASTMOD] as const),
  ...ENGINE_RC2_ROUTES.map((loc) => [loc, ENGINE_RC2_LASTMOD] as const),
  ...MCP_HOST_LOGS_ROUTES.map((loc) => [loc, MCP_HOST_LOGS_LASTMOD] as const),
  ...ASSISTANT_REF_ROUTES.map((loc) => [loc, ASSISTANT_REF_LASTMOD] as const),
  ...ENGINE_100_ROUTES.map((loc) => [loc, ENGINE_100_LASTMOD] as const),
  ['/developers/', DEVELOPER_GUIDES_LASTMOD] as const,
  ...ENGINE_GEO_ROUTES.map((loc) => [loc, ENGINE_GEO_LASTMOD] as const),
  ...ASPECT_FACTS_ROUTES.map((loc) => [loc, ASPECT_FACTS_LASTMOD] as const),
  ...BIRTH_TIME_TOOLS_ROUTES.map((loc) => [loc, BIRTH_TIME_TOOLS_LASTMOD] as const),
  ...ADAPTER_RC24_ROUTES.map((loc) => [loc, ADAPTER_RC24_LASTMOD] as const),
  ...QUERY_GUIDES_INDEX_ROUTES.map((loc) => [loc, QUERY_GUIDES_INDEX_LASTMOD] as const),
  ...PT_FIRST_DAY_ROUTES.map((loc) => [loc, PT_FIRST_DAY_LASTMOD] as const),
  ...DESIGN_SWEEP_ROUTES.map((loc) => [loc, DESIGN_SWEEP_LASTMOD] as const),
  ...PLAYGROUND_ROUTES.map((loc) => [loc, PLAYGROUND_LASTMOD] as const),
  ['/developers/', DESIGN_SWEEP_DEVELOPERS_LASTMOD] as const,
  ...TOP10_LOCALES_ROUTES.map((loc) => [loc, TOP10_LOCALES_LASTMOD] as const),
  ...PROFILE_REDESIGN_ROUTES.map((loc) => [loc, PROFILE_REDESIGN_LASTMOD] as const),
  ...CONVENTIONS_ROUTES.map((loc) => [loc, CONVENTIONS_LASTMOD] as const),
  // Guide's provider and retention disclosures changed on these public pages.
  ...[
    '/about/', '/ask/', '/methodology/', '/privacy/',
    '/es/methodology/', '/es/privacy/', '/fr/methodology/', '/fr/privacy/',
    '/it/methodology/', '/it/privacy/', '/pt/methodology/', '/pt/privacy/',
    '/ru/methodology/', '/ru/privacy/',
  ].map((loc) => [loc, '2026-10-20'] as const),
  // Contextual discovery links added to the tools directory.
  ['/tools/', '2026-10-21'] as const,
  // Tap-to-explain on the birth chart page's sample wheel.
  ['/birth-chart/', '2026-10-24'] as const,
  // The English home's second row of tool links (void-of-course Moon,
  // numerology, Chinese zodiac). The day of the daily edition it was built
  // with, since the Sitemap Dates check refuses a later date.
  ['/', '2026-10-25'] as const,
  // The conventions registry's citations and names without en or em dashes,
  // on the day of the daily edition it was built with.
  ['/developers/conventions/', '2026-10-26'] as const,
  // Engine 1.1.0-rc.1, MCP adapter 0.1.0-rc.25 and conformance suite 0.2.0 (R44), on the day of the daily
  // edition they were built with: the pages that name the engine's version and how npm carries it, the
  // conventions registry and the pages that list ids, the playground's engine and answers, and the guides.
  ...[
    ...ENGINE_RC2_ROUTES, '/developers/conventions/', '/developers/playground/',
    '/developers/docs/astrology-mcp-server/', ...DEVELOPER_GUIDES_ROUTES,
  ].map((loc) => [loc, ENGINE_110_RC1_LASTMOD] as const),
  // The birth chart form writes its options after the submit button and the privacy line, where the pages
  // draw them, so a first paint mid-parse no longer moves them; on the day of the daily edition it was built with.
  ...['/birth-chart/', '/es/birth-chart/', '/fr/birth-chart/', '/it/birth-chart/', '/pt/birth-chart/', '/ru/birth-chart/']
    .map((loc) => [loc, '2026-10-27'] as const),
  // The showcase reserves its caption and link text while the hero image loads.
  ['/apps/', '2026-11-24'] as const,
  // One landing page per assistant: Claude, ChatGPT and Cursor first published on 16 November, Claude Code on
  // 17 November, when each page started linking the other three.
  ...['/apps/claude/', '/apps/chatgpt/', '/apps/cursor/', '/apps/claude-code/'].map((loc) => [loc, '2026-11-17'] as const),
  // ChatGPT went live on the hub, after the entries above so these dates win.
  ['/apps/', '2026-12-08'] as const,
  // The live landing page, with the 0.7.3 card captures.
  ['/apps/chatgpt/', '2026-12-08'] as const,
  // The showcase's entry links, first published with the showcase.
  ['/tools/', '2026-10-28'] as const,
  ['/developers/ai/', '2026-10-28'] as const,
  // The developer index that links to the demo. The day of the daily edition it was
  // built with; after the engine 1.1.0-rc.1 entry above so it wins.
  ['/developers/', '2026-10-28'] as const,
  // The developer demo, recorded again with reading confidence labels and share links
  // that carry no birth details.
  ['/developers/demo/', '2026-11-04'] as const,
  // The privacy page's assistant section: what the app's links carry (never a birth year, a birth time, a birthplace
  // or the names you give, and a birthday link only the month and day), worded exactly on 5 November, and the
  // assistants it names, with Gemini added on 6 November, and the occasions it lists with no card link, a birthday
  // alone from 7 November. On 11 November it described encrypted chart sync, chart emails and the analytics
  // scope, and the terms the encrypted sync account; after the owner-trust entry so both win. The five translated
  // privacy pages describe the same with the switch on and print the same date.
  ['/privacy/', '2026-11-11'] as const,
  ['/terms/', '2026-11-11'] as const,
  // The support page, first published, and the about page's line linking to it. The day of the daily edition
  // they were built with.
  ['/support/', '2026-11-19'] as const,
  ['/about/', '2026-11-19'] as const,
  ...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']
    .map((loc) => [loc, '2026-11-11'] as const),
  // The conventions registry's traditional void-of-course bodies (void-of-course-bodies:traditional), which the
  // hosted search_sky_events names. The day of the daily edition it was built with.
  ['/developers/conventions/', '2026-11-04'] as const,
  // Your 2027 sky, the calendar-year edition read for a saved chart (first published 5 November 2026).
  ['/your-2027-sky/', '2026-11-06'] as const,
  // The Moon journal, first published, and the moon phase page's line linking to it. The day of the daily
  // edition they were built with.
  ['/moon-journal/', '2026-11-05'] as const,
  ['/moon-phase/', '2026-11-05'] as const,
  // "Ask Guide about this" beside the retrograde and eclipse explainers, and the tools hub's card for
  // Your 2027 sky.
  ['/eclipses/', '2026-11-05'] as const,
  ['/mercury-retrograde/', '2026-11-05'] as const,
  ['/retrogrades/', '2026-11-05'] as const,
  ['/tools/', '2026-11-05'] as const,
  ...TRANSLATED_NEW_PAGES_ROUTES.map((loc) => [loc, TRANSLATED_NEW_PAGES_LASTMOD] as const),
  // The time atlas dataset and the developer index's card for it, after the entries above so this date wins.
  ...TIME_ATLAS_ROUTES.map((loc) => [loc, TIME_ATLAS_LASTMOD] as const),
  // Engine 1.1.0-rc.2's pages, last so this date wins.
  ...ENGINE_110_RC2_ROUTES.map((loc) => [loc, ENGINE_110_RC2_LASTMOD] as const),
  // The November 2026 accuracy audit: whole degrees truncate, and "an annular" and "an opposition" read right.
  ['/eclipses/', '2026-11-06'] as const,
  ['/transits/', '2026-11-06'] as const,
  // The Year Ahead Score calculator, published 2026-11-09.
  ...(launchFlagOn('PUBLIC_YEAR_SCORE_ENABLED') ? [['/year-score/', '2026-11-09'] as const] : []),
  ...(launchFlagOn('PUBLIC_BIRTHDAY_REPORT_ENABLED') ? [['/birthday-report/', '2026-11-09'] as const] : []),
  // The tarot draw, first published 2026-11-10. Only while PUBLIC_TAROT_ENABLED is on.
  ...(launchFlagOn('PUBLIC_TAROT_ENABLED') ? [['/tarot/', '2026-11-10'] as const] : []),
  ...(['es', 'pt', 'fr', 'it', 'ru'] as const).map((locale) => [`/${locale}/transits/`, '2026-11-06'] as const),
  ['/events/jupiter-opposition-pluto-2026-07-20/', '2026-11-06'] as const,
  // Your 2027 sky's eclipse lines read the full longitude, so 1°59′ Virgo prints 1°, not 2° (every language).
  ...(['', '/es', '/pt', '/fr', '/it'] as const).map((prefix) => [`${prefix}/your-2027-sky/`, '2026-11-07'] as const),
  // The events hub's timeline and its note on timing, with the planets' times from NASA JPL Horizons.
  ['/events/', '2026-11-06'] as const,
  // The rest of the November 2026 accuracy audit: totality as NASA's canon gives it, the 18 July 2027
  // penumbral eclipse said to be unseen, and the eclipse, full moon and retrograde tables named for the
  // years they hold (to 2030). Every eclipse page links "Every eclipse through 2030".
  ...ACCURACY_AUDIT_REST_ROUTES.map((loc) => [loc, ACCURACY_AUDIT_REST_LASTMOD] as const),
  ...eventsPublication.pages
    .filter((event) => event.family === 'eclipse')
    .map((event) => [event.path, ACCURACY_AUDIT_REST_LASTMOD] as const),
  // The good day finder's links: its card on the tools hub, and the lines on the occasions and void-of-course
  // pages that point to it. The day of the daily edition they were built with; the later dates below win.
  // Only while PUBLIC_GOOD_DAYS_ENABLED is on: off, those pages keep their own dates.
  ...(launchFlagOn('PUBLIC_GOOD_DAYS_ENABLED') ? ['/occasions/', '/tools/', '/void-of-course-moon/'].map((loc) => [loc, '2026-11-09'] as const) : []),
  // The transits page's link to the Year Ahead Score (2026-11-09), last so this date wins.
  ...(launchFlagOn('PUBLIC_YEAR_SCORE_ENABLED') ? [['/transits/', '2026-11-09'] as const] : []),
  // The tools hub's Year Ahead Score and Birthday report cards, and the birthday hub's link to the report,
  // each dated only once its launch switch is on.
  ...(launchFlagOn('PUBLIC_YEAR_SCORE_ENABLED') || launchFlagOn('PUBLIC_BIRTHDAY_REPORT_ENABLED') ? [['/tools/', '2026-11-09'] as const] : []),
  ...(launchFlagOn('PUBLIC_BIRTHDAY_REPORT_ENABLED') ? [['/birthday/', '2026-11-09'] as const] : []),
  // Chart sync pause copy on the birth chart page, the privacy page, and the
  // profile pages (every language). The day of the daily edition they were
  // built with.
  ['/birth-chart/', '2026-11-11'] as const,
  ['/privacy/', '2026-11-11'] as const,
  ...['/profile/', '/es/profile/', '/fr/profile/', '/it/profile/', '/pt/profile/', '/ru/profile/']
    .map((loc) => [loc, '2026-11-11'] as const),
  // The privacy page's encrypted chart sync, chart emails and analytics scope
  // wording, merged on 12 November after the pause copy above, so this wins.
  ['/privacy/', '2026-11-12'] as const,
  // The English /sky-calendar/ page gained the heads-up calendar on 12 November,
  // after the October design sweep dates above, so this wins.
  ['/sky-calendar/', SKY_HEADS_UP_LASTMOD] as const,
  // Retrogrades in your chart, first published, with the retrograde pages' lines and the tools hub's card
  // linking to it. After the entries above, so this date wins. Only while PUBLIC_RETROGRADES_FOR_YOU_ENABLED is
  // on: off, those pages keep their own dates.
  ...(launchFlagOn('PUBLIC_RETROGRADES_FOR_YOU_ENABLED')
    ? ['/retrogrades/for-you/', '/retrogrades/', '/mercury-retrograde/', '/tools/'].map((loc) => [loc, '2026-11-09'] as const)
    : []),
  // The Russian rising-sign calculator writes «во Льве» (2026-11-10), last so this date wins.
  ['/ru/rising-sign/', '2026-11-10'] as const,
  // The privacy page's analytics paragraph names the arrival words a link can
  // carry and what the growth test events count (approved 12 November), last so
  // this wins.
  ['/privacy/', '2026-11-12'] as const,
  // The English privacy page says what share pages do with the arrival word,
  // where assistant visits are counted, and what the account export includes
  // (saved pages and Living Chart moments), 13 November, last so this wins.
  ['/privacy/', '2026-11-13'] as const,
  // Times in five zones, longer question lists and the accuracy line (ZOD-180). Each page prints the
  // same constant as its "Updated" date and dateModified; last, so these win.
  ['/mercury-retrograde/2027/', MERCURY_RETROGRADE_2027_UPDATED] as const,
  ['/full-moon-calendar/2027/', FULL_MOON_CALENDAR_2027_UPDATED] as const,
  ['/eclipses/2027/', ECLIPSES_2027_UPDATED] as const,
  ['/birthday/', BIRTHDAY_HUB_UPDATED] as const,
  // The Italian season pages' reading-confidence label, 13 November, last so this date wins.
  ...SIGNS.map((sign) => [`/it/seasons/${sign.slug}/`, '2026-11-13'] as const),
  // Someone else's chart: the handoff note no longer says the URL fragment
  // carries their details. Dated the daily edition this change shipped with.
  ['/birth-chart/someone-else/', '2026-11-13'] as const,
  // The connector page's 19 live tools, limits, troubleshooting and support contact, the support page's
  // connector section and the MCP guides that count its tools (ZOD-58). The day of the daily edition it was
  // built with, last so this date wins.
  ...CONNECTOR_PAGE_ROUTES.map((loc) => [loc, CONNECTOR_PAGE_LASTMOD] as const),
  // The AI developer page's sample question names a neutral city, from 16 November; after the connector pages so it wins.
  // From 19 November it says in words that the hosted server needs no account, sign-in or API key.
  ['/developers/ai/', '2026-11-19'] as const,
  // The Fortune 500 CEO Sun sign study, first published 17 November.
  ['/studies/fortune-500-ceo-signs/', '2026-11-17'] as const,
  // The home greeting now has server-rendered copy. Use the checked-in edition date.
  ['/', '2026-11-20'] as const,
  // The feeds and developer pages list the per-sign and JSON sky-event feeds, 17 November, last so this date wins.
  ['/feeds/', '2026-11-17'] as const,
  ['/developers/', '2026-11-17'] as const,
  // The Sky calendar pages' Google and Apple Calendar steps (every language), 17 November, last so this date wins.
  ...['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => [`${locale === 'en' ? '' : '/' + locale}/sky-calendar/`, '2026-11-17'] as const),
  // Numerology's visual restyle (emblem, letter key, life path tiles, shared entrance motion), last so it wins.
  ['/numerology/', '2026-11-17'] as const,
  // The life path pages' seal, hued chips and entrance motion, last so it wins.
  ...LIFE_PATH_NUMBERS.map((n) => [`/numerology/life-path/${n}/`, '2026-11-17'] as const),
  // The conventions registry's ids for conformance suite 0.3.0 (level L4's event kinds and its arbiter), registry
  // version 2026-11-19, on the day of the daily edition it was built with, last so this date wins. /developers/
  // prints the registry's version.
  ...['/developers/', '/developers/conventions/'].map((route) => [route, '2026-11-19'] as const),
  // Reader levels on the birth chart page: the first visit question, the level switch and the
  // data links for chart readers (docs/LEVELS.md). The day of the daily edition it was built with,
  // last so this date wins.
  ['/birth-chart/', '2026-11-19'] as const,
  // The hosted MCP server's Origin and Host rules on the AI and MCP developer pages, and the privacy and terms
  // pages without the Registry wallet and purchase disclosures, with the privacy page's no-birth-time script and
  // analytics sentences (owner-approved 20 November 2026). The day of the daily edition they were built with,
  // last so these dates win.
  ...['/developers/ai/', '/developers/mcp/'].map((loc) => [loc, '2026-11-20'] as const),
  ['/terms/', '2026-11-20'] as const,
  // The five translated privacy pages with the same changes (owner-approved 20 November 2026), last so these
  // dates win over their 11 November entry.
  ...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']
    .map((loc) => [loc, '2026-11-20'] as const),
  // The English compatibility invite emblem gained its axis and disc entrances.
  ['/compatibility/', '2026-11-22'] as const,
  // The meaning of reading confidence and the numerology and tarot exception.
  ...['/developers/demo/', '/your-2027-sky/', '/numerology/'].map((loc) => [loc, READING_CONFIDENCE_UPDATED] as const),
  ...(launchFlagOn('PUBLIC_YEAR_SCORE_ENABLED') ? [['/year-score/', READING_CONFIDENCE_UPDATED] as const] : []),
  ...(launchFlagOn('PUBLIC_GOOD_DAYS_ENABLED') ? [['/good-days/', '2026-11-24'] as const] : []),
  ...(launchFlagOn('PUBLIC_BIRTHDAY_REPORT_ENABLED') ? [['/birthday-report/', READING_CONFIDENCE_UPDATED] as const] : []),
  // The hero emblems (src/components/FeatureEmblem.astro) and the layout pass on six tools: the astrocartography
  // map, Vedic signs, the Year Ahead Score, the good day finder, retrogrades for you and the personal day, each
  // while its launch switch is on, on the day of the daily edition it was built with. No entry after these names
  // any of the six, so these dates win.
  ...(launchFlagOn('PUBLIC_ASTROCARTOGRAPHY_ENABLED') ? [['/astrocartography/', '2026-11-30'] as const] : []),
  ...(launchFlagOn('PUBLIC_VEDIC_SIGNS_ENABLED') ? [['/vedic-signs/', '2026-11-30'] as const] : []),
  ...(launchFlagOn('PUBLIC_YEAR_SCORE_ENABLED') ? [['/year-score/', '2026-11-30'] as const] : []),
  ...(launchFlagOn('PUBLIC_GOOD_DAYS_ENABLED') ? [['/good-days/', '2026-11-30'] as const] : []),
  ...(launchFlagOn('PUBLIC_RETROGRADES_FOR_YOU_ENABLED') ? [['/retrogrades/for-you/', '2026-11-30'] as const] : []),
  ...(launchFlagOn('PUBLIC_YOUR_DAY_ENABLED') ? [['/your-day/', '2026-11-30'] as const] : []),
  // Conformance suite 0.3.0 (640 vectors) and results for @zodiacs/engine 2.0.0, Skyfield, astronomia
  // and PyEphem (ZOD-95 Part A), on the day of the daily edition it was built with, last so this date wins.
  ...['/developers/', '/developers/conformance/'].map((route) => [route, '2026-11-22'] as const),
  // Arrival ?ref= list expanded with hn, github and reddit on the privacy page (ZOD-182).
  // Later than this PR's 20 November privacy lastmod, so it wins for /privacy/.
  ['/privacy/', '2026-11-22'] as const,
  // Conformance scoreboard refreshed for @zodiacs/engine 2.1.0 (639/640, 140/140 L4) and verified PyEphem counts.
  ['/developers/conformance/', '2026-11-23'] as const,
  // The public-address lookup section on every locale's disclosure page
  // (owner-approved 20 and 21 November 2026). Last so these dates win over
  // the 23 August audit date.
  ...['/disclosure/', '/es/disclosure/', '/fr/disclosure/', '/it/disclosure/', '/pt/disclosure/', '/ru/disclosure/']
    .map((loc) => [loc, '2026-11-20'] as const),
  // English /privacy/ changed versus main, whose rendered lastmod is already
  // 2026-11-23, so the sitemap date must be later than that day.
  ['/privacy/', '2026-11-24'] as const,
  // The tool's icon was added beside the hero heading (TOOL_MARKS_ROUTES), last so it wins.
  ...TOOL_MARKS_ROUTES.map((loc) => [loc, TOOL_MARKS_LASTMOD] as const),
  ['/big-three/', BIG_THREE_CARDS_LASTMOD] as const,
  // Uniform three-era compute receipt timeScale convention and MCP adapter 0.1.0-rc.29.
  ...['/developers/', '/developers/compute/', '/developers/conventions/', '/developers/mcp/'].map(
    (loc) => [loc, '2026-11-25'] as const,
  ),
  // This PR's Origin and Host rules on the MCP developer page remain after
  // main's 25 November adapter lastmod, so the sitemap date must be later.
  ['/developers/mcp/', '2026-11-26'] as const,
  // What an unknown birth time does to the Moon's sign (UNKNOWN_TIME_MOON_ROUTES), last so it wins.
  ...UNKNOWN_TIME_MOON_ROUTES.map((loc) => [loc, UNKNOWN_TIME_MOON_LASTMOD] as const),
  // Engine 3.0.0 and MCP adapter 0.1.0-rc.30 (ENGINE_300_ROUTES, /methodology/, and the guides), last so it wins.
  ...[...ENGINE_300_ROUTES, ...DEVELOPER_GUIDES_ROUTES].map((loc) => [loc, ENGINE_300_LASTMOD] as const),
  // This PR's Origin and Host rules on the MCP developer page remain after
  // main's 27 November engine 3.0.0 lastmod, so the sitemap date must be later.
  ['/developers/mcp/', '2026-11-28'] as const,
  // npm serves engine 3.0.0 under latest (registry read 2026-11-28), and MCP adapter 0.1.0-rc.31 labels it
  // published: the pages that state the engine's release status or the adapter's version, and the guides,
  // whose header names the release status, last so they win.
  ...['/developers/', '/developers/engine/', '/developers/mcp/', '/developers/support/', ...DEVELOPER_GUIDES_ROUTES].map(
    (loc) => [loc, '2026-11-29'] as const,
  ),
  // The engine page's section on drawing the chart with @zodiacs/wheel 1.0.0 (2026-11-30), after the line above so it wins.
  ['/developers/engine/', '2026-11-30'] as const,
  // The iPhone app privacy policy, linked from /support/ (ZOD-127), last so the support date wins. Brought
  // up to the app that ships with Guide on 3 December 2026 (ZOD-406).
  ['/app/privacy/', '2026-12-07'] as const,
  ['/support/', '2026-11-22'] as const,
  // The compute page's time-scale, browser and release wording and the conformance page's version-aware run
  // headings (siege 3.0.0 remediation): no entry after this one names either page, so these dates win.
  ...['/developers/compute/', '/developers/conformance/'].map((loc) => [loc, '2026-11-28'] as const),
  // The full moon calendar's plate of the year's full Moons by distance (src/components/sky/FullMoonYearPlate.astro),
  // on the day of the daily edition it was built with, last so it wins. The 2027 page takes the same day through
  // FULL_MOON_CALENDAR_2027_UPDATED, which it prints.
  ['/full-moon-calendar/', '2026-11-26'] as const,
  // The Mercury retrograde page's plate of the year's loops (src/components/sky/MercuryYearPlate.astro), on the day
  // of the daily edition it was built with, last so it wins.
  ['/mercury-retrograde/', '2026-11-26'] as const,
  // The Saturn return page's figure of Saturn's laps over a life (src/pages/saturn-return/_SaturnLapsPlate.astro), on
  // the day of the daily edition it was built with, last so it wins over TOOL_MARKS_LASTMOD.
  ['/saturn-return/', '2026-11-28'] as const,
  // Numerology calculator birth-name field gating (under-13 gate before entering an optional name) on /numerology/
  // and the Life Path pages, on the day of the daily edition it was built with, last so this date wins.
  ['/numerology/', '2026-11-28'] as const,
  ...LIFE_PATH_NUMBERS.map((n) => [`/numerology/life-path/${n}/`, '2026-11-28'] as const),
  // All six privacy pages dated 28 November 2026 for the owner-approved Vercel Web Analytics activation
  // (GROWTH-2026-09-01-vercel-web-analytics-flag), last so these dates win.
  ...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']
    .map((loc) => [loc, '2026-11-28'] as const),
  ['/privacy/', '2026-11-28'] as const,
  // The photograph behind the headline (src/components/art/HeroArt.astro, the picture of each page's share card) on
  // five pages, on the day of the daily edition it was built with, last so it wins.
  ...['/eclipses/', '/retrogrades/', '/solar-return/', '/lunar-return/', '/numerology/'].map((loc) => [loc, '2026-11-29'] as const),
  // The second set, on the same day's edition (the birthday hub's date is BIRTHDAY_HUB_UPDATED, the people hub's
  // PEOPLE_HUB_MODIFIED_AT).
  ...[
    '/saturn-return/', '/moon-phase/', '/big-three/', '/moon-sign/', '/mercury-retrograde/',
    '/full-moon-calendar/', '/transits/', '/baby-zodiac/',
  ].map((loc) => [loc, '2026-11-29'] as const),
  // /occasions/ shows its photograph a day later than main's FAQ change of 2026-11-29 (#1285), so it takes the
  // 2026-11-30 edition.
  ['/occasions/', '2026-11-30'] as const,
  // The chart wheel pictures behind the headline on three pages (2026-11-30).
  ...['/compatibility/', '/group-charts/', '/chart-of-the-day/'].map((loc) => [loc, '2026-11-30'] as const),
  // The chart twins page's two wheels behind the headline (2026-12-03, the day its share card took them).
  ['/chart-twins/', '2026-12-03'] as const,
  // The retrogrades hub's plate of Mars's 2027 loop (src/components/sky/RetrogradeLoopPlate.astro), on the day of
  // the daily edition it was built with, last so it wins.
  ['/retrogrades/', '2026-11-30'] as const,
  // The eclipses page's map of where each eclipse can be seen (src/components/sky/EclipseVisibilityMap.astro),
  // on the day of the daily edition it was built with, last so it wins.
  ['/eclipses/', '2026-11-30'] as const,
  // The eclipse map's key for its dimmer dots and one-line phone chips, and the retrograde loop's larger labels on
  // phones, on the day of the daily edition they were built with, last so they win.
  ['/eclipses/', '2026-12-01'] as const,
  ['/retrogrades/', '2026-12-01'] as const,
  // The developer demo compatibility answer reflects the cleaned link title (no internal tool name).
  ['/developers/demo/', '2026-12-03'] as const,
  // The 2027 almanac (ZOD-429), the January edition on its own while its checkout is off, and the quiet links to it
  // from the English 2027 sky page's "More on 2027" list and the Year Ahead Score page, last so they win.
  ['/2027-yearbook/', '2026-12-08'] as const,
  ['/your-2027-sky/', '2026-12-08'] as const,
  ...(launchFlagOn('PUBLIC_YEAR_SCORE_ENABLED') ? [['/year-score/', '2026-12-08'] as const] : []),
  // The privacy page's paragraph on the five anonymous funnel counts (ZOD-428, shown while
  // PUBLIC_FUNNEL_COUNTERS_ENABLED=1), and the privacy page and the terms with the 2027 almanac's payment wording,
  // which they show only while its checkout is switched on (PUBLIC_YEARBOOK_CHECKOUT_ENABLED), each dated in the
  // change that adds it so the date is right when its switch is set; last so these dates win.
  ['/privacy/', '2026-12-07'] as const,
  ['/terms/', '2026-12-07'] as const,
  // The privacy page's sentence on the 2027 almanac's January edition and its calendar file, shown in every build.
  ['/privacy/', '2026-12-08'] as const,
  // The owner-approved sentence (2026-12-10) on the two signs this browser remembers, the one picked on Today and
  // the one of the last sign guide read, on the English privacy page and all five translations, last so it wins.
  ['/privacy/', '2026-12-10'] as const,
  ...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']
    .map((loc) => [loc, '2026-12-10'] as const),
  // The translated privacy pages say "no third-party analytics script", as the English page already did: the English
  // pages that can show a saved chart now send their own page view (docs/ANALYTICS.md). Last so it wins.
  ...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']
    .map((loc) => [loc, '2026-12-21'] as const),
  // Above-the-fold birth chart form layout, post-chart full-width level bar, and PersonalSkyEmblem (ZOD-423, ZOD-426).
  ['/birth-chart/', '2026-12-17'] as const,
  // Returning Home SkyHorizonArc and ZOD-449 cold hero (ZOD-424 / ZOD-426 / ZOD-449).
  ['/', '2026-12-07'] as const,
  // The owner's picture of Mercury under its retrograde loop behind the headline (src/components/art/HeroArt.astro)
  // and on the share card, on the English and translated Mercury retrograde hubs (2026-12-08). The 2027 page takes the
  // same day through MERCURY_RETROGRADE_2027_UPDATED, which it prints.
  ...['/mercury-retrograde/', '/es/mercury-retrograde/', '/fr/mercury-retrograde/', '/it/mercury-retrograde/', '/pt/mercury-retrograde/']
    .map((loc) => [loc, '2026-12-08'] as const),
  // The homepage's new hero film and its posters in every language (scripts/build-hero-film.mjs: the clock face of
  // the twelve sign paintings, 2026-12-09), on the day of the daily edition it was built with, last so it wins.
  ...['/', '/es/', '/fr/', '/it/', '/pt/', '/ru/'].map((loc) => [loc, '2026-12-09'] as const),
  // The support page now ends with contact and policy links, without a signup form (2026-12-09), and answers the
  // common questions about Zodiacs in ChatGPT (2026-12-10).
  ['/support/', '2026-12-10'] as const,
  // The hero film and its posters again, v6: the same film with the Cancer circle's glyph laid level
  // (scripts/build-hero-clip-cancer.py, 2026-12-10), on the day of the daily edition it was built with, last so it wins.
  ...['/', '/es/', '/fr/', '/it/', '/pt/', '/ru/'].map((loc) => [loc, '2026-12-10'] as const),
  // The 2027 almanac's gift and code entry, including disclosures during a sales pause.
  ['/privacy/', '2026-12-16'] as const,
  ['/terms/', '2026-12-16'] as const,
  // The almanac cover, share preview and lowered story brand lockup.
  ['/2027-yearbook/', '2026-12-18'] as const,
  // Live trust fixes (2026-12-10): the occasions page's answer on the timing note under a planned day's card, the
  // compatibility page's invite line (the comparison opens on the invited person's own device), and the English
  // invite page and the sharing links on the English sharing pages.
  ...['/occasions/', '/compatibility/', '/compatibility/invite/', '/big-three/', '/group-charts/', '/chart-twins/']
    .map((loc) => [loc, '2026-12-10'] as const),
  // The ChatGPT landing page with captures of the live 0.7.5 cards, two friends compared among them, and a link to
  // the support page's ChatGPT answers (2026-12-11), on the day of the daily edition it was built with, last so it wins.
  ['/apps/chatgpt/', '2026-12-11'] as const,
  // The preselected birthplace in the demo now prints its full label in the rendered page.
  ['/developers/demo/', '2026-12-11'] as const,
  // Homepage clock, chart invitations and three feature illustrations.
  ...['/', '/es/', '/fr/', '/it/', '/pt/', '/ru/'].map((loc) => [loc, '2026-12-14'] as const),
  ['/', '2026-12-15'] as const,
  // English profile navigation, Big Three portrait and device storage guidance.
  ['/profile/', '2026-12-16'] as const,
  // The homepage's sign choice for a first visit, below the hero (ZOD-470), on the day of the daily edition it landed with, last so it wins.
  ['/', '2026-12-16'] as const,
  // Developer packages, hosted MCP setup, Sky-Bench and the app guides' engine links.
  ...['/developers/', '/developers/ai/', '/apps/cursor/', '/apps/claude-code/']
    .map((loc) => [loc, '2026-12-16'] as const),
  // Homepage cards for the 2027 Almanac and sharing tools.
  ['/', '2026-12-17'] as const,
  // Swift quickstart and the server card exception to the hosted server's Origin rule.
  ...['/developers/ai/', '/developers/mcp/'].map((loc) => [loc, '2026-12-18'] as const),
  // The first technical essay, on where tzdb 2025c and the time atlas's clocks disagree, plus the Time Atlas link
  // to the public tz@iana.org archive thread, on the day of the daily edition it was built with, last so it wins.
  ...['/developers/docs/', '/developers/docs/historical-time-zones-france-us-1870-1919/', '/developers/time-atlas/']
    .map((loc) => [loc, '2026-12-18'] as const),
  // The homes' opening holds still while the page comes in: an unseen copy of its words is now first in the frame.
  ...['/', '/es/', '/fr/', '/it/', '/pt/', '/ru/'].map((loc) => [loc, '2026-12-21'] as const),
  // The birth chart pages hold a chart's place while it opens from a saved chart or another tool. The word that stands
  // there is in the page's text, unseen on every other visit.
  ...['/birth-chart/', '/es/birth-chart/', '/fr/birth-chart/', '/it/birth-chart/', '/pt/birth-chart/', '/ru/birth-chart/']
    .map((loc) => [loc, '2026-12-21'] as const),
  // These pages said that nothing leaves your device, or that everything stays in your browser. Each now sends its own
  // page view (docs/ANALYTICS.md), so they say that your details stay, or that everything is calculated there.
  ...['/es/transits/', '/fr/transits/', '/it/transits/', '/pt/transits/',
    '/fr/birth-chart/', '/it/birth-chart/', '/fr/rising-sign/', '/it/rising-sign/']
    .map((loc) => [loc, '2026-12-22'] as const),
  // What each page counter keeps with a view, on all six privacy pages, and what is not sent on the numerology and
  // Life Path pages, whose views are counted.
  ['/privacy/', '2026-12-22'] as const,
  ...['/es/privacy/', '/fr/privacy/', '/it/privacy/', '/pt/privacy/', '/ru/privacy/']
    .map((loc) => [loc, '2026-12-22'] as const),
  ['/numerology/', '2026-12-22'] as const,
  ...LIFE_PATH_NUMBERS.map((n) => [`/numerology/life-path/${n}/`, '2026-12-22'] as const),
  // The Vedic signs page speaks of your birth details, and the tarot draw of your cards, for the same reason.
  ...(launchFlagOn('PUBLIC_VEDIC_SIGNS_ENABLED') ? [['/vedic-signs/', '2026-12-22'] as const] : []),
  ...(launchFlagOn('PUBLIC_TAROT_ENABLED') ? [['/tarot/', '2026-12-22'] as const] : []),
  // The birth chart page answers why another site can put your planets in different houses, and the methodology page
  // says how to check our math, on the day of the daily edition they were built with, last so they win.
  ...['/birth-chart/', '/methodology/'].map((loc) => [loc, '2026-12-24'] as const),
  // The homepage has famous people's charts to pick from and play with, in plain words (src/islands/FamousCharts.tsx),
  // on the day of the daily edition it was built with, last so it wins.
  ['/', '2026-12-28'] as const,
  // Mobile chart recovery, comparison instructions and account guidance.
  ...['/birth-chart/', '/birth-chart/someone-else/', '/profile/'].map((loc) => [loc, '2026-12-29'] as const),
  // A labelled line from the sample chart on the home and birth chart pages, the Beginner level's new hint, and the
  // compatibility page's way in for someone who only knows the two signs, on the day of the daily edition they were
  // built with, last so they win.
  ...['/', '/birth-chart/', '/compatibility/'].map((loc) => [loc, '2027-01-02'] as const),
]);

function getLastmod(loc: string): string {
  const date = EDITORIAL_METADATA[loc]?.modified ?? EVERGREEN_LASTMOD.get(loc);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error(`Missing evergreen lastmod for ${loc}`);
  }
  return date;
}

function sitemapAlternates(loc: string) {
  return alternatePaths(loc);
}

export type SitemapEntry = { loc: string; priority: number; lastmod?: string };

/**
 * Every sitemap location, in sitemap.xml's order. The section sitemaps under
 * /sitemaps/ (src/pages/sitemaps/[section].xml.ts) partition this same list.
 */
export async function sitemapEntries(): Promise<SitemapEntry[]> {
  const guides = await getCollection('guides', ({ data }) => !data.draft);
  const pairs = await getCollection('pairs', ({ data }) => !data.draft);
  const learn = await getCollection('learn', ({ data }) => !data.draft);
  const horoscopes = await getCollection('horoscopes', ({ data }) => !data.draft);
  const birthdays = await getCollection('birthdays', ({ data }) => !data.draft);
  // Hidden articles (src/data/hidden-child-pages.mjs) are noindex and stay out of the sitemap.
  const almanac = await getCollection('almanac', ({ id, data }) => !data.draft && !isHiddenAlmanacSlug(id));
  const latestMonth = currentHoroscopeMonth(horoscopes.map((h) => h.data.month), utcMonth(daily.date));
  const latestMonthlyBySign = new Map(
    horoscopes
      .filter((entry) => entry.data.month === latestMonth)
      .map((entry) => [entry.data.sign, entry] as const),
  );
  const registryAuraEntry = registryAuraSitemapEntry({
    PUBLIC_REGISTRY_COLLECTION_ENABLED:
      import.meta.env.PUBLIC_REGISTRY_COLLECTION_ENABLED ?? process.env.PUBLIC_REGISTRY_COLLECTION_ENABLED,
    PUBLIC_REGISTRY_AURA_ENABLED:
      import.meta.env.PUBLIC_REGISTRY_AURA_ENABLED ?? process.env.PUBLIC_REGISTRY_AURA_ENABLED,
  });
  // The Race exists only while the Games flag is on; its entry follows the
  // same build-time gate as the page itself (R2.1).
  const gamesEnabled = (import.meta.env.PUBLIC_ZODIAC_GAMES_ENABLED
    ?? process.env.PUBLIC_ZODIAC_GAMES_ENABLED) === '1';

  const firstAccuracyDate = (accuracyHistory as ReceiptHistory[])[0]?.date;
  const evergreenUrls = [
    { loc: '/', priority: 1.0 },
    { loc: '/birth-chart/', priority: 0.95 },
    { loc: '/birth-chart/someone-else/', priority: 0.75 },
    { loc: '/birth-chart/three-dimensions/', priority: 0.7 },
    ...dailyEditions.flatMap((edition) => ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => ({ loc: `${locale === 'en' ? '' : '/' + locale}/chart-of-the-day/${edition.day}/`, priority: 0.6 }))),
    ...(dailyEditions.length ? ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => ({ loc: `${locale === 'en' ? '' : '/' + locale}/chart-of-the-day/`, priority: 0.7 })) : []),
    ...['/sky-calendar/', '/astrologer-kit/', '/your-sky-wrapped/'].flatMap((path) => ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => ({ loc: `${locale === 'en' ? '' : '/' + locale}${path}`, priority: 0.8 }))),
    ...['/big-three/', '/compatibility/invite/', '/group-charts/', '/chart-twins/'].flatMap((path) => ['en', 'es', 'pt', 'fr', 'it', 'ru'].map((locale) => ({ loc: `${locale === 'en' ? '' : '/' + locale}${path}`, priority: 0.8 }))),
    ...(launchFlagOn('PUBLIC_ASTROCARTOGRAPHY_ENABLED') ? [{ loc: '/astrocartography/', priority: 0.8 }] : []),
    { loc: '/compatibility/', priority: 0.9 },
    { loc: '/moon-sign/', priority: 0.9 },
    { loc: '/rising-sign/', priority: 0.9 },
    { loc: '/moon-phase/', priority: 0.85 },
    { loc: '/moon-journal/', priority: 0.75 },
    { loc: '/saturn-return/', priority: 0.85 },
    { loc: '/solar-return/', priority: 0.85 },
    { loc: '/lunar-return/', priority: 0.85 },
    ...(launchFlagOn('PUBLIC_VEDIC_SIGNS_ENABLED') ? [{ loc: '/vedic-signs/', priority: 0.85 }] : []),
    { loc: '/numerology/', priority: 0.85 },
    ...(launchFlagOn('PUBLIC_TAROT_ENABLED') ? [{ loc: '/tarot/', priority: 0.8 }] : []),
    { loc: '/void-of-course-moon/', priority: 0.8 },
    ...(launchFlagOn('PUBLIC_YEAR_SCORE_ENABLED') ? [{ loc: '/year-score/', priority: 0.8 }] : []),
    ...(launchFlagOn('PUBLIC_BIRTHDAY_REPORT_ENABLED') ? [{ loc: '/birthday-report/', priority: 0.8 }] : []),
    ...LIFE_PATH_NUMBERS.map((number) => ({ loc: `/numerology/life-path/${number}/`, priority: 0.7 })),
    { loc: '/mercury-retrograde/', priority: 0.85 },
    { loc: '/transits/', priority: 0.85 },
    ...(launchFlagOn('PUBLIC_YOUR_DAY_ENABLED') ? [{ loc: '/your-day/', priority: 0.8 }] : []),
    { loc: '/eclipses/', priority: 0.85 },
    { loc: '/full-moon-calendar/', priority: 0.85 },
    { loc: '/your-2027-sky/', priority: 0.8 },
    { loc: '/2027-yearbook/', priority: 0.8 },
    { loc: '/full-moon-calendar/2027/', priority: 0.7 },
    { loc: '/eclipses/2027/', priority: 0.7 },
    { loc: '/mercury-retrograde/2027/', priority: 0.7 },
    { loc: '/retrogrades/', priority: 0.8 },
    ...(launchFlagOn('PUBLIC_RETROGRADES_FOR_YOU_ENABLED') ? [{ loc: '/retrogrades/for-you/', priority: 0.75 }] : []),
    { loc: '/today/', priority: 0.8 },
    ...(eventsPublication.hub.indexEligible
      ? [{ loc: eventsPublication.hub.path, priority: 0.82 }]
      : []),
    { loc: '/learn/', priority: 0.85 },
    { loc: '/tools/', priority: 0.8 },
    { loc: '/ask/', priority: 0.8 },
    { loc: '/profile/', priority: 0.75 },
    { loc: '/registry/technical/', priority: 0.6 },
    { loc: '/terminal/research/', priority: 0.68 },
    { loc: '/learn/how-to-read-a-birth-chart/', priority: 0.8 },
    { loc: '/learn/communication/', priority: 0.8 },
    { loc: '/learn/zodiac-dates/', priority: 0.8 },
    { loc: '/studies/fortune-500-ceo-signs/', priority: 0.7 },
    { loc: '/learn/glossary/', priority: 0.8 },
    { loc: '/learn/planets/', priority: 0.7 },
    { loc: '/learn/houses/', priority: 0.7 },
    { loc: '/learn/aspects/', priority: 0.7 },
    { loc: '/learn/placements/', priority: 0.7 },
    { loc: '/birthday/', priority: 0.7 },
    { loc: '/occasions/', priority: 0.7 },
    { loc: '/occasions/milestones/', priority: 0.6 },
    ...(launchFlagOn('PUBLIC_GOOD_DAYS_ENABLED') ? [{ loc: '/good-days/', priority: 0.7 }] : []),
    { loc: '/widgets/', priority: 0.6 },
    { loc: '/developers/', priority: 0.6 },
    { loc: '/developers/support/', priority: 0.6 },
    { loc: '/developers/engine/', priority: 0.6 },
    { loc: '/developers/examples/', priority: 0.6 },
    { loc: '/developers/compare/', priority: 0.6 },
    { loc: '/developers/mcp/', priority: 0.6 },
    { loc: '/developers/ai/', priority: 0.6 },
    { loc: '/apps/', priority: 0.7 },
    { loc: '/apps/claude/', priority: 0.6 },
    { loc: '/apps/chatgpt/', priority: 0.6 },
    { loc: '/apps/cursor/', priority: 0.6 },
    { loc: '/apps/claude-code/', priority: 0.6 },
    { loc: '/developers/conformance/', priority: 0.6 },
    { loc: '/developers/conventions/', priority: 0.6 },
    { loc: '/developers/compute/', priority: 0.6 },
    { loc: '/developers/playground/', priority: 0.6 },
    { loc: '/developers/demo/', priority: 0.6 },
    { loc: '/developers/sky-benchmark/', priority: 0.6 },
    { loc: '/developers/time-atlas/', priority: 0.6 },
    { loc: '/fomo/', priority: 0.6 },
    { loc: '/disclosure/', priority: 0.5 },
    // Locale variants and hreflang blocks are added below through the same
    // alternatePaths policy used by birthday pages and the translated rails.
    ...CHINESE_ZODIAC_PATHS.map((loc, index) => ({
      loc,
      priority: index === 0 ? 0.7 : 0.6,
    })),
    { loc: '/methodology/', priority: 0.6 },
    { loc: '/about/', priority: 0.55 },
    { loc: '/corrections/', priority: 0.4 },
    { loc: '/privacy/', priority: 0.4 },
    { loc: '/app/privacy/', priority: 0.4 },
    { loc: '/es/privacy/', priority: 0.4 },
    { loc: '/terms/', priority: 0.4 },
    { loc: '/support/', priority: 0.4 },
    { loc: '/feeds/', priority: 0.55 },
    { loc: '/almanac/', priority: 0.75 },
  ].map((url) => {
    let date = url.loc === '/today/' ? daily.date : getLastmod(url.loc);
    if (accuracyPublished && firstAccuracyDate && (url.loc === '/developers/' || url.loc === '/developers/conformance/')) {
      date = laterDate(date, firstAccuracyDate);
    }
    return { ...url, lastmod: date };
  });

  const urls: { loc: string; priority: number; lastmod?: string }[] = [
    ...evergreenUrls,
    ...(accuracyPublished
      ? [{ loc: ACCURACY_PATH, priority: 0.6, lastmod: (accuracyReceipt as Receipt | null)?.date }]
      : []),
    ...DEVELOPER_GUIDES_ROUTES.map((loc) => ({ loc, priority: 0.6, lastmod: EVERGREEN_LASTMOD.get(loc) ?? DEVELOPER_GUIDES_LASTMOD })),
    ...(registryAuraEntry ? [registryAuraEntry] : []),
    ...(gamesEnabled ? [
      { loc: '/race/', priority: 0.8, lastmod: DESIGN_SWEEP_LASTMOD },
      { loc: '/games/history/', priority: 0.6, lastmod: TROPHY_HALL_TIE_LASTMOD },
    ] : []),
    { loc: '/horoscopes/', priority: 0.8, lastmod: horoscopeProgram.anchorDate },
    { loc: '/seasons/', priority: 0.75, lastmod: SEASON_PAGES_LASTMOD },
    ...SIGNS.map((sign) => ({ loc: `/seasons/${sign.slug}/`, priority: 0.7, lastmod: READING_CONFIDENCE_UPDATED })),
    // Spanish and Portuguese daily surfaces render the same edition from the
    // same facts; they date with the edition like /today/ does. The French and
    // Italian daily horoscopes join them on release (ZOD-419, 2026-12-03), with
    // the French and Italian Today pages released the same day (ZOD-418).
    ...(['es', 'pt', 'fr', 'it'] as const).flatMap((locale) => [
      { loc: `/${locale}/today/`, priority: 0.7, lastmod: daily.date },
      { loc: `/${locale}/horoscopes/`, priority: 0.7, lastmod: daily.date },
      ...SIGNS.map((sign) => ({ loc: `/${locale}/horoscopes/${sign.slug}/`, priority: 0.66, lastmod: daily.date })),
    ]),
    ...eventsPublication.pages.map((event) => ({
      loc: event.path,
      priority: 0.64,
      // A page written to the reading style guide prints this day as "Updated" and as dateModified (ZOD-211).
      lastmod: [event.lastModified, EVENT_WATCH_LASTMOD, EVENT_NASA_TIMES_LASTMOD, EVENT_EVIDENCE_MINUTE_LASTMOD, READING_CONFIDENCE_UPDATED,
        EVERGREEN_LASTMOD.get(event.path) ?? '',
        STYLE_GUIDE_READING_IDS.includes(event.id) ? EVENT_READINGS_2027_UPDATED : '',
        // A solar eclipse page labels its degree as the Sun's, which is what eclipses.json keeps.
        event.family === 'eclipse' && event.subtype === 'solar' ? SOLAR_ECLIPSE_DEGREE_LASTMOD : '']
        .reduce((latest, date) => (date > latest ? date : latest)),
    })),
    // The research notes under /terminal/research/ are noindex (owner decision, 2026-10-26); only their archive,
    // /terminal/research/ above, is listed.
    ...(PEOPLE_DIRECTORY_INDEXABLE ? [{
      loc: '/people/',
      priority: 0.7,
      lastmod: lastmodDate(latestModifiedAt(
        PEOPLE_TEMPLATE_MODIFIED_AT,
        PEOPLE_HUB_MODIFIED_AT,
        ...INDEXABLE_PEOPLE.map((person) => person.reviewedAtUtc),
      )),
    }] : []),
    ...INDEXABLE_PEOPLE.map((person) => ({
      loc: `/people/${person.slug}/`,
      priority: 0.58,
      lastmod: lastmodDate(latestModifiedAt(
        PEOPLE_TEMPLATE_MODIFIED_AT,
        person.reviewedAtUtc,
        // The page began rounding its degrees once (src/lib/people-degrees.ts).
        ...(peopleDegreesChanged(person) ? [PEOPLE_DEGREES_MODIFIED_AT] : []),
      )),
    })),
    ...guides.map((g) => ({
      loc: `/${g.data.sign}/`,
      priority: 0.9,
      lastmod: g.data.updated.toISOString().slice(0, 10),
    })),
    ...SIGNS.flatMap((sign) => {
      const root = `/horoscopes/${sign.slug}/`;
      const monthly = latestMonthlyBySign.get(sign.slug);
      if (!monthly) throw new Error(`Missing latest monthly horoscope for ${sign.slug}`);
      const signProgram = horoscopeProgram.signs.find((entry) => entry.sign === sign.slug);
      if (!signProgram) throw new Error(`Missing horoscope program for ${sign.slug}`);
      const monthlyLastmod = monthly.data.updated.toISOString().slice(0, 10);
      // The pages that are not dated with each edition also take the day the sign's painting last changed its words
      // (SIGN_PAINTING_LASTMOD: the Libra painting shows scales alone since 2026-12-09), and so do their localized copies.
      const reading = (date: string) => withSignPainting(sign.slug, laterDate(date, SHARED_HOROSCOPE_TEMPLATE_LASTMOD));
      // The weekly and yearly pages embed the current month's summary card, so a new monthly horoscope updates them too.
      return [
        { loc: root, priority: 0.8, lastmod: horoscopeProgram.anchorDate },
        { loc: `${root}tomorrow/`, priority: 0.72, lastmod: horoscopeProgram.anchorDate },
        { loc: `${root}weekly/`, priority: 0.74, lastmod: reading(laterDate(signProgram.readings.weekly.period.from, monthlyLastmod)) },
        { loc: `${root}monthly/`, priority: 0.72, lastmod: reading(monthlyLastmod) },
        { loc: `${root}love/`, priority: 0.7, lastmod: horoscopeProgram.anchorDate },
        { loc: `${root}career/`, priority: 0.7, lastmod: horoscopeProgram.anchorDate },
        { loc: `${root}2026/`, priority: 0.66, lastmod: reading(laterDate(YEARLY_2026_HOROSCOPE_LASTMOD, monthlyLastmod)) },
        { loc: `${root}2027/`, priority: 0.68, lastmod: reading(laterDate(YEARLY_HOROSCOPE_LASTMOD, monthlyLastmod)) },
      ];
    }),
    ...pairs.map((p) => ({
      loc: `/compatibility/${p.id}/`,
      priority: 0.75,
      lastmod: p.data.updated.toISOString().slice(0, 10),
    })),
    // Rising profiles live at /rising-sign/{sign}/, outside /learn/ —
    // an unfiltered loop here would emit URLs that have no files.
    ...learn.flatMap((l) =>
      l.data.kind === 'rising'
        ? [{
            loc: `/rising-sign/${l.data.sign}/`,
            priority: 0.8,
            lastmod: l.data.updated.toISOString().slice(0, 10),
          }]
        : [{
            loc: `/learn/${l.id}/`,
            priority: 0.65,
            lastmod: l.data.updated.toISOString().slice(0, 10),
          }]),
    // Natal planet pairs enter only with a complete publication record; a
    // local review build (PUBLIC_NATAL_ASPECTS_PREVIEW=1) stays out.
    ...(natalAspectsPublished ? NATAL_ASPECT_PAIRS.map((pair) => ({
      loc: `/learn/aspects/${pair}/`,
      priority: 0.65,
      lastmod: natalAspectsPublication.updated,
    })) : []),
    ...birthdays.map((b) => ({
      loc: `/birthday/${b.id}/`,
      priority: 0.65,
      lastmod: lastmodDate(latestModifiedAt(
        b.data.updated,
        ...(birthdayFacts.days[b.id]?.cusp ? [BIRTHDAY_CUSP_OG_MODIFIED_AT] : []),
        ...(peopleForBirthday(`/birthday/${b.id}/`).length > 0 ? [BIRTHDAY_FAMOUS_LINE_MODIFIED_AT] : []),
        // The page began printing its degrees from birthdays-precise.json.
        ...(birthdayDegreesChanged(b.id) ? [BIRTHDAY_PRECISE_DEGREES_MODIFIED_AT] : []),
        // The season question, the cusp crossing in five time zones and the Updated line.
        updatedIso(BIRTHDAY_DAY_UPDATED),
        // The hero's sign painting, the day its words last changed, which the Updated line prints too (the Libra
        // painting shows scales alone since 2026-12-09).
        ...birthdayPaintingDates(b.id),
      )),
    })),
    ...almanac.map((entry) => ({
      loc: `/almanac/${entry.id}/`,
      priority: 0.65,
      lastmod: entry.data.updated.toISOString().slice(0, 10),
    })),
    ...LEGACY_URLS.map((u) => ({ loc: u.path, priority: u.priority, lastmod: getLastmod(u.path) })),
  ];

  const existingLocations = new Set(urls.map((url) => url.loc));
  const localizedUrls = urls.flatMap((url) => {
    if (url.loc === '/404.html') return [];
    const alternates = alternatePaths(url.loc);
    if (!alternates) return [];
    return alternatePathEntries(url.loc).flatMap(({ href: loc }) => {
      if (!loc || loc === url.loc || existingLocations.has(loc)) return [];
      existingLocations.add(loc);
      return [{
        ...url,
        loc,
        lastmod: EVERGREEN_LASTMOD.has(loc) || EDITORIAL_METADATA[loc] ? getLastmod(loc) : url.lastmod,
      }];
    });
  });
  // Apply the English template date after making localized copies. Daily
  // readings already carry the edition date.
  for (const url of urls) {
    if (/^\/horoscopes\/[a-z]+\/(?:weekly|monthly|2026|2027)\/$/u.test(url.loc)) {
      url.lastmod = laterDate(url.lastmod, HOROSCOPE_TEMPLATE_LASTMOD);
    }
    if (/^\/horoscopes\/[a-z]+\/2027\/$/u.test(url.loc)) url.lastmod = laterDate(url.lastmod, YEAR_2027_PAGES_LASTMOD);
  }
  // The line above the Guide questions says that your question is not sent, since these pages' views are counted. Only
  // the English event pages have it, so this date too comes after the localized copies, which keep their own.
  const GUIDE_NOTE_EVENTS = new Set(eventsPublication.pages
    .filter(({ family }) => (WATCH_FAMILIES as readonly string[]).includes(family)).map(({ path }) => path));
  for (const url of urls) {
    if (GUIDE_NOTE_EVENTS.has(url.loc)) url.lastmod = laterDate(url.lastmod, EVENT_GUIDE_NOTE_UPDATED);
  }
  // The 2 August 2027 eclipse's countdown, twelve readings and map: the day the page prints as "Updated".
  const bigEclipse = eventsPublication.pages.find(({ id }) => id === ECLIPSE_2027_08_02_ID);
  for (const url of urls) {
    if (url.loc === bigEclipse?.path) url.lastmod = laterDate(url.lastmod, ECLIPSE_2027_08_02_UPDATED);
  }
  // Inline action arrows on the homes, tools hubs and chart forms, including
  // the rising profiles (the 2026-12-11 edition this change was built with).
  const CHART_ACTION_PAGES = new Set([
    ...['', '/es', '/fr', '/it', '/pt', '/ru'].flatMap((prefix) =>
      ['/', '/tools/', '/birth-chart/', '/moon-sign/', '/rising-sign/'].map((path) => prefix + path)),
    ...['', '/es', '/fr', '/it', '/pt'].flatMap((prefix) =>
      SIGNS.map((sign) => `${prefix}/rising-sign/${sign.slug}/`)),
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (CHART_ACTION_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-11');
  }
  // The placement pages whose sign windows now print NASA JPL Horizons' dates
  // (src/lib/nasa-instants.ts), one day off before on at least one edge.
  for (const slug of NASA_WINDOW_PLACEMENTS) {
    const url = urls.find(({ loc }) => loc === `/learn/placements/${slug}/`);
    if (url) url.lastmod = laterDate(url.lastmod, NASA_WINDOW_PLACEMENTS_LASTMOD);
  }
  // The comparison badges became SVG on the English pairs only. Apply the
  // template date after making localized copies, which keep their own dates.
  for (const pair of pairs) {
    const url = urls.find(({ loc }) => loc === `/compatibility/${pair.id}/`);
    if (url) url.lastmod = laterDate(pair.data.updated.toISOString().slice(0, 10), '2026-10-20');
  }
  // Five photographs took the place of five brass paintings in the same frames (2026-11-29, the daily edition it was
  // built with): the today band, the rising sign page's two cards, the birth chart page's no-birth-time section and
  // the tools hub's help card, in every locale that shows them. Dated after the localized copies so each page moves
  // forward and keeps any later date. The birthday pages move through BIRTHDAY_DAY_UPDATED; /today/ is the daily date.
  const PAGE_ART_SWAP_PAGES = new Set([
    ...['', '/es', '/fr', '/it', '/pt', '/ru'].flatMap((prefix) => [`${prefix}/rising-sign/`, `${prefix}/birth-chart/`]),
    ...['', '/es', '/fr', '/it', '/pt'].map((prefix) => `${prefix}/tools/`),
    '/es/today/', '/pt/today/',
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (PAGE_ART_SWAP_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-29');
  }
  // Two of the site's chart wheels took the place of two more brass paintings (2026-11-30): the birth chart page's
  // closing panel in every locale that shows it, and the Learn hub's cover.
  const WHEEL_ART_SWAP_PAGES = new Set([
    ...['', '/es', '/fr', '/it', '/pt', '/ru'].map((prefix) => `${prefix}/birth-chart/`),
    '/learn/',
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (WHEEL_ART_SWAP_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-30');
  }
  // The photographs and chart wheels behind the headline (src/components/art/HeroArt.astro) reached the translated
  // pages of the English pages that show them (2026-11-30, the daily edition it was built with), in place of the crop
  // of the homepage film halfway down where the English page dropped it.
  const LOCALIZED_HERO_ART_PAGES = new Set([
    ...['/es', '/fr', '/it', '/pt'].flatMap((prefix) =>
      ['/eclipses/', '/retrogrades/', '/mercury-retrograde/', '/full-moon-calendar/'].map((path) => `${prefix}${path}`)),
    ...['/es', '/fr', '/it', '/pt', '/ru'].flatMap((prefix) =>
      ['/saturn-return/', '/moon-phase/', '/moon-sign/', '/transits/', '/baby-zodiac/', '/compatibility/', '/big-three/',
        '/group-charts/', '/chart-of-the-day/'].map((path) => `${prefix}${path}`)),
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_HERO_ART_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-30');
  }
  // The season pages' card note says that the card is not sent, since these pages' views are counted.
  for (const url of [...urls, ...localizedUrls]) {
    if (/^(\/(es|fr|it|pt))?\/seasons\/[a-z]+\/$/u.test(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-22');
  }
  // The chart twins pages' two wheels behind the headline (2026-12-03), in every language, in place of the crop of
  // the homepage film halfway down.
  for (const url of [...urls, ...localizedUrls]) {
    if (/^(\/(es|fr|it|pt|ru))?\/chart-twins\/$/u.test(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-03');
  }
  // French and Italian Today were released (ZOD-418, 2026-12-03): the Today link on these homes and birth chart
  // pages now goes to the translated page, with a plain label (src/lib/nav-tools.ts).
  const LOCALIZED_TODAY_LINK_PAGES = new Set(['/fr/', '/fr/birth-chart/', '/it/', '/it/birth-chart/']);
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_TODAY_LINK_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-03');
  }
  // The French and Italian Tools pages' Today card follows (2026-12-21, the daily edition it was built with): it goes
  // to the translated page with a plain label and says what that page is, the day's sky read for the twelve Sun
  // signs, as the Spanish and Portuguese cards do.
  const LOCALIZED_TOOLS_TODAY_PAGES = new Set(['/fr/tools/', '/it/tools/']);
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_TOOLS_TODAY_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-21');
  }
  // French and Italian daily horoscopes were released (ZOD-419, 2026-12-03): the season pages' and the released
  // full Moon pages' horoscope links now go to the translated pages, without the English-only cue. French dates
  // print the first of a month as "1er" (formatDate, src/lib/i18n/dates.ts), on the eclipse, full Moon calendar
  // and retrograde pages.
  const LOCALIZED_HOROSCOPE_RELEASE_PAGES = new Set([
    ...['fr', 'it'].flatMap((locale) => [
      `/${locale}/full-moon/2026-12-24/`,
      ...SIGNS.map((sign) => `/${locale}/seasons/${sign.slug}/`),
    ]),
    '/fr/eclipses/', '/fr/full-moon-calendar/', '/fr/mercury-retrograde/', '/fr/retrogrades/',
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_HOROSCOPE_RELEASE_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-03');
  }
  // Spanish and Portuguese weekly and monthly horoscopes were released (ZOD-433, 2026-12-03), with the owner-approved
  // wording of the reading confidence note ("qué tan detallados", "o quanto são detalhados", ZOD-416), which the
  // released Spanish and Portuguese full Moon pages share.
  const LOCALIZED_CONFIDENCE_NOTE_PAGES = new Set(['/es/full-moon/2026-12-24/', '/pt/full-moon/2026-12-24/']);
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_CONFIDENCE_NOTE_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-03');
  }
  // The Spanish and Portuguese weekly and monthly horoscopes no longer repeat a sentence or a frame within a page
  // (ZOD-447, 2026-12-04): their event meanings, aspects above all, now vary across the page.
  const LOCALIZED_PERIOD_REPEAT_PAGES = new Set(['es', 'pt'].flatMap((locale) => SIGNS.flatMap((sign) => [
    `/${locale}/horoscopes/${sign.slug}/weekly/`, `/${locale}/horoscopes/${sign.slug}/monthly/`,
  ])));
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_PERIOD_REPEAT_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-04');
  }
  // The Spanish and Portuguese tomorrow, love, career and 2027 horoscopes were released (ZOD-448, 2026-12-13): the
  // weekly and monthly pages' period links now go to the translated pages, without the English-only cue, and the
  // house lines they share with the new pages no longer echo their own house theme.
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_PERIOD_REPEAT_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-13');
  }
  // The French and Italian tomorrow, love, career and 2027 horoscopes were released (ZOD-492, 2026-12-13): the weekly
  // and monthly pages' period links now go to the translated pages, without the English-only cue.
  const LOCALIZED_PERIOD_LINK_PAGES = new Set(['fr', 'it'].flatMap((locale) => SIGNS.flatMap((sign) => [
    `/${locale}/horoscopes/${sign.slug}/weekly/`, `/${locale}/horoscopes/${sign.slug}/monthly/`,
  ])));
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_PERIOD_LINK_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-13');
  }
  // The Spanish, French, Italian and Portuguese homes link to the full Moon calendar, and the calendar's 24 December
  // 2026 row opens the page in the reader's own language (2026-12-27, the daily edition it was built with).
  const LOCALIZED_MOON_CALENDAR_LINK_PAGES = new Set(['/es', '/fr', '/it', '/pt'].flatMap((prefix) => [
    `${prefix}/`, `${prefix}/full-moon-calendar/`,
  ]));
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_MOON_CALENDAR_LINK_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-27');
  }
  // ZOD-493: January Moon pages, their discovery links and updated December readings.
  const LOCALIZED_MOON_RELEASE_PAGES = new Set([
    ...LOCALIZED_JANUARY_MOON_PAGES,
    ...['es', 'pt', 'fr', 'it'].flatMap((locale) => [
      `/${locale}/full-moon/2026-12-24/`, `/${locale}/full-moon-calendar/`, `/${locale}/moon-phase/`,
    ]),
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_MOON_RELEASE_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, LOCALIZED_MOON_RELEASE_LASTMOD);
  }
  // The Sun's year plate on the sign guides (src/components/guide/SunYearPlate.astro), in English, Spanish, French,
  // Italian and Portuguese (the Russian guides are not listed), on the day of the daily edition it was built with.
  // Dated here, after making localized copies, so the guides' own dates (and the English guides' dateModified) stay.
  const SUN_YEAR_PLATE_PAGES = new Set(['', '/es', '/fr', '/it', '/pt'].flatMap((prefix) => (
    SIGNS.map((sign) => `${prefix}/${sign.slug}/`)
  )));
  for (const url of [...urls, ...localizedUrls]) {
    if (SUN_YEAR_PLATE_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-26');
  }
  // The English sign guides' quiet line to the season's Race standings (ZOD-427), shown only while the Games are on,
  // as the Race itself is. Dated here, like the plate above, so the guides' own dates and dateModified stay.
  if (gamesEnabled) {
    const RACE_LINE_PAGES = new Set(SIGNS.map((sign) => `/${sign.slug}/`));
    for (const url of urls) {
      if (RACE_LINE_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-04');
    }
  }
  // The natal planet-pair release links each geometry guide to the same
  // angle on the three pair pages.
  if (natalAspectsPublished) {
    for (const type of ['conjunction', 'sextile', 'square', 'trine', 'opposition']) {
      const url = urls.find(({ loc }) => loc === `/learn/aspects/${type}/`);
      if (url) url.lastmod = laterDate(url.lastmod, natalAspectsPublication.updated);
    }
  }
  // Phones get the earlier hero framing back on the English and translated
  // homes (the Russian home keeps its own poster).
  for (const loc of ['/', '/es/', '/fr/', '/it/', '/pt/']) {
    const url = [...urls, ...localizedUrls].find((u) => u.loc === loc);
    if (url) url.lastmod = laterDate(url.lastmod, '2026-10-24');
  }
  // The coverage lines now read "through 2030", as the eclipse, full moon and
  // retrograde tables run: the translated homes and tools hubs, and the
  // Mercury placement pages' retrograde card.
  const COVERAGE_2030 = [
    '/es/', '/fr/', '/it/', '/pt/',
    ...['es', 'fr', 'it', 'pt', 'ru'].map((locale) => `/${locale}/tools/`),
    ...SIGNS.map((sign) => `/learn/placements/mercury-in-${sign.slug}/`),
  ];
  for (const loc of COVERAGE_2030) {
    const url = [...urls, ...localizedUrls].find((u) => u.loc === loc);
    if (url) url.lastmod = laterDate(url.lastmod, '2026-11-07');
  }
  // The methodology page says how event times are checked against NASA, and
  // the events hub links to it.
  for (const url of urls) {
    if (url.loc === '/methodology/' || url.loc === '/events/') {
      url.lastmod = laterDate(url.lastmod, '2026-11-08');
    }
  }
  // The event pages of 2028 to 2030 were published on 2026-11-08 (their own
  // dates come from events-publication-2028-2030.json), and the eclipse and
  // full moon calendars, in English and translated, now link them.
  const EVENTS_2030 = ['', '/es', '/fr', '/it', '/pt'].flatMap((prefix) => [
    `${prefix}/eclipses/`, `${prefix}/full-moon-calendar/`,
  ]);
  for (const loc of EVENTS_2030) {
    const url = [...urls, ...localizedUrls].find((u) => u.loc === loc);
    if (url) url.lastmod = laterDate(url.lastmod, '2026-11-08');
  }
  // The tools hub's card for Astrocartography, the rising sign page's question on moving, and the solar return page's line linking to the map (2026-11-09).
  // Only while PUBLIC_ASTROCARTOGRAPHY_ENABLED is on: off, those pages keep their own dates.
  for (const url of launchFlagOn('PUBLIC_ASTROCARTOGRAPHY_ENABLED') ? urls : []) {
    if (url.loc === '/tools/' || url.loc === '/rising-sign/' || url.loc === '/solar-return/') {
      url.lastmod = laterDate(url.lastmod, '2026-11-09');
    }
  }
  // The tools hub's card for Vedic signs and the big three and Moon sign pages' lines linking to it (2026-11-09), and
  // the engine page's lines saying the site reads the sidereal entry point (re-dated 2026-11-19 when ZOD-63's engine
  // page rewrite was merged in). Only while PUBLIC_VEDIC_SIGNS_ENABLED is on: off, those pages read as on main and
  // keep their own dates.
  for (const url of launchFlagOn('PUBLIC_VEDIC_SIGNS_ENABLED') ? urls : []) {
    if (url.loc === '/tools/' || url.loc === '/big-three/' || url.loc === '/moon-sign/') {
      url.lastmod = laterDate(url.lastmod, '2026-11-09');
    }
    if (url.loc === '/developers/engine/') url.lastmod = laterDate(url.lastmod, '2026-11-19');
  }
  // The tools hub's card for Your day, and the transits page's line linking to it (2026-11-09).
  // Only while PUBLIC_YOUR_DAY_ENABLED is on: off, those pages keep their own dates.
  for (const url of launchFlagOn('PUBLIC_YOUR_DAY_ENABLED') ? urls : []) {
    if (url.loc === '/tools/' || url.loc === '/transits/') {
      url.lastmod = laterDate(url.lastmod, '2026-11-09');
    }
  }
  // The share cards (2026-11-10): each pair page offers its pair's card, and
  // the big three pages offer one card per sign, in English and translated
  // (the Russian pages carry no cards yet).
  const SHARE_CARD_PAGES = new Set(['', '/es', '/pt', '/fr', '/it'].flatMap((prefix) => [
    `${prefix}/big-three/`,
    ...pairs.map((pair) => `${prefix}/compatibility/${pair.id}/`),
  ]));
  for (const url of [...urls, ...localizedUrls]) {
    if (SHARE_CARD_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-10');
  }
  // The angle plate and the newer orbit illustration appear on the same pages:
  // every pair page in English and translation, except Russian which is unlisted.
  const PAIR_ILLUSTRATION_PAGES = new Set(['', '/es', '/pt', '/fr', '/it'].flatMap((prefix) => (
    pairs.map((pair) => `${prefix}/compatibility/${pair.id}/`)
  )));
  for (const url of [...urls, ...localizedUrls]) {
    if (PAIR_ILLUSTRATION_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-14');
  }
  // The element marks drawn in code (src/components/ElementMark.astro) in place of the element medallions under the
  // element pair: every pair page, in English and translated (the Russian pairs are not listed), on the day of the
  // daily edition it was built with (2026-11-30).
  const PAIR_ELEMENT_MARK_PAGES = new Set(['', '/es', '/pt', '/fr', '/it'].flatMap((prefix) => (
    pairs.map((pair) => `${prefix}/compatibility/${pair.id}/`)
  )));
  for (const url of [...urls, ...localizedUrls]) {
    if (PAIR_ELEMENT_MARK_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-30');
  }
  // The two plates' wording fixes (2026-11-27): the Sun's year plate in French, Italian and Portuguese (the Russian
  // guides are not listed), and on the pair plate the Italian same-sign heading and signs-one-apart lede and the
  // Portuguese one-twelfth of the wheel (signs one apart).
  const PLATE_WORDING_PAGES = new Set([
    ...['/fr', '/it', '/pt'].flatMap((prefix) => SIGNS.map((sign) => `${prefix}/${sign.slug}/`)),
    ...pairs.flatMap((pair) => {
      const [a, b] = pair.data.signs;
      const { steps } = pairAngle(a, b);
      return [
        ...(steps <= 1 ? [`/it/compatibility/${pair.id}/`] : []),
        ...(steps === 1 ? [`/pt/compatibility/${pair.id}/`] : []),
      ];
    }),
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (PLATE_WORDING_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-27');
  }
  // Live translation fixes on localized pair, rising-sign and planet guides (2026-11-29).
  const LOCALIZED_COPY_FIX_PAGES = new Set([
    '/es/learn/planets/mercury/',
    '/es/rising-sign/aquarius/',
    '/es/compatibility/gemini-leo/',
    '/es/compatibility/leo-libra/',
    '/es/compatibility/leo-pisces/',
    '/es/compatibility/libra-aquarius/',
    '/es/compatibility/taurus-gemini/',
    '/es/compatibility/taurus-taurus/',
    '/fr/compatibility/gemini-leo/',
    '/it/compatibility/gemini-leo/',
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (LOCALIZED_COPY_FIX_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-11-29');
  }
  // A translated placement page's hub and related-placement links go to the English page, tagged as English, where
  // the placement has no translation yet, in place of the "not translated yet" page (ZOD-494, the 2026-12-13 edition
  // this change was built with). The Spanish Sun and Moon placements published with it are new pages; Moon in
  // Scorpio was already live, and its birth-time answer now hedges as its English twin does.
  for (const url of localizedUrls) {
    if (url.loc === '/es/learn/placements/moon-in-scorpio/') url.lastmod = laterDate(url.lastmod, '2026-12-13');
  }
  // The Spanish Mercury and Mars placements (ZOD-500, the 2026-12-14 edition this change was built with) are new
  // pages and take their English twins' dates, which the twins can gain after the localized copies are made (the
  // Mercury twins' retrograde card reads "through 2030" from 2026-11-07, as the Spanish card does). On the Spanish
  // Sun and Moon placements already live, the Mercury and Mars chips under "Más en {signo}" now reach those Spanish
  // pages in place of the English ones.
  const placementTwinDates = new Map(urls.map((url) => [url.loc, url.lastmod]));
  for (const url of localizedUrls) {
    const twinDate = placementTwinDates.get(/^\/es(\/learn\/placements\/(?:mercury|mars)-in-[a-z]+\/)$/u.exec(url.loc)?.[1] ?? '');
    if (url.lastmod && twinDate) url.lastmod = laterDate(url.lastmod, twinDate);
    if (/^\/es\/learn\/placements\/(?:sun|moon)-in-[a-z]+\/$/u.test(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-14');
  }
  // The baby and coming-of-age pages were hidden (src/data/hidden-child-pages.mjs): the occasions page no longer
  // offers those occasions or links the baby pages, the tools hub drops the baby zodiac card, and the Almanac no
  // longer lists the article on a child's chart.
  for (const url of urls) {
    if (url.loc === '/occasions/' || url.loc === '/tools/' || url.loc === '/almanac/') {
      url.lastmod = laterDate(url.lastmod, '2026-11-12');
    }
  }
  // Occasions FAQ copy updated for the link privacy rule (no names, place names or birthday links) (2026-11-29).
  for (const url of urls) {
    if (url.loc === '/occasions/') url.lastmod = laterDate(url.lastmod, '2026-11-29');
  }
  // The Almanac lists its first "Your sky this week" article.
  for (const url of urls) {
    if (url.loc === '/almanac/') url.lastmod = laterDate(url.lastmod, '2026-11-18');
  }
  // Every sitemap page within three clicks of home (ZOD-221): the tools hub
  // links the sign seasons and the Almanac, and the translated homes link
  // their language's sign seasons. Last, so these win.
  for (const loc of ['/tools/', '/es/', '/fr/', '/it/', '/pt/']) {
    const url = [...urls, ...localizedUrls].find((u) => u.loc === loc);
    if (url) url.lastmod = laterDate(url.lastmod, '2026-11-13');
  }
  // The correction log names the withdrawn B. F. Skinner profile without
  // linking it, since that address redirects back to the log (ZOD-221).
  for (const url of urls) {
    if (url.loc === '/corrections/') url.lastmod = laterDate(url.lastmod, '2026-11-13');
  }
  // The methodology page gives the Moon's and the Sun's event times to the
  // precision the pages print, with the range of each figure.
  for (const url of urls) {
    if (url.loc === '/methodology/') url.lastmod = laterDate(url.lastmod, '2026-11-13');
  }
  // The methodology page says the 2027 full moon and eclipse pages print the
  // instant solved on NASA JPL Horizons (ZOD-211).
  for (const url of urls) {
    if (url.loc === '/methodology/') url.lastmod = laterDate(url.lastmod, '2026-11-14');
  }
  // The English privacy page describes which essay link clicks the site counts.
  for (const url of urls) {
    if (url.loc === '/privacy/') url.lastmod = laterDate(url.lastmod, '2026-11-23');
  }
  // Aura's "Lookup details" link on the Cabinet of Twelve page now points at
  // /disclosure/#address-lookup (owner-approved 21 November 2026).
  for (const url of urls) {
    if (url.loc === '/registry/collection/') url.lastmod = laterDate(url.lastmod, '2026-11-20');
  }
  // Spaces restored where a line break in the template met a link or an expression (2026-12-01,
  // scripts/astro-inline-spacing.mjs): the translated eclipse, full moon and Mercury retrograde pages' status lines,
  // and the MCP page's release status and pin lines. The placements page's count of combinations takes the same day
  // from its editorial receipt (src/lib/editorial-metadata.mjs). The translated retrograde pages' planet headings
  // gain the space before their "retrograde now" badge, and the MCP page's dashes became commas, colons, full stops
  // and parentheses, the same day.
  const INLINE_SPACING_PAGES = new Set([
    ...['/es', '/fr', '/it', '/pt'].flatMap((prefix) => (
      ['eclipses', 'full-moon-calendar', 'mercury-retrograde', 'retrogrades'].map((page) => `${prefix}/${page}/`)
    )),
    '/developers/mcp/',
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (INLINE_SPACING_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-01');
  }
  // The copy-and-paste install blocks' first comment reads "POSIX shell: macOS, Linux or WSL" in place of a dash
  // (ZOD-402, 2026-12-02): the MCP page's block, and the engine's on its page and on every guide that shows the
  // install (developer-guides.json's installation flag). After the dates above, so this day wins.
  const INSTALL_BLOCK_PAGES = new Set([
    '/developers/mcp/', '/developers/engine/',
    ...developerGuides.filter((guide) => guide.installation).map((guide) => `/developers/docs/${guide.slug}/`),
  ]);
  for (const url of urls) {
    if (INSTALL_BLOCK_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-02');
  }
  // Apply the revised painting descriptions to each sign's guide and season
  // page and its pairs, in English, Spanish, French, Italian and Portuguese (the Russian pages are not listed), and for
  // Libra the rising sign pages in every language, whose worked example is Libra rising (src/lib/rising-example.ts).
  // Dated here, after making localized copies, so each page moves forward and the guides' own dates stay. The reading
  // pages and the birthday dates take the day where their dates are made, above.
  const SIGN_PAINTING_PAGES = Object.entries(SIGN_PAINTING_LASTMOD).map(([sign, date]) => ({
    date,
    pages: new Set([
      ...['', '/es', '/fr', '/it', '/pt'].flatMap((prefix) => [
        `${prefix}/${sign}/`,
        `${prefix}/seasons/${sign}/`,
        ...pairs.filter((pair) => pair.data.signs.some((side) => side === sign)).map((pair) => `${prefix}/compatibility/${pair.id}/`),
      ]),
      ...(sign === 'libra' ? ['', '/es', '/fr', '/it', '/pt', '/ru'].map((prefix) => `${prefix}/rising-sign/`) : []),
    ]),
  }));
  for (const url of [...urls, ...localizedUrls]) {
    for (const { date, pages } of SIGN_PAINTING_PAGES) {
      if (pages.has(url.loc)) url.lastmod = laterDate(url.lastmod, date);
    }
  }
  // English compatibility pair pages embed SynastryCalculator with the new relationship choice (2026-12-10).
  const COMPAT_RELATIONSHIP_PAGES = new Set(pairs.map((pair) => `/compatibility/${pair.id}/`));
  for (const url of urls) {
    if (COMPAT_RELATIONSHIP_PAGES.has(url.loc)) url.lastmod = laterDate(url.lastmod, '2026-12-10');
  }
  // The English Me page became the home of your chart (ZOD-466): it opens in one of three states, with the chart
  // wheel once a chart is marked as yours, and storage, backup and sign-in moved to its end. Dated 2026-12-28, the
  // daily edition it was last merged with, which is later than the 2026-12-16 profile change above. The translated
  // profiles are unchanged and keep their dates.
  for (const url of urls) {
    if (url.loc === '/profile/') url.lastmod = laterDate(url.lastmod, '2026-12-28');
    if (url.loc === '/methodology/' || RETROGRADE_SIGN_ORDER_PATHS.has(url.loc)) {
      url.lastmod = laterDate(url.lastmod, RETROGRADE_SIGN_ORDER_UPDATED);
    }
  }
  const DAILY_JOURNEY_HANDOFF_ROUTES = new Set([
    '/profile/',
    '/your-day/',
    '/transits/',
    '/es/transits/',
    '/pt/transits/',
    '/fr/transits/',
    '/it/transits/',
    '/ru/transits/',
  ]);
  for (const url of [...urls, ...localizedUrls]) {
    if (DAILY_JOURNEY_HANDOFF_ROUTES.has(url.loc)) {
      url.lastmod = laterDate(url.lastmod, '2026-12-31');
    }
  }
  // The newcomer pass (2027-01-01, the daily edition it lands with): the homepage's first screen and its three ways
  // in, the English chart form's place help and credit line, Your Day in plain words, the profile's birth-details
  // button and the Transits page's year line. /today/ keeps its daily edition's date. The translated pages are
  // unchanged and keep their dates.
  const NEWCOMER_PASS_PAGES = new Set([
    '/', '/birth-chart/', '/moon-sign/', '/rising-sign/', '/your-day/', '/profile/', '/transits/',
  ]);
  for (const url of urls) {
    if (NEWCOMER_PASS_PAGES.has(url.loc) || /^\/rising-sign\/[a-z]+\/$/u.test(url.loc)) url.lastmod = laterDate(url.lastmod, '2027-01-01');
    if (url.loc === '/transits/') url.lastmod = laterDate(url.lastmod, '2027-01-02');
  }
  for (const url of [...urls, ...localizedUrls]) {
    const engineUpdated = de440UpdatedDate(url.loc);
    if (engineUpdated) url.lastmod = laterDate(url.lastmod, engineUpdated);
  }
  return [
    ...urls,
    ...localizedUrls,
  // A past moon, eclipse or event page on the hidden list leaves the sitemap (ZOD-221, decision J).
  ].filter((url) => !isHiddenChildPage(url.loc) && !isPastPageHidden(url.loc));
}

/** A urlset of the given entries, each with its hreflang alternates, lastmod and priority. */
export function renderUrlset(entries: readonly SitemapEntry[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries
  .map(
    (u) => {
      const alternates = sitemapAlternates(u.loc);
      const defaultAlternate = alternates?.[DEFAULT_LOCALE];
      const alternateLinks = alternates && defaultAlternate
        ? `${alternatePathEntries(u.loc).map(({ locale, href }) => (
            `    <xhtml:link rel="alternate" hreflang="${LOCALE_META[locale].hreflang}" href="${SITE}${href}" />`
          )).join('\n')}
    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE}${defaultAlternate}" />`
        : '';
      return `  <url>
    <loc>${SITE}${u.loc}</loc>${alternateLinks ? `\n${alternateLinks}` : ''}${u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : ''}
    <priority>${u.priority.toFixed(2)}</priority>
  </url>`;
    }
  )
  .join('\n')}
</urlset>
`;
}

export const GET: APIRoute = async () => new Response(renderUrlset(await sitemapEntries()), {
  headers: { 'Content-Type': 'application/xml; charset=utf-8' },
});
