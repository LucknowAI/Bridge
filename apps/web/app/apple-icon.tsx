import { iconSvg, theme } from "@match-maker/brand";
import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** The icon on a phone's home screen. The phone rounds the corners itself. */
export default function AppleIcon() {
  const mark = `data:image/svg+xml;base64,${Buffer.from(iconSvg(theme, size.width, 0)).toString("base64")}`;
  return new ImageResponse(<img src={mark} alt="" {...size} />, size);
}
