import Link from "next/link";
import SiteChrome from "./SiteChrome.jsx";

export default function LegalLayout({ title, updated, intro, children }) {
  return (
    <SiteChrome>
      <main className="legal-page content-width">
        <Link className="legal-back" href="/">← Back to Mr. Bridge</Link>
        <p className="eyebrow"><span className="eyebrow-line" /> Mr. Bridge · Our policies</p>
        <h1>{title}</h1>
        <p className="legal-updated">Last updated {updated}</p>
        <p className="legal-intro">{intro}</p>
        <div className="legal-content">{children}</div>
      </main>
      <footer className="legal-footer content-width">
        <span>© {new Date().getFullYear()} Mr. Bridge</span>
        <nav aria-label="Legal pages">
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
        </nav>
      </footer>
    </SiteChrome>
  );
}
