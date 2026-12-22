/**
 * Login e-mail with both ways in: a button and a 6-digit code. Whichever is
 * used first consumes the challenge. Tables and inline styles, because e-mail
 * clients ignore most modern CSS. Colours follow DESIGN.md (light theme).
 */

export interface LoginEmailInput {
  name: string | null;
  code: string;
  magicLinkUrl: string;
  /** Minutes until the code and link expire. */
  expiresInMinutes: number;
}

const FONT = "font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const TEXT = "#0f2a2e";
const MUTED = "#47615f";
const PRIMARY = "#0b5f63";

export function renderLoginEmail(input: LoginEmailInput): {
  subject: string;
  html: string;
  text: string;
} {
  const greeting = input.name ? `Hi ${escapeHtml(input.name)},` : "Hi,";
  const spacedCode = input.code.split("").join(" ");

  const subject = `${input.code} is your Bridge login code`;

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#eef4f3;">
  <!-- Preheader: shown in the inbox list, hidden in the body. -->
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
    Your login code is ${input.code}. It expires in ${input.expiresInMinutes} minutes.
  </div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef4f3;padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;">
        <tr><td style="padding-bottom:20px;${FONT}font-size:20px;font-weight:800;color:${TEXT};">Bridge</td></tr>
        <tr><td style="background:#ffffff;border:1px solid #c3d3d1;border-radius:16px;padding:32px 28px;${FONT}color:${TEXT};">
          <div style="font-size:22px;font-weight:800;margin-bottom:8px;">Sign in to Bridge</div>
          <div style="font-size:15px;color:${MUTED};line-height:1.6;margin-bottom:24px;">
            ${greeting} type this code, or press the button. Both expire in ${input.expiresInMinutes} minutes.
          </div>
          <div style="background:#e0ebe9;border-radius:10px;padding:18px 0;text-align:center;font-size:32px;font-weight:800;letter-spacing:6px;">${spacedCode}</div>
          <a href="${input.magicLinkUrl}" style="display:block;margin-top:16px;padding:14px 0;background:${PRIMARY};border-radius:10px;color:#ffffff;font-size:16px;font-weight:700;text-align:center;text-decoration:none;">Log In</a>
          <div style="font-size:13px;color:${MUTED};line-height:1.6;margin-top:24px;">
            If you didn't request this, you can ignore this e-mail. Nobody can sign in without it.
          </div>
        </td></tr>
        <tr><td style="padding-top:20px;${FONT}font-size:13px;color:${MUTED};">Bridge, powered by UPAI Labs Foundation</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    input.name ? `Hi ${input.name},` : "Hi,",
    "",
    "Sign in to Bridge using either option below.",
    "",
    `Your login code: ${input.code}`,
    "",
    "Or open this link:",
    input.magicLinkUrl,
    "",
    `Both expire in ${input.expiresInMinutes} minutes.`,
    "If you didn't request this, you can safely ignore this e-mail.",
    "",
    "Bridge, powered by UPAI Labs Foundation",
  ].join("\n");

  return { subject, html, text };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
