# Progress

**Last updated:** 2026-12-23, after PR #57 (latest merge to `develop`).

## Features

| Feature | State | Spec / PR |
| --- | --- | --- |
| V1.0: monorepo, Keycloak login, event lifecycle, roster import, matching pipeline, introductions, notifications, CI and browser tests, operations readiness | shipped | PRs #1–#28, released in #34 |
| Landing page and public policy pages (v1.1) | changes requested | #38 |
| v2 slice 1: attendee redesign, Bridge brand, ice-breakers, LinkedIn/GitHub links, contact sharing | in review | [spec](specs/bridge-v2.md) |
| CSV and Commudle rosters | in review | #60 |
| v2 slice 2: Bridge Builder pages, new colours, simulation event, test plan | in review | [spec](specs/bridge-v2.md), [test plan](TEST_PLAN.md) |
| v2 slices 3 to 6: people who have not joined, Bridge Keepers (super admin), GitHub skills, pilot | planned | [spec](specs/bridge-v2.md) |
| Claude context files and contributing rules | on develop | #55, #56 |

## On develop, not yet released

- #55: `CLAUDE.md` and this file.
- #56: Contributing section in the readme; CI now runs on pushes to `develop`.

Both are docs and CI only; no app change to test yet.

## In progress

- #38 `v1.1` → `develop`, by UtsavSh-0. Reviewed 2026-12-18; waiting on fixes: links to the fork, incomplete privacy policy (Gemini, fonts, email, AWS not listed), hard-coded organizer link, palette change leaking into login and match screens, avatars loaded from github.com, no tests.

## Next

1. v2 slices 3 and 4: people who have not joined, then Bridge Keepers.
2. Decide what to keep from #38: its landing page and policies use the old name, logo and colours.
3. Rewrite issues #36 to #54 to match the v2 plan, after the maintainer approves the edits.
4. Set real credentials (Gemini, Google sign-in, email sender) and deploy to staging.
5. Later features. Most roadmap items (R01–R25 in [roadmap_revised.md](roadmap_revised.md)) map to merged PRs #1–#28 but have not been checked one by one.

## Decisions

- 2026-12-23: the product is "Bridge" by UPAI Labs Foundation. Keep the V1 engine and rebuild the interface; no rewrite. E-mail code, no passwords. Event organizers are the first customers. LinkedIn is shared by default, e-mail and phone only by choice.
- 2026-12-18: feature pull requests merge into `develop` for UAT/SIT; `main` changes only through a release pull request from `develop`, because a push to `main` deploys to production.
- The old `dev` branch is unused (far behind `main`); `develop` replaces it.
- 2026-12-19: anything posted to pull requests carries no AI attribution and is written plainly; contributor comments are shown to the maintainer before posting.
