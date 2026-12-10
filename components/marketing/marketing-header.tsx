import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

const font = {
  headline: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, system-ui, sans-serif",
  body: "ui-rounded, 'SF Pro Rounded', Nunito, -apple-system, system-ui, sans-serif",
};

/**
 * The public header. A server component on purpose: the wordmark and the nav
 * links belong in the statically served HTML.
 *
 * Nothing here reads auth. The (app) TopNav/MobileNav are deliberately absent —
 * this shell must never pull anything that would force the route dynamic.
 */
export function MarketingHeader() {
  return (
    <header
      style={{
        display: "flex", alignItems: "center", gap: 16,
        padding: "16px 24px", maxWidth: 1080, margin: "0 auto", width: "100%",
        fontFamily: font.headline,
      }}
    >
      <Link
        href="/"
        aria-label="Parley home"
        style={{
          display: "inline-flex", alignItems: "center", gap: 8,
          textDecoration: "none", color: "var(--on-surface)",
          fontFamily: font.body, fontSize: 21, fontWeight: 900, letterSpacing: "-0.01em", marginRight: "auto",
        }}
      >
        <span aria-hidden style={{ width: 32, height: 32, borderRadius: 10, background: "var(--co-fill)", display: "inline-flex", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.18)" }}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="6" cy="19" r="2" />
            <circle cx="18" cy="5" r="2" />
            <path d="M8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16" />
          </svg>
        </span>
        Parley
      </Link>
      <nav
        className="hidden md:flex"
        style={{ alignItems: "center", gap: 20 }}
      >
        <Link href="/30-percent-ruling-check" style={navLink}>30% ruling check</Link>
        <Link href="/30-percent-ruling-calculator" style={navLink}>Net pay</Link>
        <Link href="/expat-checklist-netherlands" style={navLink}>Checklist</Link>
        <Link href="/send-money-india" style={navLink}>Send money</Link>
        <Link href="/guides" style={navLink}>Guides</Link>
      </nav>

      <ThemeToggle />

      <Link href="/login" className="tap-shrink" style={{
        padding: "10px 18px", borderRadius: 9999, textDecoration: "none",
        fontSize: 15, fontWeight: 600, flexShrink: 0,
        background: "var(--card)", color: "var(--on-surface)", boxShadow: "0 1px 2px rgba(0,0,0,.06)",
      }}>
        Sign in
      </Link>
    </header>
  );
}

const navLink = {
  textDecoration: "none",
  fontSize: 14,
  fontWeight: 700,
  color: "var(--on-surface-variant)",
} as const;
