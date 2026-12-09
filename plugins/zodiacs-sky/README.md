# Zodiacs plugin

The public Zodiacs plugin, version 0.7.5: one onboarding skill and a remote MCP
connection to `https://zodiacs.org/mcp`, which is live and offers the 27
read-only tools below.

## What it offers

| Tool | Title people see | Panel |
|---|---|---|
| `get_upcoming_events` | Coming up in the sky | Sky calendar, up to 92 days |
| `get_sky` | Sky right now | None |
| `check_sky_fact` | Check a sky fact | Features panel, inline |
| `get_horoscope` | Horoscopes | Horoscopes for the reader's own day or week |
| `open_chart_studio` | Chart Studio | An interactive birth chart the person fills in |
| `get_capabilities` | What Zodiacs can do | None |
| `get_compatibility` | Compare two charts | Occasions panel |
| `find_chart_twins` | Chart twins | Occasions panel |
| `get_famous_chart` | A famous birth chart | Occasions panel |
| `get_birthday` | Your birthday | Occasions panel |
| `get_occasion_sky` | The sky on a day | Occasions panel |
| `get_life_milestones` | Life milestones | Occasions panel |
| `get_sky_calendar` | Sky calendar for your calendar app | Occasions panel |
| `get_natal_chart` | Birth chart readout | Readings panel, inline |
| `get_horoscope_period` | Monthly, yearly and weekly horoscopes | Readings panel, inline |
| `get_chinese_zodiac` | Chinese zodiac | Readings panel, inline |
| `get_personal_transits` | Your transits | Readings panel, inline |
| `explain_astrology` | Astrology explained | Readings panel, inline |
| `find_birthplace` | Find a birthplace | None |
| `get_year_score` | Year Ahead Score | Features panel, inline |
| `get_solar_return` | Your solar return | Features panel, inline |
| `get_numerology` | Numerology numbers | Features panel, inline |
| `find_good_days` | Find good days | Features panel, inline |
| `get_vedic_signs` | Vedic signs | Features panel, inline |
| `get_retrograde_for_me` | Retrogrades for you | Features panel, inline |
| `get_astrocartography` | Your map lines | Features panel, inline |
| `get_personal_day` | Your day | Features panel, inline |

The first six need no switch beyond `ZODIACS_MCP_ENABLED=1`. The sky calendar
opens `ui://zodiacs/sky-events-v7.html`, the horoscopes
`ui://zodiacs/horoscopes-v10.html` and Chart Studio
`ui://zodiacs/chart-studio-v9.html`.

Seven were introduced in 0.5.0. They share the current panel
`ui://zodiacs/occasions-v13.html` and are offered where
`ZODIACS_OCCASIONS_ENABLED=1`. Production has them enabled. The comparison,
chart-twin, birthday, occasion and milestone tools
take the dates, times and places a person gives in the conversation, calculate
from them for that call and keep none of them; the famous-chart and calendar
tools take no personal details.

The five after them were introduced in 0.6.0 and are offered where
`ZODIACS_COVERAGE_ENABLED=1` joins the occasions switch. Production has it on.
They open the inline readings panel `ui://zodiacs/readings-v13.html`. The
natal chart, transit and Chinese zodiac tools take a birth date (and, for the
first two, an optional time, time zone and coordinates) for that call only and
keep none of it; the period horoscope and explainer tools take no personal
details.
The `find_birthplace` tool is offered with them: it turns a town or city name
into coordinates and a time zone from the GeoNames list bundled with Zodiacs.

The sky fact check (since 0.7.3) and the last eight open the inline features
panel `ui://zodiacs/features-v6.html`; the sky fact check needs no switch, and
each of the eight joins the occasions and coverage switches with its own: `ZODIACS_YEAR_SCORE_ENABLED=1`,
`ZODIACS_SOLAR_RETURN_ENABLED=1`, `ZODIACS_NUMEROLOGY_ENABLED=1`,
`ZODIACS_GOOD_DAYS_ENABLED=1`, and `ZODIACS_PERSONAL_TOOLS_ENABLED=1` for the
Vedic signs, retrogrades, map lines and Your Day. Production has them all on,
and the plugin lists them from 0.7.0. Numerology is a separate tradition from
astrology, and every numerology answer says so.

Only the five tools that answer a call with no details offer a launcher:
`get_upcoming_events`, `get_horoscope`, `open_chart_studio`,
`get_sky_calendar` and `get_chinese_zodiac`. `get_horoscope` is the one
global launcher; the other four open from a conversation. Every earlier panel
address is still served, so a conversation that names one keeps working.

Since 0.7.4 a card opens on a short first screen: the picture as a band across
the top, the answer, and its next step as one or two taps that send the
question to the chat as the person's own message; the rest folds away. Every
panel with type of its own loads its fonts from zodiacs.org first, with a copy
inside the panel as the fallback.

## Starter prompts

The listing offers three starter prompts, and the server lists the same three
as MCP prompts, with no arguments:

- "Is Mercury retrograde right now?"
- "Which famous people share my Sun or Moon sign?"
- "Can my friend and I compare our charts and find something to talk about?"

A server without `find_chart_twins` and `get_compatibility` offers "Show
today's horoscope for my sign" (or "Where is the Moon right now?" without
horoscopes) and "Build my birth chart from my birthday" in place of the last
two, so every prompt it lists is one it answers. Under the Horoscopes panel's
sign picker the same three questions are one tap away; until the host has
settled that the reading is not for someone under 18, the third asks how two
Sun signs get along as friends instead.

## Privacy and horoscopes

Zodiacs never stores or logs birth details. Links never carry a birth year,
a birth time, a birthplace or the names you give; a birthday link carries
only the month and day. Ask before using someone else's birth details.

No account is needed. Horoscopes come from
`src/data/horoscope-window.json`, which the daily publication rebuilds each
night with the editions for the day before, the day of and the day after, so
every time zone has its own "today".

## Packaging and testing

From the site checkout, `npm run ai:build` regenerates the server bundle and
panels, `npm run ai:check` verifies them and `npm run ai:package` creates the
review ZIP (root `plugin.json`, `mcp.json`, the skill, icon and notices).
Credentials and domain-verification tokens belong outside the ZIP.

Before submitting a version, run the pre-submission gate in Chrome
(`CHATGPT_GATE=1 npx vitest run tests/chatgpt-plugin-gate.spec.ts`), which
serves `/mcp` on 127.0.0.1 with production's switches, runs the review cases
the plugin declares and draws the panels. Then test it in ChatGPT developer
mode against an HTTPS staging deployment, and record the walkthrough the
review needs. The history of earlier review candidates is in
`docs/platform/zodiacs-ai/`.
