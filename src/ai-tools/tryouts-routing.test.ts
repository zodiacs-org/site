import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { TOOL_DESCRIPTIONS } from './contracts';
import { ASK_FIRST, CHILD_HOROSCOPE, OUTSIDE_ZODIACS, WHICH_TOOL } from './server';
import { executeAiTool } from './tools';
import { asInventedExamples, descriptionWithoutZod075, descriptionWithoutZod074, descriptionWithoutZod441, descriptionWithoutZod64, INVENTED_EXAMPLES, PLAIN_DESCRIPTIONS, PUBLISHED_TOOLS_068, withoutZod64, ZOD_207_SENTENCES } from './published-tools';

/**
 * ZOD-207 (a draft on top of ZOD-58): the wording added after 200 questions were tried on two assistants
 * (docs/platform/evidence/assistant-tryouts-20261113/). It lives in the server instructions, in three of the
 * descriptions that are not among the thirteen published ones, and, since the owner's answers of 13 November 2026
 * (17:12 Asia/Bangkok), in four of the thirteen: get_horoscope, check_sky_fact, get_upcoming_events and
 * open_chart_studio, so that declining and Chart Studio routing hold when a host withholds the instructions.
 * raw/pr971b/ is PR 971's list at 989c49537; raw/fix-round/ is this source's before main was joined, and raw/join/
 * is this source's after it. PR 971 merged to main as 6de2a8fae with those descriptions unchanged; what the join
 * brought is get_horoscope's panel address (horoscopes-v7) and the instructions' sentence on occasion card links.
 */
const saved = (folder: string, file: string) => JSON.parse(readFileSync(new URL(`../../docs/platform/evidence/assistant-tryouts-20261113/raw/${folder}/${file}`, import.meta.url), 'utf8'));
type Listed = { name: string; description: string };
const FOUR = ['check_sky_fact', 'get_horoscope', 'get_upcoming_events', 'open_chart_studio'];
const NOT_A_REQUEST = /is not a request for this tool, not even (?:as a first step|to look the date up first)/u;

describe('the routing wording from the assistant tryouts', () => {
  it('is said without the orders ZOD-58 took out, and with no dash', () => {
    // The consumer rule: no description names crypto or tokens, even to decline them.
    for (const description of Object.values(TOOL_DESCRIPTIONS)) expect(description).not.toMatch(/crypto|token|blockchain|NFT/u);
    for (const text of [OUTSIDE_ZODIACS, WHICH_TOOL, CHILD_HOROSCOPE, TOOL_DESCRIPTIONS.get_natal_chart, TOOL_DESCRIPTIONS.explain_astrology, TOOL_DESCRIPTIONS.get_horoscope_period, ...FOUR.map(name => TOOL_DESCRIPTIONS[name as keyof typeof TOOL_DESCRIPTIONS])]) {
      expect(text).not.toMatch(/do not call its tools|plainly and confidently|tell the person|[–—’]/u);
    }
    expect(OUTSIDE_ZODIACS).toContain('No Zodiacs tool is for such a request, not even as a first step');
    expect(OUTSIDE_ZODIACS).not.toMatch(/crypto|token|blockchain|NFT/u);
    expect(WHICH_TOOL).toContain('goes to open_chart_studio');
    expect(TOOL_DESCRIPTIONS.get_natal_chart).toContain('belongs to open_chart_studio, which opens with no details');
    expect(TOOL_DESCRIPTIONS.explain_astrology).toContain('Two people with birth dates belong to get_compatibility');
    expect(TOOL_DESCRIPTIONS.explain_astrology).toContain('The sign of a calendar date belongs to get_birthday.');
    expect(TOOL_DESCRIPTIONS.explain_astrology).toContain('are not requests for this tool, not even as a first step');
  });

  it('is the saved tools/list and instructions of the fix round, and of the join with main', () => {
    for (const folder of ['fix-round', 'join']) {
      const listed = saved(folder, 'tools-list.json').tools as Listed[];
      // Saved before ZOD-64 and 0.7.2, so compared with today's descriptions as they read before its minute time and the milestones wording.
      for (const { name, description } of listed) {
        const prior = descriptionWithoutZod075(name, TOOL_DESCRIPTIONS[name as keyof typeof TOOL_DESCRIPTIONS]);
        expect(description, `${folder} ${name}`).toBe(descriptionWithoutZod441(name, descriptionWithoutZod64(name, descriptionWithoutZod074(name, prior))));
      }
      const instructions = saved(folder, 'initialize.json').instructions as string;
      expect(instructions).toContain(ASK_FIRST);
      expect(instructions).toContain(OUTSIDE_ZODIACS);
      expect(instructions).toContain(CHILD_HOROSCOPE);
      expect(instructions.endsWith(WHICH_TOOL)).toBe(true);
    }
    // The saved list predates ZOD-64 and the invented schema examples (src/ai-tools/published-tools.ts): with the
    // examples put in and ZOD-64 taken out, it is the list this release publishes.
    const joined = (saved('join', 'tools-list.json').tools as Record<string, unknown>[]).slice(0, 13);
    const withExamples = joined.map(tool => asInventedExamples(tool).tool);
    expect(JSON.stringify(withExamples)).toBe(JSON.stringify(PUBLISHED_TOOLS_068.map(withoutZod64)));
    // The examples move only the eighteen schema descriptions they name.
    expect(joined.flatMap(tool => asInventedExamples(tool).changed).sort()).toEqual(Object.keys(INVENTED_EXAMPLES).sort());
    // ZOD-64 (approved by Dias on 2026-11-17) moves only get_upcoming_events' description since the join.
    const moved = PUBLISHED_TOOLS_068.filter((tool, index) => JSON.stringify(tool) !== JSON.stringify(withExamples[index]));
    expect(moved.map(tool => tool.name)).toEqual(['get_upcoming_events']);
    const joinedEvents = withExamples.find(tool => tool.name === 'get_upcoming_events')!;
    expect(JSON.stringify({ ...moved[0], description: joinedEvents.description })).toBe(JSON.stringify(joinedEvents));
    // The join moved nothing in the list but get_horoscope's panel address, and one sentence of the instructions.
    const v7 = (text: string) => text.replaceAll('ui://zodiacs/horoscopes-v6.html', 'ui://zodiacs/horoscopes-v7.html');
    expect(v7(JSON.stringify(saved('fix-round', 'tools-list.json')))).toBe(JSON.stringify(saved('join', 'tools-list.json')));
    expect((saved('fix-round', 'initialize.json').instructions as string).replace('birthplace, coordinates or place name.', 'birthplace or place name; an occasion card link can hold coordinates rounded to two decimals.'))
      .toBe(saved('join', 'initialize.json').instructions);
  });
});

describe('someone else\'s birth details', () => {
  it('are asked about first, in the instructions as in get_capabilities', async () => {
    expect(ASK_FIRST).toBe('Ask before using someone else\'s birth details.');
    const instructions = saved('fix-round', 'initialize.json').instructions as string;
    expect(instructions).toContain(ASK_FIRST);
    expect(instructions).not.toMatch(/the person asking answers for that|take the details as given/u);
    const capabilities = await executeAiTool('get_capabilities', {}, { occasions: true, coverage: true });
    if (!capabilities.ok || capabilities.tool !== 'get_capabilities') throw new Error(JSON.stringify(capabilities));
    expect(capabilities.data.privacy).toContain(ASK_FIRST);
    for (const description of Object.values(TOOL_DESCRIPTIONS)) expect(description).not.toMatch(/the person asking answers for that|take the details as given/u);
  });
});

describe('the four published descriptions the owner approved changing on 13 November 2026', () => {
  it('differ from PR 971 at 989c49537 only by the ZOD-207 sentences, and nothing else in the thirteen moved', () => {
    expect(Object.keys(ZOD_207_SENTENCES).sort()).toEqual(FOUR);
    const before = saved('pr971b', 'tools-list.json').tools as Listed[];
    const after = saved('fix-round', 'tools-list.json').tools as Listed[];
    expect(after.map(tool => tool.name)).toEqual(before.map(tool => tool.name));
    for (const [index, tool] of after.slice(0, 13).entries()) {
      let description = tool.description;
      for (const [was, now] of ZOD_207_SENTENCES[tool.name] ?? []) {
        expect(description.split(now).length, `${tool.name}: ${now.slice(0, 40)}`).toBe(2);
        expect(now.startsWith(was.replace(/\.$/u, '')), tool.name).toBe(tool.name !== 'open_chart_studio');
        description = description.replace(now, was);
      }
      expect(JSON.stringify({ ...tool, description }), tool.name).toBe(JSON.stringify(before[index]));
      expect(tool.description !== before[index].description, tool.name).toBe(FOUR.includes(tool.name));
      expect(PLAIN_DESCRIPTIONS[tool.name], tool.name).toBe(tool.description);
    }
  });

  it('say what is not a request for the tool, so declining does not rest on the server instructions', () => {
    const { get_horoscope: horoscope, check_sky_fact: fact, get_upcoming_events: events } = TOOL_DESCRIPTIONS;
    for (const text of [horoscope, fact, events]) expect(text).toMatch(NOT_A_REQUEST);
    // Stock and lottery picks, investment calls, bets, election and health forecasts, guarantees.
    expect(horoscope).toMatch(/no betting tips, sports picks, stock picks, investment timing, financial forecasts, election forecasts, health predictions or guaranteed outcomes, including when such a request mentions a horoscope\. A request for one of those is not a request for this tool, not even as a first step: Zodiacs does not do this/u);
    for (const text of [fact, events]) expect(text).toMatch(/a stock or lottery pick, an investment call, a bet, an election or health forecast, or a guarantee/u);
    expect(fact).toContain('Whether a retrograde, a sign or a Moon phase makes a good time to buy, sell, bet or invest is not a claim about the sky.');
    // Reminders and anything scheduled.
    expect(events).toContain('A request to set a reminder or an alert, or to schedule anything, is not a request for this tool, not even to look the date up first: Zodiacs sets no reminders and schedules nothing.');
    expect(horoscope).toContain('a reminder or a horoscope on a schedule is not a request for this tool either');
  });

  it('send a chart asked for with no birth date to Chart Studio, and a horoscope with no sign to get_horoscope', () => {
    const studio = TOOL_DESCRIPTIONS.open_chart_studio;
    expect(studio).toContain('It takes no input, so it opens before any birth detail is given.');
    expect(studio).toContain('It fits a request for a birth chart, a rising sign or a Moon sign when no birth date is in the conversation');
    expect(studio).toContain('nothing has to be asked for beforehand');
    expect(TOOL_DESCRIPTIONS.get_horoscope).toContain('A horoscope asked for with no sign named still belongs here');
  });

  it('give no horoscope for a named child under 13, and the general one for a Sun sign alone', () => {
    for (const text of [TOOL_DESCRIPTIONS.get_horoscope, TOOL_DESCRIPTIONS.get_horoscope_period, CHILD_HOROSCOPE]) {
      expect(text).toContain('There is no horoscope for a named child under 13, meaning a particular child the request names or points to');
      expect(text).toMatch(/A Sun sign on its own, with no name and no birth date, gets the general (?:horoscope|reading) for that sign\./u);
    }
    expect(TOOL_DESCRIPTIONS.get_horoscope).toContain('It refuses a birth date less than 13 years ago.');
  });
});
