import Link from "next/link";
import type { EventSummary } from "@/src/application/ports/event-repository";
import { formatDay } from "@/src/domain/shared/event-schedule";
import Tag from "./Tag";

const STATUS = { open: "Open", closed: "Finished", draft: "Draft" } as const;

/** Events in one line each: "9 Jan · 25 people", and how many agreed to meet once it is over. */
export default function EventRows({ events, href, withCommunity = false }: {
  events: EventSummary[];
  /** Left out where the reader may not open the event. */
  href?: (event: EventSummary) => string;
  withCommunity?: boolean;
}) {
  return <ul className="rows">{events.map((event) => {
    const people = event.people ? `${event.people} ${event.people === 1 ? "person" : "people"}` : "Nobody added yet";
    const met = event.status === "closed" && event.agreed ? `, ${event.agreed} agreed to meet` : "";
    const line = [withCommunity && event.organization_name, event.starts_at && formatDay(event.starts_at, event.time_zone), people + met].filter(Boolean).join(" · ");
    const content = <><span><strong>{event.name}</strong><small>{line}</small></span><Tag tone={event.status === "open" ? "good" : undefined}>{STATUS[event.status]}</Tag></>;
    return <li key={event.id}>{href ? <Link className="row-link" href={href(event)}>{content}</Link> : <div className="row-link">{content}</div>}</li>;
  })}</ul>;
}
