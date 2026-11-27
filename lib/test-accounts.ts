import "server-only";

// Test accounts for the live demo. They are created in Supabase (task 2) and
// their profiles have is_test = true. Emails and the shared password come from
// server-only environment variables, never from the repo.
export function testAccountEmails(): string[] {
  if (!process.env.TEST_ACCOUNT_PASSWORD) return [];
  return (process.env.TEST_ACCOUNT_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export function testAccountPassword(): string | undefined {
  return process.env.TEST_ACCOUNT_PASSWORD || undefined;
}
