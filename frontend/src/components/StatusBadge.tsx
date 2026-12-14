import { ShieldAlert, ShieldCheck, ShieldQuestion, type LucideIcon } from "lucide-react";
import type { Classification } from "../types/api";

/* Verdict vocabulary. Every verdict is shown with an icon, a label and a
   colour together - colour never carries the meaning on its own (WCAG 1.4.1).
   `headline` and `meaning` are the plain-language reading of each band. */
export const CLASSIFICATION_META: Record<
  Classification,
  {
    label: string;
    headline: string;
    meaning: string;
    range: string;
    text: string;
    border: string;
    bg: string;
    dot: string;
    fill: string;
    icon: LucideIcon;
  }
> = {
  likely_benign: {
    label: "Likely benign",
    headline: "No strong phishing signals",
    meaning: "The URL's structure resembles legitimate links. That is not a guarantee the site is safe.",
    range: "Score 0–49",
    text: "text-ok",
    border: "border-ok-line",
    bg: "bg-ok-soft",
    dot: "bg-ok",
    fill: "#4ade80",
    icon: ShieldCheck,
  },
  suspicious: {
    label: "Suspicious",
    headline: "Some phishing signals",
    meaning: "Several characteristics match phishing patterns. Verify the address through an official source first.",
    range: "Score 50–79",
    text: "text-warn",
    border: "border-warn-line",
    bg: "bg-warn-soft",
    dot: "bg-warn",
    fill: "#e8b64c",
    icon: ShieldQuestion,
  },
  high_risk: {
    label: "High risk",
    headline: "Strong phishing signals",
    meaning: "The URL closely matches known phishing patterns. Do not open it or enter any details.",
    range: "Score 80–100",
    text: "text-danger",
    border: "border-danger-line",
    bg: "bg-danger-soft",
    dot: "bg-danger",
    fill: "#f0716c",
    icon: ShieldAlert,
  },
};

export const CLASSIFICATION_ORDER: Classification[] = ["likely_benign", "suspicious", "high_risk"];

export function StatusBadge({
  classification,
  size = "md",
}: {
  classification: Classification;
  size?: "sm" | "md";
}) {
  const meta = CLASSIFICATION_META[classification];
  const Icon = meta.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border font-bold ${meta.border} ${meta.bg} ${meta.text} ${
        size === "sm" ? "px-2.5 py-0.5 text-[0.8125rem]" : "px-3 py-1 text-sm"
      }`}
    >
      <Icon size={size === "sm" ? 14 : 16} aria-hidden />
      {meta.label}
    </span>
  );
}

/** Severity marker for observed characteristics (shape + colour). */
export function SeverityDot({ severity }: { severity: string }) {
  const color =
    severity === "high"
      ? "bg-danger"
      : severity === "medium"
        ? "bg-warn"
        : severity === "low"
          ? "bg-accent-dim"
          : "bg-text-faint";
  return <span className={`mt-[0.45rem] inline-block h-2 w-2 shrink-0 rounded-full ${color}`} aria-hidden />;
}
