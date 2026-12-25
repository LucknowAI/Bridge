---
name: grill-me
description: Question the user about a feature idea until the concept is clear, then write a short spec. Use before building anything non-trivial in Bridge, or when the user says "grill me", "let's discuss an idea", "I want to build X" without a clear spec.
---

# Grill me

Goal: turn a rough idea into a spec that can be built without guessing. Write no code in this skill.

## Steps

1. Read the context first, so you never ask what the repo already answers: `CLAUDE.md`, `docs/PROGRESS.md`, and the parts of `docs/` and the code that the idea touches.
2. Restate the idea in two or three sentences and say what you already know from the code.
3. Ask questions one round at a time, at most 3 or 4 per round, most important first. For each question give your recommended answer, so the user can reply "yes" or correct you. Cover, as far as they apply:
   - Who uses it (organizer, attendee, admin) and what problem it solves for them.
   - The exact behaviour, including the empty, error and permission-denied cases.
   - Data: new tables or columns, migrations (must be expand-only; CI checks this), and any attendee personal data involved.
   - Which layer it lives in (`apps/web/src/domain`, `application`, `infrastructure`, `packages/*`).
   - What is out of scope.
   - How we will know it works: the tests and the manual check.
4. Push back when an answer is vague, contradicts the code, or makes the feature much bigger. Offer the smaller version.
5. Stop when no open question would change what gets built. Do not ask for the sake of asking.

## Output

Write the spec to `docs/specs/<kebab-name>.md`: problem, users, behaviour, data changes, out of scope, acceptance checks, and a task list small enough that each task is one commit. Show the user a short summary and ask whether to start `/build-feature` with it.
