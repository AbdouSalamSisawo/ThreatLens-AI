import { Fragment, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CircleHelp, Scale, ShieldCheck } from "lucide-react";
import { Layout } from "../components/Layout";
import { ScanInput } from "../components/ScanInput";
import { ScanResultView } from "../components/ScanResultView";
import { ErrorPanel } from "../components/ErrorPanel";
import { useAuth } from "../auth/AuthProvider";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER } from "../components/StatusBadge";
import { api, ApiRequestError } from "../services/api";
import type { ModelInfo, ScanResult } from "../types/api";

/* The hero specimen: an example link (reserved .example domain, RFC 2606),
   annotated with signals the model genuinely measures. It is an illustration,
   labelled as such - never a fabricated scan result. */
type Segment = { text: string; mark?: string; kind?: "signal" | "domain" };
const SPECIMEN: Segment[] = [
  { text: "http://", mark: "a", kind: "signal" },
  { text: "paypal.com", mark: "b", kind: "signal" },
  { text: "." },
  { text: "account-verify.example", mark: "c", kind: "domain" },
  { text: "/webscr/login.php", mark: "d", kind: "signal" },
  { text: "?cmd=_login" },
];
const ANNOTATIONS = [
  { mark: "a", title: "No HTTPS", body: "A weak signal on its own: plenty of phishing pages use HTTPS too." },
  {
    mark: "b",
    title: "A brand in the wrong place",
    body: "“paypal.com” is only a subdomain label here. Brands and domain endings placed before the real domain are a classic disguise.",
  },
  {
    mark: "c",
    title: "Where the link really goes",
    body: "The registered domain is account-verify.example. This, not the familiar name in front of it, decides who owns the page.",
  },
  { mark: "d", title: "Account wording", body: "Terms like “login” and a server page in the path are common in credential-harvesting links." },
];

const STEPS = [
  { emoji: "📋", title: "You paste a link", body: "Into your private workspace. Nothing is sent to the destination." },
  { emoji: "🔎", title: "It is read, not visited", body: "The address is put in a canonical form and measured: 57 lexical features." },
  { emoji: "🧠", title: "A trained model scores it", body: "Gradient-boosted trees estimate how closely it matches known phishing." },
  { emoji: "💡", title: "You see the evidence", body: "Each signal’s exact contribution to the score, in plain language." },
];

/* Where a suspicious link usually arrives. Plain descriptions only, no
   statistics: the project has no data of its own on delivery channels. */
const CHANNELS = [
  { emoji: "📧", title: "Email", body: "Fake invoices, delivery notices and “verify your account” messages." },
  { emoji: "💬", title: "Text messages", body: "Short links about parcels, bank alerts or prizes, sent by SMS." },
  { emoji: "📱", title: "Social media and chat", body: "Links shared in direct messages, groups and comments." },
  { emoji: "🔳", title: "QR codes", body: "A printed code hides the address until you scan it, so check it first." },
];

/* The hero illustration from the original prototype: a static network of
   nodes with a slow radar sweep over the core. It stands for local analysis;
   nothing in it pretends to query the web. CSS stops all motion for people
   who prefer reduced motion. */
const NODES = [
  { cx: 32, cy: 32, r: 3.2, core: true },
  { cx: 90, cy: 22, r: 2 },
  { cx: 140, cy: 48, r: 2.6 },
  { cx: 72, cy: 86, r: 2 },
  { cx: 130, cy: 98, r: 2.2 },
  { cx: 42, cy: 120, r: 2.6 },
  { cx: 168, cy: 84, r: 2 },
  { cx: 106, cy: 128, r: 2 },
  { cx: 178, cy: 130, r: 1.8, flagged: true },
];
const LINKS: [number, number][] = [
  [0, 1], [1, 2], [0, 3], [2, 4], [3, 5], [2, 6], [4, 7], [0, 2], [3, 1], [6, 8],
];

function HeroVisual() {
  return (
    <svg viewBox="0 0 200 150" className="h-full w-full" role="img" aria-label="Illustration: a link's parts analysed locally by the ThreatLens model">
      <defs>
        <linearGradient id="tl-link" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38D9C3" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#66B9FF" stopOpacity="0.25" />
        </linearGradient>
        <radialGradient id="tl-core" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#38D9C3" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#38D9C3" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="32" cy="32" r="60" fill="url(#tl-core)" />
      {LINKS.map(([a, b], i) => (
        <line
          key={i}
          x1={NODES[a].cx}
          y1={NODES[a].cy}
          x2={NODES[b].cx}
          y2={NODES[b].cy}
          stroke={NODES[b].flagged ? "#F0716C" : "url(#tl-link)"}
          strokeOpacity={NODES[b].flagged ? 0.5 : 1}
          strokeDasharray={NODES[b].flagged ? "2 2" : undefined}
          strokeWidth="1"
        />
      ))}
      {NODES.map((n, i) => (
        <circle
          key={i}
          cx={n.cx}
          cy={n.cy}
          r={n.r}
          fill={n.core ? "#38D9C3" : n.flagged ? "#F0716C" : "#66B9FF"}
          className={n.flagged || i % 3 === 0 ? "pulse-dot" : undefined}
          style={n.core ? { filter: "drop-shadow(0 0 6px rgb(56 217 195 / 0.85))" } : undefined}
        />
      ))}
      <g className="radar-sweep" style={{ transformOrigin: "32px 32px" }}>
        <line x1="32" y1="32" x2="94" y2="32" stroke="#38D9C3" strokeOpacity="0.6" strokeWidth="1.5" />
        <circle cx="32" cy="32" r="14" fill="none" stroke="#38D9C3" strokeOpacity="0.3" strokeWidth="1" />
        <circle cx="32" cy="32" r="24" fill="none" stroke="#38D9C3" strokeOpacity="0.18" strokeWidth="1" />
        <circle cx="32" cy="32" r="34" fill="none" stroke="#38D9C3" strokeOpacity="0.1" strokeWidth="1" />
      </g>
    </svg>
  );
}

function Specimen() {
  return (
    <figure className="panel overflow-hidden" aria-labelledby="specimen-caption">
      <div className="border-b border-border px-5 py-6 sm:px-8 sm:py-8">
        <p className="font-mono text-[1.0625rem] leading-[2.4] text-text [overflow-wrap:normal] [word-break:normal] sm:text-[1.25rem] lg:text-[1.375rem]">
          {SPECIMEN.map((s, i) =>
            s.mark ? (
              <Fragment key={i}>
              <span className="whitespace-nowrap">
                <span
                  className={
                    s.kind === "domain"
                      ? "font-bold text-text underline decoration-text decoration-2 underline-offset-[6px]"
                      : "rounded-[4px] bg-accent-soft px-1 text-accent-strong"
                  }
                >
                  {s.text}
                </span>
                <sup
                  aria-label={`signal ${s.mark}`}
                  className="ml-0.5 font-sans text-[0.75rem] font-bold text-accent sm:text-[0.8125rem]"
                >
                  {s.mark}
                </sup>
              </span>
              <wbr />
              </Fragment>
            ) : (
              <Fragment key={i}>
                <span className="whitespace-nowrap text-text-faint">{s.text}</span>
                <wbr />
              </Fragment>
            ),
          )}
        </p>
      </div>
      <ol className="grid gap-px bg-border sm:grid-cols-2 lg:grid-cols-4">
        {ANNOTATIONS.map((a) => (
          <li key={a.mark} className="bg-surface px-5 py-5 sm:px-6">
            <p className="flex items-baseline gap-2 font-bold text-text">
              <span className="text-[0.8125rem] font-bold text-accent" aria-hidden>
                {a.mark}
              </span>
              {a.title}
            </p>
            <p className="mt-1.5 text-[0.9375rem] text-text-dim">{a.body}</p>
          </li>
        ))}
      </ol>
      <figcaption id="specimen-caption" className="border-t border-border bg-surface-2 px-5 py-3 text-[0.8125rem] text-text-faint sm:px-8">
        An example link written for illustration, not a real scan. The model weighs 57 such signals together; no single
        one decides the verdict.
      </figcaption>
    </figure>
  );
}

function VerdictScale() {
  return (
    <div>
      {/* The 0-100 score scale, drawn to proportion with the real band edges */}
      <div className="relative" aria-hidden>
        <div className="flex h-3 overflow-hidden rounded-full">
          <div className="bg-ok" style={{ width: "50%" }} />
          <div className="bg-warn" style={{ width: "30%" }} />
          <div className="bg-danger" style={{ width: "20%" }} />
        </div>
        <div className="relative mt-2 h-5 text-[0.8125rem] text-text-faint">
          <span className="absolute left-0">0</span>
          <span className="absolute left-1/2 -translate-x-1/2">50</span>
          <span className="absolute left-[80%] -translate-x-1/2">80</span>
          <span className="absolute right-0">100</span>
        </div>
      </div>
      <ul className="mt-6 grid gap-6 md:grid-cols-3">
        {CLASSIFICATION_ORDER.map((c) => {
          const m = CLASSIFICATION_META[c];
          return (
            <li key={c}>
              <p className={`flex items-center gap-2 font-bold ${m.text}`}>
                <m.icon size={18} aria-hidden />
                {m.label}
                <span className="font-normal text-text-faint">{m.range}</span>
              </p>
              <p className="mt-1.5 text-[0.9375rem] text-text-dim">{m.meaning}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-6 flex gap-2 rounded-[var(--radius-control)] bg-neutral-soft px-4 py-3 text-[0.9375rem] text-text-dim">
        <CircleHelp size={18} className="mt-0.5 shrink-0 text-neutral" aria-hidden />
        <span>
          Scores between 35 and 65 are also marked <strong className="text-text">uncertain</strong>: the model is close to
          its decision line, so treat the result as inconclusive.
        </span>
      </p>
    </div>
  );
}

function pct(v: number | null | undefined) {
  return v == null ? "—" : `${Math.round(v * 100)}%`;
}

function Evaluation() {
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  useEffect(() => {
    api
      .modelInfo()
      .then((m) => {
        setInfo(m);
        setState(m.evaluation_available ? "ready" : "unavailable");
      })
      .catch(() => setState("unavailable"));
  }, []);

  if (state === "loading") {
    return <p className="text-text-faint" role="status">Loading the current model’s evaluation…</p>;
  }
  if (state === "unavailable" || !info || !("recall" in info.test_metrics)) {
    return (
      <p className="measure text-lg text-text-dim">
        The current model’s evaluation is not available right now. ThreatLens only shows figures produced by the
        deployed model’s own test run, so nothing is displayed in their place.
      </p>
    );
  }
  const t = info.test_metrics;
  const cm = t.confusion_matrix;
  const tested = cm.tn + cm.fp + cm.fn + cm.tp;
  return (
    <div className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:gap-12">
      <p className="measure text-[1.375rem] leading-snug text-text sm:text-[1.625rem]">
        Tested on <strong>{tested.toLocaleString()} links from domains it had never seen</strong>, the current model
        caught <strong>{pct(t.recall)}</strong> of the phishing links, and{" "}
        <strong>{pct(t.precision)}</strong> of the links it flagged were phishing.
      </p>
      <div className="space-y-3 text-[0.9375rem] text-text-dim">
        <p>
          It also missed {cm.fn.toLocaleString()} phishing links and wrongly flagged {cm.fp.toLocaleString()} legitimate
          ones. Both kinds of error are published, because both matter.
        </p>
        <p>
          Model {info.model_version}, test PR-AUC {t.pr_auc?.toFixed(3) ?? "—"}.{" "}
          <Link to="/model-performance" className="link">
            Read the full evaluation
          </Link>
        </p>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { status } = useAuth();
  const authed = status === "authenticated";
  // Signed-in visitors get their usual saved scan; everyone else the public check.
  const scanFn = authed ? api.scan : api.scanPublic;
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [scanning, setScanning] = useState(false);

  // "Check a link" in the header and footer lands here with the box focused.
  const location = useLocation();
  useEffect(() => {
    if ((location.state as { focusCheck?: boolean } | null)?.focusCheck) {
      window.scrollTo({ top: 0 });
      document.getElementById("scan-url-input")?.focus();
    }
  }, [location.key, location.state]);

  // Bring the result into view once it arrives.
  useEffect(() => {
    if (result || error) {
      document.getElementById("instant-result")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [result, error]);

  function reset() {
    setResult(null);
    setError(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => document.getElementById("scan-url-input")?.focus(), 300);
  }

  return (
    <Layout>
      {/* Hero: the instant check itself, open to everyone */}
      <section aria-labelledby="hero-title" className="grid-bg glow-top border-b border-border">
        <div className="mx-auto grid max-w-[1200px] items-center gap-12 px-4 pb-14 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-[1.25fr_1fr] lg:px-8 lg:pb-16 lg:pt-16">
          <div className="rise-in min-w-0">
            <p className="inline-flex items-center gap-2 rounded-full border border-accent-dim bg-accent-soft px-3 py-1 text-[0.8125rem] font-semibold text-accent">
              <span aria-hidden>🎓</span>
              Student research project · Albukhary International University
            </p>
            <h1
              id="hero-title"
              className="mt-5 text-[2.25rem] font-bold leading-[1.08] tracking-[-0.02em] text-text sm:text-[2.875rem] lg:text-[3.25rem]"
            >
              Is this link safe to open?
              <span className="block text-accent">Check it in seconds.</span>
            </h1>
            <p className="mt-4 max-w-[56ch] text-lg text-text-dim">
              Paste a link below. A machine-learning model reads its structure and shows exactly which signals shaped
              the verdict. No account needed, and the link itself is never opened.
            </p>
            <div className="ticks panel mt-7 p-5 shadow-[var(--shadow-pop)] sm:p-6">
              <ScanInput
                scan={scanFn}
                onResult={(r) => {
                  setError(null);
                  setResult(r);
                }}
                onError={(e) => {
                  setResult(null);
                  setError(e);
                }}
                onScanningChange={setScanning}
              />
            </div>
          </div>
          <figure className="ticks panel relative hidden p-4 shadow-[var(--shadow-pop)] lg:block">
            <div className="panel-inset aspect-[4/3] overflow-hidden">
              <HeroVisual />
            </div>
            <figcaption className="mono-label mt-3 text-center">
              local lexical analysis · no destination fetching
            </figcaption>
            <span className="float-y absolute -left-3 -top-3 inline-flex items-center gap-1.5 rounded-full border border-ok-line bg-ok-soft px-3 py-1 text-[0.8125rem] font-semibold text-ok">
              <ShieldCheck size={14} aria-hidden /> Explained, not just scored
            </span>
          </figure>
        </div>
      </section>

      {/* The instant result, right under the box */}
      {(scanning || result || error) && (
        <section
          id="instant-result"
          aria-label="Result of your check"
          className="mx-auto max-w-[1040px] scroll-mt-20 px-4 pt-10 sm:px-6 lg:px-8"
        >
          <div aria-live="polite">
            {scanning && (
              <div className="panel p-5" role="status">
                <p className="font-semibold text-text">Checking the link…</p>
                <p className="mt-1 text-[0.9375rem] text-text-dim">
                  Reading its structure and scoring it. The link is not opened.
                </p>
                <div className="scanline-track mt-4 h-1.5 rounded-full" />
              </div>
            )}
            {!scanning && result && <ScanResultView result={result} onRescan={reset} />}
            {!scanning && error && <ErrorPanel error={error} />}
          </div>
          {!scanning && result && !authed && (
            <div className="panel mt-6 flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
              <p className="text-[0.9375rem] text-text-dim">
                <span aria-hidden>💾 </span>
                This check was not saved. Create a free account to keep a private history of every link you check.
              </p>
              <div className="flex shrink-0 flex-wrap gap-3">
                <Link to="/signup" className="btn btn-primary">
                  Create a free account
                </Link>
                <Link to="/login" className="btn btn-secondary">
                  Sign in
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      <section aria-label="An example link, annotated" className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-8">
        <Specimen />
      </section>

      {/* Where suspicious links come from */}
      <section aria-labelledby="channels-title" className="border-t border-border">
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[0.85fr_1.4fr] lg:gap-14 lg:px-8 lg:py-20">
          <figure className="ticks panel relative overflow-hidden p-2">
            <img
              src="/images/reading-phone.webp"
              alt="A woman reading a message on her phone"
              width={1000}
              height={899}
              loading="lazy"
              decoding="async"
              className="aspect-[10/9] w-full rounded-[calc(var(--radius-card)-4px)] object-cover"
            />
            <span className="float-y absolute left-5 top-5 inline-flex items-center gap-1.5 rounded-full border border-warn-line bg-warn-soft px-3 py-1 text-[0.8125rem] font-semibold text-warn">
              <span aria-hidden>🤔</span> Is this link really from them?
            </span>
            <figcaption className="px-2 pb-1 pt-2.5 text-[0.75rem] text-text-faint">
              Photo:{" "}
              <a
                href="https://unsplash.com/photos/WCAzh9gI5UU"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-text-dim"
              >
                Volodymyr Hryshchenko on Unsplash
              </a>
            </figcaption>
          </figure>
          <div>
            <h2 id="channels-title" className="text-[1.75rem] font-bold leading-tight text-text">
              Where suspicious links reach you
            </h2>
            <p className="mt-3 max-w-[60ch] text-text-dim">
              Phishing arrives wherever people click. Whatever the channel, you can copy the link and check it before
              you open it.
            </p>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {CHANNELS.map((c) => (
                <li key={c.title} className="panel p-5 transition-colors hover:border-accent-dim">
                  <span aria-hidden className="emoji-tile">
                    {c.emoji}
                  </span>
                  <h3 className="mt-4 text-lg font-bold text-text">{c.title}</h3>
                  <p className="mt-1.5 text-[0.9375rem] text-text-dim">{c.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* What a verdict means */}
      <section aria-labelledby="scale-title" className="border-t border-border bg-surface">
        <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_2fr] lg:gap-16 lg:px-8 lg:py-20">
          <div>
            <h2 id="scale-title" className="text-[1.75rem] font-bold leading-tight text-text">
              Three verdicts, each with a plain meaning
            </h2>
            <p className="mt-3 text-text-dim">
              The model returns a score from 0 to 100. ThreatLens turns it into one of three verdicts, always shown with
              its label and icon, never colour alone.
            </p>
          </div>
          <VerdictScale />
        </div>
      </section>

      {/* The pipeline: a real sequence, so it is numbered */}
      <section aria-labelledby="steps-title" className="border-t border-border">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <h2 id="steps-title" className="text-[1.75rem] font-bold leading-tight text-text">
            What happens when you check a link
          </h2>
          <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="border-t-2 border-accent-dim pt-4">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="emoji-tile">
                    {s.emoji}
                  </span>
                  <p className="text-[0.9375rem] font-bold text-accent">Step {i + 1}</p>
                </div>
                <h3 className="mt-1 text-lg font-bold text-text">{s.title}</h3>
                <p className="mt-1.5 text-[0.9375rem] text-text-dim">{s.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8">
            <Link to="/how-it-works" className="link">
              Read the full method
            </Link>
          </p>
        </div>
      </section>

      {/* Live evaluation of the deployed model */}
      <section aria-labelledby="eval-title" className="border-t border-border bg-surface">
        <div className="mx-auto max-w-[1200px] px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
          <h2 id="eval-title" className="flex items-center gap-2.5 text-[1.75rem] font-bold leading-tight text-text">
            <Scale size={26} className="text-accent" aria-hidden />
            Measured, not promised
          </h2>
          <div className="mt-6">
            <Evaluation />
          </div>
        </div>
      </section>

      {/* Two commitments */}
      <section aria-label="Privacy and limits" className="border-t border-border">
        <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:px-8 lg:py-20">
          <div className="flex gap-4">
            <span aria-hidden className="emoji-tile shrink-0">
              🙈
            </span>
            <div>
              <h2 className="text-xl font-bold text-text">The link is never opened</h2>
              <p className="mt-2 text-text-dim">
                ThreatLens measures the text of the address only. It never fetches the page, so checking a link cannot
                alert whoever sent it or expose you to what it hosts.
              </p>
              <Link to="/security-privacy" className="link mt-3 inline-block">
                Security and privacy
              </Link>
            </div>
          </div>
          <div className="flex gap-4">
            <span aria-hidden className="emoji-tile shrink-0">
              ⚖️
            </span>
            <div>
              <h2 className="text-xl font-bold text-text">A verdict is evidence, not proof</h2>
              <p className="mt-2 text-text-dim">
                The model can be wrong in both directions, and a “likely benign” link is not certified safe. Use the
                evidence to decide, and report suspected phishing through your institution.
              </p>
              <Link to="/about" className="link mt-3 inline-block">
                About the project
              </Link>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
