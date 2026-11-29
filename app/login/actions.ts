"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";
import { testAccountEmails, testAccountPassword } from "@/lib/test-accounts";

export type LoginState = { error?: string };

type Supabase = Awaited<ReturnType<typeof createClient>>;

// Every signed-in user needs a profiles row (plans and joins reference it).
// Created on sign-up; also repaired here if a sign-up stopped half-way.
async function ensureProfile(supabase: Supabase, fallbackName?: string) {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  if (!user) return;
  const { data: existing } = await supabase.from("profiles").select("id").eq("id", user.id).maybeSingle();
  if (existing) return;
  const meta = user.user_metadata as { display_name?: unknown } | undefined;
  const name =
    (typeof meta?.display_name === "string" && meta.display_name.trim()) ||
    fallbackName ||
    (user.email ?? "Guest").split("@")[0];
  // Self-made demo accounts are labelled like the other test accounts.
  const { error } = await supabase
    .from("profiles")
    .insert({ id: user.id, display_name: name.slice(0, 40), is_test: true });
  if (error && error.code !== "23505") console.error("ensureProfile failed", error);
}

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
  await ensureProfile(supabase);
  redirect(safeNext(form.get("next")));
}

// Demo sign-up: any name, any email (even made up) and a password. Needs
// "Confirm email" turned off in Supabase, so no email is ever sent.
export async function signUp(_prev: LoginState, form: FormData): Promise<LoginState> {
  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name) return { error: "Tell us your name." };
  if (name.length > 40) return { error: "Keep your name under 40 characters." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter an email, e.g. alex@demo.com. It can be made up." };
  if (password.length < 6) return { error: "Use at least 6 characters for the password." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { display_name: name } },
  });
  if (error) {
    const m = error.message.toLowerCase();
    if (m.includes("already registered") || m.includes("already exists"))
      return { error: "That email already has an account. Sign in instead." };
    if (m.includes("rate limit") || error.status === 429)
      return { error: "Too many sign-ups right now. Wait a minute and try again." };
    if (m.includes("signups not allowed") || m.includes("signup is disabled"))
      return { error: "Sign-up is closed right now." };
    return { error: error.message };
  }
  if (!data.session) {
    // Supabase returns no session when email confirmation is on.
    return { error: "This account needs email confirmation. Ask the team to turn off \"Confirm email\" in Supabase." };
  }
  await ensureProfile(supabase, name);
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
