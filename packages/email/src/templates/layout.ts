import { BRAND, theme } from "@match-maker/brand";

/**
 * The frame every e-mail shares: the name, one card and the footer. Tables and
 * inline styles, because e-mail clients ignore most modern CSS. Always the
 * light theme, because dark mode support differs too much between clients.
 */

export const color = theme.light;
const { radius } = BRAND;
const FONT = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const FOOTER = `${BRAND.name}. ${BRAND.poweredBy}`;

/** `body` is HTML: escape anything a person typed. `preview` is shown in the inbox list. */
export function emailPage({ title, preview, body }: { title: string; preview: string; body: string }): string {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:${color.bg};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preview)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${color.bg};padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;">
        <tr><td style="padding-bottom:20px;${FONT}font-size:20px;font-weight:800;color:${color.text};">${BRAND.name}</td></tr>
        <tr><td style="background:${color.surface};border:1px solid ${color.border};border-radius:${radius.card}px;padding:32px 28px;${FONT}font-size:15px;line-height:1.6;color:${color.text};">
${body}
        </td></tr>
        <tr><td style="padding-top:20px;${FONT}font-size:13px;color:${color.muted};">${FOOTER}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

export const emailHeading = (text: string) =>
  `<div style="font-size:22px;line-height:1.3;font-weight:800;margin-bottom:8px;">${escapeHtml(text)}</div>`;

export const emailButton = (label: string, href: string) =>
  `<a href="${escapeHtml(href)}" style="display:block;margin-top:20px;padding:14px 0;background:${color.primary};border-radius:${radius.button}px;color:${color.onPrimary};font-size:16px;font-weight:700;text-align:center;text-decoration:none;">${escapeHtml(label)}</a>`;

export const emailNote = (text: string) =>
  `<div style="font-size:13px;color:${color.muted};margin-top:24px;">${escapeHtml(text)}</div>`;

/** Under an attendee's e-mail: many of them run events themselves. */
export interface RunYourEvent { label: string; href: string }
export const emailRunYourEvent = (input: RunYourEvent | undefined) => input
  ? `<div style="font-size:13px;color:${color.muted};margin-top:16px;padding-top:16px;border-top:1px solid ${color.border};">Running an event yourself? <a href="${escapeHtml(input.href)}" style="color:${color.primary};font-weight:700;">${escapeHtml(input.label)}</a></div>`
  : "";
export const textRunYourEvent = (input: RunYourEvent | undefined) => input ? ["", `Running an event yourself? ${input.label}: ${input.href}`] : [];

export const emailText = (lines: string[]) => [...lines, "", FOOTER].join("\n");

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
}
