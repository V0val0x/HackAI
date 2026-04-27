import { Link, NavLink, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import type { PropsWithChildren } from "react";
import { clearStorage } from "../lib/context";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/wallets", label: "Wallets" },
  { to: "/api-keys", label: "API Keys" },
  { to: "/ledger", label: "Ledger" },
  { to: "/demo", label: "Demo" }
];

type ThemeMode = "system" | "light" | "dark";
type ResolvedTheme = "light" | "dark";

const THEME_STORAGE_KEY = "m2m-theme-mode";

function readStoredTheme(): ThemeMode | null {
  if (typeof window === "undefined") return null;
  const storage = window.localStorage;
  if (!storage || typeof storage.getItem !== "function") return null;
  const stored = storage.getItem(THEME_STORAGE_KEY);
  if (stored === "light" || stored === "dark" || stored === "system") return stored;
  return null;
}

function writeStoredTheme(themeMode: ThemeMode): void {
  if (typeof window === "undefined") return;
  const storage = window.localStorage;
  if (!storage || typeof storage.setItem !== "function") return;
  storage.setItem(THEME_STORAGE_KEY, themeMode);
}

function resolveSystemTheme(): ResolvedTheme {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return "dark";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function Layout({ children }: PropsWithChildren) {
  const location = useLocation();
  const [themeMode, setThemeMode] = useState<ThemeMode>("system");

  useEffect(() => {
    const stored = readStoredTheme();
    if (stored) setThemeMode(stored);
  }, []);

  useEffect(() => {
    writeStoredTheme(themeMode);
    const root = document.documentElement;

    const apply = () => {
      const resolved: ResolvedTheme = themeMode === "system" ? resolveSystemTheme() : themeMode;
      root.setAttribute("data-theme-mode", resolved);
    };

    apply();

    if (themeMode !== "system") return;
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => apply();
    if (typeof media.addEventListener === "function") {
      media.addEventListener("change", listener);
      return () => media.removeEventListener("change", listener);
    }
    if (typeof media.addListener === "function") {
      media.addListener(listener);
      return () => media.removeListener(listener);
    }
    return undefined;
  }, [themeMode]);

  return (
    <div data-testid="signal-shell" className="signal-print-shell min-h-screen">
      <header
        data-testid="signal-masthead"
        className="signal-print-masthead"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="signal-brand text-lg font-semibold tracking-tight">
            M2M Payments <span className="text-brand-amber">Dashboard</span>
          </Link>
          <div className="flex flex-wrap items-center gap-5 lg:gap-6">
            <nav className="signal-nav flex items-center gap-3">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-medium transition ${
                      isActive
                        ? "signal-nav-active"
                        : "signal-nav-link"
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[var(--signal-border)] md:block"
            />
            <div className="signal-theme-switcher flex items-center gap-1.5 rounded-xl p-1.5">
              <button
                type="button"
                className={`min-w-[64px] rounded-lg px-3 py-1.5 text-[11px] font-medium tracking-wide ${themeMode === "light" ? "signal-nav-active" : "signal-nav-link"}`}
                onClick={() => setThemeMode("light")}
              >
                Light
              </button>
              <button
                type="button"
                className={`min-w-[64px] rounded-lg px-3 py-1.5 text-[11px] font-medium tracking-wide ${themeMode === "dark" ? "signal-nav-active" : "signal-nav-link"}`}
                onClick={() => setThemeMode("dark")}
              >
                Dark
              </button>
              <button
                type="button"
                className={`min-w-[64px] rounded-lg px-3 py-1.5 text-[11px] font-medium tracking-wide ${themeMode === "system" ? "signal-nav-active" : "signal-nav-link"}`}
                onClick={() => setThemeMode("system")}
              >
                System
              </button>
            </div>
            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-[var(--signal-border)] md:block"
            />
            <button
              type="button"
              title="Forget active wallet/api-key in this browser"
              className="rounded-xl border border-[var(--signal-border)] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.18em] text-[var(--signal-muted)] transition hover:border-[var(--signal-accent)] hover:text-[var(--signal-accent)]"
              onClick={() => {
                clearStorage();
                window.dispatchEvent(new Event("m2m-context-cleared"));
              }}
            >
              Clear context
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">
        <div key={location.pathname} className="signal-page-enter">
          {children}
        </div>
      </main>
    </div>
  );
}
