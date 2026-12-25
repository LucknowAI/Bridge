import type { ReactNode } from "react";

/** Organizer pages still set dark colours inline, so they stay dark until they are redesigned (docs/specs/bridge-v2.md, slice 2). */
export default function OrganizerLayout({ children }: { children: ReactNode }) {
  return <div data-theme="dark" className="theme-scope">{children}</div>;
}
