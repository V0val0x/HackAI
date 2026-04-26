import { Link, NavLink, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import type { PropsWithChildren } from "react";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/wallets", label: "Wallets" },
  { to: "/api-keys", label: "API Keys" },
  { to: "/ledger", label: "Ledger" },
  { to: "/demo", label: "Demo" }
];

type ThemeMode = "system" | "light" | "dark";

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

export function Layout({ children }: PropsWithChildren) {
  const location = useLocation();
  const [themeMode, setThemeMode] = useState<ThemeMode>("system");

  useEffect(() => {
    const stored = readStoredTheme();
    if (stored) setThemeMode(stored);
  }, []);

  useEffect(() => {
    writeStoredTheme(themeMode);
    document.documentElement.setAttribute("data-theme-mode", themeMode);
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
          <div className="flex items-center gap-3">
            <nav className="signal-nav flex items-center gap-2">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `rounded-xl px-3 py-1.5 text-sm font-medium transition ${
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
            <div className="signal-theme-switcher flex items-center gap-1 rounded-xl p-1">
              <button
                type="button"
                className={`rounded-lg px-2 py-1 text-xs ${themeMode === "light" ? "signal-nav-active" : "signal-nav-link"}`}
                onClick={() => setThemeMode("light")}
              >
                Light
              </button>
              <button
                type="button"
                className={`rounded-lg px-2 py-1 text-xs ${themeMode === "dark" ? "signal-nav-active" : "signal-nav-link"}`}
                onClick={() => setThemeMode("dark")}
              >
                Dark
              </button>
              <button
                type="button"
                className={`rounded-lg px-2 py-1 text-xs ${themeMode === "system" ? "signal-nav-active" : "signal-nav-link"}`}
                onClick={() => setThemeMode("system")}
              >
                System
              </button>
            </div>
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
