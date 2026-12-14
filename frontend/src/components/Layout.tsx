import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Logo } from "./Logo";
import { AppLayout } from "./AppLayout";
import { RollText } from "./motion";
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
  const [scrolled, setScrolled] = useState(false);
  const location = useLocation();
  const { status } = useAuth();
  const authed = status === "authenticated";

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  // The header floats transparent over the hero and gains a backdrop once scrolled.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-[0.9375rem] font-medium transition-colors ${
      isActive ? "text-accent" : "text-text hover:text-glow"
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-bg bg-[radial-gradient(70%_520px_at_50%_0%,rgb(93_185_52/0.18),transparent_100%)] bg-no-repeat">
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

      <header
        className={`sticky top-0 z-40 transition-[background-color,border-color,backdrop-filter] duration-300 ${
          scrolled || open
            ? "border-b border-white/5 bg-bg/80 backdrop-blur-md"
            : "border-b border-transparent bg-transparent"
        }`}
      >
        <div className="mx-auto grid h-20 max-w-[1240px] grid-cols-[1fr_auto] items-center gap-4 px-4 sm:px-6 md:grid-cols-[1fr_auto_1fr] lg:px-8">
          <Link to="/" aria-label="ThreatLens AI home" className="justify-self-start rounded-md">
            <Logo compact />
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <NavLink key={item.to} to={item.to} className={navClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="flex items-center gap-2 justify-self-end">
            {authed ? (
              <Link to="/app" className="btn btn-edge btn-sm">
                <RollText>Open workspace</RollText>
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm hidden sm:inline-flex">
                  Sign in
                </Link>
                <Link to="/" state={{ focusCheck: true }} className="btn btn-edge btn-sm">
                  <RollText>Check a link</RollText>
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
              {open ? <X size={22} aria-hidden /> : <Menu size={22} aria-hidden />}
            </button>
          </div>
        </div>

        {open && (
          <nav id="mobile-nav" aria-label="Mobile" className="rise-in border-t border-white/5 bg-bg md:hidden">
            <ul className="mx-auto max-w-[1240px] space-y-1 px-4 py-4 sm:px-6">
              {[{ to: "/", label: "Home" }, ...NAV].map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end
                    className={({ isActive }) =>
                      `block rounded-[var(--radius-control)] px-3 py-3 font-display text-lg font-medium ${
                        isActive ? "bg-white/5 text-accent" : "text-text hover:bg-white/5"
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
              {!authed && (
                <li className="pt-3">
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

      <footer className="relative mt-auto overflow-hidden border-t border-white/5 bg-[radial-gradient(60%_45%_at_50%_100%,rgb(93_185_52/0.28),transparent_75%)]">
        <div className="mx-auto grid max-w-[1240px] gap-12 px-4 pb-10 pt-16 sm:px-6 md:grid-cols-[1.6fr_1fr_1fr] lg:px-8">
          <div>
            <Logo />
            <p className="mt-5 max-w-md text-[0.9375rem] leading-[1.7] text-text-dim">
              A research project from the School of Computing &amp; Informatics, Albukhary International
              University. ThreatLens is an assistive screening tool: it helps you judge a link, it does not
              certify one.
            </p>
            <Link
              to={authed ? "/app/scanner" : "/"}
              state={authed ? undefined : { focusCheck: true }}
              className="btn btn-primary mt-6"
            >
              <RollText>Check a link</RollText>
            </Link>
          </div>
          <div>
            <h2 className="text-base font-semibold text-text">Product</h2>
            <ul className="mt-4 space-y-3 text-[0.9375rem]">
              <li><Link className="text-text-dim transition-colors hover:text-glow" to="/how-it-works">How it works</Link></li>
              <li><Link className="text-text-dim transition-colors hover:text-glow" to="/model-performance">Model evaluation</Link></li>
              <li><Link className="text-text-dim transition-colors hover:text-glow" to="/signup">Create an account</Link></li>
              <li><Link className="text-text-dim transition-colors hover:text-glow" to="/login">Sign in</Link></li>
            </ul>
          </div>
          <div>
            <h2 className="text-base font-semibold text-text">Trust</h2>
            <ul className="mt-4 space-y-3 text-[0.9375rem]">
              <li><Link className="text-text-dim transition-colors hover:text-glow" to="/security-privacy">Security and privacy</Link></li>
              <li><Link className="text-text-dim transition-colors hover:text-glow" to="/about">About the project</Link></li>
            </ul>
          </div>
        </div>
        <div className="mx-auto max-w-[1240px] px-4 sm:px-6 lg:px-8">
          <p className="border-t-[0.5px] border-[#434343] py-6 text-[0.8125rem] text-text-faint">
            Student research prototype. No endorsement by Albukhary International University or MMC is implied. Never
            open a suspicious link to check it.
          </p>
        </div>
        <p aria-hidden className="wordmark -mb-[0.12em] text-center">
          ThreatLens
        </p>
      </footer>
    </div>
  );
}
