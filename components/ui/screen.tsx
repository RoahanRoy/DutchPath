"use client";

import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { getColors, font, type Palette } from "@/lib/use-theme";

/**
 * The redesign's shared shell pieces.
 *
 * Styling in this project is inline `style={{}}` objects rather than utility
 * classes, which means a pattern repeated on twenty screens is twenty copies of
 * the same object. These are the handful of pieces the design repeats most —
 * the glass header, the kicker, the card, the bar — so a screen can be read for
 * its content instead of its padding values.
 *
 * They take the palette as a prop rather than calling `useTheme()` themselves:
 * the screen already has it, and passing it keeps one subscription per screen
 * instead of one per element.
 */

/* Screens run at phone width and centre on larger viewports, matching the
   402px artboard the design was drawn against. */
export function Screen({
  children,
  style,
  width = 460,
  immersive = false,
}: {
  children: ReactNode;
  style?: CSSProperties;
  width?: number;
  /** a focused session: hides the tab pill (see `.dp-tabbar` in globals.css) */
  immersive?: boolean;
}) {
  return (
    <div
      data-immersive={immersive || undefined}
      style={{
        fontFamily: font.headline,
        maxWidth: width,
        margin: "0 auto",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/**
 * The sticky glass bar at the top of every stacked screen.
 *
 * `top` is driven by `--app-top`, which is 0 on mobile (where the app chrome is
 * the screen's own header) and the TopNav's height from `md` up, so the two
 * never overlap.
 */
export function GlassHeader({
  c,
  back,
  onBack,
  title,
  trailing,
  center,
  closeIcon = false,
}: {
  c: Palette;
  /** href for the back affordance; omit both `back` and `onBack` to drop it */
  back?: string;
  onBack?: () => void;
  title?: ReactNode;
  trailing?: ReactNode;
  /** replaces the title entirely — used for the lesson player's segment bar */
  center?: ReactNode;
  closeIcon?: boolean;
}) {
  const icon = closeIcon ? "close" : "arrow_back";
  const btnStyle: CSSProperties = {
    width: 36,
    height: 36,
    flex: "none",
    borderRadius: 9999,
    border: closeIcon ? "none" : `1px solid ${c.line}`,
    background: closeIcon ? c.sunk : c.card,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    textDecoration: "none",
  };

  return (
    <div
      className="dp-glass"
      style={{
        position: "sticky",
        top: "var(--app-top, 0px)",
        zIndex: 20,
        borderBottom: `1px solid ${c.line2}`,
        padding: "calc(var(--app-safe-top, 0px) + 12px) 20px 12px",
        display: "flex",
        alignItems: "center",
        gap: 12,
      }}
    >
      {back ? (
        <Link href={back} aria-label="Back" style={btnStyle}>
          <span className="mso" style={{ fontSize: 18, color: c.ink70 }}>
            {icon}
          </span>
        </Link>
      ) : onBack ? (
        <button type="button" onClick={onBack} aria-label="Back" style={btnStyle}>
          <span className="mso" style={{ fontSize: 18, color: c.ink70 }}>
            {icon}
          </span>
        </button>
      ) : null}

      {center ?? (
        <div
          style={{
            flex: 1,
            minWidth: 0,
            fontFamily: font.headline,
            fontSize: 15,
            fontWeight: 600,
            color: c.ink,
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {title}
        </div>
      )}
      {trailing}
    </div>
  );
}

/** Top padding for screens that open with a large title instead of a header. */
export const screenTopPad = "calc(var(--app-safe-top, 0px) + 20px)";

/** The all-caps micro-label the design puts above almost every heading. */
export function Kicker({
  c,
  children,
  color,
  style,
}: {
  c: Palette;
  children: ReactNode;
  color?: string;
  style?: CSSProperties;
}) {
  return (
    <div
      style={{
        fontFamily: font.headline,
        fontSize: 12,
        fontWeight: 700,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        color: color ?? c.ink45,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Rounded display heading (SF Pro Rounded / Nunito). */
export function Display({
  c,
  children,
  as: Tag = "h1",
  style,
}: {
  c: Palette;
  children: ReactNode;
  as?: "h1" | "h2" | "h3" | "div";
  style?: CSSProperties;
}) {
  return (
    <Tag
      style={{
        fontFamily: font.body,
        fontWeight: 800,
        fontSize: 30,
        lineHeight: 1.15,
        letterSpacing: "-0.015em",
        color: c.ink,
        margin: 0,
        ...style,
      }}
    >
      {children}
    </Tag>
  );
}

export function Card({
  c,
  children,
  style,
  className,
  tone = "raised",
}: {
  c: Palette;
  children: ReactNode;
  style?: CSSProperties;
  className?: string;
  /** `raised` is a white grouped card; `sunken` is the greyer card2 surface */
  tone?: "raised" | "sunken";
}) {
  return (
    <div
      className={className}
      style={{
        background: tone === "raised" ? c.card : c.card2,
        boxShadow: tone === "raised" ? c.shadowSoft : "none",
        borderRadius: 22,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function ProgressBar({
  c,
  pct,
  height = 8,
  fill,
  animate = true,
}: {
  c: Palette;
  pct: number;
  height?: number;
  fill?: string;
  animate?: boolean;
}) {
  return (
    <div
      style={{
        flex: 1,
        height,
        borderRadius: 9999,
        background: c.fill,
        overflow: "hidden",
      }}
    >
      <div
        className={animate ? "dp-grow" : undefined}
        style={{
          height: "100%",
          width: `${Math.max(0, Math.min(100, pct))}%`,
          background: fill ?? c.co,
          borderRadius: 9999,
          transition: "width 0.4s ease",
        }}
      />
    </div>
  );
}

/** Small rounded status chip. */
export function Chip({
  children,
  fg,
  bg,
  style,
}: {
  children: ReactNode;
  fg: string;
  bg: string;
  style?: CSSProperties;
}) {
  return (
    <span
      style={{
        fontFamily: font.headline,
        fontSize: 12,
        fontWeight: 700,
        color: fg,
        background: bg,
        padding: "5px 10px",
        borderRadius: 9999,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </span>
  );
}

/** A two-to-four option pill switch, as an ARIA radiogroup. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  c,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  c: Palette;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      style={{ display: "inline-flex", padding: 3, borderRadius: 9999, background: c.fill, gap: 2 }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            style={{
              border: "none", cursor: "pointer", borderRadius: 9999, padding: "7px 14px",
              fontFamily: font.headline, fontSize: 13, fontWeight: 600,
              background: on ? c.card : "transparent",
              color: on ? c.ink : c.ink45,
              boxShadow: on ? "0 1px 3px rgba(0,0,0,.12)" : "none",
              transition: "background 0.15s, color 0.15s",
            }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/* ── Buttons ──
   Returned as style objects rather than components so existing call sites can
   keep whatever element and handlers they already have. */

export function primaryButton(c: Palette, opts: { disabled?: boolean; compact?: boolean } = {}): CSSProperties {
  return {
    width: "100%",
    border: "none",
    cursor: opts.disabled ? "not-allowed" : "pointer",
    fontFamily: font.body,
    fontSize: opts.compact ? 15 : 17,
    fontWeight: 800,
    color: opts.disabled ? c.ink45 : "#fff",
    background: opts.disabled ? c.sunk : c.coFill,
    padding: opts.compact ? "13px 0 15px" : "16px 0 18px",
    borderRadius: opts.compact ? 15 : 18,
    // The chunky "press" edge: a darker band along the bottom.
    boxShadow: opts.disabled ? "none" : "inset 0 -4px 0 rgba(0,0,0,.2)",
    transition: "background 0.2s, color 0.2s",
  };
}

export function secondaryButton(c: Palette, opts: { compact?: boolean } = {}): CSSProperties {
  return {
    width: "100%",
    border: `2px solid ${c.line}`,
    cursor: "pointer",
    fontFamily: font.body,
    fontSize: opts.compact ? 14 : 16,
    fontWeight: 800,
    color: c.ink,
    background: c.card,
    padding: opts.compact ? "11px 0 13px" : "14px 0 16px",
    borderRadius: opts.compact ? 14 : 18,
    boxShadow: `inset 0 -4px 0 ${c.line}`,
  };
}

export function ghostButton(c: Palette): CSSProperties {
  return {
    border: "none",
    background: "transparent",
    cursor: "pointer",
    fontFamily: font.headline,
    fontSize: 13.5,
    fontWeight: 600,
    color: c.ink45,
    padding: "8px 0",
  };
}

/** Round icon button — the back/close/settings affordance. */
export function iconButton(c: Palette, size = 38): CSSProperties {
  return {
    width: size,
    height: size,
    flex: "none",
    borderRadius: 9999,
    border: "none",
    background: c.fill,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 0,
    textDecoration: "none",
  };
}

/** A choice row in a quiz or a form — the design's most repeated interactive. */
export function optionRow(
  c: Palette,
  state: "idle" | "selected" | "correct" | "wrong" | "disabled"
): CSSProperties {
  const map = {
    idle: { line: c.line, bg: c.card },
    selected: { line: c.co, bg: c.coSoft },
    correct: { line: c.gr, bg: c.grSoft },
    wrong: { line: c.rd, bg: c.rdSoft },
    disabled: { line: c.line2, bg: c.card },
  }[state];
  return {
    textAlign: "left",
    width: "100%",
    border: `2px solid ${map.line}`,
    boxShadow: state === "disabled" ? "none" : `inset 0 -4px 0 ${map.line}`,
    cursor: state === "disabled" ? "default" : "pointer",
    fontFamily: font.headline,
    background: map.bg,
    borderRadius: 18,
    padding: "15px 15px 17px",
    display: "flex",
    alignItems: "center",
    gap: 13,
    transition: "border-color 0.15s, background 0.15s",
  };
}

/** Palette helper: the four accent tones the design uses for categories. */
export function tones(c: Palette) {
  return {
    co: { fg: c.co, bg: c.coSoft, ink: c.coInk },
    or: { fg: c.or, bg: c.orSoft, ink: c.orInk },
    gr: { fg: c.gr, bg: c.grSoft, ink: c.grInk },
    rd: { fg: c.rd, bg: c.rdSoft, ink: c.rdInk },
  };
}

export type { Palette };
export { getColors, font };
