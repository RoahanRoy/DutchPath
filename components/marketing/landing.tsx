import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { Icon, type IconName } from "@/components/ui/icon";
import { LANGUAGES, LANG_CODES } from "@/lib/languages";

/**
 * The public landing page (signed-out visitors at "/"). A server component
 * with no hooks: colours come from the CSS variables in globals.css, which
 * the pre-paint script has already switched to dark where needed, so there
 * is no light flash before hydration.
 */

const ui = "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, system-ui, sans-serif";
const round = "ui-rounded, 'SF Pro Rounded', Nunito, -apple-system, system-ui, sans-serif";
const hangul = LANGUAGES.ko.font;

const card: CSSProperties = {
  background: "var(--card)",
  borderRadius: 24,
  boxShadow: "0 1px 2px rgba(0,0,0,.04), 0 6px 20px rgba(0,0,0,.05)",
};

const primaryCta: CSSProperties = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", height: 56, padding: "0 28px",
  borderRadius: 18, background: "var(--co-fill)", color: "#fff", textDecoration: "none",
  fontFamily: round, fontWeight: 800, fontSize: 17, boxShadow: "inset 0 -4px 0 rgba(0,0,0,.2)",
};

const secondaryCta: CSSProperties = {
  display: "inline-flex", alignItems: "center", justifyContent: "center", height: 56, padding: "0 24px",
  borderRadius: 18, background: "var(--card)", color: "var(--ink)", textDecoration: "none",
  fontFamily: round, fontWeight: 800, fontSize: 17, border: "2px solid var(--line)", boxShadow: "inset 0 -4px 0 var(--line)",
};

const TINTS: Record<string, string> = { ko: "#5B4FE0", nl: "#C8460C", es: "#D42A63", exam: "#0B7A73" };

function Section({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <section style={{ maxWidth: 1080, margin: "0 auto", padding: "0 20px", ...style }}>{children}</section>;
}

function H2({ children }: { children: ReactNode }) {
  return (
    <h2 style={{ margin: 0, fontFamily: round, fontWeight: 900, fontSize: "clamp(26px, 4.5vw, 36px)", lineHeight: 1.15, letterSpacing: "-0.02em", color: "var(--ink)" }}>
      {children}
    </h2>
  );
}

/** A small, static picture of the Today screen. Decorative. */
function PhonePreview() {
  return (
    <div aria-hidden style={{ width: 300, maxWidth: "100%", borderRadius: 44, padding: 10, background: "var(--ink)", boxShadow: "0 30px 60px rgba(0,0,0,.18)" }}>
      <div style={{ borderRadius: 36, background: "var(--background)", padding: "26px 14px 18px", fontFamily: ui, overflow: "hidden" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <span style={{ display: "flex", alignItems: "center", gap: 6, height: 30, padding: "0 10px 0 4px", borderRadius: 15, background: "var(--card)", fontFamily: round, fontWeight: 800, fontSize: 13, color: "var(--ink)" }}>
            <span style={{ width: 22, height: 22, borderRadius: 7, background: TINTS.ko, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: hangul, fontSize: 12, fontWeight: 700 }}>한</span>
            Korean
          </span>
          <span style={{ flex: 1 }} />
          <span style={{ display: "flex", alignItems: "center", gap: 3, height: 30, padding: "0 10px", borderRadius: 15, background: "var(--card)", fontFamily: round, fontWeight: 800, fontSize: 13, color: "var(--ink)" }}>
            <Icon name="flame" size={15} color="#FF7A00" />12
          </span>
        </div>
        <div style={{ marginTop: 12, fontFamily: round, fontWeight: 800, fontSize: 26, color: "var(--ink)" }}>Today</div>
        <div style={{ marginTop: 10, padding: 12, borderRadius: 18, background: "var(--card)", display: "flex", alignItems: "center", gap: 12 }}>
          <svg width="46" height="46" viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="26" fill="none" stroke="var(--line)" strokeWidth="9" />
            <circle cx="32" cy="32" r="26" fill="none" stroke="var(--co-fill)" strokeWidth="9" strokeLinecap="round" strokeDasharray="98 164" transform="rotate(-90 32 32)" />
          </svg>
          <div>
            <div style={{ fontFamily: round, fontWeight: 800, fontSize: 14, color: "var(--ink)" }}>9 of 15 min</div>
            <div style={{ fontSize: 11, color: "var(--ink45)" }}>6 more minutes today</div>
          </div>
        </div>
        <div style={{ marginTop: 10, padding: 14, borderRadius: 20, background: TINTS.ko, color: "#fff", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.16)" }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", opacity: 0.88 }}>Up next · Unit 3</div>
          <div style={{ fontFamily: round, fontWeight: 800, fontSize: 19, marginTop: 2 }}>At the café</div>
          <div style={{ marginTop: 8, padding: "8px 10px", borderRadius: 12, background: "rgba(255,255,255,.16)" }}>
            <div lang="ko" style={{ fontFamily: hangul, fontWeight: 700, fontSize: 15 }}>아메리카노 한 잔 주세요</div>
            <div style={{ fontSize: 11, opacity: 0.88 }}>One americano, please.</div>
          </div>
          <div style={{ marginTop: 10, display: "flex", justifyContent: "flex-end" }}>
            <span style={{ height: 32, padding: "0 16px", borderRadius: 16, background: "#fff", color: "#3B30B5", display: "flex", alignItems: "center", fontFamily: round, fontWeight: 800, fontSize: 13 }}>Start</span>
          </div>
        </div>
        <div style={{ marginTop: 10, borderRadius: 18, background: "var(--card)" }}>
          {[
            { i: "check" as IconName, t: "Review words", s: "18 words · done", ok: true },
            { i: "mic" as IconName, t: "Speaking drill", s: "3 min", ok: false },
          ].map((r, k) => (
            <div key={r.t} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderTop: k ? "0.5px solid var(--line)" : "none" }}>
              <span style={{ width: 26, height: 26, borderRadius: 8, background: r.ok ? "rgba(52,199,89,.18)" : "rgba(91,79,224,.16)", color: r.ok ? "var(--success)" : TINTS.ko, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name={r.i} size={14} strokeWidth={2.6} />
              </span>
              <span>
                <span style={{ display: "block", fontSize: 12.5, fontWeight: 600, color: "var(--ink)" }}>{r.t}</span>
                <span style={{ display: "block", fontSize: 10.5, color: "var(--ink45)" }}>{r.s}</span>
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Landing() {
  const skills: { icon: IconName; title: string; body: string }[] = [
    { icon: "headphones", title: "Understand", body: "Hear every word in a native voice, at normal or slow speed, until it sounds familiar." },
    { icon: "mic", title: "Speak", body: "Say real sentences out loud and see which words came through, right in your browser." },
    { icon: "book", title: "Read", body: "Hangul from the first letter, and short sentences you actually use from the first week." },
    { icon: "pen", title: "Write", body: "Build sentences from tiles, then type or spell them yourself. Small typos get a nudge." },
  ];

  return (
    <div style={{ fontFamily: ui, color: "var(--ink)" }}>
      {/* Hero */}
      <Section style={{ paddingTop: 24, paddingBottom: 56 }}>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 40, justifyContent: "space-between" }}>
          <div style={{ flex: "1 1 420px", minWidth: 0 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {LANG_CODES.map((code) => (
                <span key={code} lang={LANGUAGES[code].htmlLang} style={{ height: 32, padding: "0 12px", borderRadius: 16, background: "var(--card)", display: "inline-flex", alignItems: "center", gap: 6, fontFamily: LANGUAGES[code].font, fontWeight: 800, fontSize: 14, color: "var(--ink)", boxShadow: "0 1px 2px rgba(0,0,0,.05)" }}>
                  <span style={{ width: 8, height: 8, borderRadius: 4, background: TINTS[code] }} />
                  {LANGUAGES[code].hello}
                </span>
              ))}
            </div>
            <h1 style={{ margin: "18px 0 0", fontFamily: round, fontWeight: 900, fontSize: "clamp(38px, 7vw, 62px)", lineHeight: 1.05, letterSpacing: "-0.03em" }}>
              Speak a new language every day.
            </h1>
            <p style={{ margin: "16px 0 0", fontSize: "clamp(17px, 2.2vw, 20px)", lineHeight: 1.5, color: "var(--ink45)", maxWidth: 520 }}>
              Korean, Dutch and Spanish from zero, in a few minutes a day. Understand, speak, read and write for real life. Plus prep for the Dutch Inburgering exam.
            </p>
            <div style={{ marginTop: 26, display: "flex", gap: 12, flexWrap: "wrap" }}>
              <Link href="/signup" style={primaryCta}>Get started, it&apos;s free</Link>
              <Link href="/login" style={secondaryCta}>I have an account</Link>
            </div>
          </div>
          <div style={{ flex: "0 1 320px", display: "flex", justifyContent: "center", margin: "0 auto" }}>
            <PhonePreview />
          </div>
        </div>
      </Section>

      {/* Paths */}
      <Section style={{ paddingBottom: 56 }}>
        <H2>Pick your paths</H2>
        <p style={{ margin: "8px 0 20px", fontSize: 17, color: "var(--ink45)" }}>Learn one language or several. Your streak counts across all of them.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
          {LANG_CODES.map((code) => {
            const l = LANGUAGES[code];
            return (
              <div key={code} style={{ ...card, padding: 18, display: "flex", alignItems: "center", gap: 14 }}>
                <span lang={l.htmlLang} style={{ width: 52, height: 52, flex: "none", borderRadius: 16, background: TINTS[code], color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: l.font, fontWeight: 800, fontSize: 18, boxShadow: "inset 0 -3px 0 rgba(0,0,0,.16)" }}>
                  {l.badge}
                </span>
                <span>
                  <span style={{ display: "block", fontFamily: round, fontWeight: 800, fontSize: 19 }}>{l.name}</span>
                  <span style={{ display: "block", fontSize: 14, color: "var(--ink45)" }}>{l.tagline}</span>
                </span>
              </div>
            );
          })}
          <div style={{ ...card, padding: 18, display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ width: 52, height: 52, flex: "none", borderRadius: 16, background: TINTS.exam, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "inset 0 -3px 0 rgba(0,0,0,.16)" }}>
              <Icon name="shield" size={26} strokeWidth={2.2} />
            </span>
            <span>
              <span style={{ display: "block", fontFamily: round, fontWeight: 800, fontSize: 19 }}>Inburgering exam</span>
              <span style={{ display: "block", fontSize: 14, color: "var(--ink45)" }}>A2 · B1 · KNM · mock exams</span>
            </span>
          </div>
        </div>
      </Section>

      {/* Skills */}
      <Section style={{ paddingBottom: 56 }}>
        <H2>Four skills, every lesson</H2>
        <div style={{ marginTop: 20, display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))", gap: 12 }}>
          {skills.map((s) => (
            <div key={s.title} style={{ ...card, padding: 20 }}>
              <span style={{ width: 44, height: 44, borderRadius: 14, background: "var(--co-soft)", color: "var(--co)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Icon name={s.icon} size={22} strokeWidth={2.2} />
              </span>
              <div style={{ marginTop: 14, fontFamily: round, fontWeight: 800, fontSize: 19 }}>{s.title}</div>
              <p style={{ margin: "6px 0 0", fontSize: 15, lineHeight: 1.5, color: "var(--ink45)" }}>{s.body}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* How a day works */}
      <Section style={{ paddingBottom: 56 }}>
        <div style={{ ...card, padding: "28px 24px", display: "flex", flexWrap: "wrap", gap: 24, alignItems: "center" }}>
          <div style={{ flex: "1 1 280px" }}>
            <H2>Ten minutes a day is enough</H2>
            <p style={{ margin: "10px 0 0", fontSize: 16, lineHeight: 1.55, color: "var(--ink45)" }}>
              Each day: one short lesson, a quick review of the words that are about to slip, and a minute of speaking. Words you miss come back sooner; words you know wait longer.
            </p>
          </div>
          <ol style={{ flex: "1 1 280px", listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {[
              ["route", "A 5-minute lesson on your path"],
              ["sparkle", "Spaced review of due words"],
              ["mic", "Say it out loud, get feedback"],
              ["flame", "Keep your streak going"],
            ].map(([icon, text], i) => (
              <li key={text} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 16, fontWeight: 600 }}>
                <span style={{ width: 34, height: 34, borderRadius: 11, background: "var(--surface-container)", color: i === 3 ? "#FF7A00" : "var(--co)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name={icon} size={18} strokeWidth={2.2} color={i === 3 ? "#FF7A00" : "currentColor"} />
                </span>
                {text}
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* Expat */}
      <Section style={{ paddingBottom: 56 }}>
        <div style={{ ...card, padding: "28px 24px", background: TINTS.exam, color: "#fff" }}>
          <div style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.05em", textTransform: "uppercase", opacity: 0.9 }}>Moving to the Netherlands?</div>
          <div style={{ marginTop: 6, fontFamily: round, fontWeight: 900, fontSize: "clamp(24px, 4vw, 32px)", lineHeight: 1.15 }}>Exam prep and settle-in tools, in the same app</div>
          <p style={{ margin: "10px 0 0", fontSize: 16, lineHeight: 1.55, opacity: 0.92, maxWidth: 640 }}>
            Practise for the A2 and B1 Inburgering exams, then check your admin: the 30% ruling, your net pay and an arrival checklist. Free tools, no account needed.
          </p>
          <div style={{ marginTop: 16, display: "flex", gap: 10, flexWrap: "wrap" }}>
            {[
              ["/30-percent-ruling-check", "30% ruling check"],
              ["/expat-checklist-netherlands", "Expat checklist"],
              ["/send-money-india", "Send money to India"],
            ].map(([href, label]) => (
              <Link key={href} href={href} style={{ height: 40, padding: "0 16px", borderRadius: 20, background: "rgba(255,255,255,.18)", color: "#fff", display: "inline-flex", alignItems: "center", textDecoration: "none", fontWeight: 600, fontSize: 15 }}>
                {label}
              </Link>
            ))}
          </div>
        </div>
      </Section>

      {/* Final CTA */}
      <Section style={{ paddingBottom: 72, textAlign: "center" }}>
        <H2>Your first lesson takes five minutes</H2>
        <div style={{ marginTop: 20, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/signup" style={primaryCta}>Start learning</Link>
        </div>
      </Section>
    </div>
  );
}
