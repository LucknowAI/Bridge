/** Writes the brand's colours into the Keycloak login theme. Run after changing the theme in packages/brand. */
import { writeFileSync } from "node:fs";
import { keycloakCss, theme } from "@match-maker/brand";

const file = new URL("../keycloak/themes/mr-bridge/login/resources/css/mr-bridge.css", import.meta.url);
writeFileSync(file, keycloakCss(theme));
console.log("Keycloak login theme updated.");
