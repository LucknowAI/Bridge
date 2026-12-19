import Link from "next/link";
import SiteChrome from "../components/site/SiteChrome.jsx";

const eventSlug = process.env.DEFAULT_EVENT_SLUG || "demo";
const organizerUrl = `/orgs/ai-community-lucknow/events/${eventSlug}`;

const audiences = [
  {
    number: "01",
    name: "Bridge Maintainers",
    label: "Admins",
    description:
      "Keep the platform thoughtful, reliable, and welcoming for every community using it.",
    detail: "Platform stewardship",
    href: "https://github.com/UtsavSh-0/Bridge",
    link: "View the project",
  },
  {
    number: "02",
    name: "Bridge Keepers",
    label: "Organizers & leads",
    description:
      "Shape the gathering, invite your people, and make it easier for meaningful introductions to happen.",
    detail: "Events, rosters & insights",
    href: organizerUrl,
    link: "Open organizer space",
  },
  {
    number: "03",
    name: "Attendees",
    label: "People first",
    description:
      "Share what you are looking for, discover relevant people, and start conversations at your pace.",
    detail: "Discover your next connection",
    href: `/e/${eventSlug}`,
    link: "Explore the event",
  },
];

export default function HomePage() {
  return (
    <SiteChrome>
      <main className="site-main">
        <section className="hero content-width">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> A better kind of networking</p>
            <h1>Good people.<br /><span>Closer together.</span></h1>
            <p className="hero-description">
              Mr. Bridge helps event communities turn a room full of introductions
              into connections worth carrying forward.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href={`/e/${eventSlug}`}>
                Find your people <span aria-hidden="true">↗</span>
              </Link>
              <Link className="text-link" href={organizerUrl}>
                I organize events <span aria-hidden="true">→</span>
              </Link>
            </div>
            <div className="hero-note">
              <span className="status-dot" /> Made for communities that bring people together
            </div>
          </div>
          <div className="hero-art" aria-label="Illustration of two paths meeting at a bridge" role="img">
            <div className="art-glow" />
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-node node-one"><span>Ideas</span></div>
            <div className="art-node node-two"><span>People</span></div>
            <div className="art-bridge">
              <div className="bridge-arch" />
              <div className="bridge-deck" />
              <div className="bridge-pillar pillar-one" />
              <div className="bridge-pillar pillar-two" />
            </div>
            <div className="art-caption"><span>01 — 03</span> A little less small talk.</div>
          </div>
        </section>

        <section className="audiences content-width" id="for-everyone">
          <div className="section-heading">
            <div>
              <p className="eyebrow"><span className="eyebrow-line" /> A place for every part of the room</p>
              <h2>One bridge.<br /><span>Many ways to cross.</span></h2>
            </div>
            <p className="section-intro">
              Whether you care for the platform, host the gathering, or came to meet
              someone new, there is a place for you here.
            </p>
          </div>
          <div className="audience-grid">
            {audiences.map((audience) => (
              <article className="audience-card" key={audience.number}>
                <div className="card-topline">
                  <span>{audience.number}</span>
                  <span className="card-label">{audience.label}</span>
                </div>
                <h3>{audience.name}</h3>
                <p>{audience.description}</p>
                <div className="card-bottom">
                  <span>{audience.detail}</span>
                  <Link href={audience.href} aria-label={`${audience.link} — ${audience.name}`}>
                    {audience.link} <span aria-hidden="true">↗</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="closing content-width">
          <div className="closing-mark" aria-hidden="true">M<span>.</span></div>
          <div>
            <p className="eyebrow">The best connections are human</p>
            <h2>Let the right conversations find their way.</h2>
          </div>
          <Link className="button button-primary" href={`/e/${eventSlug}`}>
            Step inside <span aria-hidden="true">↗</span>
          </Link>
        </section>
      </main>
      <footer className="site-footer content-width">
        <div className="footer-community">
          <img src="/logo.png" alt="AI Community Lucknow" width="32" height="32" />
          <span>Built with <strong>AI Community Lucknow</strong></span>
        </div>
        <div className="footer-maintainers">
          <span className="footer-label">Made & maintained by</span>
          <a href="https://github.com/UtsavSh-0" aria-label="UtsavSh-0 on GitHub">
            <img src="https://github.com/UtsavSh-0.png?size=64" alt="" width="30" height="30" />
          </a>
          <a href="https://github.com/SURYANSH-RAI" aria-label="SURYANSH-RAI on GitHub">
            <img src="https://github.com/SURYANSH-RAI.png?size=64" alt="" width="30" height="30" />
          </a>
          <a className="github-link" href="https://github.com/UtsavSh-0/Bridge" aria-label="Mr. Bridge on GitHub">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 .9a11.1 11.1 0 0 0-3.51 21.63c.55.1.76-.24.76-.54v-2.1c-3.1.68-3.76-1.32-3.76-1.32-.5-1.3-1.24-1.65-1.24-1.65-1.02-.7.08-.69.08-.69 1.13.08 1.72 1.16 1.72 1.16 1 .1.78 2.26 4.12 1.6.1-.73.39-1.23.7-1.52-2.48-.28-5.08-1.24-5.08-5.52 0-1.22.44-2.21 1.16-2.99-.12-.28-.5-1.42.11-2.95 0 0 .95-.3 3.05 1.14a10.6 10.6 0 0 1 5.55 0c2.1-1.44 3.05-1.14 3.05-1.14.61 1.53.23 2.67.11 2.95.72.78 1.16 1.77 1.16 2.99 0 4.29-2.6 5.23-5.09 5.51.4.35.75 1.03.75 2.08v3.08c0 .3.2.65.76.54A11.1 11.1 0 0 0 12 .9Z" /></svg>
          </a>
        </div>
        <nav className="footer-links" aria-label="Legal">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
        <span className="copyright">© {new Date().getFullYear()} Mr. Bridge</span>
      </footer>
    </SiteChrome>
  );
}
