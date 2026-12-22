import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "@/components/ui/Brand";
import SignOutButton from "@/components/ui/SignOutButton";

const TABS = [
  { key: "matches", label: "People", icon: <><circle cx="8" cy="8" r="3.5" /><path d="M2 20c0-4 2.500-6.500 6-6.500s6 2.500 6 6.500" /><path d="M16 5a3.500 3.500 0 0 1 0 6.500M18 14c2.500.8 4 3 4 6" /></> },
  { key: "search", label: "Search", icon: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.500 15.500 5.500 5.500" /></> },
  { key: "connections", label: "Connections", icon: <><path d="M4 16a8 8 0 0 1 16 0" /><circle cx="4" cy="17.500" r="2" /><circle cx="20" cy="17.500" r="2" /></> },
  { key: "profile", label: "Profile", icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.500 3-7 8-7s8 2.500 8 7" /></> },
] as const;

export type AttendeeTab = (typeof TABS)[number]["key"];

/** Header and tabs around every signed-in attendee page. A closed event has nothing to search or edit. */
export default function AttendeeShell({ eventSlug, eventName, active, closed = false, waiting = 0, children }: {
  eventSlug: string;
  eventName: string;
  active: AttendeeTab;
  closed?: boolean;
  /** Requests waiting for this person's answer. */
  waiting?: number;
  children: ReactNode;
}) {
  const tabs = TABS.filter((tab) => !closed || tab.key === "matches" || tab.key === "connections");
  return <div className="shell">
    <header className="shell-top">
      <Brand />
      <span className="shell-event">{eventName}</span>
      <SignOutButton />
    </header>
    <nav className="tabs" aria-label="Event">
      {tabs.map((tab) => <Link key={tab.key} href={`/e/${eventSlug}/${tab.key}`} aria-current={tab.key === active ? "page" : undefined}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{tab.icon}</svg>
        {tab.label}
        {tab.key === "connections" && waiting > 0 && <span className="tab-count">{waiting}<span className="visually-hidden"> waiting for you</span></span>}
      </Link>)}
    </nav>
    <main>{children}</main>
  </div>;
}
