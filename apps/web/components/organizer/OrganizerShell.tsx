import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "@/components/ui/Brand";
import SignOutButton from "@/components/ui/SignOutButton";
import Tabs from "@/components/ui/Tabs";

const TABS = [
  { key: "", label: "Overview", icon: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M4 10h16M10 10v10" /></> },
  { key: "/roster", label: "Attendees", icon: <><circle cx="8" cy="8" r="3.5" /><path d="M2 20c0-4 2.5-6.5 6-6.5s6 2.5 6 6.5" /><path d="M16 5a3.5 3.5 0 0 1 0 6.5M18 14c2.5.8 4 3 4 6" /></> },
  { key: "/analytics", label: "Results", icon: <path d="M5 20v-7M12 20V5M19 20v-10" /> },
  { key: "/settings", label: "Settings", icon: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></> },
] as const;

const COMMUNITY_TABS = [
  { key: "events", label: "Events", icon: <><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></> },
  { key: "community", label: "Community", icon: <><path d="M4 20V10l8-6 8 6v10" /><path d="M9 20v-6h6v6" /></> },
] as const;

/** Header and tabs around every organiser page: those of one event, or of the community. */
export default function OrganizerShell({ orgSlug, orgName, eventSlug, active, tab, children }: {
  orgSlug: string;
  orgName: string;
  eventSlug?: string;
  active?: (typeof TABS)[number]["key"];
  /** On a page of the community, not of one event. */
  tab?: (typeof COMMUNITY_TABS)[number]["key"];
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
    {tab && <Tabs label="Community" tabs={COMMUNITY_TABS.map((item) => ({ href: `/orgs/${orgSlug}/${item.key}`, label: item.label, icon: item.icon, current: item.key === tab }))} />}
    <main>{children}</main>
  </div>;
}

export function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return <p className="back-link"><Link href={href}><span aria-hidden="true">‹</span>{children}</Link></p>;
}

export function Stats({ items }: { items: Array<[label: string, value: number | string]> }) {
  return <dl className="stats">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
