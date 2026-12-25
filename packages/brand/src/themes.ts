/** The colours of one mode. What each one is for is in DESIGN.md. */
export interface Palette {
  bg: string;
  surface: string;
  /** Quiet areas: chips, the "To start" box, read-only fields. */
  surface2: string;
  border: string;
  control: string;
  text: string;
  muted: string;
  primary: string;
  primaryHover: string;
  onPrimary: string;
  /** The current tab, initials and good news. */
  tint: string;
  tintBorder: string;
  onTint: string;
  /** The arch between two people, nothing else. */
  bridge: string;
  danger: string;
  success: string;
}

export interface Theme {
  light: Palette;
  /** Leave it out to look the same whatever the device's setting. */
  dark?: Palette;
  /** The app icon: the mark on one solid colour. */
  icon: { bg: string; dots: string; bridge: string };
}

/** To add a theme, copy one, rename it and change the values. tests/unit/brand.test.ts checks that its text is readable. */
export const THEMES = {
  /** White pages, emerald for what you press, black text, a soft yellow arch. */
  emerald: {
    light: {
      bg: "#ffffff", surface: "#ffffff", surface2: "#f5f8f6", border: "#e2e8e5", control: "#7d8a84", text: "#101412", muted: "#55605a",
      primary: "#047857", primaryHover: "#065f46", onPrimary: "#ffffff",
      tint: "#ecfdf5", tintBorder: "#a7f3d0", onTint: "#065f46",
      bridge: "#f2bd4e", danger: "#b42318", success: "#065f46",
    },
    icon: { bg: "#047857", dots: "#ffffff", bridge: "#f2bd4e" },
  },
} satisfies Record<string, Theme>;

export type ThemeName = keyof typeof THEMES;
