import { describe, expect, it } from "vitest";
import { safeNextPath } from "./guards";

/* The post-login redirect must only ever go to an internal app path:
   anything else would be an open redirect a phishing page could abuse. */
describe("safeNextPath", () => {
  it.each(["/app", "/app/history", "/app/history/abc123", "/model-performance"])("keeps internal path %s", (p) => {
    expect(safeNextPath(p)).toBe(p);
  });

  it.each([
    [null, "missing"],
    ["", "empty"],
    ["https://evil.example/", "absolute URL"],
    ["//evil.example", "protocol-relative URL"],
    ["/\\evil.example", "backslash trick"],
    ["/auth/callback", "auth route loop"],
    ["/" + "a".repeat(250), "over-long path"],
  ])("falls back to /app for %s (%s)", (raw, _why) => {
    expect(safeNextPath(raw)).toBe("/app");
  });
});
