import { Fragment, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CircleHelp, EyeOff, FileSearch, Scale } from "lucide-react";
import { Layout } from "../components/Layout";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER } from "../components/StatusBadge";
import { api } from "../services/api";
import type { ModelInfo } from "../types/api";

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
  { title: "You paste a link", body: "Into your private workspace. Nothing is sent to the destination." },
  { title: "It is read, not visited", body: "The address is put in a canonical form and measured: 57 lexical features." },
  { title: "A trained model scores it", body: "Gradient-boosted trees estimate how closely it matches known phishing." },
  { title: "You see the evidence", body: "Each signal’s exact contribution to the score, in plain language." },
];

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
  return (
    <Layout>
      {/* Hero: the headline, then the annotated specimen across the full width */}
      <section aria-labelledby="hero-title" className="mx-auto max-w-[1200px] px-4 pb-14 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20">
        <h1
          id="hero-title"
          className="max-w-[18ch] text-[2.375rem] font-bold leading-[1.08] tracking-[-0.02em] text-text sm:text-[3rem] lg:text-[3.5rem]"
        >
          Look closely at a link before you trust it.
        </h1>
        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <p className="max-w-[60ch] text-lg text-text-dim sm:text-[1.1875rem]">
            ThreatLens reads a URL’s structure with a machine-learning model and shows you exactly which signals shaped
            its verdict. The link itself is never opened.
          </p>
          <div className="flex shrink-0 flex-wrap gap-3">
            <Link to="/app/scanner" className="btn btn-primary">
              Check a link
            </Link>
            <Link to="/how-it-works" className="btn btn-secondary">
              How it works
            </Link>
          </div>
        </div>
        <div className="mt-12">
          <Specimen />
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
              <li key={s.title} className="border-t-2 border-text pt-4">
                <p className="text-[0.9375rem] font-bold text-accent">Step {i + 1}</p>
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
            <EyeOff size={24} className="mt-1 shrink-0 text-accent" aria-hidden />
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
            <FileSearch size={24} className="mt-1 shrink-0 text-accent" aria-hidden />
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

      <section aria-label="Get started" className="border-t border-border bg-text">
        <div className="mx-auto flex max-w-[1200px] flex-col gap-5 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between lg:px-8">
          <p className="max-w-[40ch] text-[1.375rem] font-bold leading-snug text-white">
            Got a link you are unsure about? Check it in your private workspace.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/signup" className="btn bg-white text-text hover:bg-accent-soft">
              Create a free account
            </Link>
            <Link to="/login" className="btn border-white/40 text-white hover:bg-white/10">
              Sign in
            </Link>
          </div>
        </div>
      </section>
    </Layout>
  );
}
