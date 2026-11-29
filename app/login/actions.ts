"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";
import { testAccountEmails, testAccountPassword } from "@/lib/test-accounts";

export type LoginState = { error?: string };

export async function signInWithPassword(
  _prev: LoginState,
  form: FormData,
): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  redirect(safeNext(form.get("next")));
}

// One tap sign-in for demo test accounts. Only emails listed in
// TEST_ACCOUNT_EMAILS are accepted; the password never reaches the browser.
export async function signInAsTestAccount(
  _prev: LoginState,
  form: FormData,
): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = testAccountPassword();
  if (!password || !testAccountEmails().includes(email)) {
    return { error: "That is not a test account." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: `${email}: ${error.message}` };
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
