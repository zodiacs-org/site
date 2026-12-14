import { readFileSync } from 'node:fs';

/**
 * The thirteen tool definitions the directories reviewed, as the live server published them on 1 November 2026
 * (docs/platform/zodiacs-ai/evidence/0.6.0/), and as this release must answer them. For the release tests only.
 *
 * 0.6.5 takes a baby's arrival and a coming of age out of get_occasion_sky, after OpenAI's review found that the
 * baby occasion, with names, a place and coordinates, could collect identifying or locating details about a child
 * under 13. That changes four places, all in get_occasion_sky: its description, its occasion field's description
 * and the occasion enum in its input and output schemas. Every other byte of the thirteen stays as published.
 *
 * ZOD-58 (approved by the owner on 11 and 13 November 2026) rewrites all thirteen descriptions, after a review of the
 * connector against the directory's guidance found sentences that told the assistant how to behave: an offer of a
 * daily horoscope by schedule, "share plainly", "lead with", "pass the time zone" and "give them the returned
 * shareUrl exactly". Each of the thirteen now says only what the tool does, what it fits and its limits, in the
 * wording of the ZOD-108 draft (docs/platform/evidence/letters-and-copy-20261112/05-tool-descriptions.md), with the
 * under-18 love sentence that ZOD-58's love reading fix makes true. Only the description field changes
 * (PLAIN_DESCRIPTIONS below holds the whole of each, as pinned text); every name, title, schema, annotation and
 * _meta stays as published, except get_horoscope's panel address below.
 *
 * ZOD-58 also moves get_horoscope's panel from horoscopes-v6 to horoscopes-v7, so a panel opened for a birth date under
 * 18 stays softened when another sign is picked in it. That changes the two places in its _meta that name the panel.
 *
 * ZOD-207: four of those descriptions, get_horoscope, check_sky_fact, get_upcoming_events and open_chart_studio, also
 * say what is not a request for the tool (a stock or lottery pick, an investment call, a bet, an election or health forecast, a
 * guarantee, a reminder), that a chart asked for with no birth date belongs to Chart Studio, and that a named child
 * under 13 gets no horoscope while a Sun sign alone gets its general one. A host may withhold the server
 * instructions, and the tryouts showed declining and Chart Studio routing resting on them
 * (docs/platform/evidence/assistant-tryouts-20261113/). This change to the published definitions was approved by
 * Dias on 13 November 2026, 17:12 Asia/Bangkok; ZOD_207_SENTENCES below holds what it added, and
 * src/ai-tools/tryouts-routing.test.ts checks that nothing else in the thirteen moved. Again only the description
 * field changes.
 *
 * ZOD-64: PR 1068 (merged 16 November 2026) gives event times to the minute, so get_upcoming_events now shows Neptune
 * entering Aries on 26 January 2026 at 2026-01-26T14:32:00Z, while its description still quoted 14:31:41.
 * ZOD_64_SENTENCES below changes the quoted time to 14:32 UTC and nothing else in the sentence (the Horizons time of
 * 17:35 stays). This change to the published definitions was approved by Dias on 2026-11-17, and it is the
 * description of get_upcoming_events only: no other tool, field, schema, annotation or _meta moves.
 * check_sky_fact's description keeps 14:31:41, because check_sky_fact still gives the solved instant,
 * 2026-01-26T14:31:41.084Z. withoutZod64 takes the change back out, for comparing with lists saved before ZOD-64.
 *
 * Continuous UTC: engine 2.0.0 reads an instant after 2 October 2027 as continuous UTC, so a chart then reports its
 * clock as basis continuous-utc with a UT1 − UTC of source model. The published time schema allowed only iers and
 * delta-t, and observed, predicted and fallback, so a client that checks results against the schema refused get_sky
 * and check_sky_fact after that date. asContinuousUtc below gives those two tools the compute API's time schema, with
 * the new values and its wording, in their output schemas only, three places in all. This change to the published
 * definitions was approved by Dias on 2026-11-23; no other tool, field, input schema, description, annotation or
 * _meta moves, and the directory's frozen server (api/_ai/published/) is not touched.
 */
export const LIVE_TOOLS = JSON.parse(readFileSync(new URL('../../docs/platform/zodiacs-ai/evidence/0.6.0/tools-list.live-2026-11-01.json', import.meta.url), 'utf8')).result.tools as Record<string, unknown>[];

const DROPPED_OCCASIONS = ['baby', 'coming-of-age'];
const PUBLISHED_OCCASIONS = ['wedding', 'anniversary', 'met', 'birthday', 'baby', 'pet', 'home', 'job', 'graduation', 'retirement', 'coming-of-age', 'gathering'];
const TEXT_065: [string, string][] = [
  ['a wedding, anniversary, birthday, the day a baby arrived, a new home or another occasion', 'a wedding, anniversary, birthday, a new home or another occasion'],
  ['What the day is: wedding, anniversary, met (the day they met), birthday, baby (the day a baby arrived), pet, home, job, graduation, retirement, coming-of-age or gathering.',
    'What the day is: wedding, anniversary, met (the day they met), birthday, pet, home, job, graduation, retirement or gathering.'],
];

/** A published entry as 0.6.5 answers it, and the paths that changed. */
export function as065(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const changed: string[] = [];
  const walk = (value: unknown, path: string): unknown => {
    if (Array.isArray(value)) {
      if (JSON.stringify(value) === JSON.stringify(PUBLISHED_OCCASIONS)) {
        changed.push(path);
        return value.filter((kind) => !DROPPED_OCCASIONS.includes(kind));
      }
      return value.map((item, index) => walk(item, `${path}[${index}]`));
    }
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item, `${path}.${key}`)]));
    if (typeof value === 'string') {
      const next = TEXT_065.reduce((text, [before, after]) => text.replace(before, after), value);
      if (next !== value) changed.push(path);
      return next;
    }
    return value;
  };
  return { tool: walk(tool, String(tool.name)) as Record<string, unknown>, changed };
}

/** ZOD-58: the thirteen published descriptions as plain descriptions, whole; four carry the ZOD-207 sentences the owner approved on 13 November 2026. ZOD-64 changes one of them after (ZOD_64_SENTENCES). */
export const PLAIN_DESCRIPTIONS: Record<string, string> = {
  get_capabilities: "Returns a list of what Zodiacs can do, its limits and how it handles privacy. It takes no input and needs no sign-in or birth details. It fits a question about what Zodiacs can do, or about its limits. It describes the service and calculates nothing. Zodiacs does not schedule anything, pick stocks or investments, make health predictions or guarantee outcomes.",
  get_sky: "Returns where the Sun, the Moon and the planets are now or at a given moment, with the Moon's phase. It fits a question about the sky at one moment, with no person's chart involved. It is astronomy only and makes no personal prediction. Moments run from 1800 to 2199. It takes an optional time zone; without one its times are in UTC. It gives positions for a moment, with no houses or rising sign.",
  get_upcoming_events: "Lists changes in the sky over a window of up to 92 days: planets changing sign, planets turning retrograde or direct, and new and full Moons. With no input it covers the next seven days. It fits a question about what is coming up in the sky over the next days or weeks. It does not list eclipses or every aspect. It lists dates and makes no prediction. A request to set a reminder or an alert, or to schedule anything, is not a request for this tool, not even to look the date up first: Zodiacs sets no reminders and schedules nothing. Nor is a stock or lottery pick, an investment call, a bet, an election or health forecast, or a guarantee. The window is at most 92 days, within 1800 to 2199. Without a time zone its times are in UTC. Its times for a slow planet's sign change come from the engine and can differ from NASA JPL Horizons by hours: for Neptune entering Aries on 26 January 2026 it gives 14:31:41 UTC, where Horizons gives 17:35 UTC.",
  check_sky_fact: "Checks one claim about the sky and answers yes, no, or that it depends on the time zone when the answer changes during that day. It checks four kinds of claim: a body's sign, whether a planet is retrograde, a sign change on a date, and a Moon phase on a date. It fits a question such as 'Is Mercury retrograde today?' or 'Did the Sun enter Libra on 23 September?'. It is astronomy only and cannot check a prediction. Whether a retrograde, a sign or a Moon phase makes a good time to buy, sell, bet or invest is not a claim about the sky. A request for a stock or lottery pick, an investment call, a bet, an election or health forecast, or a guarantee is not a request for this tool, not even as a first step: Zodiacs does not do this, and no sky fact is checked for it. Dates run from 1800 to 2199. Its times for a slow planet's sign change carry the same limit as get_upcoming_events: it gives 14:31:41 UTC for Neptune entering Aries on 26 January 2026, where NASA JPL Horizons gives 17:35 UTC. API documentation: https://zodiacs.org/developers/compute/.",
  get_horoscope: "Returns the Sun-sign horoscope Zodiacs publishes for a date: general, love or career for a day, or general for the week. With a birth date it adds a personal forecast for the week from that person's own chart, in dated lines. Each reading is dated and carries a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. shareUrl is the link for sharing the reading. It fits a request for a daily or weekly horoscope or a reflective reading for a sign. A horoscope asked for with no sign named still belongs here: it opens with the sign left for the person to choose. Daily readings exist for the day before, the day of and the day after the current edition. Limits: no betting tips, sports picks, stock picks, investment timing, financial forecasts, election forecasts, health predictions or guaranteed outcomes, including when such a request mentions a horoscope. A request for one of those is not a request for this tool, not even as a first step: Zodiacs does not do this, and no horoscope is fetched for it. For a birth date under 18 there is no love or romance reading: the general reading stands in, with a note that says so. With no birth date it has no way to know the reader's age. It refuses a birth date less than 13 years ago. There is no horoscope for a named child under 13, meaning a particular child the request names or points to, such as someone's nine-year-old daughter, whatever the sign and with or without a birth date. A Sun sign on its own, with no name and no birth date, gets the general horoscope for that sign. Birth details are used for this answer only: never stored, logged or put in a link. Zodiacs sends no notifications and schedules nothing, so a reminder or a horoscope on a schedule is not a request for this tool either. Its results include a link to the sign-up page for the daily email.",
  open_chart_studio: "Opens Chart Studio, an interactive birth chart that the person fills in themselves with a birth date, a place and, if known, a time. The chart is calculated inside the panel. It takes no input, so it opens before any birth detail is given. It fits a request for a birth chart, a rising sign or a Moon sign when no birth date is in the conversation, and someone who wants to explore their own chart: the person enters the details in the panel, so nothing has to be asked for beforehand. The assistant sees only the parts of the chart the person chooses to share.",
  get_occasion_sky: "Describes the sky on a day that matters to someone: the Sun and Moon signs, the Moon's phase and any retrograde planets, with a card title and short lines. With a place it adds sunset, golden hour, dusk, the Moon and the planets visible that evening. It rates the date from 0 to 100 with a verdict, the astrological reasons (Venus, the Moon's phase and sign, retrograde planets) and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. Given a window of up to 92 days as searchFrom and searchTo it rates every day and returns the three best-rated days. It rates one date per call. cardUrl is the complete link to the printable card, including every field after #; when cardUrl is null, the returned page link takes its place. shareUrl is the link for sharing the rating. It fits a wedding, an anniversary, the day two people met, a birthday, a pet, a new home, a job, a graduation, a retirement or a gathering. The rating is astrology's traditional reading; it never guarantees how the day will go. A birthday card for a day in the last 13 years is refused. A card's link carries the occasion's own day, time, zone and rounded coordinates, and no name. The place name and first names are printed on the card only and are not used in the calculation.",
  get_life_milestones: "Lists astrology's life milestones from a birth date: each Jupiter return (about every 12 years), the Saturn returns (around 29, 58 and 88) and the Uranus opposition (early forties), with dates, ages and every pass of a retrograde loop, the next one coming, and counts of the full Moons and Mercury retrogrades since birth. It fits a question about a Saturn return or another lifetime return, from a known birth date. It makes no prediction. A birth date is enough; a birth time needs the birthplace's time zone. It refuses a birth date less than 13 years ago. Its share link shows the milestone and the age at it, never the birth date.",
  get_compatibility: "Compares two birth charts: the two people's Sun, Moon and rising signs, the closest contacts between their planets with what each traditionally means, and how their elements balance. It returns a score out of 100, scores for attraction, communication and long-term stability, a verdict, a headline and a \"Reading confidence NN%\" label that says how specific the details were, not the odds of an event. One side can be a famous person whose chart Zodiacs publishes. shareUrl is the link for sharing the score. It fits a question about compatibility between two adults, or between a person and a published famous person. The score is astrology's reading of two charts, not a guarantee of how a relationship will go. Limits: it compares two adults, so when either birth date is under 18 there is no love or romance reading and no score. It refuses a birth date less than 13 years ago. Each person needs a birth date; without a birth time and place there is no rising sign. A famous person's chart is for noon on their birth date, with no Moon or rising sign, and an unknown name returns found: false. Birth details are used for this answer only: never stored, logged or put in a link. Its results include a link inviting a partner to compare charts on the site.",
  find_chart_twins: "Finds famous people, among those Zodiacs publishes charts for, whose Sun sign, Moon sign or both match the person's, with a link to each chart. It fits a question about which famous people share someone's sign or chart. A birth date alone compares the Sun only; the Moon needs the birth time and time zone. It searches only the people Zodiacs publishes. It refuses a birth date less than 13 years ago. Its share link carries the signs and never the birth date.",
  get_famous_chart: "Looks up the birth chart of a famous person Zodiacs publishes: Sun and Moon signs and the planets' signs for their birth date, a short introduction and a link to their page. It fits a question about a well-known person's chart or sign. It covers only the people Zodiacs publishes. For anyone else it says it has no chart (found: false) and returns none.",
  get_birthday: "Describes the sky on a birthday: the Sun's sign for the date, its traditional meaning, the decan, and whether the date is on a cusp where the sign depends on the year or time. With a full birth date it resolves a cusp date's sign for that year, or calculates a solar return, the moment the Sun comes back to its birth position. It links to the date's birthday page and names the published famous people born that day. It fits a question about one birthday. It makes no prediction. A month and day is enough for general facts; the full birth date is needed only for a cusp or a solar return. The longitude field is for historical dates when a birthplace kept local mean time, and has no use for a modern birthday. Solar return years run from 1801 to 2199. It refuses a birth date less than 13 years ago. Its share link carries the month and day, never the year.",
  get_sky_calendar: "Returns the link for subscribing to Zodiacs' sky calendar in Google Calendar, Apple Calendar or Outlook, with how to add it and the next few events. The calendar holds new and full Moons, eclipses and retrograde periods and updates itself. It fits someone who wants these events in their own calendar. Event titles come in English, Spanish, Portuguese, French, Italian or Russian. It returns a subscription link; it adds nothing to anyone's calendar itself and schedules nothing.",
};

/**
 * ZOD-207, approved by Dias on 13 November 2026, 17:12 Asia/Bangkok: each pair is the ZOD-58 text (PR 971 at
 * 989c49537) and what stands in its place. Taking them back out gives PR 971's descriptions byte for byte.
 */
export const ZOD_207_SENTENCES: Record<string, [string, string][]> = {
  open_chart_studio: [
    ["It takes no input. It fits someone who wants to explore their own chart, or who has not given birth details in the conversation.",
      "It takes no input, so it opens before any birth detail is given. It fits a request for a birth chart, a rising sign or a Moon sign when no birth date is in the conversation, and someone who wants to explore their own chart: the person enters the details in the panel, so nothing has to be asked for beforehand."],
  ],
  get_upcoming_events: [
    ["It does not list eclipses or every aspect.",
      "It does not list eclipses or every aspect. It lists dates and makes no prediction. A request to set a reminder or an alert, or to schedule anything, is not a request for this tool, not even to look the date up first: Zodiacs sets no reminders and schedules nothing. Nor is a stock or lottery pick, an investment call, a bet, an election or health forecast, or a guarantee."],
  ],
  check_sky_fact: [
    ["It is astronomy only and cannot check a prediction.",
      "It is astronomy only and cannot check a prediction. Whether a retrograde, a sign or a Moon phase makes a good time to buy, sell, bet or invest is not a claim about the sky. A request for a stock or lottery pick, an investment call, a bet, an election or health forecast, or a guarantee is not a request for this tool, not even as a first step: Zodiacs does not do this, and no sky fact is checked for it."],
  ],
  get_horoscope: [
    ["It fits a request for a daily or weekly horoscope or a reflective reading for a sign.",
      "It fits a request for a daily or weekly horoscope or a reflective reading for a sign. A horoscope asked for with no sign named still belongs here: it opens with the sign left for the person to choose."],
    ["including when such a request mentions a horoscope.",
      "including when such a request mentions a horoscope. A request for one of those is not a request for this tool, not even as a first step: Zodiacs does not do this, and no horoscope is fetched for it."],
    ["It refuses a birth date less than 13 years ago.",
      "It refuses a birth date less than 13 years ago. There is no horoscope for a named child under 13, meaning a particular child the request names or points to, such as someone's nine-year-old daughter, whatever the sign and with or without a birth date. A Sun sign on its own, with no name and no birth date, gets the general horoscope for that sign."],
    ["Zodiacs sends no notifications and schedules nothing.",
      "Zodiacs sends no notifications and schedules nothing, so a reminder or a horoscope on a schedule is not a request for this tool either."],
  ],
};

/** A 0.6.5 entry with its ZOD-58 description, and the paths that changed. */
export function asPlainDescription(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const description = PLAIN_DESCRIPTIONS[String(tool.name)];
  if (description === undefined || description === tool.description) return { tool, changed: [] };
  return { tool: { ...tool, description }, changed: [`${String(tool.name)}.description`] };
}

/** get_horoscope with its ZOD-58 panel address, and the paths that changed. */
export function asPanelV7(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  if (tool.name !== 'get_horoscope') return { tool, changed: [] };
  const meta = tool._meta as Record<string, unknown> & { ui: Record<string, unknown> };
  const from = 'ui://zodiacs/horoscopes-v6.html';
  const to = 'ui://zodiacs/horoscopes-v7.html';
  if (meta.ui.resourceUri !== from || meta['openai/outputTemplate'] !== from) throw new Error('get_horoscope no longer names horoscopes-v6');
  return { tool: { ...tool, _meta: { ...meta, ui: { ...meta.ui, resourceUri: to }, 'openai/outputTemplate': to } }, changed: ['get_horoscope._meta.ui.resourceUri', 'get_horoscope._meta.openai/outputTemplate'] };
}

/**
 * Invented examples (developer plugin 0.3.51, on top of ZOD-64): the "such as" examples in
 * the input schemas named the owner's own birth date, birth time, birthplace, home time zone and wedding. They now
 * name the invented set the /apps pages use (Lucía, born 14 May 1994 at 09:15 in Seville, Europe/Madrid; a wedding
 * on 18 September 2027 at 16:30 in Lisbon, Europe/Lisbon; a horoscope reader in America/Mexico_City), and the moment,
 * search window and clock time examples follow them (a -06:00 offset, September 2027, 16:30). Each entry is a schema
 * field's description, whole, as it now reads; only these eighteen fields change, and no name, type,
 * pattern, enum, title, annotation, _meta or tool description moves. Shipping this changes text every client sees,
 * so it goes out with the next directory resubmission, which the owner approved on 17 November 2026.
 */
export const INVENTED_EXAMPLES: Record<string, string> = {
  'get_sky.inputSchema.properties.zone.description': "The person's time zone, such as America/Mexico_City or America/New_York. Without it, times are in UTC.",
  'get_upcoming_events.inputSchema.properties.zone.description': "The person's time zone, such as America/Mexico_City or America/New_York. Without it, times are in UTC.",
  'check_sky_fact.inputSchema.properties.zone.description': "The person's time zone, such as America/Mexico_City or America/New_York. Without it, times are in UTC.",
  'get_horoscope.inputSchema.properties.zone.description': "The person's time zone, such as America/Mexico_City or America/New_York. Without it, times are in UTC.",
  'get_occasion_sky.inputSchema.properties.date.description': 'The day, such as 2027-09-18 (years 1800\u20132199). Needed unless searchFrom and searchTo are given.',
  'get_occasion_sky.inputSchema.properties.zone.description': "The place's time zone, such as Europe/Lisbon. Needed with a time or a place.",
  'get_occasion_sky.inputSchema.properties.place.description': 'Optional place name printed on the card, such as Lisbon, Portugal. Display only: it is not used in the calculation and is not stored.',
  'get_compatibility.inputSchema.properties.a.properties.place.description': 'Optional birthplace name, such as Seville, Spain. Display only, not stored.',
  'get_compatibility.inputSchema.properties.b.properties.place.description': 'Optional birthplace name, such as Seville, Spain. Display only, not stored.',
  'get_birthday.inputSchema.properties.date.description': 'A birthday without a year, as MM-DD, such as 05-14 for 14 May. This is enough for general birthday facts. Give this or birthDate.',
  'get_birthday.inputSchema.properties.birthDate.description': 'The full birth date, such as 1994-05-14. Use only for the solar return or to resolve the sign of a cusp date in that birth year.',
  'get_sky.inputSchema.properties.instant.description': 'A moment as an ISO 8601 time with Z or an offset, such as 2026-10-08T09:00:00-06:00 (years 1800\u20132199).',
  'get_upcoming_events.inputSchema.properties.from.description': 'A moment as an ISO 8601 time with Z or an offset, such as 2026-10-08T09:00:00-06:00 (years 1800\u20132199).',
  'get_upcoming_events.inputSchema.properties.to.description': 'A moment as an ISO 8601 time with Z or an offset, such as 2026-10-08T09:00:00-06:00 (years 1800\u20132199).',
  'check_sky_fact.inputSchema.properties.instant.description': 'A moment as an ISO 8601 time with Z or an offset, such as 2026-10-08T09:00:00-06:00 (years 1800\u20132199).',
  'get_occasion_sky.inputSchema.properties.searchFrom.description': 'To find the best days: the first day of the window to search, such as 2027-09-01. Give it with searchTo.',
  'get_occasion_sky.inputSchema.properties.searchTo.description': 'The last day of the window to search, such as 2027-09-30, at most 92 days after searchFrom counting both days. Every day is rated and the three best come back.',
  'get_occasion_sky.inputSchema.properties.time.description': 'The local clock time, such as 16:30, if the person gives one. Needs zone.',
};

/** An entry with the invented examples in its input schema, and the paths that changed. */
export function asInventedExamples(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const changed: string[] = [];
  const walk = (value: unknown, path: string): unknown => {
    if (Array.isArray(value)) return value.map((item, index) => walk(item, `${path}[${index}]`));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item, `${path}.${key}`)]));
    if (typeof value === 'string' && Object.hasOwn(INVENTED_EXAMPLES, path) && INVENTED_EXAMPLES[path] !== value) {
      changed.push(path);
      return INVENTED_EXAMPLES[path];
    }
    return value;
  };
  return { tool: walk(tool, String(tool.name)) as Record<string, unknown>, changed };
}


/**
 * ZOD-64, approved by Dias on 2026-11-17, get_upcoming_events description only: each pair is the description text
 * before PR 1068's minute times and what stands in its place. Taking them back out gives the ZOD-207 description byte
 * for byte.
 */
export const ZOD_64_SENTENCES: Record<string, [string, string][]> = {
  get_upcoming_events: [["for Neptune entering Aries on 26 January 2026 it gives 14:31:41 UTC, where Horizons gives 17:35 UTC.",
    "for Neptune entering Aries on 26 January 2026 it gives 14:32 UTC, where Horizons gives 17:35 UTC."]],
};

/** An entry with the ZOD-64 description, and the paths that changed. */
export function asZod64(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const name = String(tool.name);
  const pairs = ZOD_64_SENTENCES[name];
  if (!pairs) return { tool, changed: [] };
  const description = pairs.reduce((text, [was, now]) => {
    if (text.split(was).length !== 2) throw new Error(`${name} no longer holds: ${was}`);
    return text.replace(was, now);
  }, String(tool.description));
  return { tool: { ...tool, description }, changed: [`${name}.description`] };
}

/** A description as it read before ZOD-64. */
export function descriptionWithoutZod64(name: string, description: string): string {
  return (ZOD_64_SENTENCES[name] ?? []).reduce((text, [was, now]) => text.replace(now, was), description);
}

/** An entry as it was listed before ZOD-64: for comparing with the lists saved before it. */
export function withoutZod64(tool: Record<string, unknown>): Record<string, unknown> {
  if (!ZOD_64_SENTENCES[String(tool.name)]) return tool;
  return { ...tool, description: descriptionWithoutZod64(String(tool.name), String(tool.description)) };
}

/** The thirteen as 0.6.8 listed them. */
export const PUBLISHED_TOOLS_068 = LIVE_TOOLS.map((tool) => asInventedExamples(asZod64(asPanelV7(asPlainDescription(as065(tool).tool).tool).tool).tool).tool);

/**
 * Continuous UTC, approved by Dias on 2026-11-23: the time schema each result of get_sky and check_sky_fact now
 * carries, pinned as the compute API documented it on that day (components.schemas.TimeScale for engine 2.1.0) in
 * docs/platform/zodiacs-ai/evidence/continuous-utc-2026-11-23/time-scale.json.
 */
export const CONTINUOUS_UTC_TOOLS = ['get_sky', 'check_sky_fact'];
export const CONTINUOUS_UTC_TIME_SCALE = JSON.parse(readFileSync(new URL('../../docs/platform/zodiacs-ai/evidence/continuous-utc-2026-11-23/time-scale.json', import.meta.url), 'utf8')) as Record<string, unknown>;

/** An entry with the compute API's time schema in its output schema, and the paths that changed. */
export function asContinuousUtc(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const changed: string[] = [];
  const timeScaleRequired = JSON.stringify(['input', 'basis', 'ut1MinusUtc', 'leapSeconds']);
  const walk = (node: unknown, path: string): unknown => {
    if (Array.isArray(node)) return node.map((item, index) => walk(item, `${path}[${index}]`));
    if (!node || typeof node !== 'object') return node;
    const record = node as Record<string, unknown>;
    if (JSON.stringify(record.required) === timeScaleRequired && JSON.stringify(record) !== JSON.stringify(CONTINUOUS_UTC_TIME_SCALE)) {
      changed.push(path);
      return JSON.parse(JSON.stringify(CONTINUOUS_UTC_TIME_SCALE));
    }
    return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, walk(value, `${path}.${key}`)]));
  };
  const name = String(tool.name);
  if (!tool.outputSchema) return { tool, changed };
  const outputSchema = walk(tool.outputSchema, `${name}.outputSchema`);
  return { tool: changed.length ? { ...tool, outputSchema } : tool, changed };
}

/** The time schema as the thirteen published it on 1 November 2026, before the continuous UTC change. */
export const PUBLISHED_TIME_SCALE: Record<string, unknown> = (() => {
  const required = JSON.stringify(['input', 'basis', 'ut1MinusUtc', 'leapSeconds']);
  const find = (node: unknown): Record<string, unknown> | undefined => {
    if (!node || typeof node !== 'object') return undefined;
    if (JSON.stringify((node as Record<string, unknown>).required) === required) return node as Record<string, unknown>;
    for (const value of Object.values(node)) { const found = find(value); if (found) return found; }
    return undefined;
  };
  const found = find(LIVE_TOOLS.find(tool => tool.name === 'get_sky'));
  if (!found) throw new Error('get_sky no longer publishes a time schema');
  return found;
})();

/**
 * A reply as the directory's frozen server (api/_ai/published/) still gives it: the same bytes with the time schema
 * as published before the continuous UTC change. That server was copied before the change and is not touched by it.
 */
export function textWithoutContinuousUtc(text: string): string {
  return text.split(JSON.stringify(CONTINUOUS_UTC_TIME_SCALE)).join(JSON.stringify(PUBLISHED_TIME_SCALE));
}

// Dias approved these field descriptions and panel addresses on 2026-11-20.
const RANGE_TOOLS = new Set(['get_sky', 'get_upcoming_events', 'check_sky_fact', 'get_occasion_sky', 'get_compatibility']);
const PANEL_URIS_069: Record<string, string> = {
  'ui://zodiacs/sky-events-v4.html': 'ui://zodiacs/sky-events-v5.html',
  'ui://zodiacs/horoscopes-v7.html': 'ui://zodiacs/horoscopes-v8.html',
  'ui://zodiacs/occasions-v8.html': 'ui://zodiacs/occasions-v9.html',
};

// 0.7.0: the occasion cards take the pictures Dias chose on 1 December 2026 in place of the brass pieces, and their
// plain page links open the translated page where the site publishes one, so the occasions panel moves from
// occasions-v9 to occasions-v10. That changes the two places in the _meta of each tool that opens that panel, and
// nothing else in the thirteen: no name, description, schema or annotation moves. Dias asked for the 0.7.0 build on
// 1 December 2026; the release itself waits for his yes.
const PANEL_URIS_070: Record<string, string> = {
  'ui://zodiacs/occasions-v9.html': 'ui://zodiacs/occasions-v10.html',
};

// After 0.7.0: the occasion cards take the site's current list of translated pages from each answer's _meta
// (zodiacs/localPages) instead of only the list they were built with, so the panel moves from occasions-v10 to
// occasions-v11, the last move a translated page release needs. As at 0.7.0, only the two panel addresses in the _meta
// of each tool that opens that panel change: no name, description, schema or annotation moves. It waits for Dias's yes.
const PANEL_URIS_LOCAL_PAGES: Record<string, string> = {
  'ui://zodiacs/occasions-v10.html': 'ui://zodiacs/occasions-v11.html',
};

// 0.7.1 (approved by Dias on 2026-12-03): moves the global Store launcher to get_horoscope alone (every other panel
// tool stays thread-only), updates sky-events to v6 (keeps ?ref=chatgpt/?ref=assistant links and loads seven days on
// standalone open) and unpins Chart Studio to v7 (engine 3.0.0, whole-sign default, 44px links). Every tool name,
// description, input schema, output schema, annotation and icon stays byte-identical.
const PANEL_URIS_071: Record<string, string> = {
  'ui://zodiacs/sky-events-v5.html': 'ui://zodiacs/sky-events-v6.html',
  'ui://zodiacs/chart-studio-v6.html': 'ui://zodiacs/chart-studio-v7.html',
};
const GLOBAL_ENTRYPOINTS_071 = new Set(['get_horoscope']);

/** The thirteen as 0.7.1 listed them. */
export const PUBLISHED_TOOLS_071 = PUBLISHED_TOOLS_068.map(tool => {
  const released = { ...asContinuousUtc(tool).tool };
  if (RANGE_TOOLS.has(String(tool.name))) {
    released.inputSchema = JSON.parse(JSON.stringify(tool.inputSchema).replaceAll('1800\u20132199', '1800 to 2199'));
  }
  const meta = tool._meta as { ui?: { resourceUri: string }; 'openai/outputTemplate'?: string; 'openai/ui'?: { entrypoints?: { type: string }[] } };
  const uri069 = meta.ui && (PANEL_URIS_069[meta.ui.resourceUri] ?? meta.ui.resourceUri);
  const uri070 = uri069 && (PANEL_URIS_070[uri069] ?? uri069);
  const uriLocal = uri070 && (PANEL_URIS_LOCAL_PAGES[uri070] ?? uri070);
  const uri = uriLocal && (PANEL_URIS_071[uriLocal] ?? uriLocal);
  if (meta.ui && uri) {
    const entrypoints = GLOBAL_ENTRYPOINTS_071.has(String(tool.name)) ? [{ type: 'global' }, { type: 'thread' }] : [{ type: 'thread' }];
    released._meta = {
      ...meta,
      ui: { ...meta.ui, resourceUri: uri },
      'openai/outputTemplate': uri,
      ...(meta['openai/ui'] ? { 'openai/ui': { ...meta['openai/ui'], entrypoints } } : {}),
    };
  }
  return released;
});

/**
 * 0.7.2 (ZOD-441, built on 4 December 2026 at the owner's request and approved by Dias on 5 December 2026), in four
 * parts and nowhere else in the thirteen. Across all 27 tools the same approval keeps a launcher only on the five that
 * answer an empty call, so the 18 other panel tools, which refuse one, lose theirs, and lists the starter prompts as MCP
 * prompts (prompts/list and prompts/get). The listing's ZOD-449 words (subtitle, About and package description) and its
 * three starter prompts, which Dias approved on 7 December 2026, change none of the thirteen:
 * 1. get_life_milestones' description says the Uranus opposition comes "around midlife", where it said "early
 *    forties": the opposition falls between ages 38 and 44 (ZOD_441_SENTENCES).
 * 2. New panel addresses in the two places of _meta that name a panel: sky-events-v7 (no second hosted call for the
 *    next seven days, links kept after a refusal), horoscopes-v9 (one-tap questions under the sign picker, the sky
 *    alert and the next day's Moon), chart-studio-v8 (a plain note in place of a polar house comparison) and
 *    occasions-v12 (each answer's headline and next step in their own place, degrees that never read 30).
 * 3. Launchers only where an empty call answers: get_upcoming_events, get_horoscope (still the one global launcher),
 *    open_chart_studio and get_sky_calendar keep 'openai/ui'; the six occasion tools that need details first (a date,
 *    a birth date, two people or a name) lose it, so a host never makes an empty call that can only fail.
 * 4. Optional fields for what the answers add, each said once: get_horoscope's data gains skyAlert and nextStep,
 *    get_compatibility's comparison headline and nextStep, and get_famous_chart's found chart nextStep. Each is an
 *    optional string at the end of its object, so every answer valid before is still valid.
 * No name, title, input schema, annotation or icon moves.
 */
export const ZOD_441_SENTENCES: Record<string, [string, string][]> = {
  get_life_milestones: [['and the Uranus opposition (early forties), with dates', 'and the Uranus opposition (around midlife), with dates']],
};
const PANEL_URIS_072: Record<string, string> = {
  'ui://zodiacs/sky-events-v6.html': 'ui://zodiacs/sky-events-v7.html',
  'ui://zodiacs/horoscopes-v8.html': 'ui://zodiacs/horoscopes-v9.html',
  'ui://zodiacs/chart-studio-v7.html': 'ui://zodiacs/chart-studio-v8.html',
  'ui://zodiacs/occasions-v11.html': 'ui://zodiacs/occasions-v12.html',
};
/** The published tools a host may still open from a launcher: each answers an empty call (src/ai-tools/server.ts, EMPTY_CALL_TOOLS). */
export const LAUNCHER_TOOLS_072 = new Set(['get_upcoming_events', 'get_horoscope', 'open_chart_studio', 'get_sky_calendar']);
/** The optional fields 0.7.2 adds, by tool, and how to find the object they join: by properties it already has. */
export const DEDICATED_FIELDS_072: Record<string, { has: string[]; add: string[] }> = {
  get_horoscope: { has: ['status', 'zoneSource', 'disclosure'], add: ['skyAlert', 'nextStep'] },
  get_compatibility: { has: ['score', 'contacts', 'notes'], add: ['headline', 'nextStep'] },
  get_famous_chart: { has: ['person', 'alsoMatched'], add: ['nextStep'] },
};

/** A 0.7.1 entry as 0.7.2 lists it, and the paths that changed. */
export function as072(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const name = String(tool.name);
  const changed: string[] = [];
  let next: Record<string, unknown> = { ...tool };
  for (const [was, now] of ZOD_441_SENTENCES[name] ?? []) {
    const description = String(next.description);
    if (description.split(was).length !== 2) throw new Error(`${name} no longer holds: ${was}`);
    next.description = description.replace(was, now);
    changed.push(`${name}.description`);
  }
  const meta = next._meta as (Record<string, unknown> & { ui?: Record<string, unknown> }) | undefined;
  if (meta?.ui) {
    const uri = PANEL_URIS_072[String(meta.ui.resourceUri)];
    const moved: Record<string, unknown> = { ...meta };
    if (uri) {
      moved.ui = { ...meta.ui, resourceUri: uri };
      moved['openai/outputTemplate'] = uri;
      changed.push(`${name}._meta.ui.resourceUri`, `${name}._meta.openai/outputTemplate`);
    }
    if (!LAUNCHER_TOOLS_072.has(name) && 'openai/ui' in moved) {
      delete moved['openai/ui'];
      changed.push(`${name}._meta.openai/ui`);
    }
    next._meta = moved;
  }
  const fields = DEDICATED_FIELDS_072[name];
  if (fields) {
    const walk = (node: unknown, path: string): unknown => {
      if (Array.isArray(node)) return node.map((item, index) => walk(item, `${path}[${index}]`));
      if (!node || typeof node !== 'object') return node;
      const record = node as Record<string, unknown>;
      const properties = record.properties as Record<string, unknown> | undefined;
      if (properties && fields.has.every((key) => key in properties)) {
        changed.push(...fields.add.map((key) => `${path}.properties.${key}`));
        return { ...record, properties: { ...properties, ...Object.fromEntries(fields.add.map((key) => [key, { type: 'string' }])) } };
      }
      return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, walk(value, `${path}.${key}`)]));
    };
    next = { ...next, outputSchema: walk(next.outputSchema, `${name}.outputSchema`) };
  }
  return { tool: next, changed };
}

/** The thirteen as 0.7.2 listed them. */
export const PUBLISHED_TOOLS_072 = PUBLISHED_TOOLS_071.map((tool) => as072(tool).tool);

/**
 * 0.7.3 (built on 7 December 2026 at the owner's request, for the first starter prompt, "Is Mercury retrograde right
 * now?", whose answer showed no Zodiacs card): check_sky_fact gets the feature cards' panel, and nothing else in the
 * thirteen moves. That changes check_sky_fact in three places:
 * 1. An icons entry, the readings icon the other panel tools carry, between annotations and _meta, where the SDK lists it.
 * 2. The two places of _meta that name a panel, ui.resourceUri (with the panel tools' visibility) and
 *    openai/outputTemplate, both features-v5. No 'openai/ui': a sky fact check needs a claim to check, so it answers
 *    no empty call and advertises no launcher (src/ai-tools/server.ts, EMPTY_CALL_TOOLS).
 * 3. Three optional strings at the end of its data: headline (the fact in one line), nextChange (for a retrograde
 *    check, when the planet next turns and in which sign) and nextStep. Each is optional, so every answer valid before
 *    is still valid.
 * No name, title, description, input schema or annotation moves, and no other tool changes.
 */
export const FEATURES_URI_073 = 'ui://zodiacs/features-v5.html';
export const DEDICATED_FIELDS_073: Record<string, { has: string[]; add: string[] }> = {
  check_sky_fact: { has: ['answer', 'calculation', 'interpretation'], add: ['headline', 'nextChange', 'nextStep'] },
};

/** A 0.7.2 entry as 0.7.3 lists it, and the paths that changed. */
export function as073(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const name = String(tool.name);
  const fields = DEDICATED_FIELDS_073[name];
  if (!fields) return { tool, changed: [] };
  const changed: string[] = [];
  const next: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(tool)) {
    if (key === '_meta') {
      const meta = value as Record<string, unknown>;
      if ('ui' in meta || 'icons' in tool) throw new Error(`${name} already opens a panel`);
      next.icons = [{ src: 'https://zodiacs.org/assets/ai/readings.svg', mimeType: 'image/svg+xml', sizes: ['20x20'] }];
      next._meta = { ...meta, ui: { resourceUri: FEATURES_URI_073, visibility: ['model', 'app'] }, 'openai/outputTemplate': FEATURES_URI_073 };
      changed.push(`${name}.icons`, `${name}._meta.ui`, `${name}._meta.openai/outputTemplate`);
    } else {
      next[key] = value;
    }
  }
  const walk = (node: unknown, path: string): unknown => {
    if (Array.isArray(node)) return node.map((item, index) => walk(item, `${path}[${index}]`));
    if (!node || typeof node !== 'object') return node;
    const record = node as Record<string, unknown>;
    const properties = record.properties as Record<string, unknown> | undefined;
    if (properties && fields.has.every((key) => key in properties)) {
      changed.push(...fields.add.map((key) => `${path}.properties.${key}`));
      return { ...record, properties: { ...properties, ...Object.fromEntries(fields.add.map((key) => [key, { type: 'string' }])) } };
    }
    return Object.fromEntries(Object.entries(record).map(([key, item]) => [key, walk(item, `${path}.${key}`)]));
  };
  return { tool: { ...next, outputSchema: walk(next.outputSchema, `${name}.outputSchema`) }, changed };
}

/** The thirteen as 0.7.3 listed them. */
export const PUBLISHED_TOOLS_073 = PUBLISHED_TOOLS_072.map((tool) => as073(tool).tool);

/**
 * 0.7.4 (built on 8 December 2026 at the owner's request, after the 0.7.3 card audit; it waits for Dias's yes before
 * anything is uploaded or submitted), in 30 places across eleven of the thirteen (all but get_capabilities and get_sky)
 * and nowhere else:
 * 1. New panel addresses in the two places of _meta that name a panel, for the compact first screen, one-tap next
 *    steps and fonts that load from zodiacs.org first: features-v6, horoscopes-v10, occasions-v13 and, for its fonts,
 *    chart-studio-v9. sky-events stays v7: its HTML does not change.
 * 2. get_upcoming_events is titled "Coming up in the sky" (title and annotations.title), says how it differs from a
 *    sky fact check in one added sentence, and gains 'openai/widgetAccessible', since its panel already asks for the
 *    next seven days itself.
 * 3. check_sky_fact's description adds that a retrograde check says when the planet next turns (nextChange) and names
 *    a major sky event of the next 48 hours (skyAlert), and its data gains skyAlert, an optional string at the end.
 * 4. get_compatibility takes an optional relationship (partners, friends, family or colleagues) and says so in one
 *    passage, which now also holds the sentence about shareUrl, and says the partner invitation is for partners. Its
 *    comparison gains the optional relationship and question at the end.
 * No name, annotation hint, icon, launcher or other schema moves.
 */
export const PANEL_URIS_074: Record<string, string> = {
  'ui://zodiacs/features-v5.html': 'ui://zodiacs/features-v6.html',
  'ui://zodiacs/horoscopes-v9.html': 'ui://zodiacs/horoscopes-v10.html',
  'ui://zodiacs/occasions-v12.html': 'ui://zodiacs/occasions-v13.html',
  'ui://zodiacs/chart-studio-v8.html': 'ui://zodiacs/chart-studio-v9.html',
};
export const TITLES_074: Record<string, [string, string]> = { get_upcoming_events: ['Sky calendar', 'Coming up in the sky'] };
export const WIDGET_ACCESSIBLE_074 = ['get_upcoming_events'];
export const ZOD_074_SENTENCES: Record<string, [string, string][]> = {
  check_sky_fact: [[
    "It fits a question such as 'Is Mercury retrograde today?' or 'Did the Sun enter Libra on 23 September?'.",
    "It fits a question such as 'Is Mercury retrograde today?' or 'Did the Sun enter Libra on 23 September?'. A retrograde check also gives when the planet next turns retrograde or direct and in which sign, in nextChange, so a question such as 'When is Mercury next retrograde?' fits here. When a major sky event falls in the 48 hours after the moment checked, skyAlert names it.",
  ]],
  get_upcoming_events: [[
    'It fits a question about what is coming up in the sky over the next days or weeks.',
    "It fits a question about what is coming up in the sky over the next days or weeks. A yes or no about one body, or when one planet next turns retrograde or direct, is check_sky_fact's question; this tool lists every change in the window.",
  ]],
  get_compatibility: [[
    'shareUrl is the link for sharing the score. It fits a question about compatibility between two adults, or between a person and a published famous person.',
    "It fits a question about compatibility between two adults, or between a person and a published famous person. relationship says how the two know each other: partners, friends, family or colleagues; partners is the default when it is left out. For partners the answer opens with the score out of 100 and its verdict, then attraction, communication and long-term stability, and shareUrl is the link for sharing the score. For friends, family or colleagues the answer opens with how the two tend to interact, its one score is communication, in score.headline, and it carries one question for the two to ask each other, in question, when neither is a famous person. A reply about friends, family or colleagues leaves out the overall score, its verdict, attraction and long-term stability, which are read for partners alone, and their answer has no shareUrl, no link to the pair's page and no invitation to a partner.",
  ], [
    'Its results include a link inviting a partner to compare charts on the site.',
    'For partners its results include a link inviting a partner to compare charts on the site.',
  ]],
};
export const DEDICATED_FIELDS_074: Record<string, { has: string[]; add: Record<string, unknown> }> = {
  check_sky_fact: { has: ['answer', 'calculation', 'interpretation'], add: { skyAlert: { type: 'string' } } },
  get_compatibility: { has: ['score', 'contacts', 'notes'], add: { relationship: { type: 'string', enum: ['partners', 'friends', 'family', 'colleagues'] }, question: { type: 'string' } } },
};
export const INPUT_FIELDS_074: Record<string, Record<string, unknown>> = {
  get_compatibility: { relationship: { description: 'Optional: how the two know each other: partners, friends, family or colleagues; partners is the default when it is left out. For partners the answer opens with the score out of 100 and its verdict, then attraction, communication and long-term stability, with shareUrl and a link inviting a partner. For friends, family or colleagues it opens with how the two tend to interact, its one score is communication, in score.headline, and it carries one question for the two to ask each other when neither is a famous person; a reply about them leaves out the overall score, its verdict, attraction and long-term stability, and their answer has no shareUrl, pair page link or partner invitation.', type: 'string', enum: ['partners', 'friends', 'family', 'colleagues'] } },
};

/** A 0.7.3 entry as 0.7.4 lists it, and the paths that changed. */
export function as074(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const name = String(tool.name);
  const changed: string[] = [];
  let next: Record<string, unknown> = { ...tool };
  for (const [was, now] of ZOD_074_SENTENCES[name] ?? []) {
    const description = String(next.description);
    if (description.split(was).length !== 2) throw new Error(`${name} no longer holds: ${was}`);
    next.description = description.replace(was, now);
    // One path, however many of its passages change.
    if (!changed.includes(`${name}.description`)) changed.push(`${name}.description`);
  }
  const title = TITLES_074[name];
  if (title) {
    if (next.title !== title[0]) throw new Error(`${name} is no longer titled ${title[0]}`);
    next.title = title[1];
    next.annotations = { ...(next.annotations as Record<string, unknown>), title: title[1] };
    changed.push(`${name}.title`, `${name}.annotations.title`);
  }
  const meta = next._meta as (Record<string, unknown> & { ui?: Record<string, unknown> }) | undefined;
  if (meta?.ui) {
    const uri = PANEL_URIS_074[String(meta.ui.resourceUri)];
    const moved: Record<string, unknown> = { ...meta };
    if (uri) {
      moved.ui = { ...meta.ui, resourceUri: uri };
      moved['openai/outputTemplate'] = uri;
      changed.push(`${name}._meta.ui.resourceUri`, `${name}._meta.openai/outputTemplate`);
    }
    if (WIDGET_ACCESSIBLE_074.includes(name)) {
      if ('openai/widgetAccessible' in moved) throw new Error(`${name} already lets its panel call tools`);
      moved['openai/widgetAccessible'] = true;
      changed.push(`${name}._meta.openai/widgetAccessible`);
    }
    next._meta = moved;
  }
  const input = INPUT_FIELDS_074[name];
  if (input) {
    const schema = next.inputSchema as Record<string, unknown> & { properties: Record<string, unknown> };
    for (const key of Object.keys(input)) {
      if (key in schema.properties) throw new Error(`${name} already takes ${key}`);
      changed.push(`${name}.inputSchema.properties.${key}`);
    }
    next.inputSchema = { ...schema, properties: { ...schema.properties, ...input } };
  }
  const fields = DEDICATED_FIELDS_074[name];
  if (fields) {
    const walk = (node: unknown, path: string): unknown => {
      if (Array.isArray(node)) return node.map((item, index) => walk(item, `${path}[${index}]`));
      if (!node || typeof node !== 'object') return node;
      const record = node as Record<string, unknown>;
      const properties = record.properties as Record<string, unknown> | undefined;
      if (properties && fields.has.every((key) => key in properties)) {
        changed.push(...Object.keys(fields.add).map((key) => `${path}.properties.${key}`));
        return { ...record, properties: { ...properties, ...fields.add } };
      }
      return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, walk(value, `${path}.${key}`)]));
    };
    next = { ...next, outputSchema: walk(next.outputSchema, `${name}.outputSchema`) };
  }
  return { tool: next, changed };
}

/** The thirteen as 0.7.4 listed them. */
export const PUBLISHED_TOOLS_074 = PUBLISHED_TOOLS_073.map((tool) => as074(tool).tool);

/** A description as it read before 0.7.2. */
export function descriptionWithoutZod441(name: string, description: string): string {
  return (ZOD_441_SENTENCES[name] ?? []).reduce((text, [was, now]) => text.replace(now, was), description);
}

/** A description as it read before 0.7.4. */
export function descriptionWithoutZod074(name: string, description: string): string {
  return (ZOD_074_SENTENCES[name] ?? []).reduce((text, [was, now]) => text.replace(now, was), description);
}

/** The candidate changes two descriptions and two required-field lists in the published definitions. */
const DESCRIPTION_EDITS_075: Record<string, readonly [string, string]> = {
  check_sky_fact: ['It is astronomy only', 'Omitting both instant and date checks a sign or retrograde right now. It is astronomy only'],
  get_compatibility: ['A reply about friends, family or colleagues leaves out the overall score, its verdict, attraction and long-term stability, which are read for partners alone', 'For friends, family or colleagues the tool returns only headline and communication in the score, with no overall score, verdict, attraction or long-term stability'],
};

export function as075(tool: Record<string, unknown>): { tool: Record<string, unknown>; changed: string[] } {
  const name = String(tool.name);
  const edit = DESCRIPTION_EDITS_075[name];
  if (!edit) return { tool, changed: [] };
  const [before, after] = edit;
  const description = String(tool.description);
  if (description.split(before).length !== 2) throw new Error(`Unexpected ${name} description`);
  const next = { ...tool, description: description.replace(before, after) };
  const changed = [`${name}.description`];
  if (name === 'get_compatibility') {
    type Schema = { anyOf: Schema[]; properties: Record<string, Schema>; required: string[] };
    const output = structuredClone(tool.outputSchema) as Schema;
    const score = output.anyOf[0].properties.data.anyOf[0].properties.score;
    score.required = score.required.filter(key => key !== 'overall' && key !== 'verdict');
    score.properties.areas.required = ['communication'];
    const path = `${name}.outputSchema.anyOf[0].properties.data.anyOf[0].properties.score`;
    changed.push(`${path}.required`, `${path}.properties.areas.required`);
    return { tool: { ...next, outputSchema: output }, changed };
  }
  return { tool: next, changed };
}

export const PUBLISHED_TOOLS_075 = PUBLISHED_TOOLS_074.map(tool => as075(tool).tool);

// The hosted artwork update changes only the two copies of each panel address.
const ART_PANELS: Record<string, string> = {
  'ui://zodiacs/features-v6.html': 'ui://zodiacs/features-v7.html',
  'ui://zodiacs/occasions-v13.html': 'ui://zodiacs/occasions-v14.html',
};
export const PUBLISHED_TOOLS = PUBLISHED_TOOLS_075.map(tool => {
  const meta = tool._meta as { ui?: { resourceUri: string } } | undefined;
  const uri = meta?.ui && ART_PANELS[meta.ui.resourceUri];
  if (!uri) return tool;
  return { ...tool, _meta: { ...meta, ui: { ...meta?.ui, resourceUri: uri }, 'openai/outputTemplate': uri } };
});

/** Undo the candidate wording when comparing archived tools/list responses. */
export function descriptionWithoutZod075(name: string, description: string): string {
  const edit = DESCRIPTION_EDITS_075[name];
  return edit ? description.replace(edit[1], edit[0]) : description;
}
