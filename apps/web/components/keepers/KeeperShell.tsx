import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import type { ReactNode } from "react";
import Brand from "../ui/Brand";
import SignOutButton from "../ui/SignOutButton";
import Tabs from "../ui/Tabs";

const TABS = [
  { key: "", label: "Overview", icon: <><rect x="4" y="4" width="16" height="16" rx="3" /><path d="M4 10h16M10 10v10" /></> },
  { key: "/requests", label: "Requests", icon: <><circle cx="10" cy="8" r="4" /><path d="M2 21c0-4.5 3-7 8-7 1.5 0 2.9.2 4 .7M18 14v6M15 17h6" /></> },
  { key: "/communities", label: "Communities", icon: <><path d="M4 20V10l8-6 8 6v10" /><path d="M9 20v-6h6v6" /></> },
] as const;

/** Header and tabs of the Bridge team's pages. Without `active` there are no tabs: the second sign-in step comes first. */
export default function KeeperShell({ active, waiting = 0, children }: { active?: (typeof TABS)[number]["key"]; /** Requests nobody has decided on. */ waiting?: number; children: ReactNode }) {
  return <div className="shell">
    <header className="shell-top"><Brand /><Link className="shell-event" href="/my-events">{BRAND.name} team</Link><SignOutButton /></header>
    {active !== undefined && <Tabs label="Bridge team" tabs={TABS.map((tab) => ({
      href: `/keepers${tab.key}`, label: tab.label, icon: tab.icon, current: tab.key === active, count: tab.key === "/requests" ? waiting : 0,
    }))} />}
    <main>{children}</main>
  </div>;
}
