import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "@/components/ui/Brand";
import Tabs from "@/components/ui/Tabs";
import SignOutButton from "@/components/ui/SignOutButton";

const TABS = [
  { key: "matches", label: "People", icon: <><circle cx="8" cy="8" r="3.5" /><path d="M2 20c0-4 2.5-6.5 6-6.5s6 2.5 6 6.5" /><path d="M16 5a3.5 3.5 0 0 1 0 6.5M18 14c2.5.8 4 3 4 6" /></> },
  { key: "search", label: "Search", icon: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5.5 5.5" /></> },
  { key: "connections", label: "Connections", icon: <><path d="M4 16a8 8 0 0 1 16 0" /><circle cx="4" cy="17.5" r="2" /><circle cx="20" cy="17.5" r="2" /></> },
  { key: "profile", label: "Profile", icon: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.5 3-7 8-7s8 2.5 8 7" /></> },
] as const;

export type AttendeeTab = (typeof TABS)[number]["key"];

/** Header and tabs around every signed-in attendee page. A closed event has nothing to search or edit. Without `active` there are no tabs: the first questions come before anything else. */
export default function AttendeeShell({ eventSlug, eventName, active, closed = false, waiting = 0, children }: {
  eventSlug: string;
  eventName: string;
  active?: AttendeeTab;
  closed?: boolean;
  /** Requests waiting for this person's answer. */
  waiting?: number;
  children: ReactNode;
}) {
  const tabs = TABS.filter((tab) => !closed || tab.key === "matches" || tab.key === "connections");
  return <div className="shell">
    <header className="shell-top">
      <Brand />
      <Link className="shell-event" href="/my-events" title="Your events">{eventName}</Link>
      <SignOutButton />
    </header>
    {active && <Tabs label="Event" tabs={tabs.map((tab) => ({
      href: `/e/${eventSlug}/${tab.key}`, label: tab.label, icon: tab.icon, current: tab.key === active, count: tab.key === "connections" ? waiting : 0,
    }))} />}
    <main>{children}</main>
  </div>;
}
