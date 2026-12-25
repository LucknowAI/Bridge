import type { ReactNode } from "react";

/** A short state, such as “Open” or “Invitation failed”. */
export default function Tag({ tone, children }: { tone?: "good" | "bad"; children: ReactNode }) {
  return <span className={tone ? `tag tag-${tone}` : "tag"}>{children}</span>;
}
