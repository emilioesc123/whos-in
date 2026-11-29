"use client";

import { useActionState, useState } from "react";
import { signInAsTestAccount, signInWithPassword, signUp, type LoginState } from "./actions";

const initial: LoginState = {};

// "test3@whosin.test" -> "T3"
function initialsFor(email: string) {
  const local = email.split("@")[0] ?? "?";
  const digits = local.match(/\d+$/)?.[0];
  return (local[0] + (digits ?? local[1] ?? "")).toUpperCase();
}

export function TestAccountButtons({ emails, next }: { emails: string[]; next?: string }) {
  const [state, action, pending] = useActionState(signInAsTestAccount, initial);
  return (
    <div className="login-block">
      <div className="login-block-head">
        <h2>Demo accounts</h2>
        <span className="badge">TEST</span>
      </div>
      <p className="login-muted">Simulated users for the demo. Tap one to sign in.</p>
      <form action={action} className="test-grid">
        {next && <input type="hidden" name="next" value={next} />}
        {emails.map((email) => (
          <button key={email} name="email" value={email} disabled={pending} className="test-account" title={email}>
            <span className="test-avatar">{initialsFor(email)}</span>
            <span className="test-email">{email.split("@")[0]}</span>
          </button>
        ))}
      </form>
      {pending && <p className="login-muted">Signing in…</p>}
      {state.error && (
        <p className="login-error" role="alert">
          {state.error}
        </p>
      )}
    </div>
  );
}

// Email block with two tabs: create a demo account, or sign in to one.
export function EmailAuth({ next, defaultMode = "signup" }: { next?: string; defaultMode?: "signup" | "signin" }) {
  const [mode, setMode] = useState<"signup" | "signin">(defaultMode);
  return (
    <div className="login-block">
      <div className="auth-tabs" role="tablist" aria-label="Account">
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          className={mode === "signup" ? "on" : ""}
          onClick={() => setMode("signup")}
        >
          Create account
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          className={mode === "signin" ? "on" : ""}
          onClick={() => setMode("signin")}
        >
          Sign in
        </button>
        <span className={`auth-tabs-pill ${mode}`} aria-hidden />
      </div>
      {mode === "signup" ? <SignUpForm key="up" next={next} /> : <PasswordForm key="in" next={next} />}
    </div>
  );
}

function SignUpForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signUp, initial);
  return (
    <form action={action} className="login-form auth-panel">
      {next && <input type="hidden" name="next" value={next} />}
      <p className="login-muted">
        Takes 10 seconds. Any email works, even a made-up one: we never send emails. Demo accounts are labelled{" "}
        <span className="badge">TEST</span>
      </p>
      <label className="field">
        <span>Your name</span>
        <input name="name" autoComplete="nickname" placeholder="Alex" maxLength={40} required />
      </label>
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" inputMode="email" placeholder="alex@demo.com" required />
      </label>
      <label className="field">
        <span>Password</span>
        <input name="password" type="password" autoComplete="new-password" placeholder="At least 6 characters" minLength={6} required />
      </label>
      <button className="login-submit" disabled={pending}>
        {pending ? "Creating your account…" : "Create account and start"}
      </button>
      {state.error && (
        <p className="login-error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}

function PasswordForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signInWithPassword, initial);
  return (
    <form action={action} className="login-form auth-panel">
      {next && <input type="hidden" name="next" value={next} />}
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" inputMode="email" placeholder="alex@demo.com" required />
      </label>
      <label className="field">
        <span>Password</span>
        <input name="password" type="password" autoComplete="current-password" placeholder="••••••••" required />
      </label>
      <button className="login-submit" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      {state.error && (
        <p className="login-error" role="alert">
          {state.error}
        </p>
      )}
    </form>
  );
}
