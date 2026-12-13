# Publisher review package

## Zodiacs 0.7.5 approved, 9 December 2026, and live, 10 December 2026

Published. Dias approved Zodiacs 0.7.5, with the local Developer 0.3.70, on
9 December 2026. `zodiacs-sky-0.7.5.zip` is published and live in ChatGPT's
directory, as a browser session on the listing verified on 10 December 2026,
when `https://zodiacs.org/mcp` reported 0.7.5 with 27 tools
(`CHATGPT-LISTING.md`). `zodiacs-developer-0.3.70.zip` remains a local package.

Zodiacs 0.7.5 returns only the communication score and its headline for
friends, family and colleagues, and a reply about them gives no overall score,
verdict, attraction or long-term stability. Sign and retrograde checks default
to the server clock when both the instant and date are omitted, with their
times in the zone given, or else the assistant's. Ingress and Moon phase
checks still require a date. All panel addresses are retained.

- `zodiacs-sky-0.7.5.zip`, 231,638 bytes, SHA-256 `1c902a57ad3c0508a9a679a2c1ca2fff70513014cf9a5c1ee824f479edfea2fd`
- `zodiacs-developer-0.3.70.zip`, 11,094,347 bytes, SHA-256 `b343f2bc94ad6a53937ec24ef6b64a49489cf5b2fcb4315613c2a824b03e7072`

Note added 11 November 2026: the packet below was current on 15 October.
The current one is Zodiacs 0.6.6, submitted on 7 November and in review
(`RESUBMISSION-0.6.0.md`). The hosted server reports 0.6.6 and offers 19
read-only tools; `claude-directory/LISTING.md` states the Claude listing's
current state at its top.

Note added 13 November 2026: the hosted server now reports 0.6.7, with
plainer descriptions for all 19 tools. 0.6.6 stays the
version in OpenAI review; 0.6.7 goes to OpenAI only after that review ends,
and only with Dias's yes (`RESUBMISSION-0.6.0.md`).

Note added 18 November 2026: Zodiacs 0.6.8 is now the version prepared for
the resubmission to both directories
(`integrations/packages/zodiacs-sky-0.6.8.zip`). It carries the invented
examples in the tools' field descriptions and two review cases with invented
details (a reader in Mexico City, and a wedding in Lisbon on 18 September 2027
at 16:30). No tool, schema or behaviour changes. It has not been submitted.

Note added 8 December 2026 and updated 9 December 2026: Zodiacs 0.7.4 is
prepared locally for the next submission
(`integrations/packages/zodiacs-sky-0.7.4.zip`, 231,206 bytes, SHA-256
`f177b79a106c77cbf4b8b0302c15bbc8ad89244faf1e8ba87c639209f9dffa40`; Developer 0.3.69,
`zodiacs-developer-0.3.69.zip`, 11,093,471 bytes, SHA-256
`f4a6b1ff1785e40e1910ccf9d96ae378f23e5d74d2a546fcefc9d349842e3a42`). Every card opens on a
shorter first screen with one-tap next steps, the panels load their fonts from
zodiacs.org, and the sky fact check, the sky calendar's title and the chart
comparison gain what `PORTAL_REVIEW.md` records. Its listing words and review
cases are 0.7.3's. On 9 December 2026 Dias delegated its final approval,
covering the 30 `as074` changes, the update to the bundled `explore-the-sky`
skill and the 0.7.4 copy, so it is ready to merge and go live at
`https://zodiacs.org/mcp`. It has not been uploaded to the OpenAI portal, and
nothing has been attested or submitted there.

Note added 7 December 2026: Zodiacs 0.7.3 is prepared locally for the next
submission (`integrations/packages/zodiacs-sky-0.7.3.zip`, 229,415 bytes, SHA-256
`828711709bb8663998afc7490f5177629bd0cc2918a59a2d75bb5bce5971a031`). It gives the sky fact
check, the first starter prompt's tool, a Zodiacs card in the feature cards'
panel (`features-v5`), with the fact in one line, a retrograde check's next
turn and one next step in its answer. Its listing words and review cases are
0.7.2's. It has not been uploaded or submitted: that waits for Dias's yes, and
`PORTAL_REVIEW.md` records what it changes.

Note added 4 December 2026 and updated 7 December 2026: Zodiacs 0.7.2 is
prepared locally for the next submission
(`integrations/packages/zodiacs-sky-0.7.2.zip`, 228,725 bytes, SHA-256
`32aba6b0b91a0a55f096595319ee37a11ee08865a6685e7961339b4df515462f`). Its listing (ZOD-449)
has the subtitle "Check the sky. Compare charts." and the starter prompts
"Is Mercury retrograde right now?", "Which famous people share my Sun or
Moon sign?" and "Can my friend and I compare our charts and find something
to talk about?", which the server also lists as MCP prompts. `get_horoscope`
opens the `horoscopes-v9` sign picker as the one global launcher, with the
same three questions one tap away under it; the sky calendar panel is
`sky-events-v7` and Chart Studio is `chart-studio-v8`. A birth date less
than 13 years ago is refused first, in the same words on `/mcp` and in a
direct call. Its README names the 27 tools production lists and each panel's
current address. The five positive and three negative review cases are
unchanged, and the real Chrome gate (`CHATGPT_GATE=1`) passes against it,
with `/mcp` serving production's 27 tools. Dias approved its changes on
5 December 2026 and the listing's ZOD-449 words and starter prompts on
7 December 2026. It has not been uploaded or submitted: that waits for his
yes, and `PORTAL_REVIEW.md` records what it changes.

## Current release packet — 15 October 2026

The consumer listing is **Zodiacs — Birth charts & horoscopes**.
`integrations/packages/zodiacs-sky-0.5.0.zip` was uploaded and submitted on
15 October 2026 after the owner confirmed all six final attestations. It includes the remote MCP
at `https://zodiacs.org/mcp`, the current description, five positive and three
negative cases, and the 0.5.0 demo URL. The hand-authored submission JSON keeps
the same name, subtitle, cases and demo URL as a form reference.

Production now offers thirteen read-only tools. Staging, host acceptance,
production calls, the privacy disclosure and anonymous usage counts were
verified before preparing this packet. `WALKTHROUGH.md` records the actual
three-card demo and its capture limitations.

The owner confirmed the previous public plugin was deleted and requested a
new plugin identity. This supersedes the earlier instruction to update the
old identity. The replacement was submitted under the verified Zodiacs LLC
business identity, with admin@zodiacs.org as public contact. The portal shows
0.5.0 in review, not published. `PORTAL_REVIEW.md` records the identity, scans
and submission confirmation; `claude-directory/LISTING.md` records the reviewer
notification sent for the existing connector.

The older package details below are dated history, not the 0.5.0 upload plan.

## Earlier packet — 6 October 2026

Updated 2026-10-06 against OpenAI's [submission reference], [package guide] and
[plugin guidelines]. This packet prepares owner review; it does not authorize
submission, attestations, merge, publication or production activation.

[submission reference]: https://developers.openai.com/plugins/deploy/submission
[package guide]: https://developers.openai.com/plugins/build/plugins
[plugin guidelines]: https://developers.openai.com/plugins/plugin-guidelines

## Distribution decision

| Offering | Current package | Public-directory route |
| --- | --- | --- |
| Zodiacs Sky | `integrations/packages/zodiacs-sky-0.3.4.zip`; portable manifest, one remote MCP, one skill | First public candidate. Its configured stable URL is `https://zodiacs.org/mcp`, currently disabled pending release review. |
| Zodiacs Developer | `integrations/packages/zodiacs-developer-0.3.2.zip`; nine local stdio tools and three skills | Local/private distribution remains supported. Public submission requires a remote HTTPS server or specific OpenAI support for local MCP distribution. Do not silently move personal chart calculations to a server. |
| Sky Watch and older custom profiles | Private ChatGPT app-reference ZIPs | Private testing only. ZIPs with `apps` / `.app.json` references or lifecycle hooks cannot currently be submitted. These are not public-release archives. |

The [local-to-directory guidance](https://developers.openai.com/plugins/guides/submit-claude-plugin)
requires a stable public HTTPS endpoint for the ordinary MCP submission route.
Do not strip Developer's MCP merely to pass a skills-only upload: an MCP cannot
currently be added to an existing skills-only plugin. Any genuinely skills-only
offering would need its own clear scope and owner decision.

Package 0.3.2 preserves the corrected metadata and adds local chart-record export
recovery for embedded hosts. Runtime reports 0.3.0; bundle digests identify the UI revision. The v2 Studio
resource avoids stale host HTML while v1 stays readable during tool refresh. The runtime's vendored
engine is rc.17, not an npm release. External developer recipes use published
rc.16. `integrations/packages/manifest.json` records current archive and member
hashes. Old archives and dated evidence do not establish the current candidate's
acceptance. Installed-package observations are dated evidence; an already-open chat
may retain an older process until the host reloads.

## Corrected package metadata

- Sky has three unique starter prompts, each at most 128 characters.
- Exactly five positive and three negative Sky review scenarios are packaged.
  One scenario covers capabilities plus an explicit sky calculation, retaining
  coverage of all six tools. Chart Studio remains a full positive scenario.
- Current release notes distinguish package, runtime and engine versions.
- Each package declares an included onboarding skill. The generator preserves
  onboarding, review and publication fields in the appropriate portable and
  Codex compatibility locations. The portable `extensions.com.openai` object
  takes precedence; its fields are not merged with a compatibility overlay.
- Company, icon, website, support, privacy and terms fields are present. The
  directory publisher name still comes from the verified identity selected in
  the portal, not merely from `developerName`.
- Sky 0.3.4 declares the new synthetic native walkthrough at
  `https://zodiacs.org/assets/ai/review/zodiacs-sky-0.3.4.mp4`. It is included in
  the site release candidate; verify public HTTP 200 and its digest before upload.
  [WALKTHROUGH.md](./WALKTHROUGH.md) records private-preview scope and limitations.
- Reviewer credentials and private sign-in instructions remain outside ZIPs.
  Country targeting is omitted to preserve the portal's existing selection.

The older `integrations/chatgpt/chatgpt-app-submission.json` is a synchronized
reference packet, not the current ZIP upload format. Its annotation explanations
are retained as internal rationale; current review does not require annotation
justifications. Automated package checks do not replace dashboard scans.

## Required current walkthrough and scenarios

Run the exact five packaged positive scenarios and three negative scenarios on
the final connected candidate, including desktop and mobile UI. Record actual
outputs and explain any mismatch before submission. A scenario declaration is
not evidence that it passed. The current walkthrough must demonstrate Chart
Studio and the public-sky cases, with synthetic inputs only.

`evidence/chatgpt/host-capture-walkthrough.mp4` is historical rc.15 evidence: a
40-second reel of actual host captures, not a continuous recording and not proof
of the current candidate. Preserve it for history, but do not use it as the
current submission video. Add a reviewer-accessible recording URL only after
recording and verifying the current experience.

The base Sky package is anonymous and needs no reviewer login. Sky Watch is
separate and authenticated. Before any future Watch submission, prepare a
fully featured dedicated sample account that works immediately without MFA,
email/SMS approval, magic links or private-network access. Enter its credentials
and sign-in instructions only in the secure Review details form. Do not use a
real user's account or weaken the general login policy to manufacture access.
Keep that account available for later reviews.

## Portal sequence and stable endpoint

1. Use `https://platform.openai.com/plugins`. Confirm the owning organization
   and project, submission permissions and verified publisher identity.
2. Select the existing intended plugin when updating; upload its complete ZIP.
   Include the MCP in the initial public draft. Inspect Metadata & Skills and
   required skill scan findings; fix package source and upload a new version.
3. Connect the one supported remote MCP. Confirm its final URL before creating
   the public integration: the current update flow cannot change an existing
   MCP URL without support. A temporary preview URL is not the release endpoint.
4. Complete the exact domain challenge, authentication if applicable and tool
   scans. Resolve required setup/validation failures. Record the live and held
   tool definitions; a connected private profile is not a public approval.
5. Verify imported five/three cases, current walkthrough and release notes.
   Credentials belong only in Review details. Package-managed values must be
   changed through a new ZIP; explicit scalar values reapply on submission.
6. Present the concrete release packet to the owner for the reserved review and
   attestations. Only one review can be active per plugin. Approval and public
   publication are separate steps; the owner chooses when to publish.

Business verification is approved for Zodiacs LLC and the daily identity monitor
is paused. Sky 0.3.3 is uploaded to a public-submission draft, its category issue
is resolved and its skill check passed. Domain setup, tool scans and the current
walkthrough upload remain incomplete. The new 0.3.4 video and ZIP are prepared locally.
The draft is not submitted or published. See
[PORTAL_REVIEW.md](./PORTAL_REVIEW.md) for actual portal findings and identifiers.
Public URLs must be accessible and identify the same publisher at final review.

## Domain challenge

When the portal supplies a challenge, record its exact URL and token privately.
Serve HTTP 200 with `Content-Type: text/plain; charset=utf-8` at the indicated
HTTPS origin's `/.well-known/openai-apps-challenge`. The body must be exactly the
token, without JSON, quotes, a token list or an added newline.

The base must be the MCP hostname or an eligible parent domain. Inspect any
existing challenge first. Do not replace another plugin's token; use an allowed
parent origin or distinct hostname, or contact support if neither is possible.
Verify the public response after the approved deployment. The exact portal-issued public challenge is included in the release candidate;
it is outside the plugin ZIP and must be checked against the live response.

## After publication

Metadata, assets and skills need a new complete versioned ZIP and the applicable
review/publication flow. Hosted MCP changes are scanned daily after initial
publication; Rescan can request an earlier check. Eligible tool updates can go
live after automated checks without a ZIP or a separate publish click.

Therefore a production server deployment is a potential public behavior change.
Keep the server compatible with the currently approved schemas until new
metadata is live. New tools remain unavailable until approved; held updates
leave the previous approved metadata active; removals take effect after a scan.
Stage and validate server changes before the owner-reserved production deploy,
then inspect scan findings and live availability. Do not advertise unapproved
new tools. An appeal pauses automatic MCP updates; correct valid findings and
rescan rather than filing a speculative appeal.

## Remaining release evidence

- Complete the remaining native acceptance and current walkthrough.
  [Observed host evidence](evidence/native-2026-10-06/README.md) now covers
  public-sky routing, Studio interaction, explicit sharing and manual record
  copying. Native event discovery, subscription, callback verification and stop
  pass; actual arrival, automatic renewal and worker cancellation remain unverified.
- Stable enabled endpoint, domain proof and portal tool scans; publisher identity is approved.
- Exact final commit/CI, package hashes, privacy/support reachability, rollback
  and measured capacity/cost review.
- Owner-reviewed usefulness evidence for the 9/10 product target. The small
  consenting beta in [BETA_REVIEW.md](./BETA_REVIEW.md) is our proposed quality
  plan, not an OpenAI requirement to recruit a specified number of testers.
  No testers or results currently exist; never substitute synthetic checks.

The owner handles identity documents, personal sign-in and policy attestations.
See [LAUNCH.md](./LAUNCH.md), [READINESS.md](./READINESS.md) and
[SKY_WATCH.md](./SKY_WATCH.md) for operational and private-preview gates.
