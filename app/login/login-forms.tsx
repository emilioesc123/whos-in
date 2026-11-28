"use client";

import { useActionState } from "react";
import { signInAsTestAccount, signInWithPassword, type LoginState } from "./actions";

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

export function PasswordForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState(signInWithPassword, initial);
  return (
    <form action={action} className="login-block login-form">
      {next && <input type="hidden" name="next" value={next} />}
      <label className="field">
        <span>Email</span>
        <input name="email" type="email" autoComplete="email" inputMode="email" placeholder="you@link.cuhk.edu.hk" required />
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
