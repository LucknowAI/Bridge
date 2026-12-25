---
name: check-ui
description: Open Bridge in a real browser and check that changed pages work and look right - screenshots at phone and desktop size, light and dark theme, console errors, broken links, and accessibility. Use after building or reviewing any change that touches pages, styles or components, before saying UI work is done.
---

# Check UI

1. Make sure the app is running (`docker compose ps`; if not, `npm run docker:up`). It serves on http://localhost:3000.
2. List the pages the change touches. Always include `/`, `/login` and `/e/demo` as a smoke check.
3. Write a throwaway Playwright script in the scratchpad (not in `tests/`) that, for each page:
   - loads it at 390x844 and 1440x900, in dark and in light theme if the page has a toggle;
   - saves a full-page screenshot;
   - records console errors, failed requests and any link that returns 4xx/5xx;
   - runs axe (`npx --yes @axe-core/cli` or `@axe-core/playwright`) and keeps serious and critical findings.
4. Look at every screenshot yourself. Check layout breaks, overflow on phone, unreadable contrast, overlapping text, missing images, and that colours match the rest of the app.
5. Report per page: works / looks right / problems, most serious first, with the screenshot paths. Do not call a page fine without having looked at its screenshot.
6. If a problem should never come back, suggest a lasting test in `tests/e2e` and add it when building the fix.

For a wider design review, also use the `website-design:web-review` and `design:accessibility-review` skills.
