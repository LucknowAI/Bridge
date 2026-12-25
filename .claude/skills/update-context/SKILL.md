---
name: update-context
description: Bring Bridge's context files up to date after a pull request merges or work pauses - progress and feature tracker, CLAUDE.md, and memory. Use after every merge, at the end of a session, or when the user says "update context", "update progress".
---

# Update context

Goal: a new session can pick up the project by reading two small files, without re-reading pull requests.

## Steps

1. Find what changed since the last update: the "Last updated" line in `docs/PROGRESS.md`, then `gh pr list --state merged --limit 20` and `gh pr list --state open`, and `git log --oneline` on `develop` since that date.
2. Update `docs/PROGRESS.md` (create it if missing). Keep it under about 100 lines:
   - **Last updated**: date and the latest merged pull request.
   - **Features**: a table of feature, state (idea, spec, building, in review, shipped) and its spec and pull request.
   - **On develop, not yet released**: what is merged to `develop` and waiting for UAT/SIT before going to `main`.
   - **In progress**: open pull requests and who owns them.
   - **Next**: the next few things to do, in order.
   - **Decisions**: one line each for choices a later session must not undo, with the reason.
   Move old shipped items into one summary line instead of letting the file grow.
3. Update `CLAUDE.md` only if something a session needs every time changed: commands, folder layout, stack, conventions. Keep it short and link to `docs/` for detail.
4. Mark the spec in `docs/specs/` as shipped, with the pull request number.
5. Update memory only for facts that are not in the repo, and correct any memory that is now wrong.
6. `docs/PROGRESS.md`, `docs/specs/` and `CLAUDE.md` are shared files: put the change on a branch and open a small pull request, or include it in the next feature branch. Target `develop`; never commit to `develop` or `main` directly.
7. Tell the user in three or four lines what changed.
