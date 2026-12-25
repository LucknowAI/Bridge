import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "./Brand";

/** A page to read, such as the Privacy Policy. */
export default function ArticlePage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return <div className="shell">
    <header className="shell-top"><Link className="brand-link" href="/"><Brand /></Link></header>
    <main className="article">
      <h1>{title}</h1>
      <p className="lede">Last updated {updated}</p>
      {children}
    </main>
  </div>;
}

/** How to reach the people who run Bridge; the organiser is always the nearest help. */
export function Contact() {
  return BRAND.contactEmail
    ? <>write to <a href={`mailto:${BRAND.contactEmail}`}>{BRAND.contactEmail}</a>, or ask the organiser of your event</>
    : <>ask the organiser of your event, who can reach us</>;
}
