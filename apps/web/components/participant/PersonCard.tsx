import Link from "next/link";
import type { PersonCardData } from "@/src/application/person-card";
import { ActionForm, type FormAction } from "../ui/form";

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => [...part][0]?.toUpperCase()).join("") || "?";

export function ProfileLinks({ name, linkedinUrl, githubUrl }: { name: string; linkedinUrl?: string | null; githubUrl?: string | null }) {
  if (!linkedinUrl && !githubUrl) return null;
  return <div className="card-links">
    {linkedinUrl && <a href={linkedinUrl} target="_blank" rel="noopener noreferrer">LinkedIn<span className="visually-hidden"> of {name}, opens in a new tab</span></a>}
    {githubUrl && <a href={githubUrl} target="_blank" rel="noopener noreferrer">GitHub<span className="visually-hidden"> of {name}, opens in a new tab</span></a>}
  </div>;
}

/** One person worth meeting: who they are, what joins you, how to start, and one action. */
export default function PersonCard({ person, viewerName, eventSlug, ask }: {
  person: PersonCardData;
  viewerName: string;
  eventSlug: string;
  /** Omitted when the event no longer accepts requests. */
  ask?: FormAction;
}) {
  return <article className="card">
    <h2>{person.name}</h2>
    <p className="card-role">{[person.designation, person.domain].filter(Boolean).join(" · ")}</p>

    {person.common.length > 0 && <div className="span">
      <span className="span-person" aria-hidden="true">{initials(viewerName)}</span>
      <svg className="span-arch" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
        <path d="M2 36C22 -8 78 -8 98 36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="span-person" aria-hidden="true">{initials(person.name)}</span>
      <p className="span-topics">You share {joinWords(person.common)}</p>
    </div>}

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
