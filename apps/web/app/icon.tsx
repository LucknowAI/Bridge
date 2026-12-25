import { iconSvg, theme } from "@match-maker/brand";

export const contentType = "image/svg+xml";

export default function Icon() {
  return new Response(iconSvg(theme), { headers: { "Content-Type": contentType } });
}
