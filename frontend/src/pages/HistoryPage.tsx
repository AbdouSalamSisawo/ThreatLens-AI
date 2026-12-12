import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, History as HistoryIcon, ScanSearch, Search, Trash2 } from "lucide-react";
import { Layout } from "../components/Layout";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER, StatusBadge } from "../components/StatusBadge";
import { ErrorPanel } from "../components/ErrorPanel";
import { Alert, Button, ButtonLink, ConfirmDialog, EmptyState, PageHeader, Spinner } from "../components/ui";
import { api, ApiRequestError } from "../services/api";
import { formatDateTime, formatRelative } from "../lib/format";
import type { Classification, HistoryItem, HistoryResponse } from "../types/api";

const PAGE_SIZE = 15;

type Pending = { kind: "one"; item: HistoryItem } | { kind: "all" } | null;

export function HistoryPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [data, setData] = useState<HistoryResponse | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [classification, setClassification] = useState<Classification | "">("");
  const [order, setOrder] = useState<"desc" | "asc">("desc");
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState<Pending>(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // Legacy deep link (?scan=<id>) -> the record's own page.
  useEffect(() => {
    const legacy = params.get("scan");
    if (legacy) navigate(`/app/history/${legacy}`, { replace: true });
  }, [params, navigate]);

  // Search applies as you type (debounced) - no separate "Apply" step.
  useEffect(() => {
    const t = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(0);
    }, 300);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.history({ limit: PAGE_SIZE, offset: page * PAGE_SIZE, search, classification, order }));
    } catch (err) {
      setError(err instanceof ApiRequestError ? err : new ApiRequestError("History could not be loaded.", "unknown", 0));
    } finally {
      setLoading(false);
    }
  }, [page, search, classification, order]);

  useEffect(() => {
    void load();
  }, [load]);

  async function confirmDelete() {
    if (!pending) return;
    setDeleting(true);
    try {
      if (pending.kind === "one") {
        await api.deleteScan(pending.item.id);
        setNotice("The check was deleted.");
      } else {
        const r = await api.clearHistory();
        setNotice(`History cleared${r.deleted_count != null ? `: ${r.deleted_count} checks deleted` : ""}.`);
        setPage(0);
      }
      setPending(null);
      await load();
    } catch (err) {
      setPending(null);
      setError(err instanceof ApiRequestError ? err : new ApiRequestError("The delete did not complete.", "unknown", 0));
    } finally {
      setDeleting(false);
    }
  }

  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const filtered = Boolean(search || classification);
  const first = total === 0 ? 0 : page * PAGE_SIZE + 1;
  const last = Math.min(total, (page + 1) * PAGE_SIZE);

  return (
    <Layout>
      <div className="mx-auto max-w-[1120px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          title="History"
          description="Every link you have checked, with the verdict it received. Only you can see these records."
          actions={
            data && data.total > 0 && !filtered ? (
              <Button variant="danger" size="sm" icon={Trash2} onClick={() => setPending({ kind: "all" })}>
                Clear history
              </Button>
            ) : undefined
          }
        />

        {/* Filters */}
        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label htmlFor="history-search" className="field-label">Search links</label>
            <div className="relative mt-1.5">
              <Search size={18} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-text-faint" />
              <input
                id="history-search"
                type="search"
                placeholder="Part of a domain or path"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="input pl-10"
              />
            </div>
          </div>
          <fieldset>
            <legend className="field-label">Verdict</legend>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {([["", "All"], ...CLASSIFICATION_ORDER.slice().reverse().map((c) => [c, CLASSIFICATION_META[c].label])] as [Classification | "", string][]).map(
                ([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={classification === value}
                    onClick={() => {
                      setClassification(value);
                      setPage(0);
                    }}
                    className={`min-h-11 rounded-[var(--radius-control)] border px-3.5 text-[0.9375rem] font-semibold transition-colors ${
                      classification === value
                        ? "border-accent bg-accent-soft text-accent-strong"
                        : "border-border-strong bg-surface text-text-dim hover:text-text"
                    }`}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
          </fieldset>
          <div>
            <label htmlFor="history-order" className="field-label">Sort</label>
            <select
              id="history-order"
              value={order}
              onChange={(e) => {
                setOrder(e.target.value as "desc" | "asc");
                setPage(0);
              }}
              className="input mt-1.5 lg:w-44"
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </div>
        </div>

        <div className="mt-6 space-y-4" aria-live="polite">
          {notice && (
            <Alert tone="success" role="status">
              {notice}
            </Alert>
          )}
          {error && <ErrorPanel error={error} title="History could not be loaded" />}
          {loading && !data && !error && <Spinner label="Loading your history…" />}

          {data && data.scans.length === 0 && !error && (
            <div className="panel">
              {filtered ? (
                <EmptyState
                  icon={Search}
                  title="No checks match"
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setSearchInput("");
                        setClassification("");
                      }}
                    >
                      Clear search and filters
                    </Button>
                  }
                >
                  Try a different part of the address, or another verdict.
                </EmptyState>
              ) : (
                <EmptyState
                  icon={HistoryIcon}
                  title="No checks yet"
                  action={<ButtonLink to="/app/scanner" variant="primary" icon={ScanSearch}>Check a link</ButtonLink>}
                >
                  {data.history_mode === "disabled"
                    ? "History is turned off on this server, so checks are not stored."
                    : "Links you check are saved here so you can return to their evidence."}
                </EmptyState>
              )}
            </div>
          )}

          {data && data.scans.length > 0 && (
            <>
              <div className="panel overflow-hidden">
                {/* Table from md up; stacked rows on small screens */}
                <table className="hidden w-full text-left md:table">
                  <caption className="sr-only">Checked links, {order === "desc" ? "newest" : "oldest"} first</caption>
                  <thead className="border-b border-border bg-surface-2 text-[0.875rem] text-text-faint">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-semibold">Link</th>
                      <th scope="col" className="px-3 py-3 font-semibold">Verdict</th>
                      <th scope="col" className="px-3 py-3 text-right font-semibold">Model score</th>
                      <th scope="col" className="px-3 py-3 font-semibold">Checked</th>
                      <th scope="col" className="px-3 py-3"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.scans.map((s) => (
                      <tr key={s.id} className="hover:bg-surface-2">
                        <td className="max-w-0 w-1/2 px-5 py-3">
                          <Link to={`/app/history/${s.id}`} className="url-text block truncate text-[0.9375rem] font-semibold text-accent [word-break:normal] hover:underline" title={s.url}>
                            {s.url}
                          </Link>
                        </td>
                        <td className="px-3 py-3"><StatusBadge classification={s.classification} size="sm" /></td>
                        <td className="px-3 py-3 text-right text-[0.9375rem] font-bold tabular-nums text-text">{s.risk_score}</td>
                        <td className="px-3 py-3 text-[0.875rem] text-text-dim" title={formatDateTime(s.created_at)}>{formatRelative(s.created_at)}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => setPending({ kind: "one", item: s })}
                            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-text-faint hover:bg-danger-soft hover:text-danger"
                            aria-label={`Delete the check of ${s.url}`}
                          >
                            <Trash2 size={17} aria-hidden />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <ul className="divide-y divide-border md:hidden">
                  {data.scans.map((s) => (
                    <li key={s.id} className="flex items-start gap-2 px-4 py-3.5">
                      <Link to={`/app/history/${s.id}`} className="min-w-0 flex-1">
                        <p className="url-text text-[0.9375rem] font-semibold text-accent">{s.url}</p>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                          <StatusBadge classification={s.classification} size="sm" />
                          <span className="text-[0.8125rem] text-text-faint">Model score {s.risk_score}, {formatRelative(s.created_at)}</span>
                        </p>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setPending({ kind: "one", item: s })}
                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-text-faint hover:bg-danger-soft hover:text-danger"
                        aria-label={`Delete the check of ${s.url}`}
                      >
                        <Trash2 size={17} aria-hidden />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <nav aria-label="History pages" className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[0.9375rem] text-text-dim">
                  Showing {first}–{last} of {total.toLocaleString()}
                </p>
                <div className="flex gap-2">
                  <Button size="sm" icon={ChevronLeft} disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                    Previous
                  </Button>
                  <Button size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Next
                    <ChevronRight size={16} aria-hidden />
                  </Button>
                </div>
              </nav>
            </>
          )}
        </div>

        <ConfirmDialog
          open={pending !== null}
          title={pending?.kind === "all" ? "Clear your whole history?" : "Delete this check?"}
          confirmLabel={pending?.kind === "all" ? "Clear history" : "Delete check"}
          busy={deleting}
          onConfirm={() => void confirmDelete()}
          onCancel={() => setPending(null)}
        >
          {pending?.kind === "all" ? (
            <p>All {total.toLocaleString()} saved checks and their evidence will be permanently deleted. This cannot be undone.</p>
          ) : pending?.kind === "one" ? (
            <p>
              The saved result for <span className="url-text font-semibold text-text">{pending.item.url}</span> will be
              permanently deleted.
            </p>
          ) : null}
        </ConfirmDialog>
      </div>
    </Layout>
  );
}
