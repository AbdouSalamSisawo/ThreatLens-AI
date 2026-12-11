import { describe, expect, it } from "vitest";
import { CLASSIFICATION_META, CLASSIFICATION_ORDER } from "./StatusBadge";

/* The interface's verdict vocabulary must stay in step with the backend's
   bands (likely benign < 50, suspicious 50-79, high risk >= 80) and never
   rely on colour alone. */
describe("verdict vocabulary", () => {
  it("covers every classification, in severity order", () => {
    expect(CLASSIFICATION_ORDER).toEqual(["likely_benign", "suspicious", "high_risk"]);
  });

  it("states the backend's band edges", () => {
    expect(CLASSIFICATION_META.likely_benign.range).toBe("Score 0–49");
    expect(CLASSIFICATION_META.suspicious.range).toBe("Score 50–79");
    expect(CLASSIFICATION_META.high_risk.range).toBe("Score 80–100");
  });

  it.each(CLASSIFICATION_ORDER)("gives %s a label, icon, headline and meaning", (c) => {
    const m = CLASSIFICATION_META[c];
    expect(m.label.length).toBeGreaterThan(0);
    expect(m.icon).toBeTruthy();
    expect(m.headline.length).toBeGreaterThan(0);
    expect(m.meaning.length).toBeGreaterThan(20);
  });

  it("never calls a benign verdict safe", () => {
    expect(CLASSIFICATION_META.likely_benign.meaning).toMatch(/not a guarantee/i);
  });
});
