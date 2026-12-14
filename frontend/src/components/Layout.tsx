import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";
import { AppLayout } from "./AppLayout";
import { useAuth } from "../auth/AuthProvider";

const NAV = [
  { to: "/how-it-works", label: "How it works" },
  { to: "/model-performance", label: "Model" },
  { to: "/security-privacy", label: "Privacy" },
  { to: "/about", label: "About" },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  // Private workspace routes get the dedicated application shell.
  if (location.pathname.startsWith("/app")) {
    return <AppLayout>{children}</AppLayout>;
  }
  return <PublicLayout>{children}</PublicLayout>;
}

function PublicLayout({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const { status } = useAuth();
  const authed = status === "authenticated";

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-md px-3 py-2 text-[0.9375rem] font-semibold transition-colors ${
      isActive ? "text-accent" : "text-text-dim hover:text-text"
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-bg">
      <a
        href="#main-content"
        onClick={(e) => {
          // Hash routing would treat "#main-content" as a route: move focus instead.
          e.preventDefault();
          document.getElementById("main-content")?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:px-4 focus:py-2 focus:font-semibold focus:text-accent"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 border-b border-border bg-bg/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/" aria-label="ThreatLens AI home" className="rounded-md">
            <Logo compact />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {authed ? (
              <Link to="/app" className="btn btn-primary btn-sm">
                Open workspace
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                  Sign in
                </Link>
                <Link to="/" state={{ focusCheck: true }} className="btn btn-primary btn-sm">
                  Check a link
                </Link>
              </>
            )}
            <button
              type="button"
              className="btn btn-ghost btn-sm px-2.5 md:hidden"
              aria-expanded={open}
              aria-controls="mobile-nav"
              aria-label={open ? "Close menu" : "Open menu"}
              onClick={() => setOpen((v) => !v)}
            >
              {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
            </button>
          </div>
        </div>

        {open && (
          <nav id="mobile-nav" aria-label="Mobile" className="border-t border-border bg-surface md:hidden">
            <ul className="mx-auto max-w-[1200px] space-y-1 px-4 py-3 sm:px-6">
              {[{ to: "/", label: "Home" }, ...NAV].map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end
                    className={({ isActive }) =>
                      `block rounded-md px-3 py-2.5 font-semibold ${
                        isActive ? "bg-accent-soft text-accent" : "text-text hover:bg-surface-2"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              {!authed && (
                <li className="pt-2">
                  <Link to="/login" className="btn btn-secondary w-full">
                    Sign in
                  </Link>
                </li>
              )}
            </ul>
          </nav>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="outline-none flex-1">
        {children}
      </main>

      <footer className="mt-auto border-t border-border bg-surface">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:px-8">
          <div>
            <Logo />
            <p className="mt-4 max-w-md text-[0.9375rem] text-text-dim">
              A research project from the School of Computing &amp; Informatics, Albukhary International
              University. ThreatLens is an assistive screening tool: it helps you judge a link, it does not
              certify one.
            </p>
          </div>
          <div>
            <h2 className="text-[0.9375rem] font-bold text-text">Product</h2>
            <ul className="mt-3 space-y-2.5 text-[0.9375rem]">
              <li><Link className="text-text-dim hover:text-accent" to={authed ? "/app/scanner" : "/"} state={authed ? undefined : { focusCheck: true }}>Check a link</Link></li>
              <li><Link className="text-text-dim hover:text-accent" to="/how-it-works">How it works</Link></li>
              <li><Link className="text-text-dim hover:text-accent" to="/model-performance">Model evaluation</Link></li>
              <li><Link className="text-text-dim hover:text-accent" to="/signup">Create an account</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-[0.9375rem] font-bold text-text">Trust</h2>
            <ul className="mt-3 space-y-2.5 text-[0.9375rem]">
              <li><Link className="text-text-dim hover:text-accent" to="/security-privacy">Security and privacy</Link></li>
              <li><Link className="text-text-dim hover:text-accent" to="/about">About the project</Link></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-border">
          <p className="mx-auto max-w-[1200px] px-4 py-5 text-[0.8125rem] text-text-faint sm:px-6 lg:px-8">
            Student research prototype. No endorsement by Albukhary International University or MMC is implied. Never
            open a suspicious link to check it.
          </p>
        </div>
      </footer>
    </div>
  );
}
