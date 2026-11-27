import type { Metadata } from "next";
import { connection } from "next/server";
import { testAccountEmails } from "@/lib/test-accounts";
import { PasswordForm, TestAccountButtons } from "./login-forms";

export const metadata: Metadata = { title: "Sign in | Who's In?" };

// Rendered per request so env var changes apply without a rebuild.
export default async function LoginPage() {
  await connection();
  const emails = testAccountEmails();
  return (
    <main className="page">
      <header>
        <h1>Who&apos;s In?</h1>
        <p className="muted">Fill short-notice plans on campus.</p>
      </header>
      {emails.length > 0 && <TestAccountButtons emails={emails} />}
      <PasswordForm />
    </main>
  );
}
