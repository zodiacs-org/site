# Analytics

The analytics layer is a frozen, cookieless allowlist shim in
`src/layouts/Base.astro`. It forwards events to a Plausible-compatible script
only when `PUBLIC_PLAUSIBLE_SCRIPT_URL` is set. `PUBLIC_PLAUSIBLE_ENDPOINT`
optionally selects a first-party/self-hosted endpoint, and
`PUBLIC_PLAUSIBLE_DOMAIN` optionally supplies the site identifier. With the
script URL unset, the script is absent and `zodiacsAnalytics.track` is a
silent no-op.

The script is also absent from noindex pages, routes marked with Base's
`privateSurface` prop (including `/ask/`), and the account-v2 private preview.
The Guide exclusion is route- and tab-session-scoped rather than a site-wide
kill switch. `/ask/` never loads the remote script. On another consumer page,
opening Guide marks the browser tab private and reloads that document once.
The reloaded page skips the remote script, then reopens Guide, so the analytics
runtime and the private drawer never share a document. The tab remains private
for later pages in the same session. If session storage is unavailable, Guide
opens on the private `/ask/` route instead. Static Registry-wing pages that
host the Guide launcher remain analytics-free.

## Privacy invariant

Events carry fixed enums, counters, and booleans only. No birth data, free
text, identifiers, query strings, URL fragments, chart positions, email
values, or wallet addresses are forwarded. The shim replaces the browser URL
with its canonical path, always sets the outbound referrer to `null`, drops
events and property keys outside the allowlist, and drops string values longer
than 32 characters.

Never add an event or property that could carry a birth date, time, place,
coordinates, pasted address, or anything a visitor typed. A change to the
event list or its closed values needs the owner's dated yes and, when it
changes what is counted, the privacy page's description in the same change. The integration
uses no cookies, pixels, persistent/browser fingerprinting, or session
recording.

## Plausible daily-deduplication decision

Accepted on 2026-08-01, with a deliberately narrow boundary: Plausible may
briefly process the request IP address and User-Agent to derive a salted
site/device/day identifier for same-day aggregate deduplication. Plausible
states that it does not store the raw IP address or full User-Agent, rotates
and deletes the salt every 24 hours, and cannot link the identifier across
days or sites. Zodiacs.org and Growth OS must never receive that identifier or
use analytics to construct visitor journeys.

With each view or event Plausible keeps the page address, the date and time, the
country, region and city it works out from the IP address, and the device type,
operating system and browser, with versions, that it reads from the User-Agent,
for as long as the subscription is active. Its script also sends, with the
canonical page address, how far down the page was scrolled and the time spent on
it. Its own counts of forms sent, outside links opened and files downloaded are
switched off in the loader, because they are not in the event list below.
Keeping these details widens the boundary accepted on 2026-08-01, which named
only the daily identifier. The six Privacy pages say what is kept
(owner-approved on 2026-12-22: "yes, use the recommended Privacy wording").
Five older sentences, on the event pages, `/vedic-signs/` and the tarot draw,
said that nothing is sent, uploaded or saved, on pages that count their views.
They now name what is not: your question, your birth details and your cards
(owner-approved on 2026-12-22: "Yes, reword all three").

This is a disclosed exception for ephemeral aggregate counting, not a claim
that analytics involves no IP processing. It remains acceptable only while:

- outbound `payload.r` is `null` and the canonical URL has no query or fragment;
- properties remain allowlisted, coarse, and free of identity or chart data;
- no persistent, cross-day, cross-site, or operator-visible visitor ID exists;
- the public privacy explanation describes the transient IP/User-Agent processing; and
- a provider-method change triggers a new privacy review before deployment.

Provider sources: [Plausible data policy](https://plausible.io/data-policy) and
[Events API reference](https://plausible.io/docs/events-api).

## Vercel Web Analytics (flagged, pageviews only)

Added 2026-09-01 as a second, cookieless pageview counter so the weekly growth
review can report visitor counts from the hosting platform. It is off in
every build until the owner both enables Web Analytics on the Vercel project
and sets `PUBLIC_VERCEL_WEB_ANALYTICS=1`; `src/lib/web-analytics.mjs` is the
single source of that flag, and the English and localized privacy pages
describe the processor only when it is on.

Boundary, in the same terms as the Plausible decision above:

- pageviews only: the directive event taxonomy below still goes to Plausible
  through `zodiacsAnalytics.track`, never to Vercel;
- the loader in `src/layouts/Base.astro` applies the same surface exclusions
  as Plausible (noindex, private surfaces, the encrypted-sync preview, a
  private Guide session), sends `credentials: 'omit'`,
  `referrerPolicy: 'no-referrer'`, and `redirect: 'error'` on both the
  `/_vercel/insights/script.js` fetch and same-origin `/_vercel/insights/view`
  beacons so application cookies and page query strings never leak via HTTP
  `Cookie` or `Referer` headers, requires a JavaScript `Content-Type` before
  running the fetched script, drops non-pageview endpoints (`/event`,
  `/session`, `/identify`, `/group`) and unknown payload fields, strips query
  strings and fragments from every pageview URL (`o`), and reduces any external
  referring site URL (`r`) to its origin only (`https://example.com/`, removing
  external paths, query strings, and fragments; same-origin referrers and
  uninspectable payloads are dropped);
- a page that can show a saved chart (`accountSurface`: the home page, Today,
  the birth chart, the Horoscopes hub and daily sign pages, transits, Moon and
  rising sign, the pair pages, solar and lunar return and the others
  `tests/analytics-account-surfaces.test.ts` finds) runs no analytics script
  while account sync v2 is on. In any language the layout sends one page view
  itself to `/_vercel/insights/view`: the path, any external referring origin
  and the version of Vercel's script whose format it follows, exactly what the
  loader above lets that script send. No code from Vercel runs there, and
  Plausible and its events stay off. Private surfaces send nothing. A page that
  cannot show a saved chart, such as `/es/today/`, keeps the loader above. A
  tab that Guide marked private sends nothing either;
  Guide marks a tab when it opens on a page that runs an analytics script, so
  opening it on one of these pages does not.
  `scripts/check-dist.mjs` fails a flag-on build in which Home, Today, the
  birth chart or Horoscopes has no page view, any page would be counted twice,
  a noindex page sends a view of its own, or, while account sync v2 is on, a
  translation is counted and its English page is not, or the other way round.
  It also fails when a page that sends its own view says that nothing leaves the
  device or that everything stays in the browser: say that the reader's details
  stay there, or that everything is calculated there. Approved by the owner:
  Home, Today, the birth chart and Horoscopes on 2026-12-19, and the whole
  English group, 116 pages that day, on 2026-12-21 ("Count all 116"), and on
  2026-12-22 the translations, 390 pages in Spanish, French, Italian,
  Portuguese and Russian that day, and later languages from their release
  ("Yes, and fix Privacy").
  Proposal A in `docs/growth/records/2026/GROWTH-2026-11-16-eight-tests.md`
  listed a narrower exclusion as its option (c), for a privacy review;
- Vercel identifies a visitor for same-day deduplication with a hash derived
  from the request (IP address and User-Agent) that is discarded after the
  day; no cookie, no persistent identifier, no cross-site identifier;
- with each view Vercel may store the date and time, the country, region and
  city, the device type, and the operating system and browser with their
  versions (https://vercel.com/docs/analytics/privacy-policy, read
  2026-12-22); the six Privacy pages say so (owner-approved on 2026-12-22:
  "yes, use the recommended Privacy wording");
- the embeds stay analytics-free (`scripts/verify-widgets.mjs` rejects a
  Vercel insights loader as it rejects Plausible).

Turning the flag on is a provider-method change under the rule above and is
recorded in `docs/growth/records/2026/GROWTH-2026-09-01-vercel-web-analytics-flag.md`.

## First-party funnel counts (ZOD-428, flagged off)

Option (b) of Proposal A in
`docs/growth/records/2026/GROWTH-2026-11-16-eight-tests.md`: the account
surfaces can use a first-party counter to total five steps by UTC day.
The counter uses no third-party analytics script or birth details. Off in every build and on the server until
`PUBLIC_FUNNEL_COUNTERS_ENABLED=1`; with it off the pages load and send
nothing (the call sites fold away at build time) and the endpoint answers 404.

| Word | Sent from | When |
|---|---|---|
| `chart_started` | `/birth-chart/` | first input in the birth chart form, or its submit |
| `chart_completed` | `/birth-chart/` | a result the form calculated is on screen (not a link, handoff or reopened saved chart) |
| `chart_saved_local` | `/birth-chart/` | `saveChart` kept the chart in this browser |
| `profile_opened_with_save` | `/profile/` | the profile dashboard opens with profile access and at least one saved chart |
| `return_today_d2_d7` | `/today/` | Today opens on the 2nd to the 7th UTC day after this browser's first `chart_saved_local` (day 0); once per browser |

- Browser (`src/lib/funnel/count.ts`, `counter.ts`): each word goes at most
  once a UTC day from a browser, only from its own English page. The request
  is a keepalive `fetch` POST to `/api/funnel/count` with the body
  `{"event": word}`, `Content-Type: application/json; version=2`, `credentials: 'omit'`,
  `referrerPolicy: 'no-referrer'`, `cache: 'no-store'`, `redirect: 'error'`.
  `sendBeacon` is not used because it always sends cookies. The browser keeps
  one record in IndexedDB with the UTC day, the steps claimed that day, the
  first save day and whether the return was claimed. The record stays on
  the device. Each tab checks the event's UTC day inside the IndexedDB
  transaction and again before dispatch. Opening the database and committing
  the claim share a two-second deadline. A blocked open, expired claim or
  storage failure drops the request. Older tabs keep their local storage
  markers. The current client honors them, and the endpoint rejects older
  clients' unversioned JSON before counting. A failed request consumes the
  claim, including the one D2 to D7 return. Only requests the server receives
  can add to a total.
- Server (`src/lib/funnel/count-api.ts`, rewritten into
  `api/compatibility.ts`): reads only the Origin, Sec-Fetch-Site, Host,
  X-Forwarded-Host, Content-Type and Content-Length headers, never a cookie,
  the IP address, the user agent or the Referer (the Origin must name the
  host serving the request: the first X-Forwarded-Host value when the
  platform sets one, otherwise Host); refuses another origin, method, type,
  query key, a body over 256 bytes, and any body other than exactly one of
  the five words; caps writes per server instance (no address involved);
  logs nothing and sets no cookie.
- Database (`supabase/migrations/20261204090000_funnel_counts_daily.sql`,
  not applied): `funnel_private.daily_counts (day_utc, scope, event, count)`,
  RLS on, no browser-role access, written only by `funnel_count_v1` as the
  service role; the table and the function both refuse any other word.
  `funnel_counts_report_v1(report_scope, report_days)` reads one scope's
  totals for 1 to 90 UTC days ending on the database's UTC date: every day
  and step, oldest first, 0 where nothing was counted. It is stable and
  security invoker, writes nothing, and only the service role may call it.
- Weekly scoreboard, with no SQL editor:
  `node scripts/funnel-counts-report.mjs [--days 1-90] [--complete-day] [--scope production|preview] [--json]`,
  with `PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in the
  environment (the same pair `scripts/guide-feedback-report.mjs` reads). It
  makes one read-only GET of the report function and prints each day, each
  week (seven days ending on the last day shown, the oldest possibly
  shorter) and the rate from each step to the next (started to completed,
  completed to saved, saved to profile, profile to returned), or all of it
  as JSON. Defaults: 7 days, production. A browser counts a step at most
  once a UTC day, so these are daily totals, not people, and the return
  trails the saves by 2 to 7 days. It never prints the key or the URL. In
  the SQL editor the same totals are
  `select * from public.funnel_counts_report_v1('production', 7);`.
- Complete days only: by default the window ends today, the database's UTC
  date, whose counts are still coming in. `--complete-day` ends it on
  yesterday, the last complete UTC day, so a weekly scoreboard
  (`--complete-day --days 7`) has no half-counted last day: run on
  2026-12-07, it covers 2026-11-30 to 2026-12-06. The script asks the report
  function for one more day than it shows and leaves out the last one, the
  database's today, so the cut follows the database's clock, not the clock
  of the machine running the script. The function's window is at most 90
  days including today, so `--days` takes 1 to 89 with `--complete-day`.
  The text names the window as complete UTC days and says which day was
  left out. In the JSON, `completeDay` says whether the option was given and
  `today` is the database's UTC date: the last day shown without the
  option, the day left out with it. The function takes no end date, so
  there is no `--until`; the script refuses it as an unknown option, with
  or without `--complete-day`. In the SQL editor the same complete days are
  `select * from public.funnel_counts_report_v1('production', 8) where day_utc < (now() at time zone 'UTC')::date;`.
- Switch-on, each step the owner's: apply the migration; set
  `PUBLIC_FUNNEL_COUNTERS_ENABLED=1` in production and redeploy (the privacy
  page describes the counts only while it is set); optionally add a Vercel
  Firewall rate-limit rule on `/api/funnel/count`.
- Privacy leak test (`tests/privacy-leak.spec.ts`, run by hand): by default
  it requires zero writes to the site's own host. When testing a flag-on
  build, pass the same flag to the test process. Every write must then be an
  exact count (`tests/privacy-leak-allowlist.ts`): a POST from the page, not
  its service worker, to `/api/funnel/count` on the page's own origin with
  no query or fragment; a body that is byte for byte `{"event":"<word>"}`
  for one of the five words; `Content-Type: application/json; version=2`;
  no cookie and no Referer in the full network headers; an Origin, when
  sent, that is the page's own and a `Sec-Fetch-Site`, when sent, of
  `same-origin`; and no header a browser does not add by itself. The natal
  flow then expects one start and one completion count, and the
  compatibility and invitation flows still require zero writes. Any other
  write, extra field, unknown word, query, cookie or added header fails, and
  with the flag off so does an exact count. `npm test` runs the allowance's
  own checks (`tests/privacy-leak-allowlist.test.ts`).

## Directive event taxonomy

| Event | Props | Fired when |
| --- | --- | --- |
| `chart_computed` | `mode`, `source` | A browser-computed or positions-only shared chart renders; `source` is `fresh`, `shared_details`, or `shared_positions` |
| `chart_saved` | `source` | A chart or comparison is saved locally |
| `compat_computed` | `source` | A compatibility comparison renders |
| `email_subscribed` | `placement`, `source` | An anonymous week-ahead opt-in request is accepted; the closed values are under "Growth test events" |
| `share_card_downloaded` | `variant` | A locally rendered PNG is downloaded or shared |
| `widget_embed_copied` | `widget`, `mode` | Embed code is copied from the widget generator |
| `registry_visit` | — | The Registry catalogue loads |
| `verifier_used` | `chain`, `outcome` | Paste-address verification completes |
| `terminal_view_switch` | `surface`, `direction` | A visitor follows the visible Terminal view switch or the saved-preference banner |
| `sdk_click` | `source`, `destination` | A Registry or astrology surface opens SDK documentation |
| `thesis_click` | `source` (`astrofolio` or `fomo`) | Fired on the Fomo thesis link when analytics is enabled. The Astrofolio page omits analytics. |
| `wallet_chart_computed` | `chain`, `holds_registry_asset` | A feature-flagged wallet chart renders |

`verifier_used` never includes the pasted address, and `email_subscribed`
never includes the email or selected sign.

`terminal_view_switch` accepts only `header` or `preference_banner` for
`surface`, and only `consumer_to_pro` or `pro_to_consumer` for `direction`.
It never records the selected sign, destination URL, stored preference, or
banner-dismissal state.

## Growth test events

Approved by the owner on 2026-11-12 (18:27 Bangkok) for the eight growth
tests, T1 to T8 (their pass and fail numbers are in the scoreboard,
`docs/growth/records/2026/GROWTH-2026-11-16-eight-tests.md`, added by P6.2):
a fixed list of events that records no email address, no star sign or Sun
sign, no birth date, time or place, no name and nothing typed. Every property
below has a closed list in `src/lib/analytics-config.mjs`; any other value,
any other property, any string over 32 characters and any unlisted event are
dropped, in `src/lib/analytics.ts` and again in the shim in `Base.astro`.
`src/lib/analytics.test.ts` holds that to be so for each of these events.

**None of the nine new events fires yet** (the two email events already
fire, now with closed placement and source values). The pages that call the
new events arrive in later changes, each of which adds its call and nothing else to this contract.

| Event | Props and closed values | Fires when |
| --- | --- | --- |
| `email_capture_viewed` | `placement`: `chart`, `horoscopes`, `footer`, `note_page`, `good_days`, `year_score`, `birthday_card`; `source`: the arrival list | A sign-up form first comes into view on a page (once per page view) |
| `email_subscribed` | `placement` and `source`, the same lists | The sign-up request is accepted |
| `good_day_check` | `use`: `first`, `second`, `more`; `source`: the arrival list | A good-day check finishes and shows its days |
| `good_day_calendar_add` | `source`: the arrival list | A visitor adds a day the check found to a calendar |
| `year_score_completed` | none | A Year Ahead Score result is shown |
| `year_pack_cta` | `surface`: `year_score`, `year_sky`, `birthday_report`, `birthday_card` | A visitor follows the year pack offer from that page |
| `year_pack_unlocked` | `kind`: `self`, `gift` | A year pack opens, for the buyer or from a gift code |
| `birthday_card_made` | `source`: `direct`, `card` | A birthday sky card link is made; `card` when the maker arrived from someone else's card |
| `birthday_card_arrival` | none | A birthday sky card link is opened |
| `birthday_reminder_added` | none | A birthday reminder is added to a calendar |
| `birthday_gift_cta` | none | A visitor follows the gift offer on a birthday card or report |

The two email events had only an open `placement` before; it is now closed,
and the site's existing forms send `chart`, `horoscopes` and `footer`, which
stay on the list. A form that sends no placement, or another one, is still
counted, without the property.

**Arrival source.** The `source` list is `direct`, `video`, `chatgpt`,
`assistant`, `card`, `app`, `note`. A link the site gives out may end in
`?ref=` and one of the six words after `direct`. The inline script in
`src/layouts/Base.astro` takes `ref` off the address as the page opens (as it
always has) and, when the word is on the list, keeps that word in session
storage (`zodiacs.arrival-source.v1`) for this browser tab only. Any other word
is dropped and never stored. A later page reads it with `readArrivalSource()`
from `src/lib/arrival-source.ts`, which answers `direct` when the tab holds no
listed word. It is a category shared by everyone who followed that kind of
link: no identifier, no free string, and gone when the tab closes.
A shared result page under `/share/` is drawn by the server outside
`Base.astro` and has no script: it accepts the same six words (any other word
opens it without its result), keeps `ref` in the address it was opened with,
and does not pass the word on to its links. The next page opened from it
arrives without `ref`, so `Base.astro` leaves the tab as it was: a listed
word the tab already holds (say `video` from an earlier link) is kept, and
the visit counts as `direct` only when the tab holds no listed word.
`assistant_arrival` is unchanged and still counts only `chatgpt` and
`assistant`.

**Use bucket.** `good_day_check`'s `use` comes from `countGoodDayCheck()` in
`src/lib/use-count.ts`: a count in this browser's local storage
(`zodiacs.good-day-checks.v1`) that stops at 3, so the device holds at most
"a later one", never a history or a date. Only the bucket word goes into the
event. No identifier of any kind is created, and the count is never sent.

### What each test reads

| Test | Its numbers come from |
| --- | --- |
| T1 Monday Note | `email_capture_viewed` and `email_subscribed` by `placement`; result-page viewers from `chart_computed`; confirmations and click rate from the email provider, not analytics |
| T2 2027 calendar | `year_score_completed`, `year_pack_cta` by `surface`, `year_pack_unlocked` by `kind`; landing visits are pageviews |
| T3 Good Day | `good_day_check` (with `use` for the second-use bucket), `good_day_calendar_add`, `email_subscribed` with `placement` `good_days`; page views are pageviews |
| T4 Birthday card loop | `birthday_card_made` (by `source`), `birthday_card_arrival`, `birthday_reminder_added`, `email_subscribed` with `placement` `birthday_card`, `birthday_gift_cta`, `year_pack_unlocked` with `kind` `gift` |
| T5 App Review probe | App Review's answer; not site analytics |
| T6 Thirty testers | TestFlight and the testers' answers; not site analytics |
| T7 Videos to list | `email_subscribed` with `source` `video`; post views from the video platforms |
| T8 Assistant store hook | `assistant_arrival` for referred visits; `email_subscribed` and `good_day_calendar_add` with `source` `chatgpt` or `assistant` |

Counts are totals per event and value. None of them follows a visitor from
one page or one day to the next.

## Retention hook events

**Approved by the owner on 2026-11-15** (11:34 Asia/Bangkok). This change adds
`rss_subscribe` and gives the existing `calendar_subscribe` and
`calendar_download` a closed `feed` list, to count the site's three retention
hooks: the daily horoscope email (already counted by `email_subscribed`), the
sky calendars and the RSS feeds. The privacy page's analytics paragraph names
the calendar and RSS feed links in the same change.

| Event | Props and closed values | Fires when |
| --- | --- | --- |
| `calendar_subscribe` | `feed`: `sky`, `heads_up`, `eclipses`, `full_moons`, `mercury_retrograde`, `transits` | A visitor follows a webcal: subscribe link to a public calendar |
| `calendar_download` | `feed`, the same list | A visitor follows a public .ics download link, or downloads the transit contacts file built in the browser (`transits`) |
| `rss_subscribe` | `feed`: `horoscopes`, `horoscopes_sign`, `daily_sky`, `almanac`, `events`, `events_sign`; `placement`: `footer`, `horoscope_page`, `feeds_page`, `developers` | A visitor follows a link to one of the site's RSS feeds |

The calendars named are the same files for every visitor (the sky calendar,
the heads-up calendar and the 2027 eclipse, full moon and Mercury retrograde
files). `transits` is only the word for the visitor's own transit file
(`src/islands/CalendarSubscribe.tsx`): nothing from the file is sent. A single
sign's horoscope feed counts as `horoscopes_sign` and a single sign's events feed as `events_sign`, never by its sign. The
market research feed is not counted.

The links name their event and values in `data-hook-event`,
`data-hook-feed` and `data-hook-placement` attributes. One click listener in
the analytics bootstrap in `src/layouts/Base.astro` reads them and calls
`zodiacsAnalytics.track`, which drops any event outside
`ANALYTICS_HOOK_EVENTS` in `src/lib/analytics-config.mjs`, any value off the
closed lists and any other property. It never reads the link's address and
does not hold up the navigation. `src/lib/analytics.test.ts` and
`src/lib/hook-analytics-links.test.ts` hold the lists, the marked links and
the listener to this contract.

`email_subscribed` still fires only after the sign-up endpoint answers with a
2xx status (`src/lib/email/capture-enhancement.test.ts`). The double opt-in
confirmation page is server-rendered, noindex and carries the token, so it
counts nothing.

## Existing product vocabulary

The established five-locale product events remain allowlisted for continuity.
New directive code uses the taxonomy above.

| Event | Props | Fired when |
| --- | --- | --- |
| `result_rendered` | `mode` | A calculator renders a result |
| `explorer_interaction` | `mode`, `source` | The chart wheel is used by pointer or keyboard |
| `tour_start`, `tour_complete`, `tour_step` | `variant`, `variant`, `step` | Guided reading activity |
| `lens_change` | `lens` | The wheel changes time lens |
| `transit_search` | `span`, `bodies` | A transit range search runs |
| `srchart_view` | `via` | A solar-return chart renders |
| `composite_view` | — | The composite tab renders on compatibility |
| `grid_select` | — | An aspect-grid cell is selected |
| `chiron_toggle` | `on` | The Chiron overlay is toggled |
| `detail_toggle` | `to` | Birth-chart detail changes between plain/full |
| `chart_name_set` | `via` | A chart name is committed |
| `comm_read_view` | — | A communication reading renders |
| `chart_save` | `source` | Legacy local chart-save event |
| `chart_share` | `variant` | A share link/card is created |
| `search_open`, `search_go` | —, `kind` | Site search |
| `assistant_open`, `assistant_reply` | — | Site assistant |
| `push_prompt`, `push_subscribe` | — | Flag-gated notification scaffold |
| `today_view` | — | The today brief renders |
| `calendar_subscribe`, `calendar_download` | `feed`, `feed` | A calendar is subscribed to or downloaded; the closed values are under "Retention hook events" |
| `wing_entry` | `source` | Legacy astrology-to-Registry click taxonomy |
| `registry_bridge_impression` | `sign`, `surface`, `locale` | An eligible chart, birthday, or sign-guide Registry bridge renders. The birth chart's bridge sends no `sign`: it is the visitor's own Sun sign |
| `registry_bridge_click` | `sign`, `surface`, `locale` | A visitor follows that Registry bridge; again no `sign` from the birth chart |

Registry bridge properties are closed, aggregate dimensions only: one of the
twelve sign slugs, `birth_chart` / `birthday` / `sign_guide`, and a released UI
locale. Birth date, time, place, coordinates, chart identifiers, URLs, and
free text are not accepted.

## Registry lot events

Registry-lot pages also emit `wing_record_view` and
`wing_acquisition_click`, each with the fixed sign slug only. They never
include wallet addresses or query strings. The Registry verifier and landing
page use the directive taxonomy above.

## Operator runbook

1. Provision Plausible cloud or a compatible self-hosted endpoint.
2. Set `PUBLIC_PLAUSIBLE_SCRIPT_URL`; optionally set
   `PUBLIC_PLAUSIBLE_ENDPOINT` and `PUBLIC_PLAUSIBLE_DOMAIN`.
3. Redeploy and verify the eleven directive events without adding properties.
