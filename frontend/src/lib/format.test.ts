import { describe, expect, it } from "vitest";
import { formatPercent, formatRelative } from "./format";

describe("formatRelative", () => {
  const now = Date.parse("2026-12-12T12:00:00Z");
  it.each([
    ["2026-12-12T11:59:30Z", "Just now"],
    ["2026-12-12T11:48:00Z", "12 min ago"],
    ["2026-12-12T09:00:00Z", "3 h ago"],
    ["2026-12-11T10:00:00Z", "Yesterday"],
  ])("formats %s as %s", (iso, expected) => {
    expect(formatRelative(iso, now)).toBe(expected);
  });

  it("falls back to a date after two days", () => {
    expect(formatRelative("2026-12-01T12:00:00Z", now)).toMatch(/2026/);
  });

  it("never throws on a bad timestamp", () => {
    expect(formatRelative("not a date", now)).toBe("Unknown time");
  });
});

describe("formatPercent", () => {
  it("formats fractions and marks missing values", () => {
    expect(formatPercent(0.8608)).toBe("86.1%");
    expect(formatPercent(0.8608, 0)).toBe("86%");
    expect(formatPercent(null)).toBe("—");
    expect(formatPercent(undefined)).toBe("—");
  });
});
