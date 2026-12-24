import { BRAND } from "./config";
import type { Palette, Theme } from "./themes";

const kebab = (name: string) => name.replace(/[A-Z]|\d/g, (char) => `-${char.toLowerCase()}`);

const variables = (values: Palette) => Object.entries(values).map(([name, value]) => `--${kebab(name)}:${value}`).join(";");

/** The theme as CSS variables, with a dark mode if it has one. globals.css uses only these names. */
export function themeCss(theme: Theme, radius: Record<string, number> = BRAND.radius): string {
  const corners = Object.entries(radius).map(([name, size]) => `--radius-${name}:${size}px`).join(";");
  return `:root{${variables(theme.light)};${corners};color-scheme:light}`
    + (theme.dark ? `@media (prefers-color-scheme:dark){:root{${variables(theme.dark)};color-scheme:dark}}` : "");
}

/** The app icon: the mark on one solid colour. */
export function iconSvg({ icon }: Theme, size = 64, corner = 15): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">`
    + `<rect width="64" height="64" rx="${corner}" fill="${icon.bg}"/>`
    + `<path d="M14 42a18 18 0 0 1 36 0" fill="none" stroke="${icon.bridge}" stroke-width="7" stroke-linecap="round"/>`
    + `<circle cx="14" cy="43" r="7" fill="${icon.dots}"/><circle cx="50" cy="43" r="7" fill="${icon.dots}"/></svg>`;
}

/** Colours for the few Keycloak screens people can reach. Written to keycloak/themes by `npm run brand:keycloak`. */
export function keycloakCss({ light }: Theme): string {
  return `/* Generated from packages/brand by \`npm run brand:keycloak\`. Do not edit. */
:root {
  --pf-v5-global--FontFamily--text: system-ui, sans-serif;
  --pf-v5-global--FontFamily--heading: system-ui, sans-serif;
  --pf-v5-global--primary-color--100: ${light.primary};
  --pf-v5-global--primary-color--200: ${light.primaryHover};
  --pf-v5-global--link--Color: ${light.primary};
  --pf-v5-global--link--Color--hover: ${light.primaryHover};
  --pf-v5-global--Color--100: ${light.text};
  --pf-v5-global--Color--200: ${light.muted};
  --pf-v5-global--BackgroundColor--100: ${light.surface};
  --pf-v5-global--BorderColor--100: ${light.control};
}

html, body, .pf-v5-c-login {
  background: ${light.bg} !important;
  color: ${light.text};
}

.pf-v5-c-login__main {
  background: ${light.surface};
  border: 1px solid ${light.border};
  border-radius: ${BRAND.radius.card}px;
}

.pf-v5-c-login__main-header,
.pf-v5-c-login__main-body,
.pf-v5-c-login__main-footer,
.pf-v5-c-title,
.pf-v5-c-form__label-text {
  color: ${light.text};
}

#kc-header-wrapper {
  color: ${light.text};
  font-weight: 700;
  letter-spacing: 0;
  text-transform: none;
}

.pf-v5-c-button.pf-m-primary {
  --pf-v5-c-button--m-primary--BackgroundColor: ${light.primary};
  --pf-v5-c-button--m-primary--hover--BackgroundColor: ${light.primaryHover};
  --pf-v5-c-button--m-primary--Color: ${light.onPrimary};
  --pf-v5-c-button--m-primary--hover--Color: ${light.onPrimary};
  font-weight: 700;
}

.pf-v5-c-form-control {
  --pf-v5-c-form-control--BackgroundColor: ${light.surface};
  --pf-v5-c-form-control--Color: ${light.text};
}

:where(a, button, input):focus-visible {
  outline: 3px solid ${light.primary};
  outline-offset: 2px;
}
`;
}
