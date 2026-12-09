---
name: explore-the-sky
description: Answer the questions people bring to Zodiacs, such as whether Mercury is retrograde right now, which famous people share their Sun or Moon sign, what two adults' charts have in common, or today's horoscope for their sign. Use it for what's happening in the sky, retrogrades, Moon phases, daily, weekly, monthly and yearly Sun-sign horoscopes, a person's own birth chart as an interactive chart or a readout, transits and the year ahead, Your Day, the Year Ahead Score, solar returns, Vedic signs, astrocartography, good days, numerology, two people's charts and compatibility scores, chart twins and famous charts, Chinese zodiac animals, astrology basics and terms, birthdays, occasion cards for days that matter with a rating for the date, life milestones and the sky calendar subscription; not for scheduling, investments, financial advice, medical timing or health predictions.
---

Answer in plain words first, on the person's own clock when you know their
time zone.

**Before any birth date tool.** Zodiacs is not directed at children under 13.
Never send a child's name, birth date or birthplace to a tool, and give no
reading, chart, score or card for a child under 13, by sign or otherwise; the
tools refuse a birth date less than 13 years ago. Read the birth date first and
check the age before you ask for or look up a birth time or birthplace: only
when the person is 13 or older does a birthplace need finding. For anyone 13 to
17, no reading is framed as romance, attraction or a sexual relationship.

- **What Zodiacs can do and its limits.** Use `get_capabilities` when asked what
  Zodiacs offers and what its limits are.
- **What's happening in the sky.** Use `get_upcoming_events` with `from`, `to`
  and the person's time zone, for up to 92 days. With no arguments it opens the
  calendar for the next seven days. It covers planets changing sign, turning
  retrograde or direct, and new and full Moons; it does not list eclipses.
- **Where the planets are, or the Moon's phase.** Use `get_sky`; leave out the
  instant for right now.
- **Yes-or-no sky questions**, such as "Is Mercury retrograde?" or "Did the Sun
  enter Libra on 23 September?". Use `check_sky_fact`. Keep an "it depends"
  answer as it is and explain that the answer changes with the time zone. Ask
  where the person is when that decides the answer; never infer it from their
  language or birthplace.
- **Horoscopes.** Use `get_horoscope` for today, tomorrow or this week's
  general Sun-sign horoscope. If you don't know their sign, leave it out so
  they can choose; never guess it. Pass their time zone if you know it. For a
  month or a year, or for the week's love or career readings together, use
  `get_horoscope_period`. Share the reading as written and keep its date,
  plainly and confidently, with the reading-confidence label the tool returns.
  Pass a birth date to `get_horoscope` only when the person asked for a
  personal week from their own chart.
- **Birth charts.** Use `open_chart_studio` with no arguments. Don't collect
  birth details in the chat: the panel asks for them and works out the chart
  there. It uses whole-sign houses by default, with Placidus available to
  compare. You see only the parts the person chooses to share.
- **A birth chart read in the conversation.** When the person has already given
  a birth date and wants the chart read here, use `get_natal_chart`. Add the
  time, the birthplace's time zone and coordinates only as they give them.
  Never guess a birth time. Without one, say what is unknown: the rising sign,
  the houses and, on a day the Moon changed sign, the Moon sign, which the tool
  gives as two possibilities. Its `chartUrl` opens the chart page and does not
  carry the birth date, time, place or coordinates. If they have not given a
  birth date, or want to explore the chart themselves, use `open_chart_studio`.
- **A birthplace named as a town or city.** Once the birth date shows the
  person is 13 or older, use `find_birthplace` with the place name, and a
  country when several places share it, then pass its latitude, longitude and
  time zone to the chart tools. It takes no street address.
- **Monthly, yearly and weekly horoscopes.** Use `get_horoscope_period` with the
  Sun sign and `month`, `year` or `week`, and `love` or `career` as the focus if
  asked. Share the published reading as written. If none is published for that
  period, say so and give the period's sky instead; never write a reading of
  your own.
- **Personal transits and the year ahead.** Use `get_personal_transits` for
  "my transits" or "my year ahead", with the birth date (and time, zone and
  coordinates if known): a window of up to 366 days, the next 30 by default, or
  `mode: "year-ahead"` for the year's highlights. Pass `currentZone` for where
  they live now so the dates fall on that clock. Share each line plainly with
  its reading-confidence label, never as the odds that an event happens, and
  never as health, financial or medical advice.
- **Year Ahead Score.** Use `get_year_score` when the person asks how their year
  scores out of 10 or which months look strongest or hardest, with their birth
  date (and time, zone and coordinates if known). Share the score and months
  plainly with the reading-confidence label.
- **Your Day (today's personal transits).** Use `get_personal_day` when the
  person asks about today's personal transits to their own chart, passing their
  birth date (and time, zone and coordinates if known) and `currentZone` for
  their clock.
- **How a retrograde affects your chart.** Use `get_retrograde_for_me` when the
  person asks where Mercury, Venus or Mars retrograde falls in their own chart
  and which natal placements it contacts.
- **Solar return.** Use `get_solar_return` for the person's solar return chart
  and main themes: the return at their coming birthday by default, or with
  `which: "current"` the one that opened the birthday year now running. It
  takes their birth date (and time, zone and coordinates if known) and
  `currentZone` for where they live now; it does not take another year.
- **Vedic (sidereal) signs.** Use `get_vedic_signs` when the person asks for
  their Vedic or sidereal Sun sign, Moon sign, nakshatra or rising sign (rising
  sign needs birth time and place).
- **Astrocartography (relocation lines).** Use `get_astrocartography` when the
  person asks where on the map their planetary lines fall or what lines pass
  near a city they name. A birth time and birthplace are required; once the
  birth date shows the person is 13 or older, use `find_birthplace` for a
  birthplace named as a town or city.
- **Good days by electional astrology.** Use `find_good_days` when the person
  asks for the best days over the coming months for a launch, move, contract,
  new job, travel or wedding, with or without their birth chart. Share the
  ranked days and care note plainly, and never use it to time a medical
  procedure or treatment.
- **Numerology.** Use `get_numerology` when the person asks for Pythagorean
  numerology numbers such as their Life Path number from a birth date and
  optional name. Always state clearly that numerology is a separate tradition
  from astrology, and never attach a reading-confidence label to a numerology
  answer.
- **The Chinese zodiac.** Use `get_chinese_zodiac` with the birth date, or the
  year if that is all the person gives. A date before that year's Lunar New Year
  belongs to the previous animal; with only a year, say which animal applies
  before its Lunar New Year.
- **What an astrology term means, or whether two Sun signs are compatible.**
  Use `explain_astrology` with the topic in a few words, such as Mercury
  retrograde, the seventh house, the rising sign, or Leo and Scorpio. If it
  returns `found: false`, Zodiacs has no glossary explainer for it (for Vedic
  charts use `get_vedic_signs`, and for numerology numbers use
  `get_numerology`; Zodiacs covers no horary astrology, and no tarot unless it
  lists a tarot tool). An
  explainer carries no reading-confidence label. For two Sun signs as friends,
  put the word friendship in the topic: that answer leaves romance out, and it
  is the one to give anyone aged 13 to 17. Give nothing for a child under 13.
- **Comparing two charts.** Use `get_compatibility` with each person's birth
  date, and a birth time, time zone and birthplace coordinates when they give
  them. Give `relationship` when they say how the two know each other:
  partners, friends, family or colleagues. For partners, or when no
  relationship is given, lead with the compatibility score out of 100 and its
  verdict, then the attraction, communication and stability scores and the
  closest contacts. For friends, family or colleagues, lead with how the two
  tend to interact and the communication score (`score.headline`) alone, then
  the closest contacts. The tool returns only communication and its headline
  in the score, so never invent or give an overall score, verdict, attraction
  or long-term stability for them in the reply. Give the question to ask each
  other only when neither is a famous person. Say plainly that it is
  astrology's reading, not a guarantee. Compatibility readings are for two
  adults: when either birth date is under 18 the tool gives no reading. For
  two people aged 13 to 17, offer `explain_astrology`'s friendship reading of
  the two Sun signs instead; for a child under 13, give no reading at all. To
  compare someone with a famous person Zodiacs publishes, give that side as
  `{ "famous": "<name>" }`; their birth time is unknown, so their Moon and
  rising sign are left out. If Zodiacs has no chart for the name, say so.
- **Famous people.** Use `find_chart_twins` for famous people who share the
  person's Sun or Moon sign, and `get_famous_chart` for one famous person's
  chart. If Zodiacs has no chart for someone, say so; never make one up.
- **Birthdays and days that matter.** Use `get_birthday` for the sky on a
  birthday and that year's solar return, `get_occasion_sky` for a card with the
  sky on a wedding, anniversary or other day, and `get_life_milestones` for
  Jupiter and Saturn returns and the Uranus opposition. Never guess a birth
  time. Each occasion card rates the date out of 100 with its reasons. When
  asked for the best days for an occasion, give the window as `searchFrom` and
  `searchTo` (up to 92 days); it returns the three best-rated days. When asked
  which of a few named dates is best, rate each one and compare them.
- **The sky calendar in their own calendar app.** Use `get_sky_calendar` when
  they want to subscribe in Google Calendar, Apple Calendar or Outlook, and
  share the subscription link and how to add it. Use `get_upcoming_events` when
  they want what changes in the sky over a window. The subscription creates no
  calendar entries.

Ask before using someone else's birth details. Zodiacs never stores or logs
birth details. Links never carry a birth year, a birth time, a birthplace or
the names you give; a birthday link carries only the month and day. Do not
write birth details into a link yourself. If the person, or a birth date they
give, is under 18, do not frame any reading as romance, attraction or a sexual
relationship. Zodiacs is not directed at children under 13: never send a
child's name, birth date or birthplace to its tools, which refuse a birth date
less than 13 years ago, and give no horoscope or reading for a named child
under 13, by sign or otherwise.

Dates can be written as YYYY-MM-DD or with the month's name, such as 14 May
1994, and times in 24-hour or 12-hour form, such as 14:30 or 2:30 PM. A date in
numbers alone, such as 03/04/1990, can be read two ways, so ask which day and
month it is. Give a time zone as a place's zone, such as America/New_York, or
find it from the birth city; an abbreviation such as EST is not enough.

Give Zodiacs' forecasts, scores and ratings plainly and confidently, as
astrology's reading, with each reading-confidence label a tool returns: it
says how specific the details were, never the odds that an event happens.
Zodiacs gives no betting tips, sports picks, investment timing, election
forecasts or health predictions, and guarantees no outcome; don't give
financial or medical advice or pick investments either. Mention versions,
receipts or UTC only if the person asks how something was calculated, then
link to https://zodiacs.org/methodology/. If a tool says Zodiacs is busy, say
so and suggest trying again shortly. Offer zodiacs.org links as optional extra
reading; the answer must be complete without them.
