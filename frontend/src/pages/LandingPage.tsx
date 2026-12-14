import { Fragment, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, CircleHelp, Eye } from "lucide-react";
import { Layout } from "../components/Layout";
import { ScanInput } from "../components/ScanInput";
import { ScanResultView } from "../components/ScanResultView";
import { ErrorPanel } from "../components/ErrorPanel";
import { useAuth } from "../auth/AuthProvider";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER } from "../components/StatusBadge";
import { api, ApiRequestError } from "../services/api";
import type { ModelInfo, ScanResult } from "../types/api";
import { BlurInText, CountUp, Reveal, RevealWords, RollText } from "../components/motion";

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
  { title: "You paste a link", body: "Into the box at the top of this page, or your private workspace. Nothing is sent to the destination." },
  { title: "It is read, not visited", body: "The address is put in a canonical form and measured: 57 lexical features." },
  { title: "A trained model scores it", body: "Gradient-boosted trees estimate how closely it matches known phishing." },
  { title: "You see the evidence", body: "Each signal’s exact contribution to the score, in plain language." },
];

/* Where a suspicious link usually arrives. Plain descriptions only, no
   statistics: the project has no data of its own on delivery channels. */
const CHANNELS = [
  { emoji: "📧", title: "Email", body: "Fake invoices, delivery notices and “verify your account” messages." },
  { emoji: "💬", title: "Text messages", body: "Short links about parcels, bank alerts or prizes, sent by SMS." },
  { emoji: "📱", title: "Social media and chat", body: "Links shared in direct messages, groups and comments." },
  { emoji: "🔳", title: "QR codes", body: "A printed code hides the address until you scan it, so check it first." },
];

/* What the product commits to. Each card links to the page that backs it. */
const PROMISES = [
  {
    image: "/images/card-explained.webp",
    alt: "A real check of the example link above: high risk, score 99, with the five signals that moved it most and their exact contributions",
    title: "Explained, not just scored",
    body: "Every verdict lists the signals that pushed the score up or down, with each one’s exact contribution.",
    to: "/how-it-works",
    more: "How it works",
  },
  {
    image: "/images/card-never-opened.webp",
    alt: "Illustration: a web address inspected behind a shield with a crossed-out eye",
    title: "The link is never opened",
    body: "ThreatLens measures the text of the address only, so checking a link cannot alert whoever sent it.",
    to: "/security-privacy",
    more: "Security and privacy",
  },
  {
    image: "/images/card-evidence.webp",
    alt: "Illustration: a balance weighing successes against errors and edge cases",
    title: "Evidence, not proof",
    body: "The model can be wrong in both directions. Its errors are published next to its successes.",
    to: "/model-performance",
    more: "Model evaluation",
  },
];

/* A strip of the places links arrive from: words, not invented logos. */
const STRIP = ["Email", "Text messages", "WhatsApp", "QR codes", "Direct messages", "Group chats", "Comments", "Search ads"];

/* The hero visual: concentric orbits around a lens, turning slowly, with a
   pulse at the centre. It stands for local analysis; nothing in it pretends
   to query the web. CSS stops all motion for people who prefer reduced motion. */
function OrbitVisual() {
  return (
    <svg viewBox="0 0 400 400" className="h-full w-full" role="img" aria-label="Illustration: a link analysed locally by the ThreatLens model">
      <defs>
        <radialGradient id="tl-core" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#5DB934" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#5DB934" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="tl-planet" cx="0.35" cy="0.35" r="0.65">
          <stop offset="0%" stopColor="#E4F75A" />
          <stop offset="100%" stopColor="#5DB934" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="150" fill="url(#tl-core)" />
      {[60, 105, 150, 190].map((r, i) => (
        <circle
          key={r}
          cx="200"
          cy="200"
          r={r}
          fill="none"
          stroke="#FFFFFF"
          strokeOpacity={0.14 - i * 0.025}
          strokeDasharray={i % 2 ? "2 6" : undefined}
        />
      ))}
      <g className="orbit-spin" style={{ transformOrigin: "200px 200px" }}>
        <circle cx="200" cy="50" r="9" fill="url(#tl-planet)" />
        <circle cx="350" cy="200" r="4" fill="#FFFFFF" fillOpacity="0.7" />
      </g>
      <g className="orbit-spin-rev" style={{ transformOrigin: "200px 200px" }}>
        <circle cx="95" cy="200" r="6" fill="#D3ED05" />
        <circle cx="274" cy="274" r="5" fill="#F0716C" className="pulse-dot" />
        <circle cx="200" cy="390" r="3.5" fill="#FFFFFF" fillOpacity="0.5" />
      </g>
      {/* The lens at the centre */}
      <circle cx="200" cy="200" r="34" fill="#04141C" stroke="#D3ED05" strokeWidth="2" />
      <circle cx="200" cy="200" r="10" fill="#D3ED05" className="pulse-ring" />
      <circle cx="200" cy="200" r="7" fill="#D3ED05" />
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
                      : "rounded-[4px] bg-accent/12 px-1 text-accent"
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
          <li key={a.mark} className="bg-surface px-5 py-6 sm:px-6">
            <p className="flex items-baseline gap-2 font-display font-semibold tracking-[-0.02em] text-text">
              <span className="text-[0.8125rem] font-bold text-accent" aria-hidden>
                {a.mark}
              </span>
              {a.title}
            </p>
            <p className="mt-1.5 text-[0.9375rem] text-text-dim">{a.body}</p>
          </li>
        ))}
      </ol>
      <figcaption id="specimen-caption" className="border-t border-border bg-bg-deep px-5 py-3 text-[0.8125rem] text-text-faint sm:px-8">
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
      <ul className="mt-8 grid gap-6 md:grid-cols-3">
        {CLASSIFICATION_ORDER.map((c) => {
          const m = CLASSIFICATION_META[c];
          return (
            <li key={c}>
              <p className={`flex items-center gap-2 font-display text-[1.0625rem] font-semibold ${m.text}`}>
                <m.icon size={18} aria-hidden />
                {m.label}
              </p>
              <p className="mt-0.5 text-[0.8125rem] text-text-faint">{m.range}</p>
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

/* Live evaluation of the deployed model: four counters, every one read from
   the model's own test run. Nothing is shown if the figures are unavailable. */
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
  const counters = [
    { value: tested, format: (n: number) => Math.round(n).toLocaleString(), label: "Test links from domains it had never seen" },
    { value: t.recall ?? 0, format: (n: number) => `${Math.round(n * 100)}%`, label: "Of the phishing links were caught (recall)" },
    { value: t.precision ?? 0, format: (n: number) => `${Math.round(n * 100)}%`, label: "Of flagged links really were phishing (precision)" },
    { value: t.pr_auc ?? 0, format: (n: number) => n.toFixed(3), label: "Precision-recall AUC on the test set" },
  ];
  return (
    <div>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {counters.map((c, i) => (
          <Reveal as="li" key={c.label} delay={i * 90} className="glow-card p-7">
            <p className="font-display text-[2.75rem] font-semibold leading-none tracking-[-0.04em] text-text sm:text-[3.25rem]">
              <CountUp value={c.value} format={c.format} />
            </p>
            <p className="mt-4 text-[0.9375rem] text-text-dim">{c.label}</p>
          </Reveal>
        ))}
      </ul>
      <p className="mt-6 max-w-[72ch] text-[0.9375rem] text-text-dim">
        It also missed {cm.fn.toLocaleString()} phishing links and wrongly flagged {cm.fp.toLocaleString()} legitimate
        ones: both kinds of error are published, because both matter. Model {info.model_version}.{" "}
        <Link to="/model-performance" className="link">
          Read the full evaluation
        </Link>
      </p>
    </div>
  );
}

/* Section heading block: a pill label, the heading, an optional lead. */
function SectionHead({
  id,
  label,
  title,
  lead,
  center = false,
}: {
  id: string;
  label: string;
  title: string;
  lead?: string;
  center?: boolean;
}) {
  return (
    <Reveal className={center ? "mx-auto max-w-[760px] text-center" : "max-w-[640px]"}>
      <p className="pill-label">{label}</p>
      <h2 id={id} className="display-2 mt-5 text-text">
        {title}
      </h2>
      {lead && <p className={`mt-4 text-[1.0625rem] leading-[1.7] text-text-dim ${center ? "mx-auto max-w-[60ch]" : ""}`}>{lead}</p>}
    </Reveal>
  );
}

/* Rows of soft squares that fade in and out at their own pace over the green
   panel. Timings come from a fixed formula, so the pattern is the same on
   every render (no layout shift, no randomness in tests). */
function FlickerSquares({ count = 120 }: { count?: number }) {
  const cells = Array.from({ length: count }, (_, i) => {
    const h = (i * 7919) % 97; // cheap stable scatter
    return { delay: (h % 23) * 0.35, dur: 3 + (h % 5), on: h % 3 !== 0 };
  });
  return (
    <div
      aria-hidden
      className="absolute inset-0 flex flex-wrap content-start justify-center gap-7 overflow-hidden p-4"
    >
      {cells.map((c, i) => (
        <span
          key={i}
          className={c.on ? "flicker-cell" : "h-14 w-14"}
          style={{ ["--flicker-delay" as string]: `${c.delay}s`, ["--flicker-dur" as string]: `${c.dur}s` }}
        />
      ))}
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

  function focusCheck() {
    window.scrollTo({ top: 0, behavior: "smooth" });
    window.setTimeout(() => document.getElementById("scan-url-input")?.focus(), 350);
  }

  return (
    <Layout>
      {/* Hero: the instant check itself, open to everyone. It sits under the
          transparent header, so it is pulled up by the header's height. */}
      <section aria-labelledby="hero-title" className="hero-sky relative -mt-20 overflow-hidden pt-20">
        {/* The orbit sits faintly behind the check, never in its way */}
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 hidden aspect-square w-[900px] -translate-x-1/2 -translate-y-1/2 opacity-20 md:block">
          <OrbitVisual />
        </div>
        <div className="relative mx-auto max-w-[880px] px-4 pb-14 pt-8 text-center sm:px-6 sm:pt-10 short:pt-4 lg:pb-20">
          <p className="pill-label rise-in">
            <span aria-hidden>🎓</span>
            Student research project, Albukhary International University
          </p>
          <h1
            id="hero-title"
            className="mt-5 font-display text-[2.25rem] font-semibold leading-[1.08] tracking-[-0.035em] text-text sm:text-[3rem] lg:text-[3.75rem] short:mt-4 short:lg:text-[3.25rem]"
          >
            <BlurInText text="Check a link before you click it" step={22} />
          </h1>
          <p className="rise-in mx-auto mt-4 max-w-[58ch] text-[1.0625rem] leading-[1.65] text-text-dim [animation-delay:200ms] sm:text-lg">
            Paste it below. The model reads its structure, never opens it, and shows which signals shaped the verdict.
          </p>
          <div className="rise-in box mx-auto mt-7 border border-white/10 p-5 text-left shadow-[var(--shadow-pop)] [animation-delay:250ms] sm:p-7 short:mt-5">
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
          <ul className="rise-in mt-6 flex flex-wrap justify-center gap-3 text-[0.8125rem] text-text [animation-delay:450ms]">
            <li className="inline-flex items-center gap-1.5 rounded-full border-[0.5px] border-[#434343] bg-bg/70 px-3.5 py-1.5 backdrop-blur">
              <Eye size={14} className="text-accent" aria-hidden /> Read, never visited
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full border-[0.5px] border-[#434343] bg-bg/70 px-3.5 py-1.5 backdrop-blur">
              <span aria-hidden>🔎</span> 57 signals, each explained
            </li>
            <li className="inline-flex items-center gap-1.5 rounded-full border-[0.5px] border-[#434343] bg-bg/70 px-3.5 py-1.5 backdrop-blur">
              <span aria-hidden>🔒</span> No account needed
            </li>
          </ul>
        </div>
      </section>

      {/* The instant result, right under the box */}
      {(scanning || result || error) && (
        <section
          id="instant-result"
          aria-label="Result of your check"
          className="mx-auto max-w-[1040px] scroll-mt-24 px-4 pt-10 sm:px-6 lg:px-8"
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
                  <RollText>Create a free account</RollText>
                </Link>
                <Link to="/login" className="btn btn-secondary">
                  Sign in
                </Link>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Strip: where links come from (words, not invented client logos) */}
      <section aria-label="Where links reach you" className="py-12">
        <p className="text-center text-[0.9375rem] text-text-dim">Check a link from wherever it reached you</p>
        <div className="marquee-mask mt-6 overflow-hidden">
          <ul className="marquee" aria-hidden>
            {[...STRIP, ...STRIP].map((w, i) => (
              <li key={i} className="flex items-center gap-10 px-5 font-display text-[1.375rem] font-medium tracking-[-0.03em] text-white/35">
                {w}
                <span className="h-1.5 w-1.5 rounded-full bg-accent/60" />
              </li>
            ))}
          </ul>
          <p className="sr-only">{STRIP.join(", ")}</p>
        </div>
      </section>

      {/* Why ThreatLens: three commitments */}
      <section aria-labelledby="why-title" className="green-band">
        <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <SectionHead
          id="why-title"
          label="Why ThreatLens"
          title="A second opinion you can actually read"
          lead="Most link checkers return a colour. ThreatLens returns its reasons, so you can judge the verdict for yourself."
          center
        />
        <ul className="mt-14 grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {PROMISES.map((p, i) => (
            <Reveal as="li" key={p.title} delay={i * 120} className="group flex flex-col sm:last:col-span-2 sm:last:mx-auto sm:last:w-[calc(50%-0.75rem)] lg:last:col-span-1 lg:last:w-auto">
              <Link to={p.to} tabIndex={-1} aria-hidden className="block overflow-hidden rounded-[20px] border border-white/10">
                <img
                  src={p.image}
                  alt=""
                  width={1200}
                  height={675}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[16/10] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </Link>
              <span className="sr-only">{p.alt}</span>
              <h3 className="mt-7 text-[1.375rem] font-semibold leading-[1.3] text-text sm:text-[1.5rem]">{p.title}</h3>
              <p className="mt-3 flex-1 text-[0.9375rem] leading-[1.7] text-text-dim">{p.body}</p>
              <Link
                to={p.to}
                className="mt-5 inline-flex w-fit items-center gap-2 text-[0.9375rem] font-medium text-accent transition-colors hover:text-glow"
              >
                {p.more}
                <ArrowRight size={16} aria-hidden className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Reveal>
          ))}
        </ul>
        </div>
      </section>

      {/* Where suspicious links reach you: image card + divided list */}
      <section aria-labelledby="channels-title" className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
          <Reveal variant="scale" as="figure" className="box relative border border-white/10 p-3">
            <span aria-hidden className="blob -left-10 -top-10 h-48 w-48 bg-glow/40" />
            <span aria-hidden className="blob -bottom-12 -right-8 h-48 w-48 bg-accent/25" />
            <img
              src="/images/reading-phone.webp"
              alt="A woman reading a message on her phone"
              width={1000}
              height={899}
              loading="lazy"
              decoding="async"
              className="relative aspect-[10/9] w-full rounded-[18px] object-cover"
            />
            <span className="float-y absolute left-7 top-7 inline-flex items-center gap-1.5 rounded-full border-[0.5px] border-[#434343] bg-bg/80 px-3.5 py-1.5 text-[0.8125rem] text-text backdrop-blur">
              <span aria-hidden>🤔</span> Is this link really from them?
            </span>
            <figcaption className="relative px-2 pb-1 pt-3 text-[0.75rem] text-text-faint">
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
          </Reveal>
          <div>
            <SectionHead
              id="channels-title"
              label="Where it starts"
              title="Phishing arrives wherever people click"
              lead="Whatever the channel, you can copy the link and check it before you open it."
            />
            <Reveal as="ul" delay={150} className="rule-list mt-8">
              {CHANNELS.map((c) => (
                <li key={c.title} className="flex gap-5 py-5">
                  <span aria-hidden className="emoji-tile shrink-0">
                    {c.emoji}
                  </span>
                  <div>
                    <h3 className="text-[1.25rem] font-semibold text-text">{c.title}</h3>
                    <p className="mt-1 text-[0.9375rem] leading-[1.7] text-text-dim">{c.body}</p>
                  </div>
                </li>
              ))}
            </Reveal>
          </div>
        </div>
      </section>

      {/* An example link, annotated (the "case study") */}
      <section aria-labelledby="specimen-title" className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <SectionHead
          id="specimen-title"
          label="Anatomy of a lure"
          title="How a phishing link hides in plain sight"
          lead="The parts of an address that matter are rarely the parts people read. These are the kinds of signals the model weighs."
        />
        <Reveal className="mt-12" delay={100}>
          <Specimen />
        </Reveal>
      </section>

      {/* Live evaluation of the deployed model: real counters only */}
      <section aria-labelledby="eval-title" className="green-band">
        <div className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <SectionHead
          id="eval-title"
          label="Measured, not promised"
          title="The current model, by its own test results"
          lead="Every figure below is read live from the deployed model’s evaluation, run on domains it never saw in training."
        />
        <div className="mt-12">
          <Evaluation />
        </div>
        </div>
      </section>

      {/* What a verdict means */}
      <section aria-labelledby="scale-title" className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
          <SectionHead
            id="scale-title"
            label="Reading a result"
            title="Three verdicts, each with a plain meaning"
            lead="The model returns a score from 0 to 100. ThreatLens turns it into one of three verdicts, always shown with its label and icon, never colour alone."
          />
          <Reveal delay={120} className="panel p-6 sm:p-8">
            <VerdictScale />
          </Reveal>
        </div>
      </section>

      {/* The pipeline: a real sequence, so it is numbered */}
      <section aria-labelledby="steps-title" className="mx-auto max-w-[1240px] px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr] lg:gap-16">
          <div>
            <SectionHead id="steps-title" label="The method" title="What happens when you check a link" />
            <ol className="rule-list mt-8">
              {STEPS.map((s, i) => (
                <Reveal as="li" key={s.title} delay={i * 100} className="flex gap-6 py-6">
                  <span className="font-display text-[1.75rem] font-semibold leading-none tracking-[-0.04em] text-accent" aria-hidden>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-[1.25rem] font-semibold text-text">{s.title}</h3>
                    <p className="mt-1.5 text-[0.9375rem] leading-[1.7] text-text-dim">{s.body}</p>
                  </div>
                </Reveal>
              ))}
            </ol>
            <p className="mt-6">
              <Link to="/how-it-works" className="link">
                Read the full method
              </Link>
            </p>
          </div>
          <Reveal variant="scale" className="relative mx-auto hidden aspect-square w-full max-w-[420px] lg:block">
            <span aria-hidden className="blob inset-[20%] bg-glow/30" />
            <OrbitVisual />
          </Reveal>
        </div>
      </section>

      {/* Call to action */}
      <section aria-labelledby="cta-title" className="mx-auto max-w-[1240px] px-4 pb-20 pt-8 sm:px-6 lg:px-8 lg:pb-28">
        <Reveal className="box green-wash px-6 pb-24 pt-16 text-center sm:px-12 lg:pb-32 lg:pt-24">
          <FlickerSquares />
          <div className="relative">
            <p className="pill-label border-white/20 bg-white/10 backdrop-blur">Free, no account needed</p>
            <h2 id="cta-title" className="display-2 mx-auto mt-6 max-w-[18ch] text-white">
              <RevealWords text="Got a link you are not sure about?" />
            </h2>
            <p className="mx-auto mt-5 max-w-[52ch] text-[1.0625rem] leading-[1.7] text-white/90">
              Check it now, before you open it. Create an account if you want to keep a private history of your checks.
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <button type="button" onClick={focusCheck} className="btn btn-primary btn-lg shadow-[0_12px_40px_-12px_rgb(0_0_0/0.6)]">
                <RollText>Check a link</RollText>
              </button>
              {!authed && (
                <Link to="/signup" className="btn btn-lg border-white/30 bg-bg/40 text-white backdrop-blur hover:border-white hover:bg-bg/60">
                  Create a free account
                </Link>
              )}
            </div>
          </div>
        </Reveal>
      </section>
    </Layout>
  );
}
