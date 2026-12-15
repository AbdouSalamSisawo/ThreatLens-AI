import { useEffect, useRef, useState } from "react";
import { BadgeCheck, Check, ChevronDown, CircleHelp, Copy, Info, Layers, ListChecks, Ruler, ScanSearch, TrendingDown, TrendingUp, Waypoints } from "lucide-react";
import type { ModelContribution, ScanResult } from "../types/api";
import { CLASSIFICATION_META, SeverityDot, StatusBadge } from "./StatusBadge";

/* Result of one check, in reading order: the verdict and what it means, the
   score on its real scale, the signals that pushed each way, what was
   measured, what to do next. Technical depth is available but folded away. */

function CopyButton({ text, label, copiedLabel }: { text: string; label: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="btn btn-secondary btn-sm"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 1800);
        } catch {
          setCopied(false);
        }
      }}
    >
      {copied ? <Check size={16} className="text-ok" aria-hidden /> : <Copy size={16} aria-hidden />}
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}

function probabilityText(p: number) {
  if (p >= 0.995) return "above 99%";
  if (p < 0.005) return "below 1%";
  return `${(p * 100).toFixed(1)}%`;
}

/** The score on the same 0-100 scale the bands are defined on. */
function ScoreScale({
  score,
  classification,
  label = "risk score out of 100",
}: {
  score: number;
  classification: ScanResult["classification"];
  label?: string;
}) {
  const meta = CLASSIFICATION_META[classification];
  const left = Math.min(100, Math.max(0, score));
  return (
    <div>
      <p className="flex items-baseline gap-2">
        <span className={`text-[2.5rem] font-bold leading-none ${meta.text}`}>{score}</span>
        <span className="text-[0.9375rem] text-text-faint">{label}</span>
      </p>
      <div className="relative mt-4" role="img" aria-label={`${label === "risk score out of 100" ? "Risk score" : "Model risk score"} ${score} of 100, in the ${meta.label} band (${meta.range}).`}>
        <div className="flex h-2 overflow-hidden rounded-full">
          <div className="bg-ok/25" style={{ width: "50%" }} />
          <div className="bg-warn/25" style={{ width: "30%" }} />
          <div className="bg-danger/25" style={{ width: "20%" }} />
        </div>
        <span
          className="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-bg shadow-[0_0_0_1px_rgb(234_240_246/0.35)]"
          style={{ left: `${left}%`, backgroundColor: meta.fill }}
          aria-hidden
        />
        <div className="relative mt-2 h-4 text-[0.75rem] text-text-faint" aria-hidden>
          <span className="absolute left-0">0</span>
          <span className="absolute left-1/2 -translate-x-1/2">50</span>
          <span className="absolute left-[80%] -translate-x-1/2">80</span>
          <span className="absolute right-0">100</span>
        </div>
      </div>
    </div>
  );
}

function Contributions({
  title,
  items,
  tone,
  scale,
  units,
}: {
  title: string;
  items: ModelContribution[];
  tone: "phish" | "benign";
  scale: number;
  units: string;
}) {
  const Icon = tone === "phish" ? TrendingUp : TrendingDown;
  const bar = tone === "phish" ? "bg-danger" : "bg-ok";
  return (
    <div>
      <h3 className={`flex items-center gap-2 font-bold ${tone === "phish" ? "text-danger" : "text-ok"}`}>
        <Icon size={18} aria-hidden />
        {title}
      </h3>
      {items.length === 0 ? (
        <p className="mt-3 text-[0.9375rem] text-text-faint">No measured signal pushed the score this way.</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {items.map((c) => (
            <li key={c.feature}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-[0.9375rem] font-semibold text-text">{c.feature_label}</span>
                <span className="shrink-0 text-[0.8125rem] tabular-nums text-text-faint">
                  {c.contribution > 0 ? "+" : "−"}
                  {Math.abs(c.contribution).toFixed(2)} {units}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-neutral-soft">
                <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.max(4, (Math.abs(c.contribution) / scale) * 100)}%` }} />
              </div>
              {c.feature_value !== null && c.feature_value !== undefined && (
                <p className="mt-1 text-[0.8125rem] text-text-faint">Measured value: {String(c.feature_value)}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Disclosure({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = `disclosure-${title.replace(/\W+/g, "-").toLowerCase()}`;
  return (
    <div className="border-t border-border">
      <h3>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={id}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-5 text-left font-bold text-text hover:bg-surface-2 sm:px-6"
        >
          {title}
          <ChevronDown size={18} aria-hidden className={`shrink-0 text-text-faint transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h3>
      {open && (
        <div id={id} className="px-5 pb-6 sm:px-6">
          {children}
        </div>
      )}
    </div>
  );
}

/** Reputation context worth showing next to the verdict (not "no listing"). */
function SiteContext({ ti }: { ti: ScanResult["threat_intelligence"] }) {
  const shown = {
    established_domain: { icon: BadgeCheck, title: "Established site" },
    shared_hosting: { icon: Layers, title: "Shared hosting" },
    external_redirect: { icon: Waypoints, title: "Points to another site" },
  } as const;
  const entry = shown[ti.status as keyof typeof shown];
  if (!entry) return null;
  const Icon = entry.icon;
  return (
    <div className="mt-4 flex gap-3 rounded-lg border border-border bg-surface-2 p-3.5">
      <Icon size={20} className="mt-0.5 shrink-0 text-text-dim" aria-hidden />
      <p className="text-[0.9375rem] text-text">
        <span className="font-bold">{entry.title}.</span> {ti.message}
      </p>
    </div>
  );
}

export function ScanResultView({ result, onRescan }: { result: ScanResult; onRescan: () => void }) {
  const meta = CLASSIFICATION_META[result.classification];
  const adjustment = result.verdict_adjustment ?? null;
  const modelBand = adjustment?.model_classification ?? result.classification;
  const modelMeta = CLASSIFICATION_META[modelBand];
  const evidence = result.explanation.model_evidence;
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Move focus to the verdict so keyboard and screen-reader users land on it.
  useEffect(() => {
    headingRef.current?.focus();
  }, [result.scan_id]);

  const toPhish = evidence.top_contributions.filter((c) => c.direction === "toward_phishing");
  const toBenign = evidence.top_contributions.filter((c) => c.direction === "toward_benign");
  const scale = Math.max(...evidence.top_contributions.map((c) => Math.abs(c.contribution)), 1e-9);
  const units = evidence.method === "tree_path" ? "pts" : "log-odds";
  const summaryForClipboard = adjustment
    ? `ThreatLens AI: ${meta.label} for ${result.url} (the model alone rated it ${modelMeta.label}, risk score ${result.risk_score}/100; lowered because ${result.threat_intelligence.matched_domain ?? "the domain"} is an established site) — model ${result.model_version}, ${new Date(result.scan_timestamp).toLocaleString()}`
    : `ThreatLens AI: ${meta.label} (risk score ${result.risk_score}/100) for ${result.url} — model ${result.model_version}, ${new Date(result.scan_timestamp).toLocaleString()}`;

  return (
    <section aria-labelledby="result-heading" className="rise-in space-y-6">
      {/* Verdict */}
      <div className={`panel overflow-hidden border-t-4 ${meta.border}`} style={{ borderTopColor: meta.fill }}>
        <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[1fr_300px] lg:gap-10">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge classification={result.classification} />
              {result.is_uncertain && !adjustment && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-line bg-neutral-soft px-3 py-1 text-sm font-bold text-neutral">
                  <CircleHelp size={16} aria-hidden />
                  Uncertain
                </span>
              )}
            </div>
            <h2 ref={headingRef} id="result-heading" tabIndex={-1} className="mt-3 text-[1.5rem] font-bold leading-tight text-text outline-none sm:text-[1.75rem]">
              {adjustment ? "The real domain is an established site" : meta.headline}
            </h2>
            <p className="url-text mt-3 text-[0.9375rem] text-text-dim">{result.url}</p>
            {adjustment ? (
              <>
                <p className="measure mt-4 text-[0.9375rem] text-text">{adjustment.reason}</p>
                <p className="measure mt-3 text-[0.9375rem] text-text-dim">
                  <span className="font-semibold text-text">What the model alone concluded:</span>{" "}
                  {result.explanation.summary}
                </p>
              </>
            ) : (
              <>
                <p className="measure mt-4 text-[0.9375rem] text-text">{result.explanation.summary}</p>
                <SiteContext ti={result.threat_intelligence} />
              </>
            )}
            {(result.notices ?? []).map((n) => (
              <div key={n.code} className="measure mt-5 flex gap-3 rounded-lg border border-neutral-line bg-neutral-soft p-4">
                <Info size={18} className="mt-0.5 shrink-0 text-neutral" aria-hidden />
                <div>
                  <h3 className="text-[0.9375rem] font-bold text-text">{n.title}</h3>
                  <p className="mt-1 text-[0.875rem] text-text-dim">{n.message}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="lg:border-l lg:border-border lg:pl-10">
            <ScoreScale
              score={result.risk_score}
              classification={modelBand}
              label={adjustment ? "the model’s risk score out of 100" : undefined}
            />
            <p className="mt-3 text-[0.875rem] text-text-faint">
              {adjustment
                ? `The model alone put this in the ${modelMeta.label} band. Its estimated phishing probability is ${probabilityText(result.model_probability)}.`
                : `Estimated phishing probability ${probabilityText(result.model_probability)}. An estimate from the model, not a measured risk.`}
            </p>
          </div>
        </div>
        <p className="border-t border-border bg-surface-2 px-5 py-3 text-[0.8125rem] text-text-faint sm:px-6">
          Checked {new Date(result.scan_timestamp).toLocaleString()} in {Math.round(result.scan_duration_ms)} ms with model{" "}
          {result.model_version}. {result.history_saved ? "Saved to your history." : "Not saved to history."}
          {result.scheme_was_inferred ? " No scheme was given, so the address was read as a bare domain." : ""}
        </p>
      </div>

      {/* Why: the evidence, split by direction */}
      <div className="panel p-5 sm:p-6">
        <h2 className="text-lg font-bold text-text">Why the model scored it this way</h2>
        <p className="measure mt-1 text-[0.9375rem] text-text-dim">
          The strongest signals in this link and how much each moved the score. Together with the model’s starting
          point they add up to the result exactly.
        </p>
        {evidence.top_contributions.length > 0 ? (
          <div className="mt-6 grid gap-8 md:grid-cols-2">
            <Contributions title="Pushed towards phishing" items={toPhish} tone="phish" scale={scale} units={units} />
            <Contributions title="Pushed towards benign" items={toBenign} tone="benign" scale={scale} units={units} />
          </div>
        ) : (
          <p className="mt-4 text-[0.9375rem] text-text-dim">
            This model type does not expose per-link contributions, so only the measured characteristics below are shown.
            Nothing is simulated.
          </p>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Observed characteristics */}
        <div className="panel p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-text">
            <Ruler size={18} className="text-accent" aria-hidden />
            What we measured in the link
          </h2>
          {result.explanation.observed_characteristics.length === 0 ? (
            <p className="mt-3 text-[0.9375rem] text-text-dim">No notable characteristics were found in this address.</p>
          ) : (
            <ul className="mt-4 space-y-3.5">
              {result.explanation.observed_characteristics.map((o) => (
                <li key={o.label} className="flex gap-3">
                  <SeverityDot severity={o.severity} />
                  <div>
                    <p className="text-[0.9375rem] font-semibold text-text">{o.label}</p>
                    <p className="mt-0.5 text-[0.875rem] text-text-dim">{o.detail}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Next steps */}
        <div className="panel p-5 sm:p-6">
          <h2 className="flex items-center gap-2 text-lg font-bold text-text">
            <ListChecks size={18} className="text-accent" aria-hidden />
            What to do next
          </h2>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[0.9375rem] text-text marker:font-bold marker:text-text-faint">
            {result.explanation.recommended_actions.map((a, i) => (
              <li key={i} className="pl-1">
                {a}
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Depth, folded away */}
      <div className="panel overflow-hidden">
        <Disclosure title="Limits of this result">
          <ul className="list-disc space-y-2 pl-5 text-[0.9375rem] text-text-dim">
            {result.explanation.cannot_determine.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
            <li>
              Site reputation: {result.threat_intelligence.message}
            </li>
          </ul>
        </Disclosure>
        <Disclosure title={`All ${result.observed_features.length} measured features`}>
          <div className="slim-scroll max-h-96 overflow-auto" tabIndex={0} role="region" aria-label="All measured features">
            <table className="w-full min-w-[520px] text-left text-[0.875rem]">
              <caption className="sr-only">All lexical features measured in the submitted link</caption>
              <thead className="sticky top-0 bg-surface">
                <tr className="border-b border-border text-text-faint">
                  <th scope="col" className="py-2 pr-4 font-semibold">Feature</th>
                  <th scope="col" className="py-2 pr-4 text-right font-semibold">Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.observed_features.map((f) => (
                  <tr key={f.name}>
                    <td className="py-2 pr-4 text-text-dim">{f.description}</td>
                    <td className="py-2 pr-4 text-right tabular-nums font-semibold text-text">{f.value}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Disclosure>
        <Disclosure title="Model and method">
          <dl className="grid gap-x-8 gap-y-3 text-[0.9375rem] sm:grid-cols-2">
            <div><dt className="text-text-faint">Model</dt><dd className="font-semibold text-text">{result.model_id} {result.model_version}</dd></div>
            <div><dt className="text-text-faint">Algorithm</dt><dd className="font-semibold text-text">{result.selected_model.replaceAll("_", " ")}</dd></div>
            <div><dt className="text-text-faint">Feature schema</dt><dd className="font-semibold text-text">{result.feature_schema_version}</dd></div>
            <div><dt className="text-text-faint">Contributions add up exactly</dt><dd className="font-semibold text-text">{evidence.probability_check ? (evidence.probability_check.exact ? "Yes" : "No") : "Not available"}</dd></div>
            <div className="sm:col-span-2"><dt className="text-text-faint">Method</dt><dd className="text-text-dim">{evidence.method_description}</dd></div>
            <div className="sm:col-span-2"><dt className="text-text-faint">Reading contributions</dt><dd className="text-text-dim">{evidence.disclaimer}</dd></div>
          </dl>
        </Disclosure>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onRescan} className="btn btn-primary">
          <ScanSearch size={18} aria-hidden />
          Check another link
        </button>
        <CopyButton text={summaryForClipboard} label="Copy result summary" copiedLabel="Summary copied" />
        <CopyButton text={result.url} label="Copy link as text" copiedLabel="Link copied" />
      </div>
    </section>
  );
}
