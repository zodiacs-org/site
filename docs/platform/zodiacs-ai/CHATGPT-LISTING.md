# Zodiacs in ChatGPT's directory

Status: **Published**

Recorded on 8 December 2026 for ZOD-446, when `/apps/chatgpt/` became the
live app's landing page and `/apps/` stopped calling the ChatGPT listing "in
review". The claims ledger's `product.ai-chatgpt-listing-live` cites this
record.

| | |
| --- | --- |
| Listing | https://chatgpt.com/plugins/plugin_asdk_app_6ad073182c5c8191ac05ef000b65058c |
| Live version | 0.7.3, approved by OpenAI and published in ChatGPT's directory on 8 December 2026 |
| Developer | Zodiacs LLC |
| Category | Entertainment |
| Subtitle | Check the sky. Compare charts. |
| Server | https://zodiacs.org/mcp, reporting 0.7.3 with 27 tools on 8 December 2026 |
| Checked by | Dias, 8 December 2026, and two browser sessions on the live listing the same day |

The 0.7.3 update was submitted to OpenAI on 8 December 2026, and Dias
confirmed the same day that it had passed review and was live. Both browser
sessions that opened the listing that day saw "Version 0.7.3", the subtitle
"Check the sky. Compare charts." and the three starter prompts below.

Before it, Dias published the 0.7.0 package, approved by OpenAI, on
3 December 2026; the dated entry for it is in draft PR #1335, which adds it to
`RESUBMISSION-0.6.0.md`. Before that, the 0.6.6 package was approved and live
in the directory (`RESUBMISSION-0.6.0.md`, 2 December 2026).

The listing shows three starter prompts: "Is Mercury retrograde right now?",
"Which famous people share my Sun or Moon sign?" and "Can my friend and I
compare our charts and find something to talk about?", as
`plugins/zodiacs-sky/plugin.json` declares them.

## What the pages say

`/apps/chatgpt/` and `/apps/` say the app is live in ChatGPT, approved by
OpenAI and published in ChatGPT's directory, by Zodiacs LLC. That wording
names no version, so a later update leaves it true. The card pictures on
`/apps/chatgpt/` are captures of the live 0.7.3 panels
(`tests/apps-chatgpt-showcase-capture.ts`, checked byte for byte against
`https://zodiacs.org/mcp` on 8 December 2026), and the page names 0.7.3 once,
for them. The sky fact card is new in 0.7.3; with the 0.7.3 update live, the
hero's caption calls it "A real Zodiacs card, as ChatGPT shows it", checked at
14:00 UTC on 8 December 2026. The FAQ still says that cards depend on the
ChatGPT version and device, and that where a card is not shown the answer
comes as text.

When a later update is approved, record its version and date here. When the
listing changes (its address, developer, category or starter prompts), update
this record, the two pages and the ledger claim together.
