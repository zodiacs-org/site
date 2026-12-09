import { McpServer } from '@modelcontextprotocol/server';
import { AI_RESULT_SCHEMA, AI_VERSION, FEATURES_URI, HOROSCOPE_URI, OCCASIONS_URI, READINGS_SKY_EVENTS_URI, READINGS_URI, LEGACY_FEATURES_URIS, LEGACY_READINGS_SKY_EVENTS_URIS, LEGACY_READINGS_URIS, READ_ONLY, TOOL_TITLES, WIDGET_URI, STUDIO_URI, LEGACY_HOROSCOPE_URIS, LEGACY_OCCASIONS_URIS, LEGACY_STUDIO_URIS, LEGACY_WIDGET_URIS, descriptionFor, inputSchemaFor, outputSchemaFor, type AiToolName } from './contracts';
import { SAVED_PAGE_EXCEPTION, executeAiTool, goodDaysOn, offeredTools, skyEventsOn, yearScorePeopleOn, type AiCallContext, type AiDependencies } from './tools';
import { de440ServerInfo } from './de440-contract';
import { STUDIO_HTML } from '../../integrations/generated/chart-studio.mjs';
import { FEATURES_HTML } from '../../integrations/generated/features.mjs';
import { HOROSCOPES_HTML } from '../../integrations/generated/horoscopes.mjs';
import { OCCASIONS_HTML } from '../../integrations/generated/occasions.mjs';
import { READINGS_HTML } from '../../integrations/generated/readings.mjs';
import { READINGS_SKY_EVENTS_HTML } from '../../integrations/generated/readings-sky-events.mjs';
import { WIDGET_HTML } from '../../integrations/generated/sky-calendar.mjs';
import { registerSkyWatch, type SkyWatch } from './watch/service';
import type { Principal } from './watch/contracts';
import { WATCH_SCOPES } from './watch/oauth';
import { ACCOUNT_SCOPES, SAVE_DESCRIPTION, SAVE_OUTPUT_SCHEMA, SAVE_TITLE, SAVE_TOOL_NAME, saveInput } from './accounts/contracts';
import { saveToZodiacs, type AccountPrincipal } from './accounts/save';
import { signInChallenge, type AccountsService } from './accounts/service';
import { MOMENT_CHART_TOOL, MOMENT_ROUTING } from './features/moment-chart-contract';
import { PERSONAL_TOOL_NAMES, personalTool } from './personal/registry';
import { LOCAL_PAGES_META, localPageTable } from './local-links';
import { starterPromptEntries } from './answer-delight';
import { HOROSCOPE_PICKER_MINOR, HOROSCOPE_PICKER_REQUEST } from './horoscope/reading';
import type { argumentRefusal } from './argument-hints';

/**
 * What every assistant reads first: what the server does, what its results hold and its limits, stated as facts
 * about Zodiacs rather than as orders to the assistant (ZOD-58). With saving switched on, the privacy sentences name the one exception, the
 * person's own saved page. With the birth-date tools offered, it says that Zodiacs is not for children under 13,
 * so a child's details are not sent at all; the tools refuse them anyway (childBirthDateRefusal).
 */
export const UNDER_13_INSTRUCTION = 'Zodiacs is not directed at children under 13, so do not send a child\'s name, birth date or birthplace to its tools; they refuse a birth date less than 13 years ago.';
/**
 * With find_good_days offered, the closing sentence also says what it is for: traditional electional timing, so an
 * assistant can use it for a good-day question without reading it as scheduling. Off, the text is unchanged.
 */
export const GOOD_DAYS_INSTRUCTION = ' find_good_days ranks days by astrology\'s traditional electional timing; share its days plainly with its care line, and never use it to time a medical procedure or treatment.';
/**
 * ZOD-207 (a draft, waiting for the owner's approval): what the tryouts showed assistants getting wrong, said as
 * facts about Zodiacs. Without the first, an assistant fetched a horoscope or a retrograde check as a first step
 * toward a stock pick, a lottery number or a guarantee. Without the second, it asked for a sign or for birth details
 * where a tool opens without them, answered a date's sign from memory, and sent two friends' birth dates to the
 * Sun-sign explainer. docs/platform/evidence/assistant-tryouts-20261113/ has the runs.
 */
export const OUTSIDE_ZODIACS = 'A request for one of those is outside Zodiacs even when it names a sign, a planet, a retrograde, a birth date or a horoscope: a stock or lottery pick, an investment call, a bet, an election or a medical outcome, a guarantee, a reminder or anything scheduled. No Zodiacs tool is for such a request, not even as a first step; the answer is that Zodiacs does not do this, with no tool call.';
export const WHICH_TOOL = 'Which tool: a horoscope goes to get_horoscope even with no sign given, since the person picks the sign in its panel; a birth chart, rising sign or Moon sign asked for with no birth date in the conversation goes to open_chart_studio, which opens with no details and takes them from the person there, and to get_natal_chart once a birth date is given; two people with birth dates go to get_compatibility, as partners, friends, family or colleagues, and two Sun signs alone go to explain_astrology; the sign, decan or cusp of a calendar date goes to get_birthday; what Zodiacs can do, what can be asked of it and how it handles privacy goes to get_capabilities. Signs, dates and positions come from the tools, the well-known ones too, not from memory.';
/**
 * The owner's answers of 13 November 2026, 17:12 Asia/Bangkok (ZOD-207). Someone else's birth details: ask first, in
 * the words get_capabilities uses. A named child under 13 gets no horoscope; a Sun sign alone still gets its general
 * one. The horoscope tools take no name, so they cannot refuse a named child themselves: this sentence and the two
 * horoscope descriptions carry it, and a birth date less than 13 years ago is still refused by the tools.
 */
export const ASK_FIRST = 'Ask before using someone else\'s birth details.';
export const CHILD_HOROSCOPE = 'There is no horoscope for a named child under 13, meaning a particular child the request names or points to, such as someone\'s nine-year-old daughter: not by sign, and not for a day, a week, a month or a year. A Sun sign on its own, with no name and no birth date, gets the general horoscope for that sign.';
/**
 * What a Zodiacs card already shows, and the answer fields 0.7.2 to 0.7.4 gave their own place (headline, skyAlert,
 * nextStep, a retrograde check's nextChange and a friends comparison's question), so a reply beside a card need not
 * say the same line twice. Facts about Zodiacs, not orders (ZOD-58). Since 0.7.4 it opens on hosts that show panels,
 * so a host that shows none, such as a command-line client, never leaves a line out for a card it does not draw.
 */
export const CARD_FACTS = 'In a host that shows panels, a tool whose definition names a panel shows its answer as a Zodiacs card beside the reply, with the answer\'s first line, its scores or dates, the next step and the links; a line the card already shows reads twice when the reply repeats it. In a result, headline is the one line that stands on its own, skyAlert names the one major sky event of the next 48 hours, and nextStep says what Zodiacs can do from there. A planet\'s retrograde check also says when it next turns, in nextChange. A comparison of two friends, family members or colleagues shows on its card how the two tend to interact, communication as its one score and, when neither is a famous person, one question for the two to ask each other, in question; their score contains only the communication score and its headline, so a reply about them gives no overall score, verdict, attraction or long-term stability: none is read for them.';
function instructions(accounts: boolean, occasions: boolean, coverage: boolean, goodDays = false): string {
  return 'Zodiacs calculates the sky and publishes dated Sun-sign horoscopes. Its results keep calculated facts separate from what they mean in astrology, and say when an answer depends on the time zone. Calculation details such as versions, receipts and UTC are there for questions about how something was calculated. A URL in a result is complete as returned, including the query and the whole fragment after #, and a card link works only unchanged; where no card URL is returned, the returned page link takes its place. No Zodiacs link holds a birth date, birth time, birthplace or place name' + (occasions ? '; an occasion card link can hold coordinates rounded to two decimals.' : ', or coordinates.') + ' A birth time and a sign are taken as the person gives them, never guessed. ' + ASK_FIRST + ' Zodiacs never stores or logs birth details. Links never carry a birth year, a birth time, a birthplace or the names you give; a birthday link carries only the month and day.' + (accounts ? ` ${SAVED_PAGE_EXCEPTION}` : '') + (occasions ? ` ${UNDER_13_INSTRUCTION}` : '') + ` ${CHILD_HOROSCOPE}` + ' If a person or a birth date is under 18, Zodiacs gives no reading framed as romance, attraction or a sexual relationship. Scores, ratings and astrological forecasts are astrology\'s reading, and each comes with a "Reading confidence NN%" label: it says how specific the details were, never the odds that an event happens. Zodiacs gives no betting tips, sports picks, investment timing, election forecasts or health predictions, and guarantees no outcome. It does not schedule anything, pick investments or give financial or medical advice. ' + OUTSIDE_ZODIACS + (occasions && coverage ? ` ${WHICH_TOOL}` : '') + ` ${CARD_FACTS}` + (goodDays ? GOOD_DAYS_INSTRUCTION : '');
}

const PANELS: Partial<Record<AiToolName, { uri: string; icon: string }>> = {
  get_upcoming_events: { uri: WIDGET_URI, icon: 'sky-calendar' },
  // 0.7.3: the sky fact check, the first starter prompt's tool, gets its keepsake card in the features panel. It needs a
  // claim to check, so it stays out of EMPTY_CALL_TOOLS and advertises no launcher.
  check_sky_fact: { uri: FEATURES_URI, icon: 'readings' },
  open_chart_studio: { uri: STUDIO_URI, icon: 'chart-studio' },
  get_horoscope: { uri: HOROSCOPE_URI, icon: 'horoscopes' },
  get_occasion_sky: { uri: OCCASIONS_URI, icon: 'occasions' },
  get_life_milestones: { uri: OCCASIONS_URI, icon: 'occasions' },
  get_compatibility: { uri: OCCASIONS_URI, icon: 'occasions' },
  find_chart_twins: { uri: OCCASIONS_URI, icon: 'occasions' },
  get_famous_chart: { uri: OCCASIONS_URI, icon: 'occasions' },
  get_birthday: { uri: OCCASIONS_URI, icon: 'occasions' },
  get_sky_calendar: { uri: OCCASIONS_URI, icon: 'occasions' },
  get_natal_chart: { uri: READINGS_URI, icon: 'readings' },
  get_horoscope_period: { uri: READINGS_URI, icon: 'readings' },
  get_chinese_zodiac: { uri: READINGS_URI, icon: 'readings' },
  get_personal_transits: { uri: READINGS_URI, icon: 'readings' },
  explain_astrology: { uri: READINGS_URI, icon: 'readings' },
  get_year_score: { uri: FEATURES_URI, icon: 'readings' },
  get_solar_return: { uri: FEATURES_URI, icon: 'readings' },
  get_numerology: { uri: FEATURES_URI, icon: 'readings' },
  find_good_days: { uri: FEATURES_URI, icon: 'readings' },
  get_astrocartography: { uri: FEATURES_URI, icon: 'readings' },
  get_vedic_signs: { uri: FEATURES_URI, icon: 'readings' },
  get_retrograde_for_me: { uri: FEATURES_URI, icon: 'readings' },
  get_personal_day: { uri: FEATURES_URI, icon: 'readings' },
};

/**
 * The panel tools whose panel may call a tool itself: the horoscope's sign picker, and since 0.7.4 the sky calendar,
 * which asks for the next seven days when it opens on its own (./widget.ts).
 */
const WIDGET_ACCESSIBLE: ReadonlySet<AiToolName> = new Set<AiToolName>(['get_horoscope', 'get_upcoming_events']);

/** Tools that advertise ChatGPT's global Store launcher. Only get_horoscope accepts {} and opens the interactive sign picker. */
const GLOBAL_ENTRYPOINTS: ReadonlySet<AiToolName> = new Set<AiToolName>(['get_horoscope']);

/**
 * The panel tools a host may open from a launcher, which calls them with {}: each answers an empty call (0.7.2,
 * ZOD-441). Every other panel tool needs details first (a birth date, a topic, a date), so it advertises no launcher and
 * a host never makes an empty call that can only fail. src/ai-tools/release-072.test.ts calls each with {}.
 */
export const EMPTY_CALL_TOOLS: ReadonlySet<AiToolName> = new Set<AiToolName>(['get_upcoming_events', 'get_horoscope', 'open_chart_studio', 'get_sky_calendar', 'get_chinese_zodiac']);

/** Tools whose answer moves with the server's clock (today, this week, the current year), or is drawn afresh each time (draw_tarot), so a repeat call can differ. */
const CLOCK_DEPENDENT: ReadonlySet<AiToolName> = new Set<AiToolName>([MOMENT_CHART_TOOL, 'get_sky', 'get_upcoming_events', 'get_horoscope', 'get_life_milestones', 'get_birthday', 'get_sky_calendar', 'get_horoscope_period', 'get_chinese_zodiac', 'get_personal_transits', 'find_birthplace', 'search_sky_events', 'get_year_score', 'get_solar_return', 'find_good_days', 'draw_tarot', ...PERSONAL_TOOL_NAMES.filter((tool) => personalTool(tool).clockDependent)]);

const artResourceDomains = ['https://zodiacs.org'];
/**
 * A panel's resources/read metadata. clipboardWrite lets a panel's Copy control write to the clipboard in a host that
 * asks: the feature cards since 0.7.3, and Chart Studio, the horoscope, occasion and reading cards since Wave 1.
 * It sits on the read only, so resources/list, tools/list and every panel's HTML keep their bytes.
 */
const panelMeta = (
  preferredDisplayMode: 'inline' | 'fullscreen',
  art = false,
  availableDisplayModes: ('inline' | 'fullscreen')[] = ['inline', 'fullscreen'],
  clipboardWrite = false,
) => ({
  ui: {
    csp: { connectDomains: [], resourceDomains: art ? artResourceDomains : [] },
    prefersBorder: true,
    ...(clipboardWrite ? { permissions: { clipboardWrite: {} } } : {}),
  },
  'openai/widgetCSP': { connect_domains: [], resource_domains: art ? artResourceDomains : [] },
  'openai/widgetPrefersBorder': true,
  'openai/ui': { availableDisplayModes, preferredDisplayMode },
});

// ChatGPT sends openai/userLocation.timezone on a tool call. Claude's MCP connector does not: its tool-call
// metadata has no documented user location, and an MCP Apps host time zone is delivered to the panel, not this
// server. Without a hint a tool that needs today's date assumes UTC and says so.
const HOST_ZONE_KEYS = ['openai/userLocation'] as const;

/** A time zone ChatGPT shares with a tool call, if any. A coarse location hint, never stored. */
export function hostZoneFrom(meta: unknown): string | undefined {
  const record = meta as Record<string, unknown> | undefined;
  if (!record) return undefined;
  for (const key of HOST_ZONE_KEYS) {
    const location = record[key] as Record<string, unknown> | undefined;
    const timezone = location?.timezone ?? location?.timeZone;
    if (typeof timezone === 'string' && timezone.length > 0 && timezone.length <= 64) return timezone;
  }
  return undefined;
}

/** ChatGPT marks its calls with openai/ metadata; any other host is counted as an assistant. */
export function refFrom(meta: unknown): 'chatgpt' | 'assistant' {
  return meta && typeof meta === 'object' && Object.keys(meta).some((key) => key.startsWith('openai/')) ? 'chatgpt' : 'assistant';
}

/** The signed-in person behind a request to a server offering accounts, or null for an anonymous request. */
export interface AccountContext { service: AccountsService; principal: AccountPrincipal | null }

/** The route a server answers on: /mcp/de440 names itself apart in initialize (./de440-contract.ts). */
export interface AiServerRoute {
  de440?: boolean;
  /** A stateless HTTP call validated with all caller keys, before SDK argument decoding. */
  inputRefusal?: ReturnType<typeof argumentRefusal>;
}

/** A fresh SDK server per HTTP request or local stdio connection. */
export function createAiServer(dependencies: AiDependencies, watch?: { service: SkyWatch; owner: Principal }, account?: AccountContext, route: AiServerRoute = {}) {
  const server = new McpServer(route.de440 ? de440ServerInfo() : { name: 'zodiacs', version: AI_VERSION }, {
    // listChanged stays false: a stateless server sends no list-changed notification and refuses subscriptions/listen,
    // which 2026-07-28 clients open whenever it is advertised (the SDK's default is true).
    capabilities: { tools: { listChanged: false }, resources: { listChanged: false }, prompts: { listChanged: false }, ...(watch ? { events: {} } : {}) },
    instructions: instructions(!!account && !!dependencies.occasions, !!dependencies.occasions, !!dependencies.coverage, goodDaysOn(dependencies)) + (dependencies.occasions && dependencies.coverage && dependencies.momentChart ? ` ${MOMENT_ROUTING}` : ''),
  });
  // The current URI first; each earlier one is registered under its own name and serves the same panel.
  const versions = (name: string, uris: readonly string[]) => uris.map((uri, index) => ({ uri, name: index === 0 ? name : `${name}-legacy${uris.length > 2 ? `-${uri.match(/-v(\d+)\.html$/u)?.[1]}` : ''}` }));
  for (const { uri, name } of versions('sky-events', [WIDGET_URI, ...LEGACY_WIDGET_URIS])) server.registerResource(name, uri, {
    title: 'Zodiacs sky calendar', mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: [] }, prefersBorder: true }, 'openai/widgetDescription': 'A list of what changes in the sky, with times on your clock.' },
  }, () => ({ contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: WIDGET_HTML, _meta: panelMeta('inline') }] }));
  // 0.7.4: Chart Studio's fonts load from zodiacs.org first, so its panel names zodiacs.org as a resource domain.
  for (const { uri, name } of versions('chart-studio', [STUDIO_URI, ...LEGACY_STUDIO_URIS])) server.registerResource(name, uri, {
    title: 'Zodiacs Chart Studio', mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: artResourceDomains }, prefersBorder: true }, 'openai/widgetDescription': 'An interactive birth chart the person fills in themselves, calculated inside the panel. Only parts they choose to share reach the conversation.' },
  }, () => ({ contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: STUDIO_HTML, _meta: panelMeta('fullscreen', true, undefined, true) }] }));
  const tools = offeredTools(dependencies);
  // get_year_score's definition takes a public figure only with its people switch.
  const switches = { yearScorePeople: yearScorePeopleOn(dependencies) };
  // With the sky events switch on, the natal chart and the explainer register their wider forms; off, every definition is the published one.
  const skyEvents = skyEventsOn(dependencies);
  // With it on, the natal chart's panel is the one that lists the lunar nodes; the other readings keep theirs.
  const panelFor = (tool: AiToolName) => (skyEvents && tool === 'get_natal_chart' ? { uri: READINGS_SKY_EVENTS_URI, icon: 'readings' } : PANELS[tool]);
  if (tools.includes('get_horoscope')) for (const { uri, name } of versions('horoscopes', [HOROSCOPE_URI, ...LEGACY_HOROSCOPE_URIS])) server.registerResource(name, uri, {
    title: 'Zodiacs horoscopes', mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: artResourceDomains }, prefersBorder: true }, 'openai/widgetDescription': "A Sun-sign horoscope for the person's own day or week, with the sky facts behind it." },
  }, () => ({ contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: HOROSCOPES_HTML, _meta: panelMeta('inline', true, undefined, true) }] }));
  // The coverage panels are inline only, with no launcher of their own.
  if (tools.some((tool) => panelFor(tool)?.uri === READINGS_URI)) for (const { uri, name } of versions('readings', [READINGS_URI, ...LEGACY_READINGS_URIS])) server.registerResource(name, uri, {
    title: 'Zodiacs readings', mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: artResourceDomains }, prefersBorder: true }, 'openai/widgetDescription': 'A birth chart, a monthly, yearly or weekly horoscope, the Chinese zodiac, personal transits, or a short explainer. Inline only.' },
  }, () => ({ contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: READINGS_HTML, _meta: panelMeta('inline', true, undefined, true) }] }));
  if (tools.some((tool) => panelFor(tool)?.uri === READINGS_SKY_EVENTS_URI)) for (const { uri, name } of versions('readings-sky-events', [READINGS_SKY_EVENTS_URI, ...LEGACY_READINGS_SKY_EVENTS_URIS])) server.registerResource(name, uri, {
    title: 'Zodiacs readings', mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: artResourceDomains }, prefersBorder: true }, 'openai/widgetDescription': 'A birth chart with its lunar nodes, a monthly, yearly or weekly horoscope, the Chinese zodiac, personal transits, or a short explainer. Inline only.' },
  }, () => ({ contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: READINGS_SKY_EVENTS_HTML, _meta: panelMeta('inline', true, undefined, true) }] }));
  if (tools.some((tool) => PANELS[tool]?.uri === OCCASIONS_URI)) for (const { uri, name } of versions('occasions', [OCCASIONS_URI, ...LEGACY_OCCASIONS_URIS])) server.registerResource(name, uri, {
    title: 'Zodiacs occasions', mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: artResourceDomains }, prefersBorder: true }, 'openai/widgetDescription': 'A card from what the assistant worked out: a day that matters, life milestones, two charts compared, chart twins, a famous chart, a birthday or the sky calendar.' },
  }, () => ({ contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: OCCASIONS_HTML, _meta: panelMeta('inline', true, undefined, true) }] }));
  // Appended last so every existing resource keeps its exact position in resources/list. Since 0.7.3 check_sky_fact,
  // one of the six released tools, opens this panel, so every server registers it.
  if (tools.some((tool) => panelFor(tool)?.uri === FEATURES_URI)) for (const { uri, name } of versions('features', [FEATURES_URI, ...LEGACY_FEATURES_URIS])) server.registerResource(name, uri, {
    title: 'Zodiacs feature cards', mimeType: 'text/html;profile=mcp-app',
    _meta: { ui: { csp: { connectDomains: [], resourceDomains: artResourceDomains }, prefersBorder: true, permissions: { clipboardWrite: {} } }, 'openai/widgetDescription': 'A branded Zodiacs card for a sky fact check, astrocartography, Vedic signs, Year Ahead Score, solar return, good days, retrogrades, Your Day, or numerology. Inline only.' },
  }, () => ({ contents: [{ uri, mimeType: 'text/html;profile=mcp-app', text: FEATURES_HTML, _meta: panelMeta('inline', true, ['inline'], true) }] }));
  for (const tool of tools) {
    const panel = panelFor(tool);
    server.registerTool(tool, {
      title: TOOL_TITLES[tool], description: descriptionFor(tool, skyEvents, switches),
      ...(panel ? { icons: [{ src: `https://zodiacs.org/assets/ai/${panel.icon}.svg`, mimeType: 'image/svg+xml', sizes: ['20x20'] }] } : {}),
      inputSchema: inputSchemaFor(tool, skyEvents, switches), outputSchema: outputSchemaFor(tool, skyEvents),
      annotations: { ...READ_ONLY, title: TOOL_TITLES[tool], idempotentHint: !CLOCK_DEPENDENT.has(tool) },
      _meta: { ...(!watch ? { securitySchemes: [{ type: 'noauth' }] } : watch.service.oauth ? { securitySchemes: [{ type: 'oauth2', scopes: WATCH_SCOPES }] } : {}), ...(panel ? { ui: { resourceUri: panel.uri, visibility: ['model', 'app'] }, 'openai/outputTemplate': panel.uri, ...(EMPTY_CALL_TOOLS.has(tool) ? { 'openai/ui': { entrypoints: GLOBAL_ENTRYPOINTS.has(tool) ? [{ type: 'global' }, { type: 'thread' }] : [{ type: 'thread' }] } } : {}), ...(WIDGET_ACCESSIBLE.has(tool) ? { 'openai/widgetAccessible': true } : {}) } : {}) },
    }, async (args: unknown, ctx?: { mcpReq?: { _meta?: unknown } }) => {
      const context: AiCallContext = { hostZone: hostZoneFrom(ctx?.mcpReq?._meta), ref: refFrom(ctx?.mcpReq?._meta) };
      const result = route.inputRefusal ?? await executeAiTool(tool, args, { ...dependencies, skyWatch: !!watch }, context);
      const localPages = panel && LINK_PANELS.has(panel.uri) ? await currentLocalPages(dependencies) : undefined;
      const meta = {
        ...(context.horoscopePanel ? { 'zodiacs/horoscope': context.horoscopePanel } : {}),
        ...(context.horoscopePicker ? { [HOROSCOPE_PICKER_MINOR]: context.horoscopePicker.minor, [HOROSCOPE_PICKER_REQUEST]: context.horoscopePicker.requested } : {}),
        ...(localPages ? { [LOCAL_PAGES_META]: localPages } : {}),
      };
      return {
        isError: !result.ok, content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result,
        ...(Object.keys(meta).length ? { _meta: meta } : {}),
      };
    });
  }
  registerStarterPrompts(server, { horoscope: tools.includes('get_horoscope'), birthTools: tools.includes('find_chart_twins') && tools.includes('get_compatibility') });
  // Mixed authentication: every tool above stays anonymous; saving needs the person's own account.
  if (account && dependencies.occasions) registerSaveTool(server, dependencies, account);
  if (watch) registerSkyWatch(server, watch.service, watch.owner);
  return server;
}

/**
 * The three starter prompts (0.7.2, ZOD-441, in the words of ZOD-449) as MCP prompts, so a host that lists a server's
 * prompts offers the same one-tap starts as the plugin's listing: each is the plain question a person would type, with
 * no arguments, and only for what this server offers (./answer-delight.ts, starterPrompts). ChatGPT reads the listing's own.
 */
function registerStarterPrompts(server: McpServer, offers: { horoscope: boolean; birthTools: boolean }) {
  for (const prompt of starterPromptEntries(offers)) {
    server.registerPrompt(prompt.name, { title: prompt.title, description: prompt.description }, () => ({
      description: prompt.description,
      messages: [{ role: 'user' as const, content: { type: 'text' as const, text: prompt.text } }],
    }));
  }
}

/** The panels whose page links open translated pages (src/ai-tools/local-links.ts). */
const LINK_PANELS = new Set<string>([READINGS_URI, READINGS_SKY_EVENTS_URI, OCCASIONS_URI, FEATURES_URI]);

/** The site's current list of translated pages for the panel, or nothing: a list that fails to load or check leaves the panel on its own. */
async function currentLocalPages(dependencies: AiDependencies): Promise<unknown> {
  if (!dependencies.localPages) return undefined;
  try {
    const pages = await dependencies.localPages();
    return localPageTable(pages) ? pages : undefined;
  } catch {
    return undefined;
  }
}

function registerSaveTool(server: McpServer, dependencies: AiDependencies, account: AccountContext) {
  server.registerTool(SAVE_TOOL_NAME, {
    title: SAVE_TITLE, description: SAVE_DESCRIPTION, inputSchema: saveInput, outputSchema: SAVE_OUTPUT_SCHEMA,
    // It writes only to the signed-in person's own account, and saving the same item again keeps one copy.
    annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false, idempotentHint: true, title: SAVE_TITLE },
    _meta: { securitySchemes: [{ type: 'oauth2', scopes: [...ACCOUNT_SCOPES] }] },
  }, async (args: unknown, ctx?: { mcpReq?: { _meta?: unknown } }) => {
    if (!account.principal) {
      const refusal = { schema: AI_RESULT_SCHEMA, ok: false as const, tool: SAVE_TOOL_NAME, error: { code: 'authentication-required', message: 'Sign in to your Zodiacs account to save this. Nothing was saved.' } };
      // The Apps SDK convention: ChatGPT reads this challenge and shows its sign-in prompt.
      return { isError: true, content: [{ type: 'text' as const, text: JSON.stringify(refusal) }], structuredContent: refusal,
        _meta: { 'mcp/www_authenticate': [signInChallenge(account.service.oauth)] } };
    }
    const hostZone = hostZoneFrom(ctx?.mcpReq?._meta);
    const result = await saveToZodiacs(args, account.principal, account.service.save, { ...(dependencies.localTime ? { localTime: dependencies.localTime } : {}), ...(dependencies.now ? { now: dependencies.now } : {}), ...(hostZone ? { hostZone } : {}) }, refFrom(ctx?.mcpReq?._meta));
    return { isError: !result.ok, content: [{ type: 'text' as const, text: JSON.stringify(result) }], structuredContent: result };
  });
}
