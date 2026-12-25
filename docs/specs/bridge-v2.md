# Bridge v2: product plan

Status: slices 1, 2 and 4 are on `develop` (#58 to #73), waiting for acceptance testing. Slices 3, 5 and 6 are next.

## Problem

People go to conferences, talks and meetups and do not know whom to talk to or how to start. They stay with the friends they came with. Those who try meet ten people and find one or two who are relevant.

Bridge tells each attendee who is worth meeting, why, and how to open the conversation.

## Who uses it

| Role | Name in the product | Does |
| --- | --- | --- |
| Super admin | Bridge Keepers | Our team. Onboard organizers and communities, protect the platform |
| Organizer | Bridge Builders | Create events, bring in attendees, see how it went |
| Attendee | Participants | Find people, ask to meet, meet |

## What we learned from other products

Vendor pages and app-store reviews, read in December 2026. Most adoption numbers come from vendors, so treat them as hints.

| Others | What we do |
| --- | --- |
| App download, account, password, then value. People drop out at each step, and work phones block installs | Runs in the browser. Sign in with an e-mail code. The profile is filled in from the roster |
| Brella has 2.7 stars on Google Play. Reviews mention lost meetings and slowness at large events | Reliability on the day beats new features. Load test before a large event |
| Brella reviewers cannot reply once a meeting is cancelled | No dead ends: every state offers a next step |
| Whova reviewers complain of too many notifications | Notify only when a person did something: asked, accepted, asked where you are |
| Too many untargeted connections | A short ranked list with a reason for each person. Limits on open requests |
| Large feature sets with no clear first action | One main action on each screen |
| Worry about what is shared | Each person chooses what they share, in plain words |

Not building: a feed, public chat, points and leaderboards, session agendas, or exhibitor lead capture. A match percentage is also out: it looks exact and is not.

## Sharing rules

| Detail | Default | Who sees it |
| --- | --- | --- |
| Name, role, domain, about, interests | Shown | Attendees of the event, once the profile is saved. One switch hides the whole profile |
| LinkedIn, GitHub | Shown when filled in | Same people. Clear the field to remove it |
| E-mail, phone | Not shared | Accepted connections, only if the person switched it on |
| E-mail, phone to one person | Not shared | One accepted connection, by pressing "Share my e-mail" or "Share my phone" |
| Where someone is in the venue | Not shared, and never asked in advance | Accepted connections, for 15 minutes, when the person answers on the day |

Contacts from introductions accepted before this change stay visible, because those people accepted under the old rule.

LinkedIn does not give apps a person's skills or work history, and scraping it breaks its terms. We store the link the person or the organizer provides.

## Slices

1. **Attendee experience** (on develop, #58, #59, #64, #65, #67, #68): new design in light and dark, sign-in, profile, matches, search and connections; ice-breakers; LinkedIn and GitHub links; the sharing rules above.
2. **Organizer experience** (on develop, #60, #61, #67, #69, #70): same design, a next step on the overview, a list that works on a phone, plain words.
3. **People who have not joined**: show name, role, company and LinkedIn once the organizer confirms consent. "Want to meet" sends an invitation.
4. **Bridge Keepers** (on develop, #71): super admin panel. Requests to join, communities, pausing, a second sign-in factor. Still to do: platform numbers and an activity page.
5. **GitHub skills in matching**, read from the public profile when the person agrees.
6. **Pilot** at one of our own events, then paid organizers, then companies.

## Decisions

- Keep the V1 engine (matching, roster, introductions, jobs) and rebuild the interface. A rewrite would spend weeks returning to the same behaviour.
- E-mail code instead of a password. E-mail is the only way in for now; codes by SMS come later.
- Event organizers are the first customers.
- Recommendations keep to people whose goals fit. Search can find anyone in the event.
- Hosting (AWS as today, or Vercel and Supabase as in #40) is still open. Nothing here depends on it.

## Slice 1 checks

- An attendee signs in, saves a profile, sees people with a reason and an opener, asks to meet, and gets accepted. The browser suite covers this.
- E-mail and phone stay hidden after acceptance until their owner shares them. Integration tests cover this.
- Every attendee page works at 390 px and 1440 px, in light and dark, with no serious accessibility findings.
