// Where to go after signing in. Only paths inside this app are allowed
// ("/plans/..."), never another site ("//evil.com", "https://...").
export function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  if (value.startsWith("/login")) return "/";
  return value;
}
