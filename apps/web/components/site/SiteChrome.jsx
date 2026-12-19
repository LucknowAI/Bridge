import Link from "next/link";
import ThemeToggle from "./ThemeToggle.jsx";

export default function SiteChrome({ children }) {
  return (
    <div className="site-shell">
      <header className="site-header content-width">
        <Link className="brand" href="/" aria-label="Mr. Bridge home">
          <img src="/mr-bridge-logo.svg" alt="" width="42" height="42" />
          <span>mr. <strong>bridge</strong></span>
        </Link>
        <nav className="header-nav" aria-label="Main navigation">
          <Link href="/#for-everyone">The community</Link>
          <Link href="/privacy">Privacy</Link>
          <Link className="header-signin" href="/login">Sign in <span aria-hidden="true">↗</span></Link>
          <ThemeToggle />
        </nav>
      </header>
      {children}
    </div>
  );
}
