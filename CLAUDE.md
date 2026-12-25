# Bridge

Multi-event networking and matchmaking app by UPAI Labs Foundation. The product name is Bridge ("Mr. Bridge" is the old name). Organizers create events and import attendee rosters; attendees claim their invited entry, complete a profile, get ranked matches and request introductions. E-mail and phone show only after both accept and only if their owner shares them.

Current state and what is next: [docs/PROGRESS.md](docs/PROGRESS.md). Read it at the start of a session.

## Stack

npm-workspace monorepo run by Turborepo. Node 22 (`.nvmrc`). Next.js 15 and React 19 in `apps/web`, PostgreSQL with pgvector, Keycloak (OIDC) plus on-site passwordless codes, Gemini or local BGE for embeddings and reranking, a PostgreSQL-backed job queue with a worker, Docker Compose locally, AWS ECS and RDS through Terraform.

## Layout

| Path | Holds |
| --- | --- |
| `apps/web/app` | Pages, route handlers, server actions. Actions call use cases. |
| `apps/web/src/domain` | Framework-free entities and matching rules |
| `apps/web/src/application` | Use cases and ports |
| `apps/web/src/infrastructure` | PostgreSQL, model, cache and e-mail adapters |
| `apps/web/src/composition` | Wires adapters into use cases |
| `packages/db` | Pool, migrations, repositories, seed, workers |
| `packages/brand` | Name, themes and icon. The one place to change the look |
| `packages/auth`, `packages/email` | Keycloak/OIDC and login e-mail |
| `tools/` | CLIs: Bridge Keepers, first community, Keycloak sync, account and job management |
| `tests/unit`, `tests/integration`, `tests/e2e` | Vitest and Playwright |
| `infra/`, `keycloak/` | Docker images, Terraform, realm config |
| `.claude/skills/` | Project workflow skills: grill-me, build-feature, check-ui, update-context |

Dependencies point `app → application → domain`. Infrastructure implements application ports and is connected only in `composition`.

## Commands

```bash
npm run docker:up      # full local stack (needs .env copied from .env.example)
npm run dev            # dev servers
npm run typecheck
npm run lint
npm test               # vitest
npm run test:e2e       # playwright, needs the stack running
npm run db:migrate
```

## How to build

Build like a senior engineer.

- **Modular**: one job per file, small parts that are reused. Page → use case → repository; no business rules in pages.
- **Easy to change**: wording, colours, choices and limits live in one place each, never repeated in pages. Look and name: `packages/brand`. Questions and choices: `apps/web/src/domain/participant/profile-questions.ts`. Limits: `apps/web/src/domain/shared/validation.ts`.
- **Simple first**: remove what is no longer used in the same change. Do not add an option nobody asked for.
- **Tested every time**: each feature ships with unit or integration tests, and a browser test when a person clicks through it. Then use it in the running app, on phone and desktop size, before calling it done.
- **Holds up on event day**: up to 500 people at once, often on one Wi-Fi. Prepare heavy work in the background and keep database calls per page few.

## Rules

- **Branches**: work on `feature/<name>` or `fix/<name>` cut from `develop`. Pull requests target `develop`, which is the UAT/SIT branch. `main` is production (a push to it deploys) and changes only through a release pull request from `develop`.
- **Migrations**: add a new file in `packages/db/migrations`; never edit a released one, and new ones only add. CI enforces this with `tools/check-migrations.ts`.
- **Attendee data is personal data**: never commit, log or paste roster files (`*.csv`, `*.xlsx`) or their contents. Use the demo seed for tests.
- **Privacy Policy**: when a change stores, shows or sends something new about people, update `apps/web/app/privacy/page.tsx` in the same pull request. Names, e-mails, phones and links never go to the AI service.
- **Secrets** stay in `.env`, which is not committed. `.env.example` lists the names.
- Every route handler and server action checks event membership and role before it reads or writes.
- Run typecheck, lint and tests before opening a pull request.

## Docs to open when needed

- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md): architecture boundaries, runtime topology, product routes
- [docs/END_TO_END_FLOW.md](docs/END_TO_END_FLOW.md): organizer and attendee journeys
- [docs/BRIDGE_ENGINE_PIPELINE.md](docs/BRIDGE_ENGINE_PIPELINE.md): the matching pipeline
- [docs/PRODUCTION_ROADMAP.md](docs/PRODUCTION_ROADMAP.md): authentication findings and remaining production work
- [docs/OPERATIONS.md](docs/OPERATIONS.md): releases, staging, rollback, restore, secret rotation
- [docs/TEST_PLAN.md](docs/TEST_PLAN.md): what to check before a release, as each kind of user, with test logins
- `docs/specs/`: one spec per feature; [bridge-v2.md](docs/specs/bridge-v2.md) is the product plan
- [DESIGN.md](DESIGN.md): colours, type and wording. Read before changing any page
