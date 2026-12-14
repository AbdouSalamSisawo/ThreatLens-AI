/* ThreatLens AI design-system primitives.

   One button scale, one page header, one alert, one empty state. Pages compose
   these instead of hand-rolling variants, so spacing, type and colour stay
   consistent across the product. Visual rules live in styles/index.css. */

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { RollText } from "./motion";
import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert, type LucideIcon } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "md" | "sm" | "lg";

function btnClass(variant: Variant, size: Size, extra?: string) {
  return ["btn", `btn-${variant}`, size === "md" ? "" : `btn-${size}`, extra ?? ""].filter(Boolean).join(" ");
}

/** Plain-text labels get the hover text roll; anything richer renders as is. */
function label(children: ReactNode) {
  return typeof children === "string" ? <RollText>{children}</RollText> : children;
}

export function Button({
  variant = "secondary",
  size = "md",
  loading = false,
  icon: Icon,
  className,
  children,
  disabled,
  ...rest
}: ComponentProps<"button"> & { variant?: Variant; size?: Size; loading?: boolean; icon?: LucideIcon }) {
  return (
    <button
      type="button"
      className={btnClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden />
      ) : (
        Icon && <Icon size={16} aria-hidden />
      )}
      {label(children)}
    </button>
  );
}

export function ButtonLink({
  variant = "secondary",
  size = "md",
  icon: Icon,
  className,
  children,
  ...rest
}: LinkProps & { variant?: Variant; size?: Size; icon?: LucideIcon }) {
  return (
    <Link className={btnClass(variant, size, className)} {...rest}>
      {Icon && <Icon size={16} aria-hidden />}
      {label(children)}
    </Link>
  );
}

/** Title block at the top of every workspace and information page. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-[2rem] font-semibold leading-[1.1] tracking-[-0.035em] text-text sm:text-[2.5rem]">
          {title}
        </h1>
        {description && <p className="measure mt-2 text-base text-text-dim">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

/** Section heading inside a page. */
export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="text-lg font-bold text-text">{children}</h2>
      {aside}
    </div>
  );
}

const ALERT_TONES = {
  info: { icon: Info, box: "border-accent/25 bg-accent-soft/50", ink: "text-accent" },
  success: { icon: CheckCircle2, box: "border-ok-line bg-ok-soft", ink: "text-ok" },
  warning: { icon: TriangleAlert, box: "border-warn-line bg-warn-soft", ink: "text-warn" },
  danger: { icon: AlertCircle, box: "border-danger-line bg-danger-soft", ink: "text-danger" },
} as const;

export function Alert({
  tone = "info",
  title,
  children,
  role,
}: {
  tone?: keyof typeof ALERT_TONES;
  title?: ReactNode;
  children?: ReactNode;
  role?: "alert" | "status";
}) {
  const t = ALERT_TONES[tone];
  return (
    <div role={role} className={`flex gap-3 rounded-[var(--radius-control)] border p-4 ${t.box}`}>
      <t.icon size={18} className={`mt-0.5 shrink-0 ${t.ink}`} aria-hidden />
      <div className="min-w-0 text-sm leading-relaxed text-text">
        {title && <p className="font-bold">{title}</p>}
        {children && <div className={title ? "mt-1 text-text-dim" : "text-text-dim"}>{children}</div>}
      </div>
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full border-[0.5px] border-[#434343] bg-white/5 text-accent">
        <Icon size={22} aria-hidden />
      </span>
      <h3 className="mt-4 text-base font-bold text-text">{title}</h3>
      {children && <p className="mt-1.5 max-w-sm text-sm text-text-dim">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center gap-3 text-sm text-text-dim">
      <Loader2 size={18} className="animate-spin text-accent motion-reduce:animate-none" aria-hidden />
      {label}
    </div>
  );
}

/** Label + value pair used in metadata grids. */
export function Fact({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-text-faint">{label}</dt>
      <dd className="mt-0.5 text-[0.9375rem] font-semibold text-text">{children}</dd>
    </div>
  );
}

/** Confirmation for destructive actions. Built on the native <dialog>, which
    traps focus, closes on Escape and restores focus to the trigger. */
export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby="confirm-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
      className="m-auto w-[min(28rem,calc(100vw-2rem))] rounded-[var(--radius-card)] border border-border bg-surface p-0 text-text shadow-[var(--shadow-pop)] backdrop:bg-black/60"
    >
      <div className="p-6">
        <h2 id="confirm-title" className="text-lg font-bold">
          {title}
        </h2>
        <div className="mt-2 text-[0.9375rem] text-text-dim">{children}</div>
        <div className="mt-6 flex flex-wrap justify-end gap-3">
          <Button variant="secondary" onClick={onCancel} disabled={busy} autoFocus>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={busy}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}

/** Long-form reading page: a readable single column, headings carry structure. */
export function Article({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-[760px] px-4 py-10 sm:px-6 lg:py-14">
      <PageHeader title={title} description={description} />
      <div className="mt-10 space-y-12">{children}</div>
    </div>
  );
}

export function ArticleSection({ id, title, icon: Icon, children }: { id: string; title: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="flex items-center gap-2.5 text-[1.625rem] font-semibold leading-tight tracking-[-0.03em] text-text">
        {Icon && <Icon size={22} className="shrink-0 text-accent" aria-hidden />}
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-[1.0625rem] leading-[1.75] text-text-dim [&_strong]:text-text">{children}</div>
    </section>
  );
}

/** Bulleted list styled for running text. */
export function TextList({ items }: { items: ReactNode[] }) {
  return (
    <ul className="list-disc space-y-2 pl-6 marker:text-text-faint">
      {items.map((it, i) => (
        <li key={i}>{it}</li>
      ))}
    </ul>
  );
}
