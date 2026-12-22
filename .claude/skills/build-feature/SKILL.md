---
name: build-feature
description: Build a feature in Bridge from an agreed spec, verify it, and open a pull request. Use after /grill-me has produced a spec in docs/specs/, or when the user says "build it", "start building", "implement the spec".
---

# Build feature

Input: a spec in `docs/specs/`. If there is none and the work is more than a small fix, run `/grill-me` first.

## Steps

1. Start clean: `git fetch`, then branch from the latest `origin/develop` as `feature/<kebab-name>` (or `fix/<kebab-name>`). Never commit on `develop` or `main`.
2. Read `CLAUDE.md` and the code around the change before writing. Follow the existing layering: domain rules in `apps/web/src/domain`, use cases in `application`, adapters in `infrastructure`, wiring in `composition`.
3. Work through the spec's task list, one commit per task. Add or update tests with each task (`tests/unit`, integration, or Playwright in `tests/` for user journeys).
4. Database changes go in a new migration only. Never edit a released migration; new ones only add (CI runs `tools/check-migrations.ts`).
5. If pages or styles changed, run `/check-ui`. Before the pull request, run and fix until all pass:
   - `npm run typecheck`
   - `npm run lint`
   - `npm test`
   - `npm run test:e2e` when a user journey changed and the local stack is up.
6. Check what will be pushed: `git status` and `git diff origin/develop --stat`. No `.env` files, no attendee data (`*.csv`, `*.xlsx`), no secrets.
7. Push the branch and open the pull request against `develop` with `gh pr create --base develop`. The description says what changed and why, links the spec, lists how it was tested, and names anything left out.

## Rules

- Stay inside the spec. If something outside it needs changing, say so in the pull request and do not do it silently.
- If a check fails for a reason that was already there before this branch, report it instead of hiding it.
- When the pull request is open, give the user its link and suggest `/review-pr <number>`.
- Commit messages and the pull request description carry no AI attribution (no "Generated with" footer, no Co-Authored-By trailer) and are written in short, plain sentences.
