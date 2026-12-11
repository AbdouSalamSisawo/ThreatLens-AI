/* Account settings - profile, security and session controls.

   Honesty rules applied here:
   * Only controls that actually work are rendered (no fake theme toggles,
     no non-functional avatar upload, no pretend account deletion).
   * Password change for email accounts uses the real Supabase recovery
     email flow; Google-only accounts see an explanatory note instead.
   * Account deletion requires privileged server-side operations that this
     deployment deliberately does not hold, so it is documented rather than
     presented as a broken button. */

import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AtSign,
  CalendarDays,
  CheckCircle2,
  Info,
  KeyRound,
  Loader2,
  LogOut,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { displayNameFallback } from "../components/AppLayout";
import { Layout } from "../components/Layout";
import { PageHeader } from "../components/ui";

function providerLabel(user: { app_metadata?: Record<string, unknown> } | null): string {
  const meta = user?.app_metadata ?? {};
  const providers = (meta.providers as string[] | undefined) ?? [];
  if (providers.includes("google")) return "Google";
  if (providers.includes("email")) return "Email & password";
  return (meta.provider as string) ?? "Unknown";
}

function emailVerified(user: { email_confirmed_at?: string | null } | null): boolean {
  return Boolean(user?.email_confirmed_at);
}

export function SettingsPage() {
  const { user, profile, profileLoading, profileError, updateDisplayName, updatePassword, signOut } =
    useAuth();

  const [name, setName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [nameMessage, setNameMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const displayName = profile?.display_name ?? user?.user_metadata?.display_name ?? null;
  const email = user?.email ?? null;
  const isGoogleOnly = providerLabel(user) === "Google";
  const createdAt = user?.created_at
    ? new Date(user.created_at).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  useEffect(() => {
    setName(displayName ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.display_name, user?.id]);

  async function handleSaveName(e: FormEvent) {
    e.preventDefault();
    setNameMessage(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setNameMessage({ ok: false, text: "Display name cannot be empty." });
      return;
    }
    setSavingName(true);
    try {
      await updateDisplayName(trimmed);
      setNameMessage({ ok: true, text: "Display name saved." });
    } catch (err) {
      setNameMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Could not save your display name.",
      });
    } finally {
      setSavingName(false);
    }
  }

  async function handlePasswordChange(e: FormEvent) {
    e.preventDefault();
    setPasswordMessage(null);
    if (newPassword.length < 8)
      return setPasswordMessage({ ok: false, text: "Password must be at least 8 characters." });
    if (!/[A-Za-z]/.test(newPassword) || !/[0-9]/.test(newPassword))
      return setPasswordMessage({
        ok: false,
        text: "Password must contain at least one letter and one number.",
      });
    if (newPassword !== confirmPassword)
      return setPasswordMessage({ ok: false, text: "Passwords do not match." });

    setSavingPassword(true);
    try {
      await updatePassword(newPassword);
      setPasswordMessage({ ok: true, text: "Password updated." });
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setPasswordMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Could not update the password.",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  return (
    <Layout>
    <div className="mx-auto max-w-[760px] px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
      <PageHeader title="Settings" description="Your profile and sign-in security. Changes apply only to your account." />

      {/* Profile */}
      <section aria-labelledby="profile-heading" className="panel mt-6 p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span
            className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-lg font-bold text-white"
            aria-hidden
          >
            {(displayNameFallback(displayName, email).slice(0, 2)).toUpperCase()}
          </span>
          <div className="min-w-0">
            <h3 id="profile-heading" className="text-lg font-bold text-text">
              Profile
            </h3>
            <p className="truncate text-sm text-text-dim">
              {profileLoading ? "Loading profile…" : displayNameFallback(displayName, email)}
            </p>
          </div>
        </div>

        {profileError && (
          <div className="mt-4 rounded-[var(--radius-control)] border border-warn-line bg-warn-soft p-3 text-[0.875rem] text-text">
            <span className="font-semibold">Profile storage:</span> {profileError} If
            this mentions a migration, the Supabase SQL migration (see the
            repository <code className="font-mono">supabase/migrations/</code>{" "}
            folder) still needs to be applied by the project owner.
          </div>
        )}

        <dl className="mt-5 grid gap-4 text-[0.9375rem] sm:grid-cols-2">
          <div className="flex items-start gap-2.5">
            <AtSign size={16} className="mt-0.5 text-text-faint" aria-hidden />
            <div className="min-w-0">
              <dt className="text-[0.875rem] text-text-faint">Email</dt>
              <dd className="truncate text-text">{email}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <ShieldCheck size={16} className="mt-0.5 text-text-faint" aria-hidden />
            <div>
              <dt className="text-[0.875rem] text-text-faint">
                Sign-in method
              </dt>
              <dd className="text-text">{providerLabel(user)}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CalendarDays size={16} className="mt-0.5 text-text-faint" aria-hidden />
            <div>
              <dt className="text-[0.875rem] text-text-faint">
                Member since
              </dt>
              <dd className="text-text">{createdAt ?? "Not available"}</dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              size={16}
              className={`mt-0.5 ${emailVerified(user) ? "text-ok" : "text-warn"}`}
              aria-hidden
            />
            <div>
              <dt className="text-[0.875rem] text-text-faint">
                Email status
              </dt>
              <dd className="text-text">
                {emailVerified(user) ? "Verified" : "Not verified yet"}
              </dd>
            </div>
          </div>
        </dl>

        <form onSubmit={handleSaveName} className="mt-6 border-t border-border pt-5">
          <label
            htmlFor="settings-name"
            className="field-label mb-1.5 flex items-center gap-1.5"
          >
            <UserRound size={13} aria-hidden /> Display name
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="settings-name"
              type="text"
              maxLength={60}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input"
            />
            <button
              type="submit"
              disabled={savingName || name.trim() === (displayName ?? "")}
              className="btn btn-primary"
            >
              {savingName ? (
                <Loader2 size={15} className="animate-spin" aria-hidden />
              ) : (
                <Save size={15} aria-hidden />
              )}
              Save
            </button>
          </div>
          {nameMessage && (
            <p
              role="status"
              className={`mt-2.5 text-[0.9375rem] font-semibold ${nameMessage.ok ? "text-ok" : "text-danger"}`}
            >
              {nameMessage.text}
            </p>
          )}
        </form>
      </section>

      {/* Security */}
      <section aria-labelledby="security-heading" className="panel mt-6 p-5 sm:p-6">
        <h3 id="security-heading" className="text-lg font-bold text-text">
          Security
        </h3>
        <p className="mt-1 text-[0.9375rem] text-text-dim">
          {isGoogleOnly
            ? "You sign in with Google. Password management is handled by your Google account — ThreatLens AI never stores a password for this account."
            : "Change your password below. For your security the new password is verified by Supabase Auth."}
        </p>

        {!isGoogleOnly && (
          <form onSubmit={handlePasswordChange} className="mt-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-new-password"
                  className="field-label mb-1.5"
                >
                  New password
                </label>
                <input
                  id="settings-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="input"
                />
              </div>
              <div>
                <label
                  htmlFor="settings-confirm-password"
                  className="field-label mb-1.5"
                >
                  Confirm new password
                </label>
                <input
                  id="settings-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repeat new password"
                  className="input"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingPassword}
              className="btn btn-secondary mt-4"
            >
              {savingPassword ? (
                <Loader2 size={15} className="animate-spin" aria-hidden />
              ) : (
                <KeyRound size={15} aria-hidden />
              )}
              {savingPassword ? "Updating…" : "Update password"}
            </button>
            {passwordMessage && (
              <p
                role="status"
                className={`mt-2.5 text-[0.9375rem] font-semibold ${passwordMessage.ok ? "text-ok" : "text-danger"}`}
              >
                {passwordMessage.text}
              </p>
            )}
          </form>
        )}

        <div className="mt-6 border-t border-border pt-5">
          <h4 className="font-bold text-text">Sign out of this device</h4>
          <p className="mt-1 text-[0.9375rem] text-text-dim">
            Signing out ends your session and clears your personal data from this
            browser.
          </p>
          <button
            type="button"
            onClick={() => void signOut()}
            className="btn btn-danger mt-3"
          >
            <LogOut size={15} aria-hidden /> Sign out
          </button>
        </div>
      </section>

      {/* Account deletion - documented limitation, no fake button */}
      <section aria-labelledby="deletion-heading" className="panel mt-6 p-5 sm:p-6">
        <h3 id="deletion-heading" className="text-lg font-bold text-text">
          Deleting your account
        </h3>
        <div className="mt-2 flex items-start gap-2.5 text-[0.9375rem] text-text-dim">
          <Info size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
          <div className="space-y-2">
            <p>
              Deleting an account needs a privileged server operation, which ThreatLens deliberately cannot perform:
              the backend holds no administrator key. To have your account removed, contact the project team.
            </p>
            <p>
              You can delete your saved checks yourself at any time on the{" "}
              <Link to="/app/history" className="link">History</Link> page.
            </p>
          </div>
        </div>
      </section>
    </div>
    </Layout>
  );
}
