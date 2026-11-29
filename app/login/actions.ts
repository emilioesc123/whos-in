"use server";

import { redirect } from "next/navigation";
import { safeNext } from "@/lib/safe-next";
import { createAdminClient } from "@/lib/supabase/admin";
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

// Demo sign-up: any name, any email (even made up) and a password.
// With SUPABASE_SERVICE_ROLE_KEY set, the account is created through the admin
// API as already confirmed. That accepts made-up domains, which Supabase's
// public sign-up rejects ("Email address is invalid"), and never sends email.
// Set DEMO_SIGNUP=closed to turn sign-up off.
export async function signUp(_prev: LoginState, form: FormData): Promise<LoginState> {
  if (process.env.DEMO_SIGNUP === "closed") return { error: "Sign-up is closed right now." };

  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name) return { error: "Tell us your name." };
  if (name.length > 40) return { error: "Keep your name under 40 characters." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120)
    return { error: "Enter an email, e.g. alex@demo.com. It can be made up." };
  if (password.length < 6) return { error: "Use at least 6 characters for the password." };
  if (password.length > 72) return { error: "Keep the password under 72 characters." };

  const supabase = await createClient();
  const admin = createAdminClient();

  if (admin) {
    const { error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: name },
    });
    if (error) {
      const m = error.message.toLowerCase();
      if (m.includes("already") || error.status === 422)
        return { error: "That email already has an account. Sign in instead, or use another email." };
      console.error("signUp: admin createUser failed", error);
      return { error: "Could not create the account. Try another email." };
    }
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      const m = signInError.message.toLowerCase();
      if (m.includes("rate limit") || signInError.status === 429)
        return { error: "Account created, but too many sign-ins right now. Wait a minute, then use Sign in." };
      return { error: `Account created, but signing in failed: ${signInError.message}` };
    }
  } else {
    // Fallback without the admin key: Supabase's public sign-up. It needs
    // "Confirm email" off, and it rejects domains that cannot receive email.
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
      if (m.includes("invalid"))
        return { error: "Supabase rejected this email. Ask the team to add SUPABASE_SERVICE_ROLE_KEY in Vercel so made-up emails work." };
      return { error: error.message };
    }
    if (!data.session) {
      return { error: "This account needs email confirmation. Ask the team to turn off \"Confirm email\" in Supabase." };
    }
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
