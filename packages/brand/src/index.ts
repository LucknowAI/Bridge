import { BRAND } from "./config";
import { THEMES, type Theme } from "./themes";

export { BRAND } from "./config";
export { THEMES, type Palette, type Theme, type ThemeName } from "./themes";
export { iconSvg, keycloakCss, themeCss } from "./css";

/** The theme in use. */
export const theme: Theme = THEMES[BRAND.theme];
