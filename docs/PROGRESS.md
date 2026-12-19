# Progress

**Last updated:** 2026-12-19, after PR #56 (latest merge to `develop`).

## Features

| Feature | State | Spec / PR |
| --- | --- | --- |
| V1.0: monorepo, Keycloak login, event lifecycle, roster import, matching pipeline, introductions, notifications, CI and browser tests, operations readiness | shipped | PRs #1–#28, released in #34 |
| Landing page and public policy pages (v1.1) | changes requested | #38 |
| Claude context files and contributing rules | on develop | #55, #56 |

## On develop, not yet released

- #55: `CLAUDE.md` and this file.
- #56: Contributing section in the readme; CI now runs on pushes to `develop`.

Both are docs and CI only; no app change to test yet.

## In progress

- #38 `v1.1` → `develop`, by UtsavSh-0. Reviewed 2026-12-18; waiting on fixes: links to the fork, incomplete privacy policy (Gemini, fonts, email, AWS not listed), hard-coded organizer link, palette change leaking into login and match screens, avatars loaded from github.com, no tests.

## Next

1. Re-review #38 when the contributor pushes fixes.
2. Walk the full app locally (`/check-ui`) to confirm what works end to end.
3. Set real credentials (Gemini, Google sign-in, email sender) and deploy to staging.
4. Plan the next features with the user. Most roadmap items (R01–R25 in [roadmap_revised.md](roadmap_revised.md)) map to merged PRs #1–#28 but have not been checked one by one.

## Decisions

- 2026-12-18: feature pull requests merge into `develop` for UAT/SIT; `main` changes only through a release pull request from `develop`, because a push to `main` deploys to production.
- The old `dev` branch is unused (far behind `main`); `develop` replaces it.
- 2026-12-19: anything posted to pull requests carries no AI attribution and is written plainly; contributor comments are shown to the maintainer before posting.
