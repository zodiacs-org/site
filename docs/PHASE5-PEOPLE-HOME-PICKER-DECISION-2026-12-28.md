# Phase 5 People: living people in the home page's chart picker, 28 December 2026

## Decision

On 28 December 2026 the owner asked for famous charts on the home page, and then chose who they should be. His words:

> i think most people probably won't relate to those celebrities. it should be more like elon musk, einstein can stay, and add others loved by younger audiences .

The first version of the row had only people who have died. This record puts living people in it. It names each one and approves one thing for them: their name, their work, their sourced birth date and their date-only chart in the row of charts at `/` (`src/lib/famous-charts.ts`).

| Person | Slug | Birth date source |
|---|---|---|
| Timothée Chalamet | `timothee-chalamet` | People record, Wikidata Q19877770 |
| Taylor Swift | `taylor-swift` | People record, Wikidata Q26876 |
| Elon Musk | `elon-musk` | Wikidata Q317521, read 28 December 2026: 28 June 1971, Pretoria |
| Zendaya | `zendaya` | People record, Wikidata Q189489 |
| Erling Haaland | `erling-haaland` | People record, Wikidata Q28967995 |
| Harry Styles | `harry-styles` | People record, Wikidata Q3626966 |
| Sabrina Carpenter | `sabrina-carpenter` | People record, Wikidata Q7396400 |

Albert Einstein is the eighth. He is on the reviewed list of people who have died, so he needs no approval here.

The owner named Elon Musk and Einstein and left the rest to be chosen. They come from the most-read young people in the site's own records, by Wikipedia readers from August 2025 to July 2026, picked to cover film, music and sport.

## What it changes

Until now the living people in the People records could appear only on their own protected pages and on the sign pages named in the decisions of 16 August and 18 November 2026, the second of which authorizes nothing on any other page. (The Year Ahead keeps its own list of public figures under its own rules, `src/data/year-people.json`, and this decision does not touch it.) This decision is the exception for this row, and only for this row.

## Controls

- `famousChart` refuses any living person who is not in the table above. `src/lib/famous-charts.test.ts` reads the table and fails if the two differ.
- The row links to no living person's page. Each of those pages stays as it is: `noindex, nofollow`, and outside the sitemap, the People directory, Chart Twins and the famous-chart AI tool.
- Charts come from a sourced birth date alone. No birth time, rising sign or life areas, and no Moon sign where the Moon changed signs that day. The page says so.
- The words say what astrology says of everyone with a sign. They never describe the person's own character, feelings, relationships, health or money. The cards ask whether the words sound like the visitor, never whether they sound like the person (`subject: 'famous'` in `src/lib/chart-words`).
- One line about each person, their work and their year of birth, and under the chart the birth date with a link to its source. No pronouns.
- No portraits or likenesses. The page says that nobody shown is connected with Zodiacs.
- Every subject is an adult.
- A request from anyone in the row to be left out is honored: take their line out of the list and out of the table.

## Scope

This decision authorizes nothing else. It adds no living person to any index, search surface, AI tool or link, and no other page may use the row. Elon Musk gets no People page.
