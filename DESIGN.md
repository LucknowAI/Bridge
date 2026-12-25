# Design

Bridge is used standing up, on a phone, in a noisy room, with someone about to walk past. Screens are calm, large and have one main action.

White pages, emerald for what you press, black text. A soft yellow is kept for the arch in the logo, which is also the sign for what two people share. Bridge looks the same whatever the phone's light or dark setting. The approved screens for phone and web are on the design canvas.

## Changing the look

Everything lives in `packages/brand`. Pages, icons, e-mails and the Keycloak screens read it, so nothing else needs editing.

| To change | Edit |
| --- | --- |
| Name, tagline, "Powered by" line, corner sizes | `packages/brand/src/config.ts` |
| The theme in use | `theme` in the same file |
| A colour, or add a theme or a dark mode | `packages/brand/src/themes.ts` |
| The mark | `BridgeMark` in `apps/web/components/ui/Brand.tsx` and `iconSvg` in `packages/brand/src/css.ts` |
| The font | `apps/web/app/layout.jsx` |
| Shared page styles | `apps/web/app/globals.css` |
| The e-mail frame | `packages/email/src/templates/layout.ts` |

After changing the theme or corner sizes, run `npm run brand:keycloak` and `npm test`. The tests fail if any theme has text that is hard to read. Then rebuild.

What we ask people, and the choices they pick from: `apps/web/src/domain/participant/profile-questions.ts`. Goals and who they suit: `intent.ts` beside it. Links on a profile: `profile-links.ts`. Places at the venue are set by the organiser, per event.

## Color

Use the variable, never the value.

| Token | Value | Role |
| --- | --- | --- |
| `--bg`, `--surface` | `#ffffff` | Pages, cards, inputs |
| `--surface-2` | `#f5f8f6` | Chips, quiet areas |
| `--border` | `#e2e8e5` | Card edges |
| `--control` | `#7d8a84` | Input edges |
| `--text` | `#101412` | Text, the two dots of the mark |
| `--muted` | `#55605a` | Secondary text |
| `--primary` | `#047857` | Buttons and links |
| `--primary-hover` | `#065f46` | Pressed buttons |
| `--on-primary` | `#ffffff` | Text on buttons |
| `--tint`, `--tint-border`, `--on-tint` | `#ecfdf5`, `#a7f3d0`, `#065f46` | Current tab, initials, good news |
| `--bridge` | `#f2bd4e` | The arch, nothing else |
| `--danger` | `#b42318` | Errors |

## Type

Figtree throughout, extra bold for headings, served by us through `next/font`. Body text is 16px. Sizes: 13, 14, 16, 18, 22, 28, 36.

## Space and shape

A 4px scale. Cards have a 20px radius, buttons 14px, inputs 10px, chips are round. Cards have a thin border and no shadow. Touch targets are at least 44px.

## Components

- **Person card**: initials, name, role, what they came for, what joins you, an opener, links, one action.
- **The bridge**: the Bridge mark beside what two people share. It appears only where two people are being connected.
- **Tabs**: bottom bar on phones, top row on wider screens.
- **Choices**: a short list to pick from is shown as large round buttons, one or several. Long or already answered lists are a select.
- **Buttons**: one main button per card, in emerald. Secondary is white with a border. Quiet is a text link.

## Name

The product is Bridge. "Powered by UPAI Labs Foundation" appears once, small, at the foot of the first page, the event page and e-mails. An event carries its own organiser's name, never ours.

## Words

British spelling: organiser. Plain and short. "Want to meet", not "Request introduction". Say what happens next: "They will get an e-mail." Never show a match percentage. No system words such as intent, zone, pipeline, embedding or row.
