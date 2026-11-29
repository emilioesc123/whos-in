// Where to go after signing in. Only paths inside this app are allowed
// ("/plans/..."), never another site ("//evil.com", "https://...").
// The value is parsed the way a browser would (which drops tabs and newlines,
// so "/\t/evil.com" becomes "//evil.com"), and must stay on our own origin.
const BASE = "http://whos-in.local";

export function safeNext(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE) return "/";
  if (url.pathname === "/login" || url.pathname.startsWith("/login/")) return "/";
  return url.pathname + url.search + url.hash;
}
