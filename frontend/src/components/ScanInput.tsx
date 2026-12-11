import { useRef, useState } from "react";
import { ScanSearch } from "lucide-react";
import { api, ApiRequestError } from "../services/api";
import type { ScanResult } from "../types/api";

/* Example inputs for demonstrations. Suspicious-looking ones use reserved,
   non-operational names (RFC 2606) - the model decides, the label does not. */
const EXAMPLES: { label: string; url: string }[] = [
  { label: "A familiar site", url: "https://www.wikipedia.org/" },
  { label: "A brand before the real domain", url: "https://www.google.com.search-results.example.com/account/verify?id=4821" },
  { label: "A login lure", url: "http://paypal-secure-login.verify-account.example.tk/login/confirm.php?user=x" },
];

const MAX_URL_LENGTH = 2048;

/** Client-side checks mirror the server's rules so obvious mistakes never leave the browser. */
export function validateUrlInput(raw: string): string | null {
  const value = raw.trim();
  if (!value) return "Paste a link to check, for example https://example.com.";
  if (value.length > MAX_URL_LENGTH) return `This link is longer than the ${MAX_URL_LENGTH.toLocaleString()} characters ThreatLens accepts.`;
  const scheme = value.match(/^([a-z][a-z0-9+.-]*):/i)?.[1]?.toLowerCase();
  if (scheme && scheme !== "http" && scheme !== "https" && !/^[a-z0-9-]+\.[a-z]/i.test(value)) {
    return `Only web links starting with http:// or https:// can be checked (this one starts with “${scheme}:”).`;
  }
  if (/\s/.test(value)) return "A link cannot contain spaces. Check that you copied the whole address.";
  return null;
}

export function ScanInput({
  onResult,
  onError,
  onScanningChange,
}: {
  onResult: (r: ScanResult) => void;
  onError: (e: ApiRequestError) => void;
  onScanningChange?: (scanning: boolean) => void;
}) {
  const [value, setValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function submit() {
    const candidate = value.trim();
    const problem = validateUrlInput(candidate);
    if (problem) {
      setLocalError(problem);
      inputRef.current?.focus();
      return;
    }
    if (loading) return; // no double submission
    setLocalError(null);
    setLoading(true);
    onScanningChange?.(true);
    try {
      onResult(await api.scan(candidate));
    } catch (err) {
      onError(err instanceof ApiRequestError ? err : new ApiRequestError("Unexpected error while checking the link.", "unknown", 0));
    } finally {
      setLoading(false);
      onScanningChange?.(false);
    }
  }

  return (
    <div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label htmlFor="scan-url-input" className="field-label">
          Link to check
        </label>
        <div className="mt-2 flex flex-col gap-3 sm:flex-row">
          <input
            id="scan-url-input"
            ref={inputRef}
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            placeholder="https://example.com/page"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              if (localError) setLocalError(null);
            }}
            disabled={loading}
            aria-invalid={localError ? true : undefined}
            aria-describedby={localError ? "scan-url-error" : "scan-url-help"}
            className="input min-h-[3.25rem] flex-1 font-mono text-[1rem] disabled:opacity-60"
          />
          <button type="submit" disabled={loading} className="btn btn-primary min-h-[3.25rem] px-6" aria-busy={loading || undefined}>
            <ScanSearch size={18} aria-hidden />
            {loading ? "Checking…" : "Check link"}
          </button>
        </div>
        {localError ? (
          <p id="scan-url-error" role="alert" className="mt-2 text-[0.9375rem] font-semibold text-danger">
            {localError}
          </p>
        ) : (
          <p id="scan-url-help" className="field-hint mt-2">
            Full links and bare domains both work. ThreatLens reads the address only; the link is never opened.
          </p>
        )}
      </form>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <span className="text-[0.875rem] text-text-faint">Try an example:</span>
        {EXAMPLES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            disabled={loading}
            onClick={() => {
              setValue(ex.url);
              setLocalError(null);
              inputRef.current?.focus();
            }}
            className="min-h-9 rounded-full border border-border-strong bg-surface px-3 text-[0.875rem] text-text-dim transition-colors hover:border-accent hover:text-accent disabled:opacity-50"
          >
            {ex.label}
          </button>
        ))}
      </div>
    </div>
  );
}
