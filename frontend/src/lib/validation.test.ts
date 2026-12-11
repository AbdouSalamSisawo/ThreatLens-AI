import { describe, expect, it } from "vitest";
import { validateUrlInput } from "./validation";

describe("validateUrlInput", () => {
  it.each([
    "https://example.com",
    "http://example.com/path?q=1",
    "example.com",
    "sub.example.co.uk/login",
    "example.com:8080/page",
    "  https://example.com/trimmed  ",
  ])("accepts %s", (url) => {
    expect(validateUrlInput(url)).toBeNull();
  });

  it("asks for input when empty or whitespace", () => {
    expect(validateUrlInput("")).toMatch(/paste a link/i);
    expect(validateUrlInput("   ")).toMatch(/paste a link/i);
  });

  it.each(["javascript:alert(1)", "data:text/html,hi", "mailto:a@b.co", "ftp://example.com/file"])(
    "refuses the non-web scheme in %s before it reaches the server",
    (url) => {
      const message = validateUrlInput(url);
      expect(message).toMatch(/http:\/\/ or https:\/\//);
    },
  );

  it("refuses links containing spaces", () => {
    expect(validateUrlInput("https://exa mple.com")).toMatch(/spaces/i);
  });

  it("refuses links longer than the server limit", () => {
    expect(validateUrlInput("https://example.com/" + "a".repeat(2048))).toMatch(/2,048/);
    expect(validateUrlInput("https://example.com/" + "a".repeat(2000))).toBeNull();
  });
});
