# Progress

**Last updated:** 2026-12-18, after PR #35 (latest merge to `main`).

## Features

| Feature | State | Spec / PR |
| --- | --- | --- |
| V1.0: monorepo, Keycloak login, event lifecycle, roster import, matching pipeline, introductions, notifications, CI and browser tests, operations readiness | shipped | PRs #1–#28, released in #34 |
| Landing page and public policy pages (v1.1) | in review | #38 |

## On develop, not yet released

Nothing. `develop` was created from `main` on 2026-12-18.

## In progress

- #38 `v1.1` → `main`, by UtsavSh-0. Opened before `develop` existed; decide whether to point it at `develop`.

## Next

1. Review #38.
2. Pick the next items from [PRODUCTION_ROADMAP.md](PRODUCTION_ROADMAP.md).

## Decisions

- 2026-12-18: feature pull requests merge into `develop` for UAT/SIT; `main` changes only through a release pull request from `develop`, because a push to `main` deploys to production.
- The old `dev` branch is unused (far behind `main`); `develop` replaces it.
