"use client";

import { useCallback, useSyncExternalStore } from "react";

/**
 * Theme hook — manages dark/light mode via the `dark` class on <html>.
 * Persists preference in localStorage.
 *
 * The `dark` class is the single source of truth: the inline script in
 * app/layout.tsx sets it before paint, and every component reads it through
 * one shared subscription. Before this, each component kept its own copy, so
 * anything that stays mounted across navigations (the top bar, the tab bar)
 * kept the old colours after a toggle until the page was reloaded.
 *
 * Storage access is wrapped: localStorage throws outright when the browser
 * blocks site data, and unguarded that took down every page using this hook.
 * Without storage the theme still follows the OS; only the saved override is
 * lost.
 */
function readStored(): string | null {
  try {
    return localStorage.getItem("theme");
  } catch {
    return null;
  }
}

/** The theme the saved choice (or, with none, the OS) asks for. */
function wantDark(): boolean {
  const stored = readStored();
  return stored === "dark" || (!stored && window.matchMedia("(prefers-color-scheme: dark)").matches);
}

function subscribe(onChange: () => void) {
  const root = document.documentElement;
  // Keeps <html class="dark"> in step with the saved choice. If React ever
  // re-renders <html> (a hydration recovery does), it rewrites the class list
  // and drops `dark`; this puts it back. A real switch always saves first
  // (applyMode), so it never fights one.
  const sync = () => {
    const want = wantDark();
    if (root.classList.contains("dark") !== want) root.classList.toggle("dark", want);
  };
  const observer = new MutationObserver(() => {
    sync();
    onChange();
  });
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });

  // With no saved choice the app follows the OS, including a change made
  // while the app is open.
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", sync);
  sync();

  return () => {
    observer.disconnect();
    media.removeEventListener("change", sync);
  };
}

const getSnapshot = () => document.documentElement.classList.contains("dark");
const getServerSnapshot = () => false;

export function useTheme() {
  const isDark = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const toggle = useCallback(() => {
    applyMode(document.documentElement.classList.contains("dark") ? "light" : "dark");
  }, []);

  return { isDark, toggle };
}

/* ── Appearance: Light / Dark / Auto (follow the system) ── */

export type ThemeMode = "light" | "dark" | "auto";

const modeListeners = new Set<() => void>();

function readMode(): ThemeMode {
  const s = readStored();
  return s === "dark" || s === "light" ? s : "auto";
}

function applyMode(mode: ThemeMode) {
  try {
    if (mode === "auto") localStorage.removeItem("theme");
    else localStorage.setItem("theme", mode);
  } catch {
    // Still applies for this page view.
  }
  const dark = mode === "dark" || (mode === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  modeListeners.forEach((l) => l());
}

function subscribeMode(onChange: () => void) {
  modeListeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    modeListeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useThemeMode() {
  const mode = useSyncExternalStore<ThemeMode>(subscribeMode, readMode, () => "auto");
  return { mode, setMode: applyMode };
}

/* ───────────────────────────────────────────────────────────────
   Palette — Parley (iOS-style)

   Grouped-background surfaces, system label greys and one brand blue,
   in light and dark, after Apple's system colours. Each language and the
   exam path add their own tint from lib/languages.ts.

   Two vocabularies live in one object on purpose. The `co/or/gr/rd` +
   `ink*` + `line*` names are the design system; new code reads those.
   The MD3-shaped names (primary, surfaceLowest, …) are what older screens
   reference in a few hundred places, kept as aliases onto the same tones so
   the whole app re-skins from this one file.

   `coFill` is the brand blue to put white text on (≥ 4.5:1); `co` is the
   brand blue for text and icons. They differ only in dark mode.
   ─────────────────────────────────────────────────────────────── */

/* ── Light palette ── */
const light = {
  /* ── MD3-shaped aliases (existing call sites) ── */
  primary: "#1F5EFF",
  primaryContainer: "#1340C2",
  primaryFixed: "#E4ECFF",
  onPrimaryFixed: "#1340C2",
  secondary: "#E8590C",
  secondaryContainer: "#C2410C",
  secondaryFixed: "#FFEBD9",
  tertiary: "#147A37",
  tertiaryContainer: "#11692F",
  tertiaryFixed: "#DDF3E3",
  onTertiaryFixed: "#11692F",
  onTertiaryContainer: "#E8590C",
  error: "#C4281C",
  errorContainer: "#FDE6E4",
  success: "#147A37",
  danger: "#C4281C",
  background: "#F2F2F7",
  surfaceLowest: "#FFFFFF",
  surfaceLow: "#F2F2F7",
  surfaceContainer: "#EFEFF4",
  surfaceHigh: "#E5E5EA",
  surfaceHighest: "#D1D1D6",
  onSurface: "#000000",
  onSurfaceVariant: "#3A3A3C",
  outline: "#6C6C70",
  outlineVariant: "#D1D1D6",

  /* ── Design tokens ── */
  ink: "#000000",
  ink70: "#3A3A3C",
  ink45: "#6C6C70",
  ink25: "#AEAEB2",
  line: "rgba(60,60,67,.16)",
  line2: "rgba(60,60,67,.08)",
  card: "#FFFFFF",
  card2: "#EFEFF4",
  sunk: "#E5E5EA",
  /** translucent grey for pills, segmented controls, progress tracks */
  fill: "rgba(118,118,128,.12)",

  co: "#1F5EFF",
  coFill: "#1F5EFF",
  coSoft: "#E4ECFF",
  coInk: "#1340C2",
  or: "#E8590C",
  orSoft: "#FFEBD9",
  orInk: "#9A3A08",
  gr: "#147A37",
  grSoft: "#DDF3E3",
  grInk: "#11692F",
  rd: "#C4281C",
  rdSoft: "#FDE6E4",
  rdInk: "#A82217",
  /** streak flame */
  flame: "#FF7A00",
  /** XP bolt, trophies */
  gold: "#F5A300",

  /* ── Glass nav ── */
  glassBackground: "rgba(249,249,251,.78)",
  glassBorder: "rgba(0,0,0,.07)",
  navActiveText: "#1F5EFF",
  navActiveBg: "rgba(118,118,128,.12)",
  navInactiveText: "#1C1C1E",

  /* Shadow under the floating tab bar and popovers; cards get the soft one. */
  shadow: "0 10px 30px rgba(0,0,0,.12)",
  shadowSoft: "0 1px 2px rgba(0,0,0,.04), 0 6px 20px rgba(0,0,0,.05)",
};

/* ── Dark palette ── */
const dark: typeof light = {
  /* ── MD3-shaped aliases (existing call sites) ── */
  primary: "#7FA2FF",
  primaryContainer: "#3A6CF5",
  primaryFixed: "rgba(77,130,255,.2)",
  onPrimaryFixed: "#C2D3FF",
  secondary: "#FF9F4D",
  secondaryContainer: "#C2410C",
  secondaryFixed: "rgba(255,138,42,.18)",
  tertiary: "#30D158",
  tertiaryContainer: "#187F38",
  tertiaryFixed: "rgba(48,209,88,.18)",
  onTertiaryFixed: "#7DE69A",
  onTertiaryContainer: "#FF9F4D",
  error: "#FF6B60",
  errorContainer: "rgba(255,69,58,.18)",
  success: "#30D158",
  danger: "#FF6B60",
  background: "#000000",
  surfaceLowest: "#1C1C1E",
  surfaceLow: "#000000",
  surfaceContainer: "#2C2C2E",
  surfaceHigh: "#3A3A3C",
  surfaceHighest: "#48484A",
  onSurface: "#FFFFFF",
  onSurfaceVariant: "#D1D1D6",
  outline: "#AEAEB2",
  outlineVariant: "#38383A",

  /* ── Design tokens ── */
  ink: "#FFFFFF",
  ink70: "#D1D1D6",
  ink45: "#AEAEB2",
  ink25: "#636366",
  line: "rgba(84,84,88,.55)",
  line2: "rgba(84,84,88,.3)",
  card: "#1C1C1E",
  card2: "#2C2C2E",
  sunk: "#3A3A3C",
  fill: "rgba(118,118,128,.24)",

  co: "#7FA2FF",
  coFill: "#3A6CF5",
  coSoft: "rgba(77,130,255,.2)",
  coInk: "#C2D3FF",
  or: "#FF9F4D",
  orSoft: "rgba(255,138,42,.18)",
  orInk: "#FFB577",
  gr: "#30D158",
  grSoft: "rgba(48,209,88,.18)",
  grInk: "#7DE69A",
  rd: "#FF6B60",
  rdSoft: "rgba(255,69,58,.18)",
  rdInk: "#FF9A92",
  flame: "#FF9F0A",
  gold: "#FFC22E",

  /* ── Glass nav ── */
  glassBackground: "rgba(40,40,44,.72)",
  glassBorder: "rgba(255,255,255,.1)",
  navActiveText: "#7FA2FF",
  navActiveBg: "rgba(118,118,128,.24)",
  navInactiveText: "#FFFFFF",

  shadow: "0 10px 30px rgba(0,0,0,.5)",
  shadowSoft: "none",
};

export type Palette = typeof light;

/** Returns the correct color palette based on dark mode state */
export function getColors(isDark: boolean): Palette {
  return isDark ? dark : light;
}

/* ── Type ──
   Two families, both native on each phone.
   `headline` is the UI face: SF Pro on Apple devices, the system face
   (Roboto / One UI Sans) on Android.
   `body` is the display face for titles, large numerals and target-language
   text: SF Pro Rounded on Apple devices, Nunito (bundled) elsewhere. */
export const font = {
  headline: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Segoe UI', Roboto, system-ui, sans-serif",
  body: "ui-rounded, 'SF Pro Rounded', Nunito, -apple-system, system-ui, sans-serif",
};
