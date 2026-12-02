import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, access } from 'node:fs/promises';
import { PLUGIN_AVATAR_PATH } from './build-plugin-avatar.mjs';
// OpenAI submission-errors reference, verified 2026-10-06. A valid ZIP can
// still fail the portal when its listing uses an unsupported category.
const submissionCategories = new Set(['Productivity', 'Creativity', 'Developer Tools', 'Business & Operations', 'Data & Analytics', 'Communication', 'Education & Research', 'Security', 'Finance', 'Healthcare', 'Travel', 'Entertainment', 'Other']);
const root = new URL('../', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const plugin = await json('plugins/zodiacs-developer/.codex-plugin/plugin.json');
const portable = await json('plugins/zodiacs-developer/plugin.json');
assert.deepEqual(portable.extensions['com.openai'].interface, plugin.interface);
assert.equal(portable.version, plugin.version);
assert.deepEqual(portable.extensions['com.openai'], { ...plugin.extensions['com.openai'], interface: plugin.interface });
const marketplace = await json('.agents/plugins/marketplace.json');
assert.equal(marketplace.plugins[0].name, plugin.name);
assert.equal(marketplace.plugins[0].source.path, './plugins/zodiacs-developer');
assert.equal(marketplace.plugins[1].name, 'zodiacs-sky');
assert.equal(marketplace.plugins[1].source.path, './plugins/zodiacs-sky');
for (const name of ['zodiacs-developer', 'zodiacs-sky']) {
  const manifest = await json(`plugins/${name}/plugin.json`);
  assert.equal(manifest.$schema, 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json');
  const info = manifest.extensions['com.openai'].interface;
  assert.ok(info.displayName.length <= 30 && info.shortDescription.length <= 30 && info.longDescription.length <= 4000);
  assert.ok(info.developerName.length > 0 && info.developerName.length <= 80);
  // The portal refused the 0.7.0 draft on 2 December 2026 with "Add no more than 20 capabilities."
  assert.ok(Array.isArray(info.capabilities) && info.capabilities.length <= 20, `${name}: at most 20 capabilities`);
  assert.equal(new Set(info.capabilities).size, info.capabilities.length, `${name}: unique capabilities`);
  // OpenAI's submission page and its submission-errors page, read 2 December 2026: capability labels of at most
  // 120 characters, at most 25 keywords, and a package description of 1,024 characters or fewer.
  for (const label of info.capabilities) assert.ok(typeof label === 'string' && label.trim() && label.length <= 120, `${name}: capability label length`);
  assert.ok((manifest.keywords ?? []).length <= 25, `${name}: at most 25 keywords`);
  assert.ok(manifest.description.length <= 1024, `${name}: package description of 1,024 characters or fewer`);
  assert.ok(submissionCategories.has(info.category), `${name}: supported public-directory category`);
  const prompts = typeof info.defaultPrompt === 'string' ? [info.defaultPrompt] : info.defaultPrompt ?? [];
  assert.ok(prompts.length <= 3, `${name}: at most three starter prompts`);
  assert.equal(new Set(prompts).size, prompts.length, `${name}: unique starter prompts`);
  for (const prompt of prompts) assert.ok(typeof prompt === 'string' && prompt.trim() && prompt.length <= 128);
  const settings = manifest.extensions['com.openai'];
  assert.ok(settings.onboardingSkill.startsWith('./skills/') && !settings.onboardingSkill.includes('..'));
  await access(new URL(`plugins/${name}/${settings.onboardingSkill.slice(2)}`, root));
  assert.ok(settings.publication.release_notes.trim());
  assert.ok(!('test_credentials' in (settings.review ?? {})) && !('reviewer_instructions' in (settings.review ?? {})));
  for (const key of ['websiteURL', 'supportURL', 'privacyPolicyURL', 'termsOfServiceURL']) {
    const url = new URL(info[key]); assert.equal(url.protocol, 'https:'); assert.equal(url.origin, 'https://zodiacs.org'); assert.ok(!url.search && !url.hash && !url.username && !url.password);
    await access(new URL(`src/pages${url.pathname}index.astro`, root));
  }
  for (const key of ['composerIcon', 'logo']) {
    assert.ok(info[key].startsWith('./') && !info[key].includes('..'));
    await access(new URL(`plugins/${name}/${info[key].slice(2)}`, root));
  }
  const mcp = await json(`plugins/${name}/mcp.json`);
  assert.equal(mcp.$schema, 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json');
  assert.equal(Object.keys(mcp.mcpServers).length, 1);
}
const sky = await json('plugins/zodiacs-sky/plugin.json');
const skyCompatibility = await json('plugins/zodiacs-sky/.codex-plugin/plugin.json');
assert.equal(skyCompatibility.version, sky.version);
const { interface: skyInterface, ...skySettings } = sky.extensions['com.openai'];
assert.equal(skyInterface.composerIcon, PLUGIN_AVATAR_PATH);
assert.equal(skyInterface.logo, PLUGIN_AVATAR_PATH);
assert.deepEqual(skyCompatibility.interface, skyInterface);
assert.deepEqual(skyCompatibility.extensions['com.openai'], skySettings);
assert.deepEqual((await json('plugins/zodiacs-sky/.mcp.json')).mcpServers['zodiacs-sky'], { type: 'http', url: 'https://zodiacs.org/mcp' });
const skyClaude = await json('plugins/zodiacs-sky/.claude-plugin/plugin.json');
for (const key of ['name', 'version', 'description', 'author', 'homepage', 'repository', 'license', 'keywords']) assert.deepEqual(skyClaude[key], sky[key]);
assert.equal(skyClaude.displayName, skyInterface.displayName);
assert.equal(skyClaude.mcpServers, './.mcp.json');
assert.equal(skyClaude.icon, skyInterface.logo);
assert.equal(skyClaude.documentationUrl, sky.homepage);
for (const [claudeKey, openaiKey] of [['supportUrl', 'supportURL'], ['privacyPolicyUrl', 'privacyPolicyURL'], ['termsOfServiceUrl', 'termsOfServiceURL']]) assert.equal(skyClaude[claudeKey], skyInterface[openaiKey]);
assert.ok(!skyClaude.apps && !skyClaude.hooks);
const review = sky.extensions['com.openai'].review;
assert.equal(review.test_cases.positive.length, 5); assert.equal(review.test_cases.negative.length, 3);
for (const entry of review.test_cases.positive) {
  for (const key of ['description', 'prompt', 'tools_triggered', 'expected_behavior']) assert.ok(entry[key]?.trim());
}
assert.ok(!sky.apps && !sky.hooks && !sky.extensions['com.openai'].apps && !sky.extensions['com.openai'].hooks);
assert.deepEqual((await json('plugins/zodiacs-sky/mcp.json')).mcpServers['zodiacs-sky'], { type: 'streamable-http', url: 'https://zodiacs.org/mcp' });
assert.deepEqual((await json('plugins/zodiacs-developer/mcp.json')).mcpServers['zodiacs-developer'], { type: 'stdio', command: 'node', cwd: './', args: ['${PLUGIN_ROOT}/mcp/server.mjs'] });
const submission = await json('integrations/chatgpt/chatgpt-app-submission.json');
assert.equal(skyInterface.longDescription, submission.app_info.description, 'Sky package About must match the reviewed submission copy');
// 0.5.0: the six released tools and the seven tools that share the occasions panel. 0.6.0 adds five, and
// 0.6.2 lists find_birthplace (offered since 0.6.1) with its own justifications.
const names = ['get_capabilities', 'get_sky', 'get_upcoming_events', 'check_sky_fact', 'get_horoscope', 'open_chart_studio', 'get_occasion_sky', 'get_life_milestones', 'get_compatibility', 'find_chart_twins', 'get_famous_chart', 'get_birthday', 'get_sky_calendar',
  'get_natal_chart', 'get_horoscope_period', 'get_chinese_zodiac', 'get_personal_transits', 'explain_astrology', 'find_birthplace',
  // 0.7.0 lists the eight tools production has offered since 0.6.9, each read-only with its own justifications.
  'get_year_score', 'get_personal_day', 'get_retrograde_for_me', 'get_solar_return', 'get_vedic_signs', 'find_good_days', 'get_astrocartography', 'get_numerology'];
assert.deepEqual(Object.keys(submission.tools), names);
assert.equal(submission.schema_version, 1); assert.ok(submission.app_info.subtitle.length <= 30);
// 0.6.3: the portal could not confirm Education & Research for the 0.6.2 draft, so the owner chose
// Entertainment from its list. The package and the submission copy carry the same category.
assert.equal(skyInterface.category, 'Entertainment', 'Sky package category');
assert.equal(submission.app_info.category, 'ENTERTAINMENT');
assert.equal(submission.test_cases.length, 5); assert.equal(submission.negative_test_cases.length, 3);
for (const name of names) {
  assert.deepEqual(submission.tools[name].annotations, { readOnlyHint: true, openWorldHint: false, destructiveHint: false });
  for (const key of ['read_only_justification', 'open_world_justification', 'destructive_justification']) assert.ok(submission.tools[name].justifications[key]);
}
const coveredTools = new Set();
for (const [index, entry] of submission.test_cases.entries()) {
  assert.equal(entry.user_prompt, review.test_cases.positive[index].prompt);
  assert.equal(entry.expected_output, review.test_cases.positive[index].expected_behavior);
  assert.equal(entry.tools_triggered, review.test_cases.positive[index].tools_triggered);
  for (const name of entry.tools_triggered.split(',').map(value => value.trim())) {
    assert.ok(names.includes(name)); coveredTools.add(name);
  }
}
// Five positive cases cannot cover nineteen tools. From 0.6.2 none of them states anyone's own
// birth details: a sky question, a horoscope, a famous chart with an explainer, the date rating
// with find_birthplace for its town, and a comparison of two famous charts, which keep the two
// tools the scan flagged. find_chart_twins moved to the reviewer prompts.
for (const name of ['get_upcoming_events', 'check_sky_fact', 'get_horoscope', 'get_famous_chart', 'explain_astrology', 'get_occasion_sky', 'get_compatibility', 'find_birthplace']) assert.ok(coveredTools.has(name), `The review scenarios cover ${name}`);
for (const entry of submission.negative_test_cases) assert.equal(entry.tools_triggered, null);
const evaluationCases = await json('integrations/chatgpt/evaluation-cases.json');
assert.equal(evaluationCases.length, 70);
// The five 0.6.0 tools are past the five-case review limit, so the evaluation set covers each of them;
// find_birthplace, listed after them, is in the review cases themselves.
for (const name of names.slice(13, 18)) assert.ok(evaluationCases.some(entry => entry.tool === name && entry.ok), `An evaluation case runs ${name}`);
const vercel = await json('vercel.json');
const transition = await json('docs/platform/evidence/site-engine-1-1-0/connector-transition.json');
for (const [path, sha256] of Object.entries(transition.publishedSha256)) {
  assert.equal(createHash('sha256').update(await readFile(new URL(path, root))).digest('hex'), sha256, path);
}
for (const [source, route] of [['/mcp', '1'], ['/mcp/', '1'], ['/mcp/de440', 'de440'], ['/mcp/de440/', 'de440'], ['/mcp/de440/health', 'de440-health'], ['/mcp/de440/health/', 'de440-health'], ['/mcp/health', 'health'], ['/mcp/health/', 'health']]) {
  assert.ok(vercel.rewrites.some(entry => entry.source === source && entry.destination === `/api/compatibility?__zodiacs_ai=${route}`));
}
const slashRedirect = vercel.redirects.find(entry => entry.destination === '/:path/');
const slashPattern = new RegExp(`^${slashRedirect.source.slice('/:path('.length, -1)}$`);
for (const path of ['mcp', 'mcp/health', 'mcp/de440', 'mcp/de440/health']) assert.equal(slashPattern.test(path), false, `MCP must not redirect: /${path}`);
assert.equal(slashPattern.test('moon-sign'), true, 'Consumer canonical redirects remain active');
// Horoscope links must reach existing consumer pages; do not create dead referrals.
await access(new URL('src/pages/horoscopes/[sign]/index.astro', root));
const packageInfo = await json('plugins/zodiacs-developer/package.json');
assert.equal(packageInfo.version, transition.developer.packageVersion);
assert.equal(plugin.version, transition.developer.packageVersion);
assert.equal(packageInfo.dependencies['@zodiacs/engine'], '3.0.0');
assert.equal(packageInfo.dependencies['@modelcontextprotocol/server'], '2.0.0');
// The generated server and site use the archived release, and the external recipes install the same release from npm.
const site = await json('package.json');
const engineRelease = await json('src/data/platform-engine-candidate.json');
const installedEngine = await json('node_modules/@zodiacs/engine/package.json');
assert.equal(site.dependencies['@zodiacs/engine'], `file:${engineRelease.artifactPath}`);
assert.equal(installedEngine.version, engineRelease.version);
// The local package's notices are the installed engine's, byte for byte
// (scripts/build-ai-integrations.mjs). The served reference describes the same release.
for (const [installed, served] of [['NOTICE', 'NOTICE.txt'], ['LICENSING.md', 'LICENSING.txt']]) {
  const bytes = await readFile(new URL(`node_modules/@zodiacs/engine/${installed}`, root));
  assert.ok(bytes.equals(await readFile(new URL(`public/developers/engine/reference/release/${served}`, root))), `${served} is the installed engine's ${installed}, byte for byte`);
}
console.log('AI package contracts: manifests, submission cases, versions, routes, canonical links and engine notices verified.');
