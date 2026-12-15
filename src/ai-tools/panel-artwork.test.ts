import { expect, it } from 'vitest';
import { FEATURES_URI, OCCASIONS_URI, READINGS_URI, READINGS_SKY_EVENTS_URI } from './contracts';
import { PUBLISHED_TOOLS, PUBLISHED_TOOLS_075 } from './published-tools';

it('changes only the panel addresses for the eight affected published tools', () => {
  expect([FEATURES_URI, OCCASIONS_URI, READINGS_URI, READINGS_SKY_EVENTS_URI]).toEqual([
    'ui://zodiacs/features-v7.html', 'ui://zodiacs/occasions-v14.html',
    'ui://zodiacs/readings-v15.html', 'ui://zodiacs/readings-v16.html',
  ]);
  const occasions = new Set(['get_occasion_sky', 'get_life_milestones', 'get_compatibility', 'find_chart_twins',
    'get_famous_chart', 'get_birthday', 'get_sky_calendar']);
  const expected = structuredClone(PUBLISHED_TOOLS_075);
  for (const tool of expected) {
    const name = String(tool.name);
    const uri = name === 'check_sky_fact' ? FEATURES_URI : occasions.has(name) ? OCCASIONS_URI : null;
    if (!uri) continue;
    const meta = tool._meta as { ui: { resourceUri: string }; 'openai/outputTemplate': string };
    meta.ui.resourceUri = uri;
    meta['openai/outputTemplate'] = uri;
  }
  expect(JSON.stringify(PUBLISHED_TOOLS)).toBe(JSON.stringify(expected));
});
