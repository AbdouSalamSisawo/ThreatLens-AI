/* Client-side URL checks. They mirror the server's rules so obvious mistakes
   never leave the browser; the server still re-validates everything. */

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
