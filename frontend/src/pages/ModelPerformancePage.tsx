import { useEffect, useState } from "react";
import { Layout } from "../components/Layout";
import { ErrorPanel } from "../components/ErrorPanel";
import { PageHeader, Spinner } from "../components/ui";
import { api, ApiRequestError } from "../services/api";
import { formatDate } from "../lib/format";
import type { FullMetrics, ModelInfo } from "../types/api";

/* Every figure on this page is read from the deployed model's own evaluation
   file (/api/model-info/metrics). Sections whose data is absent are omitted,
   never filled in. */

const pct = (v: number | null | undefined, d = 1) => (v == null ? "—" : `${(v * 100).toFixed(d)}%`);
const num = (v: number | null | undefined, d = 3) => (v == null ? "—" : v.toFixed(d));

function Section({ id, title, intro, children }: { id: string; title: string; intro?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="panel p-5 sm:p-6">
      <h2 id={id} className="text-lg font-bold text-text">{title}</h2>
      {intro && <p className="measure mt-1 text-[0.9375rem] text-text-dim">{intro}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: (React.ReactNode[] & { key?: string })[] }) {
  // Focusable and labelled so keyboard users can scroll it on narrow screens (WCAG 2.1.1).
  return (
    <div className="slim-scroll overflow-x-auto" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full min-w-[480px] text-left text-[0.9375rem]">
        <caption className="sr-only">{caption}</caption>
        <thead className="border-b border-border text-[0.875rem] text-text-faint">
          <tr>
            {head.map((h, i) => (
              <th key={h} scope="col" className={`py-2 pr-4 font-semibold ${i > 0 ? "text-right" : ""}`}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {rows.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="py-2.5 pr-4 text-left font-normal text-text">{c}</th>
                ) : (
                  <td key={i} className="py-2.5 pr-4 text-right tabular-nums text-text">{c}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ConfusionMatrix({ cm }: { cm: { tn: number; fp: number; fn: number; tp: number } }) {
  const cell = (n: number, title: string, note: string, tone: "ok" | "warn" | "danger") => (
    <div
      className={`rounded-[var(--radius-control)] border p-4 ${
        tone === "ok" ? "border-border bg-surface-2" : tone === "warn" ? "border-warn-line bg-warn-soft" : "border-danger-line bg-danger-soft"
      }`}
    >
      <p className="text-[1.75rem] font-bold leading-none tabular-nums text-text">{n.toLocaleString()}</p>
      <p className="mt-2 font-semibold text-text">{title}</p>
      <p className="text-[0.875rem] text-text-dim">{note}</p>
    </div>
  );
  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-2">
        {cell(cm.tp, "Phishing, caught", "Correctly flagged", "ok")}
        {cell(cm.fn, "Phishing, missed", "Scored as benign: the costly error", "danger")}
        {cell(cm.fp, "Legitimate, flagged", "False alarms", "warn")}
        {cell(cm.tn, "Legitimate, passed", "Correctly not flagged", "ok")}
      </div>
    </div>
  );
}

export function ModelPerformancePage() {
  const [metrics, setMetrics] = useState<FullMetrics | null>(null);
  const [info, setInfo] = useState<ModelInfo | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);

  useEffect(() => {
    Promise.all([api.modelMetrics(), api.modelInfo()])
      .then(([m, i]) => {
        setMetrics(m);
        setInfo(i);
      })
      .catch((err) => setError(err instanceof ApiRequestError ? err : new ApiRequestError("The evaluation could not be loaded.", "unknown", 0)));
  }, []);

  return (
    <Layout>
      <div className="mx-auto max-w-[1040px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          title="How well the model performs"
          description="Results from the deployed model’s own test run. Every figure here is read from its evaluation file; none is written by hand."
        />
        <div className="mt-8 space-y-6" aria-live="polite">
          {error?.code === "model_unavailable" ? (
            <div className="panel p-6">
              <h2 className="text-lg font-bold text-text">No evaluated model is deployed</h2>
              <p className="measure mt-2 text-[0.9375rem] text-text-dim">
                This page only shows figures produced by a deployed model’s own test run, so it stays empty until one is
                loaded. Models are trained and exported by the separate Phishing-url-detection-ML research project.
              </p>
            </div>
          ) : (
            error && <ErrorPanel error={error} title="The evaluation could not be loaded" />
          )}
          {!error && !metrics && <Spinner label="Loading the evaluation…" />}
          {metrics && <Report m={metrics} info={info} />}
        </div>
      </div>
    </Layout>
  );
}

function Report({ m, info }: { m: FullMetrics; info: ModelInfo | null }) {
  const t = m.test_metrics;
  if (!("recall" in t)) return null;
  const cm = t.confusion_matrix;
  const tested = cm.tn + cm.fp + cm.fn + cm.tp;
  const ci = m.test_metrics_ci95 ?? {};
  const ciText = (k: string) => (ci[k] ? `${pct(ci[k][0])} – ${pct(ci[k][1])}` : "—");
  const ciNum = (k: string) => (ci[k] ? `${num(ci[k][0])} – ${num(ci[k][1])}` : "—");
  const split = m.split_sizes;
  const leakage = (m.random_split_comparison ?? []).filter((r) => r.model === m.selected_model);
  const robustness = m.robustness_meaning_preserving_edits ?? [];
  const probes = Object.entries(m.out_of_source_checks ?? {}) as [string, { description?: string; n?: number; flagged_as_phishing?: number; recall_proxy?: number; false_positive_rate?: number }][];

  return (
    <>
      {/* Headline, in words */}
      <section aria-label="Summary" className="panel p-5 sm:p-6">
        <p className="measure text-[1.25rem] leading-snug text-text sm:text-[1.375rem]">
          On <strong>{tested.toLocaleString()} links from domains it never saw in training</strong>, model {m.model_version}{" "}
          caught <strong>{pct(t.recall, 0)}</strong> of the phishing links, and <strong>{pct(t.precision, 0)}</strong> of the links
          it flagged were phishing.
        </p>
        <p className="mt-3 text-[0.9375rem] text-text-dim">
          {m.selected_model.replaceAll("_", " ")}, trained {formatDate(m.trained_at)}.{" "}
          {info?.selection_reason ?? ""}
        </p>
      </section>

      <Section id="results" title="Test results" intro="Measured once, after the model was chosen. The range is a 95% confidence interval from resampling whole domains.">
        <Table
          caption="Held-out test results with 95% confidence intervals"
          head={["Measure", "Result", "95% range"]}
          rows={[
            ["Phishing links caught (recall)", pct(t.recall), ciText("recall")],
            ["Flags that were phishing (precision)", pct(t.precision), ciText("precision")],
            ...(t.specificity != null ? [["Legitimate links passed (specificity)", pct(t.specificity), ciText("specificity")]] : []),
            ["Overall accuracy", pct(t.accuracy), ciText("accuracy")],
            ["F1 score", num(t.f1), ciNum("f1")],
            ["PR-AUC (ranking quality, phishing class)", num(t.pr_auc), ciNum("pr_auc")],
            ["ROC-AUC", num(t.roc_auc), ciNum("roc_auc")],
          ]}
        />
        <h3 className="mt-8 font-bold text-text">Where the {tested.toLocaleString()} test links ended up</h3>
        <div className="mt-3">
          <ConfusionMatrix cm={cm} />
        </div>
      </Section>

      <Section
        id="method"
        title="How it was tested"
        intro="Links from the same website were never split between training and testing, so the model is scored on domains it has not memorised."
      >
        <dl className="grid gap-x-8 gap-y-4 text-[0.9375rem] sm:grid-cols-2">
          <div><dt className="text-text-faint">Data</dt><dd className="font-semibold text-text">{m.dataset.source}</dd></div>
          <div>
            <dt className="text-text-faint">Records</dt>
            <dd className="font-semibold text-text">
              {m.dataset.prepared_records.toLocaleString()} ({m.dataset.class_distribution.phishing.toLocaleString()} phishing,{" "}
              {m.dataset.class_distribution.legitimate.toLocaleString()} legitimate)
            </dd>
          </div>
          <div>
            <dt className="text-text-faint">Development set</dt>
            <dd className="font-semibold text-text">
              {split.train.toLocaleString()} links{split.cv_folds ? `, ${split.cv_folds}-fold cross-validation grouped by domain` : ""}
            </dd>
          </div>
          <div><dt className="text-text-faint">Test set</dt><dd className="font-semibold text-text">{split.test.toLocaleString()} links from unseen domains</dd></div>
        </dl>
        <h3 className="mt-8 font-bold text-text">Candidates compared</h3>
        <p className="mt-1 text-[0.9375rem] text-text-dim">Cross-validated on the development set; the highest PR-AUC with exact explanations was deployed.</p>
        <div className="mt-3">
          <Table
            caption="Candidate models compared during selection"
            head={["Model", "PR-AUC", "F1", "Accuracy"]}
            rows={Object.entries(m.validation_comparison)
              .sort((a, b) => (b[1].pr_auc ?? 0) - (a[1].pr_auc ?? 0))
              .map(([name, v]) => [
                <span key={name} className={name === m.selected_model ? "font-bold" : ""}>
                  {name.replaceAll("_", " ")}
                  {name === m.selected_model && <span className="ml-2 text-[0.8125rem] font-bold text-accent">Deployed</span>}
                </span>,
                num(v.pr_auc),
                num(v.f1),
                pct(v.accuracy),
              ])}
          />
        </div>
      </Section>

      {(leakage.length > 0 || robustness.length > 0 || m.calibration || probes.length > 0) && (
        <Section id="checks" title="Stricter checks" intro="Tests designed to catch results that look better than they are.">
          <div className="space-y-8">
            {leakage.length > 0 && (
              <div>
                <h3 className="font-bold text-text">Random splits would have flattered the model</h3>
                <p className="mt-1 text-[0.9375rem] text-text-dim">
                  When links from the same site land in both training and testing, the model partly recognises sites
                  instead of patterns. The same model, scored three ways:
                </p>
                <div className="mt-3">
                  <Table
                    caption="Effect of the evaluation protocol on PR-AUC"
                    head={["Protocol", "PR-AUC", "Inflation"]}
                    rows={leakage.map((r) => [r.protocol, num(r.pr_auc), r.pr_auc_inflation_vs_grouped === 0 ? "reference" : `+${num(r.pr_auc_inflation_vs_grouped)}`])}
                  />
                </div>
              </div>
            )}
            {robustness.length > 0 && (
              <div>
                <h3 className="font-bold text-text">Edits that do not change the destination</h3>
                <p className="mt-1 text-[0.9375rem] text-text-dim">
                  Adding or removing “www.” never changes where a link goes, so it must not change the verdict. Share of
                  decisions that flipped:
                </p>
                <div className="mt-3">
                  <Table
                    caption="Decisions flipped by meaning-preserving edits"
                    head={["Feature design", "PR-AUC", "Flipped by www."]}
                    rows={robustness.map((r) => [
                      String(r["feature set"]),
                      num(Number(r["cv_pr_auc"])),
                      pct(Number(r["flip rate: toggle www."])),
                    ])}
                  />
                </div>
              </div>
            )}
            {probes.length > 0 && (
              <div>
                <h3 className="font-bold text-text">Links from other sources</h3>
                <ul className="mt-3 space-y-3">
                  {probes.map(([key, p]) => (
                    <li key={key} className="rounded-[var(--radius-control)] bg-surface-2 p-4">
                      <p className="font-semibold text-text">
                        {p.recall_proxy != null && `${pct(p.recall_proxy)} flagged as phishing`}
                        {p.false_positive_rate != null && `${pct(p.false_positive_rate)} wrongly flagged`}
                        <span className="font-normal text-text-faint"> ({p.flagged_as_phishing} of {p.n})</span>
                      </p>
                      {p.description && <p className="mt-1 text-[0.875rem] text-text-dim">{p.description}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {m.calibration && (
              <div>
                <h3 className="font-bold text-text">Are the probabilities honest?</h3>
                <p className="mt-1 text-[0.9375rem] text-text-dim">
                  Expected calibration error {num(m.calibration.ece)} and Brier score {num(m.calibration.brier)}, both on the
                  test set. A low calibration error means the model’s scores stay close to how often links with those
                  scores really were phishing. Lower is better for both.
                </p>
              </div>
            )}
          </div>
        </Section>
      )}

      {m.evaluation_notes?.length > 0 && (
        <Section id="limits" title="Read these results with care">
          <ul className="list-disc space-y-2 pl-5 text-[0.9375rem] text-text-dim">
            {m.evaluation_notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
