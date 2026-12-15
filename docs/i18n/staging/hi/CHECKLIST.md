# Hindi: checklist from staging to release

Follow docs/i18n/NEW-LOCALE-RUNBOOK.md. Each step is its own draft PR.

- [ ] Keyword Planner volumes filled in docs/visibility/keywords/hi.csv, and the locale chosen by Dias
- [ ] Glossary and copy deck filled and read by a native speaker
- [ ] Fonts: Not covered. Needs a self-hosted Devanagari family that pairs with the display serif.
- [ ] R0 foundation: LOCALES, LOCALE_META and the catalog (catalog.json becomes src/lib/i18n/ui/hi.ts), with every route still absent
- [ ] Boundary scanner and copy rules extended with this language's banned terms
- [ ] R1 content: pages built behind the locale expansion record, noindex
- [ ] Native review of the sample sheet
- [ ] R2 release: records released in batches of 10 pages a week or fewer
