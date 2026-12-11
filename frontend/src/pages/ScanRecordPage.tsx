import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronLeft, SearchX } from "lucide-react";
import { Layout } from "../components/Layout";
import { ScanResultView } from "../components/ScanResultView";
import { ErrorPanel } from "../components/ErrorPanel";
import { ButtonLink, EmptyState, Spinner } from "../components/ui";
import { StatusBadge } from "../components/StatusBadge";
import { formatDateTime } from "../lib/format";
import { api, ApiRequestError } from "../services/api";
import type { StoredScan } from "../types/api";

/* A saved check, shown with the same result view as a live one: the full
   stored evidence, exactly as the model produced it at the time. */
export function ScanRecordPage() {
  const { scanId = "" } = useParams();
  const navigate = useNavigate();
  const [record, setRecord] = useState<StoredScan | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);

  useEffect(() => {
    let alive = true;
    setRecord(null);
    setError(null);
    api
      .getScan(scanId)
      .then((r) => alive && setRecord(r))
      .catch((e) => alive && setError(e instanceof ApiRequestError ? e : new ApiRequestError("The record could not be loaded.", "unknown", 0)));
    return () => {
      alive = false;
    };
  }, [scanId]);

  return (
    <Layout>
      <div className="mx-auto max-w-[1040px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <Link to="/app/history" className="inline-flex min-h-11 items-center gap-1.5 font-semibold text-accent hover:underline">
          <ChevronLeft size={18} aria-hidden />
          All history
        </Link>
        <div className="mt-4" aria-live="polite">
          {!record && !error && <Spinner label="Loading the saved check…" />}
          {error?.status === 404 ? (
            <div className="panel">
              <EmptyState
                icon={SearchX}
                title="This check no longer exists"
                action={<ButtonLink to="/app/history" variant="secondary">Back to history</ButtonLink>}
              >
                It may have been deleted, or it belongs to a different account.
              </EmptyState>
            </div>
          ) : (
            error && <ErrorPanel error={error} title="The saved check could not be loaded" />
          )}
          {record?.result && <ScanResultView result={record.result} onRescan={() => navigate("/app/scanner")} />}
          {record && !record.result && (
            <div className="panel p-5 sm:p-6">
              <StatusBadge classification={record.classification} />
              <p className="url-text mt-3 text-[0.9375rem] text-text">{record.url}</p>
              <p className="mt-3 text-[0.9375rem] text-text-dim">
                Risk score {record.risk_score} of 100, checked {formatDateTime(record.created_at)} with model{" "}
                {record.model_version}. The detailed evidence was not stored for this check, so only its summary is shown.
              </p>
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
