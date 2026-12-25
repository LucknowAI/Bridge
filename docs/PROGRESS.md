# Progress

**Last updated:** 2026-12-25, after PR #73 (latest merge to `develop`).

## Features

| Feature | State | Spec / PR |
| --- | --- | --- |
| V1.0: monorepo, Keycloak login, event lifecycle, roster import, matching pipeline, introductions, notifications, CI and browser tests, operations readiness | shipped | PRs #1–#28, released in #34 |
| v2 participants: new design, five quick questions, links, matches with a reason and an opener, search, connections, choosing between events, hide, report, leave | on develop | [spec](specs/bridge-v2.md), #58, #59, #61, #64, #65, #67, #68 |
| v2 Bridge Builders: event settings and dates, checked list import, add one person, a page per person, invitations and reminders, QR poster, results, community page and team | on develop | #60, #61, #67, #69, #70 |
| v2 Bridge Keepers: requests to join, communities, reports, second sign-in factor | on develop | #71 |
| Ready for 500 people at once | on develop | #63, #72 |
| Security and privacy review of everything new in v2 | fixed on develop | #73 |
| Privacy Policy and Terms | on develop, need a lawyer's look | #68 |
| Landing page and public policy pages (v1.1) | replaced by the v2 pages | #38 |

## On develop, not yet released

Everything marked "on develop" above, with migrations up to 0024. `main` still runs V1.0. Before a release pull request, go through [TEST_PLAN.md](TEST_PLAN.md) and the list under "Before the first real event".

## In progress

- #38 `v1.1` → `develop`, by UtsavSh-0. The v2 first page and policies cover it. Tell the contributor before closing.

## Before the first real event

1. Set `contactEmail` in `packages/brand/src/config.ts`. The policies and the footer need it.
2. Have a lawyer read the Privacy Policy and Terms. They say 18 and over, and Indian law.
3. Set real Gemini and Resend keys and repeat `npm run crowd` with them. So far the AI service was a stand-in and no real e-mail was sent.
4. Deploy (paused, waiting for the server and its owner's agreement), with backups on and a restore rehearsed.
5. Try it on real phones, on one shared Wi-Fi.
6. For a full room run two copies of the web app.

## Next

1. Bring issues #36 to #54 in line with what is built, after the maintainer approves the comments.
2. Community logo and event picture, download a summary, cancel an event and tell everyone, write to everyone, help page.
3. Fill a profile from GitHub, a website or a CV; show people who have not joined; "We met"; meeting times.
4. Phone notifications, numbers and activity for Bridge Keepers, SMS codes, Google sign-in.

## Decisions

- 2026-12-25: questions and choices are the same for every event and live in `profile-questions.ts`. Organizers cannot reword them, so matching stays comparable.
- 2026-12-25: organizers never learn who reported whom or who met whom. Bridge Keepers see totals only, except a report about the only person who runs an event, which comes to them by e-mail.
- 2026-12-25: an organizer does not see phone numbers, nor the name of someone added to a team until that person comes. Accounts are shared between communities, and what one knows stays there.
- 2026-12-25: a person is in one event at a time and chooses it after signing in.
- 2026-12-25: tested pull requests may be merged into `develop` with the maintainer's admin right. `main` still needs their word each time.
- 2026-12-25: issues #36 to #54 are suggestions, not requirements. The V1 stack stays.
- 2026-12-23: the product is "Bridge" by UPAI Labs Foundation. Keep the V1 engine and rebuild the interface; no rewrite. E-mail code, no passwords. Event organizers are the first customers. LinkedIn is shared by default, e-mail and phone only by choice.
- 2026-12-19: pull requests and comments are written plainly; comments to contributors are shown to the maintainer before posting.
- 2026-12-18: feature pull requests merge into `develop` for UAT/SIT; `main` changes only through a release pull request from `develop`, because a push to `main` deploys to production. The old `dev` branch is unused.
