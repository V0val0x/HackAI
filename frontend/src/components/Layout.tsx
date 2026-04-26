import { Link, NavLink, useLocation } from "react-router-dom";
import { useEffect, useState } from "react";
import type { PropsWithChildren } from "react";

const navItems = [
  { to: "/", label: "DASHBOARD" },
  { to: "/wallets", label: "WALLETS" },
  { to: "/api-keys", label: "API KEYS" },
  { to: "/ledger", label: "LEDGER" },
  { to: "/demo", label: "DEMO" },
];

export function Layout({ children }: PropsWithChildren) {
  const location = useLocation();
  const [time, setTime] = useState(() => new Date().toISOString().slice(11, 19));

  useEffect(() => {
    const id = setInterval(() => setTime(new Date().toISOString().slice(11, 19)), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div data-testid="signal-shell" className="signal-print-shell min-h-screen">
      <header data-testid="signal-masthead" className="signal-print-masthead">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3">
          {/* Brand */}
          <Link to="/" className="signal-brand flex items-center gap-3" aria-label="M2M Payments">
            <span className="sr-only">M2M Payments</span>
            <span aria-hidden="true" className="text-[var(--signal-muted)]">[</span>
            <span aria-hidden="true" className="text-[var(--signal-accent)]">M2M</span>
            <span aria-hidden="true" className="text-[var(--signal-muted)]">]</span>
            <span aria-hidden="true" className="ml-1 text-[11px] font-light tracking-[0.18em] text-[var(--signal-muted)]">
              PAYMENTS
            </span>
          </Link>

          {/* Nav */}
          <nav className="flex items-center gap-6">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  isActive ? "signal-nav-active" : "signal-nav-link"
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          {/* Status cluster */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-[11px] text-[var(--signal-muted)]">
              <span className="live-dot" />
              <span className="tracking-widest">LIVE</span>
            </div>
            <span className="tabular-nums text-[11px] tracking-wider text-[var(--signal-muted)]">
              {time} UTC
            </span>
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
