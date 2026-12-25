import { renderSVG } from "uqr";
import OrganizerShell, { BackLink } from "@/components/organizer/OrganizerShell";
import QrButtons from "@/components/organizer/QrButtons";
import Brand from "@/components/ui/Brand";
import { eventUrl } from "@/lib/urls";
import { requireOrganizerEvent } from "@/src/lib/auth";

/** A poster for the door: scanning it opens the event page. */
export default async function QrPage({ params }: { params: Promise<{ orgSlug: string; eventSlug: string }> }) {
  const { orgSlug, eventSlug } = await params;
  const base = `/orgs/${orgSlug}/events/${eventSlug}`;
  const { event } = await requireOrganizerEvent(orgSlug, eventSlug, `${base}/qr`);
  const url = eventUrl(eventSlug);
  // Medium correction still scans with a fold or a coffee stain on it.
  const svg = renderSVG(url, { ecc: "M", border: 2 });
  return <OrganizerShell orgSlug={orgSlug} orgName={event.organization_name} eventSlug={eventSlug} active="">
    <BackLink href={base}>Overview</BackLink>
    <section className="poster">
      <h1>{event.name}</h1>
      <p>Scan to see who to meet</p>
      <div className="qr" role="img" aria-label={`QR code for ${url}`} dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="poster-link">{url.replace(/^https?:\/\//, "")}</p>
      <Brand />
    </section>
    <QrButtons svg={svg} name={eventSlug} />
    <p className="lede no-print" style={{ marginTop: 12 }}>Only people on your list can sign in.</p>
  </OrganizerShell>;
}
