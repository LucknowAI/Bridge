# Test plan

How we check Bridge before a release. Each check is done as a person with a goal, on a phone first, and asks two things: does it work, and does it make sense at a real event?

## Set up

1. In `.env` set `TEST_LOGIN_CODE=123456`, and put your own address in `TEST_LOGIN_EMAILS`.
2. `npm run docker:up`, then `npm run db:simulate`. This fills "Bridge Test Event" with 24 made-up people. Run it again to start over.
3. Sign in at http://localhost:3000 with any address below and the code `123456`.

| Role | Address |
| --- | --- |
| Bridge Builder (organizer) | `builder@example.com` |
| Participant, hiring | `sana.test@example.com` |
| Participant, looking for work | `rohit.test@example.com` |
| Participant, looking for a co-founder | `arjun.test@example.com` |
| Participant who never signed in before | `shreya.test@example.com` |
| Bridge Keeper (super admin) | see below |

The code works only on this machine, and never for real attendees. Do not test with a real attendee list.

## Participant

| # | Check |
| --- | --- |
| P1 | Sign in from the first page. With one live event you land in it; with several you choose one |
| P1a | Open an event link and sign in right there. Its date and place are shown |
| P2 | An address that is not on the list is told so, and what to do |
| P3 | A wrong code is refused, and the right one still works |
| P4 | First visit: five questions, all answerable before the event. Everything missing is pointed out at once, and nothing typed is lost |
| P4a | Links are optional. A wrong LinkedIn, GitHub or portfolio address is refused |
| P5 | People to meet: each card says what they came for, what you share, and how to start |
| P6 | Search in your own words, from an example, and with no result |
| P7 | Ask to meet. The card then shows that you are waiting |
| P8 | Someone asks you: accept, and decline |
| P9 | E-mail and phone stay hidden until their owner shares them |
| P10 | Ask where someone is, and answer. Only the person who asked sees it, for 15 minutes |
| P11 | Hide your profile, and disappear from other people's lists |
| P11a | Hide someone who asked to meet you, with and without telling the organiser. Neither sees the other again |
| P11b | Leave an event. The profile is gone; with no other event, so is the account, and the same list does not add you again |
| P12 | Switch between two events, and sign out |

## Bridge Builder

| # | Check |
| --- | --- |
| B1 | Create an event with a date and venue, follow the four steps, and open it |
| B2 | Add people from Excel and from CSV: check the columns, see who is left out and why, tick the consent, add. A bad file is explained |
| B2a | Add one person by hand. With the event open they are invited at once |
| B2b | Correct a refused address and invite again |
| B3 | Choose what people can come for, and the places |
| B4 | Find one person in a long list |
| B5 | Remove someone, see them lose access, and let them back in |
| B5a | Read a report, remove the person or mark it handled. It never says who reported, and nobody can read a report about themselves |
| B5b | Ask someone to join the team, change their role, take them off. They lose access at once |
| B6 | Invitations and reminders cannot be sent by accident, and nobody is reminded twice in a day |
| B6a | Print the QR poster, scan it with a phone, and sign in |
| B7 | Results match what happened |
| B8 | Finish the event: people keep their connections, nothing new starts. Open it again |

## Nobody gets in who should not

| # | Check |
| --- | --- |
| S1 | A participant cannot open Bridge Builder pages |
| S2 | A Bridge Builder cannot open another community's event |
| S3 | Someone from one event cannot open another event's people |
| S4 | Signed out, every inner page asks you to sign in |
| S5 | The link to a draft event says "Not open yet" and nothing about the event |
| S6 | Someone added to a team shows only as an address until they come |

## Joining

| # | Check |
| --- | --- |
| J1 | "Run your event on Bridge" is on the first page, event page, sign-in, "not on the list", "Your events" and in two e-mails |
| J2 | Ask to join. The address is confirmed with a code; someone signed in skips that |
| J3 | Asking gives no way in until a Keeper approves |

## Bridge Keeper

Make yourself one with `npm run keeper -- add you@example.com`, then sign in.

| # | Check |
| --- | --- |
| K1 | Set up the authenticator app. After that every sign-in asks for a code, and a used or wrong code is refused |
| K2 | Approve a request. The person gets an e-mail, signs in and creates an event |
| K3 | Decline with a reason. It arrives by e-mail |
| K4 | Invite a community directly |
| K5 | Pause a community: its team and attendees are out at once. Start it again: everything is as it was |
| K6 | You see totals and the team, never an attendee's details |
| K7 | For everyone else the Keepers' pages do not exist |

## A full room

Run before each release and before any event with more than 100 people: `npm run crowd` (see the top of `tools/crowd-test.ts` for how to start the copy it needs).

Last results, 2026-12-25, one web copy and one worker on a laptop, with a stand-in for the AI service that answers in 0.2 s:

| | Usual | Slowest 5% | Worst |
| --- | --- | --- | --- |
| 500 people, a tap every 5 to 25 seconds: pages | 0.02 s | 0.04 s | 0.2 s |
| The same: search | 0.2 s | 0.3 s | 0.4 s |
| 500 people who never pause, one web copy: search | 0.2 s | 1.8 s | 2.1 s |
| 500 people who never pause, two web copies: search | 0.2 s | 0.3 s | 0.4 s |

Nothing failed. Everyone's first list was ready within a minute. With Keycloak gone, and with the AI service stopped halfway, people could still sign in, search and get a list.

Not tested yet: the real Gemini and Resend services under load, and a real server.

## Every page

Phone and desktop, light and dark: no sideways scrolling, no console errors, no accessibility findings from axe, no broken links, and someone looks at each screenshot.
