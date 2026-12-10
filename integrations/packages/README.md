# Review packages

The unreleased candidates are `zodiacs-sky-0.7.5.zip` and
`zodiacs-developer-0.3.70.zip`. Their sizes and digests are in `manifest.json`.

`npm run ai:build && npm run ai:package` regenerates both ZIPs and their SHA-256
manifest. `npm run ai:check` verifies byte-for-byte drift. Archive entries use
fixed dates, paths and permissions. The packager includes only plugin manifests,
skills, icons, notices and the developer's pinned runtime/recipes; no credentials,
node_modules, personal data, cache or hosting configuration is included.

The sky ZIP is the portable remote-MCP candidate for ChatGPT/Codex review. Its
production connection is deployed and domain-verified: `https://zodiacs.org/mcp`
reports 0.6.7 and offers 19 read-only tools (checked live on 13 November
2026; 0.6.6 is the version in OpenAI review). Zodiacs 0.6.8 is the version
prepared for the resubmission; the server reports it once that change is merged and deployed. The developer ZIP runs local stdio MCP;
install pinned dependencies after extracting. Public local-MCP directory support
requires an OpenAI-supported distribution path; the repo marketplace and direct
local MCP connection are the available development paths.

These files are prepared packages, not evidence of upload, acceptance or listing.
`ai:package` never rewrites an archive that already exists: a change needs a
new version, so every earlier ZIP keeps its bytes. (Corrected
13 November 2026: this has held since Zodiacs 0.6.0 and Developer 0.3.20.
Before the rule, and after it for Developer 0.3.14 twice (2 November) and
Developer 0.3.19 four times (3 November),
ZIPs were rewritten under the same version: 13 of the ZIPs kept here have had more than one content in this
repository's history, among them Developer 0.3.13, 0.3.14 and 0.3.19 and
Zodiacs 0.5.0 and 0.5.1. Their bytes today are the last ones committed.)

Zodiacs 0.6.0 adds five read-only tools offered where `ZODIACS_COVERAGE_ENABLED=1`
joins the occasions switch, and an About that names the score and rating out of
100 and the new features. 0.5.1 was in OpenAI review on 28 October; see
[RESUBMISSION-0.6.0](../../docs/platform/zodiacs-ai/RESUBMISSION-0.6.0.md).
Developer 0.3.16 is rebuilt from the corrected 0.6.0 source with unchanged local
tools; 0.3.15 keeps its bytes. Zodiacs 0.6.1 gives the five 0.6.0 tools the
inline readings panel, offers `find_birthplace` with them, and carries the
4 November forecast rule, the under-18 rule and the link privacy wording;
Developer 0.3.21 is rebuilt from that source with unchanged local tools. 0.6.0
and 0.3.20 keep their bytes. Zodiacs 0.6.2 packages the listing text chosen on
4 November: an About, subtitle, starter prompts, capabilities and review cases
that lead with the tools needing no personal details. The server reports 0.6.2
and its tools are unchanged; Developer 0.3.22 is rebuilt from that source with
unchanged local tools. 0.6.1 and 0.3.21 keep their bytes. Developer 0.3.23 is
rebuilt from the 0.6.2 source that adds `search_sky_events`, the natal chart's
lunar nodes and Placidus houses behind `ZODIACS_SKY_EVENTS_ENABLED`, which its
local server does not set; its local tools are unchanged, Zodiacs stays 0.6.2,
and 0.3.22 keeps its bytes. Developer 0.3.24 is rebuilt from the 0.6.2 source
that adds Chiron, from NASA JPL Horizons positions for 1800 to 2199, to the
natal chart, `search_sky_events` and `explain_astrology` behind the same switch;
its local tools are unchanged, Zodiacs stays 0.6.2, and 0.3.23 keeps its bytes.
Developer 0.3.25 is rebuilt from the 0.6.2 source whose answers link back to
zodiacs.org (the sky calendar, the daily horoscope email and an invitation to
compare charts) and whose compatibility and date share links carry the reading
confidence; the share links for the big three, the Chinese zodiac's animal and a
month's or year's horoscope, and the readings panel with the lunar nodes and
Chiron, sit behind the same switch. Its local tools are unchanged, Zodiacs stays
0.6.2, and 0.3.24 keeps its bytes. Zodiacs 0.6.3 changes only the listing's
category, from Education & Research to Entertainment, which the owner chose
after OpenAI's portal could not confirm the earlier one. The server reports
0.6.3 and its tools are unchanged; Developer 0.3.26 is rebuilt from that source
with unchanged local tools. 0.6.2 and 0.3.25 keep their bytes. Developer 0.3.27 is rebuilt after the server stopped listing
its pointer to get_sky among a date's reasons; 0.6.3 and 0.3.26 keep their bytes.
Zodiacs 0.6.4 makes one privacy sentence exact: links never carry a birth year,
a birth time, a birthplace or the names you give, and a birthday link carries
only the month and day. The earlier wording read as if no link carried any time
or place, but a card link for a wedding or another day carries that day's time,
time zone and coordinates rounded to two decimals, as the privacy page already
says. The About, the earlier release notes, the README, the skill, the server
instructions and get_capabilities carry the new sentence; the server reports
0.6.4 and its 19 tool definitions are unchanged. Developer 0.3.27, not yet
released, is rebuilt from that source with unchanged local tools. 0.6.3 and
0.3.26 keep their bytes. Developer 0.3.28 is 0.3.27's source with its local
chart tools on MCP adapter 0.1.0-rc.26 and engine 1.1.0-rc.2; 0.3.27 keeps its
bytes. Zodiacs 0.6.5 takes a baby's arrival and a coming of age out of
`get_occasion_sky`, after OpenAI's review found that the baby occasion, with
names, a place and coordinates, could collect identifying or locating details
about a child under 13. Its description, its occasion field and the occasion
enum in its input and output schemas change; the other 18 tool definitions
are unchanged, and the server reports 0.6.5. Developer 0.3.29 is rebuilt from
that source; its local server does not offer that tool, and its tools are
unchanged. 0.6.4 and 0.3.28 keep their bytes. Zodiacs 0.6.6 changes only the
plugin's picture, now the twelve sign glyphs in coloured circles
(`assets/icon-v3.png`), and the version the server reports; Developer 0.3.30
is rebuilt from that source with unchanged tools. 0.6.5 and 0.3.29 keep their
bytes. With PR #915 (8 November 2026) the hosted server, still 0.6.6, refuses
a birth date less than 13 years ago, and a birthday card for a day in those
years, because Zodiacs is not directed at children under 13; no tool definition changes and
the Zodiacs 0.6.6 ZIP keeps its bytes. Developer 0.3.31 is rebuilt from that
source with unchanged tools, and 0.3.30 keeps its bytes. The Year Ahead Score
(9 November 2026) adds get_year_score to the hosted server, offered only with
ZODIACS_YEAR_SCORE_ENABLED=1 beside the coverage switch; with it off no tool
definition changes and the Zodiacs 0.6.6 ZIP keeps its bytes. Developer 0.3.32
is rebuilt from that source with unchanged tools, and 0.3.31 keeps its bytes. Developer 0.3.33 is rebuilt from the Year Ahead directory's expansion with unchanged tools, and 0.3.32 keeps its bytes. Developer 0.3.34 is rebuilt from the Year Ahead Score share card's source with unchanged tools, and 0.3.33 keeps its bytes. Developer 0.3.35 is rebuilt from the solar return tool's source (the birthday report link follows the site's switch) with unchanged tools, and 0.3.34 keeps its bytes. Developer 0.3.36 is rebuilt from the hosted server's source of 11 November 2026, still 0.6.6, which changes only what its save tool keeps, with unchanged tools, and 0.3.35 keeps its bytes.

The numerology change (11 November 2026) adds get_numerology to the hosted
server's source behind ZODIACS_NUMEROLOGY_ENABLED=1, which is off; with it off
no tool definition changes and the Zodiacs 0.6.6 ZIP keeps its bytes.
Developer 0.3.37 is rebuilt from that source with unchanged tools, and 0.3.36
keeps its bytes. Developer 0.3.38 is rebuilt from the Year Ahead Score's recalibration (its own curve for a chart with a birth time, and tiers cut at 2, 3.5, 6.5 and 8) with unchanged tools, and 0.3.37 keeps its bytes. Developer 0.3.39 is rebuilt from the Year Ahead Score's birth-day range (an untimed score's lowest and highest across the birth day) with unchanged tools, and 0.3.38 keeps its bytes. Developer 0.3.40 is rebuilt from the solar return and Year Ahead Score tools' source (a birth without a time is cast from 12:00 UTC, and its Sun sign is named only when the birth day settles it) with unchanged tools, and 0.3.39 keeps its bytes. Developer 0.3.41 is rebuilt from the Year Ahead Score's reading (Jupiter's hard aspects read as mixed, and month lines that match their headings) with unchanged tools, and 0.3.40 keeps its bytes. Developer 0.3.42 is rebuilt from the share link readers' source (one list of six ref words, the ones the site counts visits by) with unchanged tools, and 0.3.41 keeps its bytes. Developer 0.3.43 is rebuilt from the under-18 love reading fix (get_horoscope gives no love reading for a birth date under 18) with unchanged tool definitions, and 0.3.42 keeps its bytes. Zodiacs 0.6.7 (ZOD-58) rewrites all nineteen tool descriptions and the server instructions in plain words and reports 0.6.7; tool names and input schemas are unchanged, and the Zodiacs 0.6.6 ZIP keeps its bytes. Developer 0.3.44 is rebuilt from that source, with tool names and input schemas unchanged, and 0.3.43 keeps its bytes.

Developer 0.3.45 is rebuilt from the save tool's source (a saved result's link carries a random id, not a digest of the result) with unchanged tools, and 0.3.44 keeps its bytes.

Developer 0.3.46 is rebuilt from the draft of 13 November 2026 (ZOD-207): server instructions that say what is outside Zodiacs, which tool takes which request, to ask before using someone else's birth details, and that a named child under 13 gets no horoscope, with the same said in seven tool descriptions (four of them published ones, a change the owner approved on 13 November 2026); the reported version stays 0.6.7, tool names and input schemas are unchanged, and 0.3.45 and the Zodiacs 0.6.7 ZIP keep their bytes. Developer 0.3.47 is rebuilt from the Year Ahead Score and tarot year card copy without money, earnings or spending forecasts (ZOD-30) with unchanged tools, and 0.3.46 keeps its bytes. Developer 0.3.48 is rebuilt from the numerology copy without money, earnings or promotion forecasts (ZOD-30) with unchanged tools, and 0.3.47 keeps its bytes. Developer 0.3.49 is rebuilt from the clear times change (ZOD-64: get_upcoming_events and get_sky write event times, local times and the Moon's phase more plainly) with unchanged tool definitions, and 0.3.48 keeps its bytes. Developer 0.3.50 is rebuilt from the hosted server's source of 17 November 2026 (ZOD-64): get_upcoming_events' description quotes Neptune's entry into Aries as 14:32 UTC instead of 14:31:41, as the list has shown it since PR 1068, a change to the published definitions approved by Dias on 2026-11-17. That description is the only change to the published definitions; the reported version stays 0.6.7, tool names and schemas are unchanged, and 0.3.49 and the Zodiacs 0.6.7 ZIP keep their bytes. Developer 0.3.51 is rebuilt from the invented schema examples on top of ZOD-64 (eighteen input schema field descriptions of the thirteen published tools, and the same examples in the later tools and their refusal messages, now name an invented birth, place and wedding in place of earlier examples); it ships with the next directory resubmission, which the owner approved on 17 November 2026, the reported version stays 0.6.7, tool names, types and descriptions are unchanged, and 0.3.50 and the Zodiacs 0.6.7 ZIP keep their bytes.

Zodiacs 0.6.8, prepared on 18 November 2026 for the directory resubmission, reports 0.6.8 and ships those invented examples to the directories; two of its review cases also use invented details now (a reader in Mexico City, and a wedding in Lisbon on 18 September 2027 at 16:30). No tool, schema or behaviour changes, and the Zodiacs 0.6.7 ZIP keeps its bytes. Developer 0.3.52 is rebuilt from that source with unchanged tools, and 0.3.51 keeps its bytes. Developer 0.3.53 is rebuilt from the public-figure Year Ahead copy (ZOD-12): get_year_score for a named person, offered only with its people switch, uses neutral words and a fixed sentence, and the directory drops one investor; the published definitions are unchanged, and 0.3.52 keeps its bytes.

Developer 0.3.56 retains the exact 0.3.53 server, including its astronomy-engine calculations, tool schemas and descriptions. The hosted connector calculates on DE440 at `/mcp` and at `/mcp/de440`.

Developer 0.3.57 is rebuilt from the site's source of 30 November 2026 with engine 3.0.0, the release npm serves: its server calculates on the JPL DE440 pack that release ships, as the hosted connector does, its tool list advertises the hosted connector's DE440 result schema, and its recipes install 3.0.0 from npm. 0.3.56 keeps its bytes.

Developer 0.3.58 is rebuilt from the source of 30 November 2026 in which get_retrograde_for_me's description points to get_upcoming_events, a tool the hosted connector offers, in place of search_sky_events, which it does not; its skills name the chart wheel package and MCP Sky-Bench. Its tools are unchanged, and 0.3.57 keeps its bytes.

Developer 0.3.59 is rebuilt from the source of 1 December 2026 (Zodiacs 0.7.0), in which the hosted connector's answer cards take new pictures and link to translated pages. Its tools are unchanged, and 0.3.58 keeps its bytes.

Developer 0.3.60 is rebuilt from the source of 3 December 2026, in which the hosted connector's answer cards take the site's current list of translated pages from each answer and move to new addresses. Its own server sends no list, so its cards keep the list they were built with. Its tools are unchanged, and 0.3.59 keeps its bytes.

Developer 0.3.61 is rebuilt from the source of 3 December 2026 (still Zodiacs 0.7.0), in which the hosted connector removes internal tool names and assistant instructions from consumer-visible disclosures, link titles, notes and explainer copy while keeping every published tool definition, panel address and consumer ZIP unchanged. Its tools are unchanged, and 0.3.60 keeps its bytes.

Zodiacs 0.7.1 (owner-approved 3 December 2026) makes `get_horoscope` the sole global Store launcher, updates the sky calendar panel to `sky-events-v6` (preserving `?ref=chatgpt` and `?ref=assistant` links and auto-loading seven days on standalone open), unpins Chart Studio to `chart-studio-v7` (engine 3.0.0, whole-sign default, 44px link targets), and updates the bundled `explore-the-sky` skill to cover all 27 tools. Developer 0.3.62 is rebuilt from that 0.7.1 source. Zodiacs 0.7.0 and Developer 0.3.61 keep their bytes.

Developer 0.3.63 is rebuilt from the source of 4 December 2026 (still Zodiacs 0.7.1), in which the hosted connector removes remaining leaked internal tool names and assistant directives, hardens under-18 softening and UTC-12 age cutoffs, adds warm policy refusals, deduplicates Reading confidence labels, and reads a birth time the birthplace clock skipped (the hour lost when clocks go forward) the same way in every tool: as the same moment on the new clock, with one sentence that says so, where some tools refused it and others read it without a word. Every published tool definition, panel address and consumer ZIP is unchanged. Its tools are unchanged, and 0.3.62 and Zodiacs 0.7.1 keep their bytes.

Developer 0.3.64 is rebuilt from the source of 4 December 2026 (still Zodiacs 0.7.1), in which the hosted connector's answers end on what to come back for (the next day's Moon after a day's horoscope, when next month's horoscope arrives, the sky calendar's next event), a love horoscope no longer opens the same way on two mornings running, a comparison leaves out the rising sign for a birth at a geographic pole, an occasion under the polar night lists the planets of its dark evening, a window of more than 92 days is refused as a request to correct, the yearly, retrograde, astrocartography, Chinese zodiac and good-day readings read more plainly, and a Personal Year that passes through 11 or 22 adds the master number's undertone. Every published tool definition, panel address and consumer ZIP is unchanged. Its tools are unchanged, and 0.3.63 and Zodiacs 0.7.1 keep their bytes.

Developer 0.3.65 is rebuilt from the source of 4 December 2026 (still Zodiacs 0.7.1), in which the hosted connector's answers lead with one line worth sending a friend (a birth chart's big three, a comparison's chemistry and closest contact, a Year Ahead Score with the month to lean into and the one to pace, the best day for a goal), name the one major sky event of the next 48 hours from the same DE440 event search as the upcoming sky events list, close on one next step drawn from the answer itself, and welcome someone who opens with hi or help. Every published tool definition, panel address and consumer ZIP is unchanged. Its tools are unchanged, and 0.3.64 and Zodiacs 0.7.1 keep their bytes.

Zodiacs 0.7.2 (ZOD-441, prepared on 4 December 2026 and approved by Dias on 5 December 2026, with the listing's ZOD-449 words and starter prompts approved on 7 December 2026; it is uploaded and submitted only with his yes) has the subtitle "Check the sky. Compare charts.", an About and package description that lead with checking the sky, famous people who share your signs and comparing two adults' charts, and three starter prompts, "Is Mercury retrograde right now?", "Which famous people share my Sun or Moon sign?" and "Can my friend and I compare our charts and find something to talk about?", as its `defaultPrompt` and as MCP prompts. Its tools read dates written with the month's name or the year first, 12-hour times and signs in any case, and ask again for a date written in numbers alone or a time zone abbreviation; each answer's headline, 48-hour sky alert and next step have their own optional fields; a sky event shows the same minute in every tool; and only the tools that answer an empty call advertise a launcher, `get_horoscope` the one global launcher. A birth date less than 13 years ago is refused before anything else, in the same words on `/mcp` and in a direct call, and the horoscope panel then shows that refusal alone; a reading for someone 13 to 17 stays softened when another sign is picked in the panel, and a comparison with someone under 18 is refused before the other chart is asked for. The panels move to `horoscopes-v9` (one-tap questions under the sign picker, where the third asks how two Sun signs get along as friends until the host settles that the reading is not for someone under 18), `sky-events-v7`, `chart-studio-v8`, `occasions-v12`, `readings-v11` and `v12` and `features-v4`, and every earlier address is still served. Of the thirteen published definitions, `get_life_milestones`' description says "around midlife", four panel addresses move, six occasion tools lose their launcher and three tools gain optional output fields, as `src/ai-tools/published-tools.ts` records; the bundled skill leads its description with the questions people ask and gains the under-13 rule, the 13 to 17 friendship floor, the birth date before the birthplace and `get_solar_return`'s real inputs, and the bundled README names the 27 tools production lists, each panel's current address, the five launchers and the starter prompts. Developer 0.3.66 is rebuilt from that source with unchanged local tools; its local server reads those dates, times and signs only for the tools it offers, and a call to any other tool gets the SDK's unknown-tool error, as in 0.3.65. Zodiacs 0.7.1 and Developer 0.3.65 keep their bytes. Neither 0.7.2 ZIP had been uploaded when both were rebuilt on 7 December 2026 for these changes.

Zodiacs 0.7.3 (built on 7 December 2026 at the owner's request; it is uploaded and submitted only with his yes) gives the sky fact check, the tool behind the first starter prompt, a Zodiacs card in the feature cards' panel, now `features-v5` with every earlier address still served: the answer in one line, the planet's position, when it next turns retrograde or direct and in which sign, one next step, and links that fit the check. The published definitions change in `check_sky_fact` only (its icon, two panel addresses and three optional output fields), as `src/ai-tools/published-tools.ts` records. Developer 0.3.67 is rebuilt from that source with unchanged local tools. Zodiacs 0.7.2 and Developer 0.3.66 keep their bytes.

Developer 0.3.68 is rebuilt from the source of 8 December 2026 (still Zodiacs 0.7.3), in which the hosted server's instructions describe what a Zodiacs card already shows beside the reply, panel reads declare `clipboardWrite` on every panel with a Copy control (Chart Studio, horoscopes, occasions, readings and feature cards), untimed sky fact checks show the host's local clock beside UTC when shared, and sky fact checks check body, sign and phase per kind before running. Every published tool definition, panel address and consumer ZIP is unchanged. Its tools are unchanged, and Developer 0.3.67 and Zodiacs 0.7.3 keep their bytes.

Zodiacs 0.7.4 (built on 8 December 2026 at the owner's request, after the 0.7.3 card audit; it is uploaded and submitted only with his yes) opens every card on a shorter first screen: the picture as a band across the top, the answer first with its reading confidence label where it has one, one or two one-tap next steps that send a question to the chat as the person's own message, and the rest in a fold. The panels load their fonts from zodiacs.org, with each face's inline copy added only if that file fails, and five panels move to `features-v6`, `horoscopes-v10`, `occasions-v13`, `readings-v13` and `v14` and `chart-studio-v9`, with every earlier address still served (`sky-events-v7` stays). `check_sky_fact` names a major sky event of the 48 hours after the moment checked and its description says it answers when a planet next turns, `get_upcoming_events` is titled "Coming up in the sky", and `get_compatibility` takes how two people know each other, giving friends, family or colleagues how they tend to interact and, when neither is a famous person, one question to ask each other, with no overall score, attraction or long-term stability on their card; its description and the bundled skill say a reply about them leaves out the overall score, its verdict, attraction and long-term stability. The published definitions change in 30 places across eleven of the thirteen (all but `get_capabilities` and `get_sky`), as `src/ai-tools/published-tools.ts` records (`as074`). Developer 0.3.69 is rebuilt from that source with unchanged local tools. Zodiacs 0.7.3 and Developer 0.3.68 keep their bytes.

Current candidates are **Zodiacs 0.7.4** and **Zodiacs Developer 0.3.69**;
`manifest.json` identifies their archive and member hashes. Earlier ZIPs are
historical artifacts. The consumer ZIP includes portable, Codex and Claude
manifest files; its shared `.mcp.json` declares HTTP transport. The production
MCP URL remains unchanged. Zodiacs 0.5.0 added seven tools that share the
occasions panel, and 0.6.0 and 0.6.1 added six more, for 19. See [the 0.4.0 audit](../../docs/platform/zodiacs-ai/AUDIT-0.4.0.md)
for the last audited acceptance evidence and outstanding release gates.

The October 8 integration retains main's developer 0.3.3 ZIP at its existing path. The earlier PR-carried 0.3.3 bytes are also retained at `history/zodiacs-developer-0.3.3-before-20261008-main.zip`; those two inherited variants have different digests. New combined developer sources used 0.3.6, preserving both inherited byte sequences. Developer 0.3.7 bundles engine 1.0.0, published on npm, and its recipes install 1.0.0 from npm; 0.3.6 and earlier ZIPs keep their bytes. Developer 0.3.14 bundles engine 1.1.0-rc.1, a vendored candidate not on npm, and its recipes still install 1.0.0 from npm; 0.3.13 and earlier ZIPs keep their bytes.
