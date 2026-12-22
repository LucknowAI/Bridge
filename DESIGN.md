# Design

Mr. Bridge is used standing up, on a phone, in a noisy room, with someone about to walk past. Screens are calm, large and have one main action.

The direction comes from the logo (an orange arch) and the Gomti: river teal carries the interface, and orange is kept for the bridge between two people.

## Color

Use the variable, never the value. Both themes are defined in `apps/web/app/globals.css`.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg` | `#eef4f3` | `#0b1a1d` | Page |
| `--surface` | `#ffffff` | `#12262a` | Cards, inputs |
| `--surface-2` | `#e0ebe9` | `#1b353a` | Chips, quiet areas |
| `--border` | `#c3d3d1` | `#2c4a50` | Card edges |
| `--control` | `#6b8583` | `#6f8f93` | Input edges |
| `--text` | `#0f2a2e` | `#e8f2f1` | Text |
| `--muted` | `#47615f` | `#a3bcbb` | Secondary text |
| `--primary` | `#0b5f63` | `#6fd3cd` | Buttons, links, current tab |
| `--on-primary` | `#ffffff` | `#06282a` | Text on primary |
| `--bridge` | `#f28a1c` | `#ff9d3c` | The arch between two people, nothing else |
| `--danger`, `--success` | `#a3261c`, `#1c6b3c` | `#ffb0a6`, `#8fdcab` | Messages |

## Type

Bricolage Grotesque for headings, Manrope for everything else, both served by us through `next/font`. Body text is 16px. Sizes: 13, 14, 16, 18, 22, 28, 36.

## Space and shape

A 4px scale. Cards have a 16px radius, controls 10px, chips are round. Borders separate things; there are no shadows except on the phone tab bar. Touch targets are at least 44px.

## Components

- **Person card**: name, role, the bridge, what they do, an opener, links, one action.
- **The bridge**: an orange arch joining your initials and theirs, with what you share written beneath it. It appears only where two people are being connected.
- **Tabs**: bottom bar on phones, top row on wider screens.
- **Buttons**: one primary per card. Secondary has a border. Quiet is a text link.

## Name

The product is Bridge. "Powered by UPAI Labs Foundation" appears once, small, at the foot of the first page, the event page and e-mails. An event carries its own organizer's name, never ours.

## Words

Plain and short. "Want to meet", not "Request introduction". Say what happens next: "They will get an e-mail." Never show a match percentage.
