import Link from "next/link";
import type { ReactNode } from "react";
import AttendeeShell from "@/components/participant/AttendeeShell";
import { PersonHeading, ProfileLinks } from "@/components/participant/PersonCard";
import { ActionForm } from "@/components/ui/form";
import { LOCATION_RULES } from "@/src/domain/connection/location.rules";
import { eventAllows } from "@/src/domain/shared/event-lifecycle";
import { requireParticipantEvent } from "@/src/lib/auth";
import { answerLocationAction, getParticipantConnections, requestLocationAction, respondToParticipantIntro, shareContactAction } from "../../../../actions/intro.actions";

type Connection = Awaited<ReturnType<typeof getParticipantConnections>>[number];

export default async function ConnectionsPage({ params, searchParams }: {
  params: Promise<{ eventSlug: string }>;
  searchParams: Promise<{ requested?: string; asked?: string; replied?: string; declined?: string; shared?: string; hidden?: string }>;
}) {
  const { eventSlug } = await params;
  const notice = await searchParams;
  const { event } = await requireParticipantEvent(eventSlug, `/e/${eventSlug}/connections`, "viewMatches");
  const connections = await getParticipantConnections(eventSlug);
  const waiting = connections.filter((item) => item.incoming && item.status === "pending");
  const connected = connections.filter((item) => item.status === "accepted");
  const asked = connections.filter((item) => !item.incoming && item.status === "pending");
  const closedRequests = connections.filter((item) => item.status === "declined");
  const zones = eventAllows(event.status, "shareZone") ? event.zones : [];

  return <AttendeeShell eventSlug={eventSlug} eventName={event.name} active="connections" closed={event.status === "closed"} waiting={waiting.length}>
    <h1>Connections</h1>
    <p className="lede">People you are meeting, and people who want to meet you.</p>
    {notice.requested && <p role="status" className="notice">Asked. They get an e-mail, and you will see them here when they accept.</p>}
    {notice.asked && <p role="status" className="notice">Asked. They decide whether to share where they are.</p>}
    {notice.replied && <p role="status" className="notice">They can see where you are for 15 minutes.</p>}
    {notice.declined && <p role="status" className="notice">Done. They have been told you would rather not share right now.</p>}
    {notice.shared && <p role="status" className="notice">Shared. They can now see your {notice.shared === "phone" ? "phone number" : "e-mail"}.</p>}

    {notice.hidden && <p role="status" className="notice">Done. You will not see each other again.{notice.hidden === "reported" && " The organiser has been told."}</p>}

    {!connections.length && <div className="empty-state">
      <h2>Nobody here yet</h2>
      <p>When you ask to meet someone, or they ask to meet you, they appear here.</p>
      <Link className="btn" href={`/e/${eventSlug}/matches`}>See people to meet</Link>
    </div>}

    <Group title="Want to meet you" items={waiting}>{(item) => <Person key={item.id} item={item} eventSlug={eventSlug} canHide>
      <div className="card-foot">
        <ProfileLinks {...item.participant} />
        <div className="button-row">
          <ActionForm action={respondToParticipantIntro.bind(null, eventSlug, item.id, true)} label="Accept" pendingLabel="Accepting…" />
          <ActionForm action={respondToParticipantIntro.bind(null, eventSlug, item.id, false)} label="Not now" pendingLabel="Sending…" look="secondary" />
        </div>
      </div>
    </Person>}</Group>

    <Group title="Connected" items={connected}>{(item) => <Person key={item.id} item={item} eventSlug={eventSlug} canHide>
      <ContactDetails item={item} eventSlug={eventSlug} />
      {zones.length > 0 && <Whereabouts item={item} eventSlug={eventSlug} zones={zones} />}
    </Person>}</Group>

    <Group title="Waiting for a reply" items={asked}>{(item) => <Person key={item.id} item={item} eventSlug={eventSlug}>
      <div className="card-foot"><ProfileLinks {...item.participant} /><span className="state">You asked. Waiting for their reply</span></div>
    </Person>}</Group>

    <Group title="Not this time" items={closedRequests}>{(item) => <Person key={item.id} item={item} eventSlug={eventSlug} />}</Group>
  </AttendeeShell>;
}

function Group({ title, items, children }: { title: string; items: Connection[]; children: (item: Connection) => ReactNode }) {
  if (!items.length) return null;
  return <section><h2 className="section-title">{title}</h2><div className="card-list" style={{ marginTop: 12 }}>{items.map(children)}</div></section>;
}

function Person({ item, eventSlug, canHide = false, children }: { item: Connection; eventSlug: string; canHide?: boolean; children?: ReactNode }) {
  return <article id={`intro-${item.id}`} className="card">
    <PersonHeading {...item.participant} />
    {item.message && <p className="card-about">“{item.message}”</p>}
    {children}
    {canHide && <p className="quiet-link"><Link href={`/e/${eventSlug}/hide/${item.participant.id}`}>Hide or report<span className="visually-hidden"> {item.participant.name}</span></Link></p>}
  </article>;
}

/** What they share with you, and buttons to share your own details with just this person. */
function ContactDetails({ item, eventSlug }: { item: Connection; eventSlug: string }) {
  const contact = item.contact;
  if (!contact) return null;
  const share = (kind: "email" | "phone", label: string) => !contact.mine[kind] && contact.canShare[kind] &&
    <ActionForm action={shareContactAction.bind(null, eventSlug, item.id, kind)} label={label} pendingLabel="Sharing…" look="secondary" />;
  return <>
    {(contact.email || contact.phone) && <dl className="detail-list">
      {contact.email && <div><dt>E-mail</dt><dd><a href={`mailto:${contact.email}`}>{contact.email}</a></dd></div>}
      {contact.phone && <div><dt>Phone</dt><dd><a href={`tel:${contact.phone}`}>{contact.phone}</a></dd></div>}
    </dl>}
    <ProfileLinks {...item.participant} />
    {!contact.email && !contact.phone && <p className="card-about card-role">They have not shared an e-mail or phone number.</p>}
    <div className="button-row card-about">{share("email", "Share my e-mail")}{share("phone", "Share my phone")}</div>
    <SharedByMe mine={contact.mine} />
  </>;
}

function SharedByMe({ mine }: { mine: Record<"email" | "phone", boolean> }) {
  const shared = [mine.email && "e-mail", mine.phone && "phone number"].filter(Boolean).join(" and ");
  return shared ? <p className="card-role" style={{ marginTop: 10 }}>They can see your {shared}.</p> : null;
}

/** On the day: one asks, the other chooses whether to say which place they are at. */
function Whereabouts({ item, eventSlug, zones }: { item: Connection; eventSlug: string; zones: string[] }) {
  const { name } = item.participant;
  const asked = item.locationAsked;
  return <div className="card-section">
    {item.locationIncoming && <div className="question-box">
      <p><strong>{name} is asking where you are.</strong> Only they will see your answer, for {LOCATION_RULES.replyVisibleMinutes} minutes.</p>
      <div className="button-row">
        <ActionForm action={answerLocationAction.bind(null, eventSlug, item.id, item.locationIncoming.id, true)} label={`Share with ${name}`} pendingLabel="Sharing…">
          <ZoneSelect id={`reply-${item.id}`} zones={zones} />
        </ActionForm>
        <ActionForm action={answerLocationAction.bind(null, eventSlug, item.id, item.locationIncoming.id, false)} label="Not now" pendingLabel="Sending…" look="secondary" />
      </div>
    </div>}
    {asked?.status === "answered" && <p>Last seen at <strong>{asked.zone}</strong>, {ago(asked.answeredAt)}</p>}
    {asked?.status === "pending" && <p className="card-role">You asked where they are. Waiting for a reply.</p>}
    {asked?.status === "declined" && <p className="card-role">They would rather not say where they are right now.</p>}
    {asked?.status !== "pending" && <ActionForm action={requestLocationAction.bind(null, eventSlug, item.id)} label="Ask where they are" pendingLabel="Asking…" />}
  </div>;
}

function ago(time: Date | null): string {
  const minutes = time ? Math.floor((Date.now() - time.getTime()) / 60_000) : 0;
  return minutes < 1 ? "just now" : `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
}

function ZoneSelect({ id, zones }: { id: string; zones: string[] }) {
  return <>
    <label className="visually-hidden" htmlFor={id}>Where you are</label>
    <select id={id} name="venueZone" required defaultValue="">
      <option value="" disabled>Where are you?</option>{zones.map((zone) => <option key={zone}>{zone}</option>)}
    </select>
  </>;
}
