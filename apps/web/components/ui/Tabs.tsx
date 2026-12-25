import Link from "next/link";
import type { ReactNode } from "react";

export interface Tab {
  href: string;
  label: string;
  icon: ReactNode;
  current: boolean;
  /** Things waiting for this person. */
  count?: number;
}

/** Bottom bar on phones, a row under the header on wider screens. */
export default function Tabs({ label, tabs }: { label: string; tabs: Tab[] }) {
  return <nav className="tabs" aria-label={label}>
    {tabs.map((tab) => <Link key={tab.href} href={tab.href} aria-current={tab.current ? "page" : undefined}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tab.icon}</svg>
      {tab.label}
      {tab.count ? <span className="tab-count">{tab.count}<span className="visually-hidden"> waiting for you</span></span> : null}
    </Link>)}
  </nav>;
}
