# Design

Bridge is used standing up, on a phone, in a noisy room, with someone about to walk past. Screens are calm, large and have one main action.

Soft white cards on a pale green page, one emerald for everything you can press, and marigold only for the bridge between two people. The first page is solid emerald, so the product is recognised at a glance. The five soft avatar tints are the only other colours, and they carry no meaning.

## Color

Use the variable, never the value. Both themes are defined in `apps/web/app/globals.css`.

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| `--bg` | `#f3f8f4` | `#0a1710` | Page |
| `--surface` | `#ffffff` | `#12241a` | Cards, inputs |
| `--surface-2` | `#e3f1e7` | `#1c3527` | Chips, quiet areas |
| `--border` | `#d3e3d7` | `#274535` | Card edges |
| `--control` | `#6d8574` | `#6f9480` | Input edges |
| `--text` | `#0f2418` | `#eaf5ee` | Text |
| `--muted` | `#4a6153` | `#a6c0b1` | Secondary text |
| `--primary` | `#0b6b3f` | `#6fdca2` | Buttons, links, current tab |
| `--on-primary` | `#ffffff` | `#06281a` | Text on primary |
| `--bridge` | `#ffb224` | `#ffbd45` | The arch between two people, nothing else |
| `--danger` | `#b3261e` | `#ffb4ab` | Errors |
| `--success` | `#0b6b3f` | `#6fdca2` | Confirmations |

## Type

Figtree throughout, extra bold for headings, served by us through `next/font`. Body text is 16px. Sizes: 13, 14, 16, 18, 22, 28, 36.

## Space and shape

A 4px scale. Cards have a 22px radius, buttons 14px, inputs 10px, chips are round. In light mode cards are lifted by one soft shadow; in dark mode they have a border instead. Touch targets are at least 44px.

## Components

- **Person card**: initials, name, role, what they came for, what joins you, an opener, links, one action.
- **The bridge**: the Bridge mark beside what two people share. It appears only where two people are being connected.
- **Tabs**: bottom bar on phones, top row on wider screens.
- **Buttons**: one primary per card. Secondary has a border. Quiet is a text link.

## Name

The product is Bridge. "Powered by UPAI Labs Foundation" appears once, small, at the foot of the first page, the event page and e-mails. An event carries its own organizer's name, never ours.

## Words

Plain and short. "Want to meet", not "Request introduction". Say what happens next: "They will get an e-mail." Never show a match percentage. No system words such as intent, zone, pipeline, embedding or row.
