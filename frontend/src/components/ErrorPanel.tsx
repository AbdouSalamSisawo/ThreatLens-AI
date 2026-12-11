import { AlertCircle, ServerCrash } from "lucide-react";
import type { ApiRequestError } from "../services/api";

/* Plain-language error with the next step. Never shows stack traces. */

const HINTS: Record<string, string> = {
  network_error:
    "The ThreatLens service could not be reached. Check your connection; if you run ThreatLens yourself, make sure the API server is started.",
  model_unavailable:
    "No trained model is loaded on the server yet, so no result can be produced. An administrator needs to deploy the model artefacts.",
  rate_limited: "Too many checks in a short time. Wait a minute, then try again.",
  empty_input: "Paste a link into the field above.",
  invalid_url: "Check the address for typos. A link needs a domain, for example https://example.com.",
  unsupported_scheme:
    "Only web links that start with http:// or https:// can be checked. Scripts, downloads and data links are refused by design.",
  url_too_long: "This link is longer than the 2,048 characters ThreatLens accepts.",
  validation_error: "The request could not be read. Submit the link again.",
};

export function ErrorPanel({ error, title = "The check could not be completed" }: { error: ApiRequestError; title?: string }) {
  const hint = HINTS[error.code];
  const Icon = error.status === 0 ? ServerCrash : AlertCircle;
  return (
    <div role="alert" className="panel flex gap-4 border-danger-line p-5 sm:p-6">
      <Icon size={22} className="mt-0.5 shrink-0 text-danger" aria-hidden />
      <div className="min-w-0">
        <h2 className="text-base font-bold text-text">{title}</h2>
        <p className="mt-1 text-[0.9375rem] text-text-dim">{error.message}</p>
        {hint && <p className="mt-2 text-[0.9375rem] text-text">{hint}</p>}
        <p className="mt-3 text-[0.8125rem] text-text-faint">
          Error code {error.code}
          {error.status ? `, HTTP ${error.status}` : ""}
        </p>
      </div>
    </div>
  );
}
