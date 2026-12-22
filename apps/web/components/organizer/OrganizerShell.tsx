import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "@/components/ui/Brand";
import SignOutButton from "@/components/ui/SignOutButton";
import Tabs from "@/components/ui/Tabs";

const TABS = [
  { key: "", label: "Overview", icon: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M4 10h16M10 10v10" /></> },
  { key: "/roster", label: "Attendees", icon: <><circle cx="8" cy="8" r="3.5" /><path d="M2 20c0-4 2.5-6.5 6-6.5s6 2.5 6 6.5" /><path d="M16 5a3.5 3.5 0 0 1 0 6.5M18 14c2.5.8 4 3 4 6" /></> },
  { key: "/matching", label: "Matches", icon: <><path d="M4 16a8 8 0 0 1 16 0" /><circle cx="4" cy="17.5" r="2" /><circle cx="20" cy="17.5" r="2" /></> },
  { key: "/analytics", label: "Results", icon: <path d="M5 20v-7M12 20V5M19 20v-10" /> },
] as const;

/** Header around every organizer page; the tabs appear inside one event. */
export default function OrganizerShell({ orgSlug, orgName, eventSlug, active, children }: {
  orgSlug: string;
  orgName: string;
  eventSlug?: string;
  active?: (typeof TABS)[number]["key"];
  children: ReactNode;
}) {
  return <div className="shell shell-wide">
    <header className="shell-top">
      <Brand />
      <Link className="shell-event" href={`/orgs/${orgSlug}/events`}>{orgName}</Link>
      <SignOutButton />
    </header>
    {eventSlug && <Tabs label="Event" tabs={TABS.map((tab) => ({
      href: `/orgs/${orgSlug}/events/${eventSlug}${tab.key}`, label: tab.label, icon: tab.icon, current: tab.key === active,
    }))} />}
    <main>{children}</main>
  </div>;
}

export function Stats({ items }: { items: Array<[label: string, value: number | string]> }) {
  return <dl className="stats">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
