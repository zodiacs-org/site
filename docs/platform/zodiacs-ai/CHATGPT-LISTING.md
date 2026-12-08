# Zodiacs in ChatGPT's directory

Status: **Published**

Recorded on 8 December 2026 for ZOD-446, when `/apps/chatgpt/` became the
live app's landing page and `/apps/` stopped calling the ChatGPT listing "in
review". The claims ledger's `product.ai-chatgpt-listing-live` cites this
record.

| | |
| --- | --- |
| Listing | https://chatgpt.com/plugins/plugin_asdk_app_6ad073182c5c8191ac05ef000b65058c |
| Approved and published | OpenAI approved the Zodiacs app, and Dias published it in ChatGPT's directory on 3 December 2026 |
| Developer | Zodiacs LLC |
| Category | Entertainment |
| Subtitle | Check the sky. Compare charts. |
| Server | https://zodiacs.org/mcp, reporting 0.7.3 with 27 tools on 8 December 2026 |
| In review | The 0.7.3 package update, submitted to OpenAI on 8 December 2026 |
| Checked by | Dias's session, 8 December 2026 |

The update Dias published on 3 December was the 0.7.0 package, approved by
OpenAI; the dated entry for it is in draft PR #1335, which adds it to
`RESUBMISSION-0.6.0.md`. Before that, the 0.6.6 package was approved and live
in the directory (`RESUBMISSION-0.6.0.md`, 2 December 2026).

The listing shows three starter prompts: "Is Mercury retrograde right now?",
"Which famous people share my Sun or Moon sign?" and "Can my friend and I
compare our charts and find something to talk about?", as
`plugins/zodiacs-sky/plugin.json` declares them.

## What the pages say

`/apps/chatgpt/` and `/apps/` say the app is live in ChatGPT, approved by
OpenAI and published by Zodiacs LLC. They name no version in that claim: the
hosted server already answers as 0.7.3, while the 0.7.3 package is in review.
The card pictures on `/apps/chatgpt/` are captures of the live 0.7.3 panels
(`tests/apps-chatgpt-showcase-capture.ts`, checked byte for byte against
`https://zodiacs.org/mcp` on 8 December 2026). The sky fact card is new in
0.7.3; whether ChatGPT draws it before the 0.7.3 update is approved depends on
the tool definitions ChatGPT holds for the app, so the page calls it "a real
Zodiacs card" and does not say ChatGPT shows it today. Its FAQ says that where
a card is not shown, the answer comes as text.

When the 0.7.3 update is approved, record the date here. When the listing
changes (its address, developer, category or starter prompts), update this
record, the two pages and the ledger claim together.
