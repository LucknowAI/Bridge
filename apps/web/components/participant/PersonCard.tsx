import Link from "next/link";
import type { PersonCardData } from "@/src/application/person-card";
import { BridgeMark } from "../ui/Brand";
import { ActionForm, type FormAction } from "../ui/form";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => [...part][0]?.toUpperCase()).join("") || "?";

/** A steady colour per person, so faces of initials are easier to tell apart. */
const tone = (name: string) => [...name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % 5;

export function PersonHeading({ name, designation, domain }: { name: string; designation?: string | null; domain?: string | null }) {
  return <div className="person">
    <span className={`avatar tone-${tone(name)}`} aria-hidden="true">{initials(name)}</span>
    <div><h2>{name}</h2><p className="card-role">{[designation, domain].filter(Boolean).join(" · ")}</p></div>
  </div>;
}

export function ProfileLinks({ name, linkedinUrl, githubUrl }: { name: string; linkedinUrl?: string | null; githubUrl?: string | null }) {
  if (!linkedinUrl && !githubUrl) return null;
  return <div className="card-links">
    {linkedinUrl && <a href={linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn<span className="visually-hidden"> of {name}, opens in a new tab</span></a>}
    {githubUrl && <a href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub<span className="visually-hidden"> of {name}, opens in a new tab</span></a>}
  </div>;
}

/** One person worth meeting: who they are, what joins you, how to start, and one action. */
export default function PersonCard({ person, eventSlug, ask }: {
  person: PersonCardData;
  eventSlug: string;
  /** Omitted when the event no longer accepts requests. */
  ask?: FormAction;
}) {
  return <article className="card">
    <PersonHeading {...person} />
    <p className="seeking">Here for: {person.seeking}</p>
    {person.common.length > 0 && <p className="span"><BridgeMark /> You share {joinWords(person.common)}</p>}
    {person.aboutMe && <p className="card-about">{person.aboutMe}</p>}
    {person.reason && <p className="card-about card-role">{person.reason}</p>}
    <p className="opener"><strong>To start</strong> {person.opener}</p>

    <div className="card-foot">
      <ProfileLinks name={person.name} linkedinUrl={person.linkedinUrl} githubUrl={person.githubUrl} />
      <NextStep person={person} eventSlug={eventSlug} ask={ask} />
    </div>
  </article>;
}

function NextStep({ person, eventSlug, ask }: { person: PersonCardData; eventSlug: string; ask?: FormAction }) {
  const connections = `/e/${eventSlug}/connections`;
  if (person.intro?.status === "accepted") return <Link className="btn btn-secondary" href={connections}>Connected. Find them</Link>;
  if (person.intro?.status === "pending") {
    return person.intro.incoming
      ? <Link className="btn" href={connections}>They want to meet you</Link>
      : <span className="state">You asked. Waiting for their reply</span>;
  }
  if (person.intro?.status === "declined") return <span className="state">Not this time</span>;
  if (!ask) return null;
  return <ActionForm action={ask} hidden={{ recipientId: person.id }} label="Want to meet" pendingLabel="Asking…" />;
}

const joinWords = (words: string[]) => words.length < 2 ? words[0] : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`;
