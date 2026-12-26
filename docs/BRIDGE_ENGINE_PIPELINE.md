# How matching works

Bridge does two things with the same engine:

- **Your people**: a list of up to 12 people for each participant, prepared in the background.
- **Search**: someone types what they want and gets a ranked list at once.

Everything stays inside one event. The rules are in `apps/web/src/domain/matching`; `pipeline.ts` runs them in order.

```mermaid
flowchart TD
    P[Profile saved] --> J[Job queue in PostgreSQL]
    J --> E1[Worker: turn the answers into a vector]
    E1 --> R
    Q[Search text] --> E2[Turn the words into a vector]
    E2 --> R[Find up to 50 people]
    R --> F[Keep visible people. For lists: whose goal fits]
    F --> S[Score each one, 0 to 100]
    S --> K[Best 12]
    K --> L[Gemini orders them and says why]
    L --> M[Save the list]
    L --> O[Show the search results]
```

## What it knows about a person

| From | Used for |
| --- | --- |
| What are you looking for (goal) | Who may be suggested, score, opener |
| What you do, your field, three interests | Score, vector, Gemini |
| "People can ask me about", more about you | Vector, opener. Gemini gets "more about you" only |
| Current focus, years of experience | Only when the organizer's list has them. We do not ask |

Names, e-mails, phones and links never go to the AI service (`profileText`, and the prompt in `gemini-llm.provider.ts`).

## The steps

| Step | What happens | Where |
| --- | --- | --- |
| Vector | The answers become 768 numbers, so that similar texts are close together. Gemini by default, or a local BGE server | `infrastructure/providers`, `embed.worker.ts` |
| Find | Up to 50 people, closest vector first. The goal is checked before the limit. A search shares its result with others for 5 minutes | `stages/retrieve.stage.ts`, `participant.repo.ts` |
| Filter | Takes out hidden and unfinished profiles, people who hid each other, and, for lists only, goals that do not fit | `stages/intent-filter.stage.ts`, `intent.ts` |
| Score | Six parts, below | `scorers/`, `scoring-config.ts` |
| Best 12 | Highest scores | `stages/topk.stage.ts` |
| Order and reason | Gemini orders the 12 and writes one sentence each. Kept for a week, or until a profile changes | `stages/llm-rerank.stage.ts` |
| Opener | The first thing to say, from a fixed set of sentences. No AI | `ice-breakers.ts` |

### Which goals fit

A goal fits its partner, and "Meeting new people" fits everyone.

| Goal | Partner |
| --- | --- |
| Finding a mentor | Mentoring someone |
| Finding work | Hiring |
| Raising funding | Investing |
| Finding a co-founder | The same |
| Finding collaborators | The same |

### The score

| Part | Weight | How |
| --- | --- | --- |
| Similar text | 30% | Closeness of the two vectors; shared words without vectors |
| Goal | 25% | 1 when the goal fits, else 0 |
| Interests | 20% | How much of what I listed the other person listed too |
| Field | 15% | Same 1, different 0.55 |
| Complement | 5% | 1 when both goals fit each other |
| Experience | 5% | Close in years; 0.5 when unknown |

**Mutual interest**: both directions score at least 0.65.

**Search** mixes two scores: 60% how well the person answers the search, 40% the score above. A person searched by name comes first. Search can find anyone in the event; the goal only changes the order.

Weights and the threshold are in `scoring-config.ts`. Raise its `version` when they change.

## When lists are made

1. Saving a profile queues a job in the same transaction.
2. The worker makes the vector, then the list. A first-time list appears at once in score order, and Gemini's order replaces it seconds later.
3. After about two minutes the worker redoes the lists that contain the changed person, and lists with fewer than 12 people.

A job carries the profile's revision, so an old job never overwrites a newer list. A failed job is tried again later.

## When a service is down

| Missing | What happens |
| --- | --- |
| Gemini vectors | Lists come from the answers and shared words |
| Gemini order and reasons | Score order, with a general reason |
| Upstash Redis | PostgreSQL holds the shared results |

## Known limits

Checked against the code on 2026-12-26. They are not fixed yet.

1. **A real partner gets no advantage over "Meeting new people".** For a recruiter, a job seeker and a networker with the same field and interests both score 91.
2. **30% of a list's score is the same for everyone.** The filter has already kept only fitting goals, and every fitting pair fits both ways, so Goal and Complement are always 1.
3. **Late arrivals do not reach full lists.** Someone who already has 12 people gets no new list when a better person joins, unless they save again or someone on their list changes.
4. **Without vectors, only the first 50 names in the alphabet are considered.** In a test with 80 people, nobody after M could be suggested.
5. **Experience does nothing** unless the organizer's list has it, and then it prefers people with equal years, which is wrong for mentoring.
6. **Gemini does not see "People can ask me about"**, although everyone answers it and "more about you" is optional.
7. **Nothing spreads attention.** The same popular person can be in every list, and someone else in none.
8. **Nothing is learned** from who asked to meet, accepted or declined.
9. **Quality has not been measured.** Tests check the rules, not whether the suggestions are good, and the real Gemini service has not been tried at an event.
