/* Authenticated workspace shell: sidebar (desktop), top bar, mobile drawer and
   account menu. Rendered automatically by <Layout> for any route under /app.
   Each page renders its own <h1> through PageHeader; the shell has none. */

import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { BarChart3, BookOpen, ChevronDown, History, LayoutDashboard, LogOut, Menu, ScanSearch, Settings, X } from "lucide-react";
import { Logo } from "./Logo";
import { useAuth } from "../auth/AuthProvider";

const APP_NAV = [
  { to: "/app", label: "Overview", icon: LayoutDashboard, exact: true },
  { to: "/app/scanner", label: "Check a link", icon: ScanSearch },
  { to: "/app/history", label: "History", icon: History },
  { to: "/app/model-performance", label: "Model", icon: BarChart3 },
  { to: "/app/how-it-works", label: "How it works", icon: BookOpen },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

function initialsFor(name: string | null | undefined, email: string | null | undefined): string {
  const base = (name || email || "?").trim();
  const parts = base.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return base.slice(0, 2).toUpperCase();
}

export function displayNameFallback(displayName: string | null | undefined, email: string | null | undefined): string {
  if (displayName && displayName.trim()) return displayName.trim();
  if (email) return email.split("@")[0];
  return "Analyst";
}

function AccountMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const navigate = useNavigate();
  const { user, profile, profileLoading, signOut } = useAuth();
  const displayName = profile?.display_name ?? user?.user_metadata?.display_name ?? null;
  const email = user?.email ?? null;

  // Close on outside click and on Escape (returning focus to the trigger).
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function handleSignOut() {
    await signOut();
    navigate("/login", { replace: true });
  }

  return (
    <div className="relative" ref={ref}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="Account menu"
        className="flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3 transition-colors hover:bg-surface-2"
      >
        <span
          className="flex h-8 w-8 items-center justify-center rounded-full bg-accent text-[0.8125rem] font-bold text-on-accent"
          aria-hidden
        >
          {initialsFor(displayName, email)}
        </span>
        <span className="hidden max-w-[160px] truncate text-[0.9375rem] font-semibold text-text sm:block">
          {profileLoading ? "Loading…" : displayNameFallback(displayName, email)}
        </span>
        <ChevronDown size={16} className="text-text-faint" aria-hidden />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Account"
          className="absolute right-0 top-full z-50 mt-2 w-72 rounded-[var(--radius-card)] border border-border bg-surface p-2 shadow-[var(--shadow-pop)]"
        >
          <div className="border-b border-border px-3 pb-3 pt-2">
            <p className="truncate font-bold text-text">{displayNameFallback(displayName, email)}</p>
            <p className="truncate text-[0.875rem] text-text-faint">{email}</p>
          </div>
          <Link
            to="/app/settings"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="mt-1 flex min-h-11 items-center gap-2.5 rounded-md px-3 text-[0.9375rem] text-text hover:bg-surface-2"
          >
            <Settings size={16} aria-hidden /> Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-[0.9375rem] text-danger hover:bg-danger-soft"
          >
            <LogOut size={16} aria-hidden /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const navItem = (item: (typeof APP_NAV)[number]) => (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.exact}
      className={({ isActive }) =>
        `flex min-h-11 items-center gap-3 rounded-full px-4 text-[0.9375rem] font-medium transition-colors ${
          isActive ? "bg-accent text-on-accent" : "text-text-dim hover:bg-white/5 hover:text-text"
        }`
      }
    >
      <item.icon size={18} aria-hidden />
      {item.label}
    </NavLink>
  );

  return (
    <div className="flex min-h-screen bg-bg">
      <a
        href="#app-content"
        onClick={(e) => {
          // Hash routing would treat "#app-content" as a route: move focus instead.
          e.preventDefault();
          document.getElementById("app-content")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:text-accent"
      >
        Skip to main content
      </a>

      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-white/5 bg-surface lg:flex">
        <Link to="/app" className="mx-5 mt-5 mb-6 rounded-md" aria-label="ThreatLens AI workspace">
          <Logo compact />
        </Link>
        <nav aria-label="Workspace" className="flex-1 space-y-1 px-3">
          {APP_NAV.map(navItem)}
        </nav>
        <p className="mx-5 mb-5 border-t border-border pt-4 text-[0.8125rem] text-text-faint">
          Your checks and history are private to your account.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col bg-[radial-gradient(70%_480px_at_60%_0%,rgb(93_185_52/0.14),transparent_100%)] bg-no-repeat">
        {/* Top bar */}
        <header className="sticky top-0 z-40 border-b border-white/5 bg-bg/80 backdrop-blur-md">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 lg:hidden">
              <button
                type="button"
                className="btn btn-ghost btn-sm px-2.5"
                aria-expanded={open}
                aria-controls="app-mobile-nav"
                aria-label={open ? "Close navigation" : "Open navigation"}
                onClick={() => setOpen((v) => !v)}
              >
                {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
              </button>
              <Link to="/app" aria-label="ThreatLens AI workspace" className="rounded-md">
                <Logo compact />
              </Link>
            </div>
            <div className="ml-auto flex items-center gap-3">
              {location.pathname !== "/app/scanner" && (
                <Link to="/app/scanner" className="btn btn-edge btn-sm hidden sm:inline-flex">
                  <ScanSearch size={16} aria-hidden />
                  Check a link
                </Link>
              )}
              <AccountMenu />
            </div>
          </div>

          {open && (
            <nav id="app-mobile-nav" aria-label="Workspace" className="border-t border-border bg-surface lg:hidden">
              <ul className="space-y-1 px-3 py-3">
                {APP_NAV.map((item) => (
                  <li key={item.to}>{navItem(item)}</li>
                ))}
              </ul>
            </nav>
          )}
        </header>

        <main id="app-content" tabIndex={-1} className="outline-none min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
