import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, RefreshCw, ScanSearch } from "lucide-react";
import { Layout } from "../components/Layout";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER, StatusBadge } from "../components/StatusBadge";
import { ErrorPanel } from "../components/ErrorPanel";
import { Button, ButtonLink, EmptyState, PageHeader, SectionTitle, Spinner } from "../components/ui";
import { displayNameFallback } from "../components/AppLayout";
import { useAuth } from "../auth/AuthProvider";
import { api, ApiRequestError } from "../services/api";
import { formatDate, formatPercent, formatRelative } from "../lib/format";
import type { DashboardData } from "../types/api";

export function DashboardPage() {
  const { user, profile } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.dashboard());
    } catch (err) {
      setError(err instanceof ApiRequestError ? err : new ApiRequestError("The overview could not be loaded.", "unknown", 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const name = displayNameFallback(profile?.display_name ?? user?.user_metadata?.display_name, user?.email);

  return (
    <Layout>
      <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          title={`Welcome back, ${name}`}
          description="A summary of the links you have checked and the model that scored them."
          actions={
            <Button variant="ghost" size="sm" icon={RefreshCw} onClick={() => void load()} loading={loading && !!data}>
              Refresh
            </Button>
          }
        />

        <div className="mt-8" aria-live="polite">
          {error && <ErrorPanel error={error} title="The overview could not be loaded" />}
          {loading && !data && !error && <Spinner label="Loading your overview…" />}
          {data && <Overview data={data} />}
        </div>
      </div>
    </Layout>
  );
}

function Overview({ data }: { data: DashboardData }) {
  if (data.total_scans === 0) {
    return (
      <div className="panel">
        <EmptyState
          icon={ScanSearch}
          title="You have not checked any links yet"
          action={<ButtonLink to="/app/scanner" variant="primary" icon={ScanSearch}>Check your first link</ButtonLink>}
        >
          {data.history_mode === "disabled"
            ? "History is turned off on this server, so checks are not stored and this overview stays empty."
            : "Your results will appear here. This page only ever shows your own real checks."}
        </EmptyState>
      </div>
    );
  }

  const total = data.total_scans;
  return (
    <div className="space-y-6">
      {/* Verdict mix: one proportional bar, labelled counts below */}
      <section aria-labelledby="mix-title" className="panel p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="mix-title" className="text-lg font-bold text-text">
            {total.toLocaleString()} {total === 1 ? "link" : "links"} checked
          </h2>
          {data.latest_scan_at && (
            <p className="text-[0.875rem] text-text-faint">Last check {formatRelative(data.latest_scan_at)}</p>
          )}
        </div>
        <div className="mt-5 flex h-3 gap-0.5 overflow-hidden rounded-full bg-neutral-soft" aria-hidden>
          {CLASSIFICATION_ORDER.map((c) => {
            const n = data.by_classification[c] ?? 0;
            return n > 0 ? <div key={c} className={CLASSIFICATION_META[c].dot} style={{ width: `${(n / total) * 100}%` }} /> : null;
          })}
        </div>
        <dl className="mt-5 grid gap-4 sm:grid-cols-3">
          {CLASSIFICATION_ORDER.map((c) => {
            const m = CLASSIFICATION_META[c];
            const n = data.by_classification[c] ?? 0;
            return (
              <div key={c} className="flex items-start gap-3">
                <m.icon size={20} className={`mt-1 shrink-0 ${m.text}`} aria-hidden />
                <div>
                  <dt className="text-[0.9375rem] font-semibold text-text">{m.label}</dt>
                  <dd className="text-[1.5rem] font-bold leading-tight text-text">
                    {n.toLocaleString()}
                    <span className="ml-2 text-[0.875rem] font-normal text-text-faint">
                      {Math.round((n / total) * 100)}%
                    </span>
                  </dd>
                </div>
              </div>
            );
          })}
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        {/* Recent checks */}
        <section aria-labelledby="recent-title" className="panel overflow-hidden">
          <div className="p-5 sm:p-6">
            <SectionTitle aside={<Link to="/app/history" className="link text-[0.9375rem]">View all history</Link>}>
              <span id="recent-title">Recent checks</span>
            </SectionTitle>
          </div>
          <ul className="divide-y divide-border border-t border-border">
            {data.recent_scans.slice(0, 6).map((s) => (
              <li key={s.id}>
                <Link
                  to={`/app/history/${s.id}`}
                  className="flex items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface-2 sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="url-text truncate text-[0.9375rem] text-text [word-break:normal]">{s.url}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <StatusBadge classification={s.classification} size="sm" />
                      <span className="text-[0.8125rem] text-text-faint">
                        Score {s.risk_score}, {formatRelative(s.created_at)}
                      </span>
                    </p>
                  </div>
                  <ChevronRight size={18} className="shrink-0 text-text-faint" aria-hidden />
                  <span className="sr-only">Open this check</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* Model in use */}
        <section aria-labelledby="model-title" className="panel p-5 sm:p-6">
          <h2 id="model-title" className="text-lg font-bold text-text">Model in use</h2>
          {data.model.available && data.model.test_metrics && "recall" in data.model.test_metrics ? (
            <>
              <p className="mt-1 text-[0.9375rem] text-text-dim">
                Version {data.model.model_version}, {data.model.selected_model?.replaceAll("_", " ")}
                {data.model.trained_at ? `, trained ${formatDate(data.model.trained_at)}` : ""}.
              </p>
              <dl className="mt-5 space-y-4">
                <MetricRow label="Phishing links caught" hint="recall" value={formatPercent(data.model.test_metrics.recall)} />
                <MetricRow label="Flags that were phishing" hint="precision" value={formatPercent(data.model.test_metrics.precision)} />
                <MetricRow label="Overall accuracy" value={formatPercent(data.model.test_metrics.accuracy)} />
              </dl>
              <p className="mt-5 text-[0.8125rem] text-text-faint">
                Measured once on links from domains the model never saw in training.
              </p>
              <Link to="/app/model-performance" className="link mt-3 inline-block text-[0.9375rem]">
                Full evaluation
              </Link>
            </>
          ) : (
            <p className="mt-2 text-[0.9375rem] text-text-dim">
              No evaluated model is loaded on the server, so no metrics are shown.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function MetricRow({ label, hint, value }: { label: string; hint?: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border pb-3 last:border-0 last:pb-0">
      <dt className="text-[0.9375rem] text-text-dim">
        {label}
        {hint && <span className="ml-1.5 text-[0.8125rem] text-text-faint">({hint})</span>}
      </dt>
      <dd className="text-lg font-bold tabular-nums text-text">{value}</dd>
    </div>
  );
}
