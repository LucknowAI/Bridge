# Design

Mr. Bridge is used standing up, on a phone, in a noisy room, with someone about to walk past. Screens are calm, large and have one main action.

White cards on a cool page, one strong cobalt for everything you can press, and marigold only for the bridge between two people. The first page is solid cobalt, so the product is recognised at a glance. The five soft avatar tints are the only other colours, and they carry no meaning.

## Color

Use the variable, never the value. Both themes are defined in `apps/web/app/globals.css`.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg` | `#f5f6fc` | `#0d0f24` | Page |
| `--surface` | `#ffffff` | `#171a38` | Cards, inputs |
| `--surface-2` | `#eceffb` | `#22264d` | Chips, quiet areas |
| `--border` | `#dce0f0` | `#30356a` | Card edges |
| `--control` | `#7a81a3` | `#7e86b8` | Input edges |
| `--text` | `#13163a` | `#eff1ff` | Text |
| `--muted` | `#535a7c` | `#b2b7da` | Secondary text |
| `--primary` | `#2b3fe0` | `#a8b4ff` | Buttons, links, current tab |
| `--on-primary` | `#ffffff` | `#10133a` | Text on primary |
| `--bridge` | `#ffa81f` | `#ffb63d` | The arch between two people, nothing else |
| `--danger` | `#b3261e` | `#ffb4ab` | Errors |
| `--success` | `#0b6b4a` | `#83dcb4` | Confirmations |

## Type

Bricolage Grotesque for headings, Manrope for everything else, both served by us through `next/font`. Body text is 16px. Sizes: 13, 14, 16, 18, 22, 28, 36.

## Space and shape

A 4px scale. Cards have a 16px radius, controls 10px, chips are round. Borders separate things; there are no shadows except on the phone tab bar. Touch targets are at least 44px.

## Components

- **Person card**: initials, name, role, what they came for, what joins you, an opener, links, one action.
- **The bridge**: the Bridge mark beside what two people share. It appears only where two people are being connected.
- **Tabs**: bottom bar on phones, top row on wider screens.
- **Buttons**: one primary per card. Secondary has a border. Quiet is a text link.

## Name

The product is Bridge. "Powered by UPAI Labs Foundation" appears once, small, at the foot of the first page, the event page and e-mails. An event carries its own organizer's name, never ours.

## Words

Plain and short. "Want to meet", not "Request introduction". Say what happens next: "They will get an e-mail." Never show a match percentage. No system words such as intent, zone, pipeline, embedding or row.
