import { Link, NavLink } from "react-router-dom";
import type { PropsWithChildren } from "react";

const navItems = [
  { to: "/", label: "Dashboard" },
  { to: "/wallets", label: "Wallets" },
  { to: "/api-keys", label: "API Keys" },
  { to: "/ledger", label: "Ledger" }
];

export function Layout({ children }: PropsWithChildren) {
  return (
    <div data-testid="signal-shell" className="signal-print-shell min-h-screen bg-slate-950 text-slate-200">
      <header
        data-testid="signal-masthead"
        className="signal-print-masthead border-b border-slate-800 bg-slate-900/70 backdrop-blur"
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link to="/" className="signal-brand text-lg font-semibold tracking-tight text-slate-100">
            M2M Payments <span className="text-brand-amber">Dashboard</span>
          </Link>
          <nav className="signal-nav flex items-center gap-1">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `rounded-md px-3 py-1.5 text-sm transition ${
                    isActive
                      ? "bg-slate-800 text-slate-100 signal-nav-active"
                      : "text-slate-400 hover:text-slate-200 signal-nav-link"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
