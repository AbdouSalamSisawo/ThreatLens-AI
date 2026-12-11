import { useState } from "react";
import { Link } from "react-router-dom";
import { FileSearch, ListChecks, ShieldCheck } from "lucide-react";
import { Layout } from "../components/Layout";
import { ScanInput } from "../components/ScanInput";
import { ScanResultView } from "../components/ScanResultView";
import { ErrorPanel } from "../components/ErrorPanel";
import { PageHeader } from "../components/ui";
import { ApiRequestError } from "../services/api";
import type { ScanResult } from "../types/api";

export function ScannerPage() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<ApiRequestError | null>(null);
  const [scanning, setScanning] = useState(false);

  function reset() {
    setResult(null);
    setError(null);
    window.scrollTo({ top: 0 });
    window.setTimeout(() => document.getElementById("scan-url-input")?.focus(), 0);
  }

  const idle = !result && !error && !scanning;

  return (
    <Layout>
      <div className="mx-auto max-w-[1040px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <PageHeader
          title="Check a link"
          description="Paste a link you are unsure about. You get a verdict, the signals behind it and what to do next."
        />

        <div className="panel mt-6 p-5 sm:p-6">
          <ScanInput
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

        <div className="mt-6" aria-live="polite">
          {scanning && (
            <div className="panel p-5" role="status">
              <p className="font-semibold text-text">Checking the link…</p>
              <p className="mt-1 text-[0.9375rem] text-text-dim">Reading its structure and scoring it. The link is not opened.</p>
              <div className="scanline-track mt-4 h-1.5 rounded-full" />
            </div>
          )}
          {!scanning && result && <ScanResultView result={result} onRescan={reset} />}
          {!scanning && error && <ErrorPanel error={error} />}
        </div>

        {idle && (
          <ul className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              { icon: ShieldCheck, title: "A verdict in plain words", body: "Likely benign, suspicious or high risk, with a score on a 0–100 scale." },
              { icon: FileSearch, title: "The signals behind it", body: "Which parts of the link pushed the score up or down, and by how much." },
              { icon: ListChecks, title: "What to do next", body: "Practical steps matched to the verdict, and the limits of the check." },
            ].map((x) => (
              <li key={x.title} className="flex gap-3">
                <x.icon size={22} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                <div>
                  <p className="font-bold text-text">{x.title}</p>
                  <p className="mt-1 text-[0.9375rem] text-text-dim">{x.body}</p>
                </div>
              </li>
            ))}
            <li className="md:col-span-3">
              <Link to="/app/how-it-works" className="link">
                How a check works
              </Link>
            </li>
          </ul>
        )}
      </div>
    </Layout>
  );
}
