import Link from "next/link";
import KeeperShell from "@/components/keepers/KeeperShell";
import Tag from "@/components/ui/Tag";
import type { CommunitySummary } from "@/src/application/ports/keeper-repository";
import { requireKeeper } from "@/src/lib/auth";
import { stateOf } from "./state";

export default async function CommunitiesPage({ searchParams }: { searchParams: Promise<{ q?: string; city?: string; state?: string }> }) {
  const { container: { keepers } } = await requireKeeper();
  const { q = "", city = "", state = "" } = await searchParams;
  const [found, waiting] = await Promise.all([keepers.listCommunities(q.trim()), keepers.countNewRequests()]);
  const cities = [...new Set(found.flatMap((item) => item.city ?? []))].sort();
  const shown = found.filter((item) => (!city || item.city === city) && (!state || stateOf(item).key === state));
  return <KeeperShell active="/communities" waiting={waiting}>
    <h1>Communities</h1>
    <p className="lede">{found.length} {found.length === 1 ? "community" : "communities"}{q.trim() ? ` for “${q.trim()}”` : " on Bridge"}.</p>
    <p><Link className="btn" href="/keepers/communities/new">Invite a community</Link></p>
    <form className="search-row" role="search">
      <div className="field"><label htmlFor="q">Find a community</label><input id="q" type="search" name="q" defaultValue={q} placeholder="Name or contact" /></div>
      <div className="field"><label htmlFor="city">City</label><select id="city" name="city" defaultValue={city}><option value="">Every city</option>{cities.map((name) => <option key={name}>{name}</option>)}</select></div>
      <div className="field"><label htmlFor="state">State</label><select id="state" name="state" defaultValue={state}><option value="">All</option><option value="active">Active</option><option value="invited">Invited</option><option value="paused">Paused</option></select></div>
      <button className="btn btn-secondary" style={{ alignSelf: "end" }}>Show</button>
    </form>
    {shown.length ? <ul className="rows">{shown.map((item) => <Row key={item.id} item={item} />)}</ul> : <p className="empty-state">No community fits. <Link href="/keepers/communities">Show all</Link></p>}
  </KeeperShell>;
}

function Row({ item }: { item: CommunitySummary }) {
  const state = stateOf(item);
  return <li><Link className="row-link" href={`/keepers/communities/${item.id}`}>
    <span><strong>{item.name}</strong><small>{[item.city, `${item.events} ${item.events === 1 ? "event" : "events"}`].filter(Boolean).join(" · ")}</small></span>
    <Tag tone={state.tone}>{state.label}</Tag>
  </Link></li>;
}
