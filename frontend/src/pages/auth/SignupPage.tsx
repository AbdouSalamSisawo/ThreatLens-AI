/* Registration page - real Supabase Auth sign-up with a password policy,
   duplicate-email handling and an honest email-confirmation screen. */

import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  Loader2,
  MailCheck,
  UserPlus,
} from "lucide-react";
import { useAuth } from "../../auth/AuthProvider";
import { safeNextPath } from "../../auth/guards";
import {
  appUrl,
  fetchAuthSettings,
  getSupabase,
  isSupabaseConfigured,
} from "../../lib/supabase";
import { Logo } from "../../components/Logo";
import { AuthFrame } from "../../components/AuthFrame";

const PASSWORD_MIN = 8;

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"
      />
      <path
        fill="#FF3D00"
        d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.5 6.1 29.5 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"
      />
      <path
        fill="#4CAF50"
        d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"
      />
      <path
        fill="#1976D2"
        d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4.1 5.5l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"
      />
    </svg>
  );
}

function validate(email: string, password: string, confirm: string, name: string): string | null {
  if (!name.trim()) return "Enter a display name (you can change it later).";
  if (name.trim().length > 60) return "Display name must be 60 characters or fewer.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
    return "Enter a valid email address.";
  if (password.length < PASSWORD_MIN)
    return `Password must be at least ${PASSWORD_MIN} characters long.`;
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password))
    return "Password must contain at least one letter and one number.";
  if (password !== confirm) return "Passwords do not match.";
  return null;
}

export function SignupPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNextPath(params.get("next"));
  const { signUpWithPassword } = useAuth();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmSent, setConfirmSent] = useState(false);
  const [confirmedEmail, setConfirmedEmail] = useState("");
  const [googleConfigured, setGoogleConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetchAuthSettings().then((s) => {
      if (!cancelled) setGoogleConfigured(s ? s.google : null);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = validate(email, password, confirm, displayName);
    if (problem) {
      setError(problem);
      return;
    }
    setSubmitting(true);
    try {
      const result = await signUpWithPassword(
        email.trim(),
        password,
        displayName.trim(),
      );
      if (result.needsEmailConfirmation) {
        setConfirmedEmail(email.trim());
        setConfirmSent(true);
      } else {
        navigate(next, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    if (!isSupabaseConfigured()) {
      setError(
        "Authentication is not configured in this build. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (see .env.example) and rebuild.",
      );
      return;
    }
    try {
      await getSupabase().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: appUrl("/auth/callback") },
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? `Google sign-in failed: ${err.message}`
          : "Google sign-in failed.",
      );
    }
  }

  if (confirmSent) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-4 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center">
            <Link to="/" aria-label="ThreatLens AI home">
              <Logo />
            </Link>
          </div>
          <div className="panel p-8 text-center">
            <MailCheck className="mx-auto text-accent" size={40} aria-hidden />
            <h1 className="mt-4 text-[1.375rem] font-bold text-text">
              Confirm your email address
            </h1>
            <p className="mt-3 text-[0.9375rem] text-text-dim">
              We sent a confirmation link to{" "}
              <span className="font-medium text-text">{confirmedEmail}</span>.
              Open that link to activate your account, then sign in below.
            </p>
            <p className="mt-3 text-xs leading-relaxed text-text-faint">
              The link expires after a while. If it does not arrive, check your
              spam folder or ask the project administrator to review the
              Supabase Auth email settings.
            </p>
            <Link
              to={`/login${params.get("next") ? `?next=${encodeURIComponent(next)}` : ""}`}
              className="btn btn-primary mt-6"
            >
              Back to sign in
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <AuthFrame>
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center short:mb-5">
          <Link to="/" aria-label="ThreatLens AI home">
            <Logo />
          </Link>
          <h1 className="mt-6 text-[2rem] font-semibold leading-[1.1] tracking-[-0.035em] text-text short:mt-4 short:text-[1.5rem]">
            Create your account
          </h1>
          <p className="mt-2 max-w-sm text-[0.9375rem] text-text-dim">
            Set up your personal security workspace. Your scans and history
            stay private to your account.
          </p>
        </div>

        <div className="panel rounded-[20px] p-6 sm:p-8 short:sm:p-6">
          {!isSupabaseConfigured() && (
            <div className="mb-5 rounded-[var(--radius-control)] border border-warn-line bg-warn-soft p-3 text-[0.875rem] text-text">
              <span className="font-semibold">Configuration required:</span>{" "}
              Supabase credentials are missing from this build (see{" "}
              <code className="font-mono">.env.example</code>).
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-[var(--radius-control)] border border-danger-line bg-danger-soft p-3 text-[0.9375rem] font-semibold text-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="signup-name"
                  className="field-label mb-1.5"
                >
                  Display name
                </label>
                <input
                  id="signup-name"
                  type="text"
                  autoComplete="name"
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="How should we greet you?"
                  className="input"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-email"
                  className="field-label mb-1.5"
                >
                  Email address
                </label>
                <input
                  id="signup-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="input"
                />
              </div>

              <div>
                <label
                  htmlFor="signup-password"
                  className="field-label mb-1.5"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={`At least ${PASSWORD_MIN} characters, 1 letter + 1 number`}
                    className="input pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-1 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-md text-text-dim hover:bg-surface-2 hover:text-text"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="signup-confirm"
                  className="field-label mb-1.5"
                >
                  Confirm password
                </label>
                <input
                  id="signup-confirm"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat your password"
                  className="input"
                />
                {confirm.length > 0 && (
                  <p
                    className={`mt-1.5 flex items-center gap-1.5 text-xs ${
                      confirm === password ? "text-ok" : "text-warn"
                    }`}
                  >
                    {confirm === password ? (
                      <CheckCircle2 size={13} aria-hidden />
                    ) : null}
                    {confirm === password
                      ? "Passwords match"
                      : "Passwords do not match yet"}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn btn-primary w-full"
              >
                {submitting ? (
                  <Loader2 size={16} className="animate-spin" aria-hidden />
                ) : (
                  <UserPlus size={16} aria-hidden />
                )}
                {submitting ? "Creating account…" : "Create account"}
              </button>
            </div>
          </form>

          <div className="my-5 flex items-center gap-3 short:my-3.5" aria-hidden>
            <span className="h-px flex-1 bg-border" />
            <span className="text-[0.8125rem] text-text-faint">
              or
            </span>
            <span className="h-px flex-1 bg-border" />
          </div>

          <button
            type="button"
            onClick={handleGoogle}
            disabled={googleConfigured === false}
            className="btn btn-secondary w-full"
          >
            <GoogleIcon />
            Continue with Google
          </button>
          {googleConfigured === false && (
            <p className="mt-2.5 flex items-start gap-2 text-[0.875rem] text-text-faint">
              <Info size={13} className="mt-0.5 shrink-0" aria-hidden />
              Google sign-in is not enabled for this ThreatLens project yet —
              it must be configured in the Supabase dashboard (Authentication
              → Providers → Google).
            </p>
          )}

          <p className="mt-6 text-center text-[0.9375rem] text-text-dim short:mt-4">
            Already have an account?{" "}
            <Link
              to={`/login${params.get("next") ? `?next=${encodeURIComponent(next)}` : ""}`}
              className="link"
            >
              Sign in
            </Link>
          </p>
        </div>

        <p className="mx-auto mt-6 short:mt-4 max-w-sm text-center text-[0.8125rem] text-text-faint">
          Your password goes straight to Supabase Auth. ThreatLens never sees
          or stores it.
        </p>
      </div>
    </AuthFrame>
  );
}
