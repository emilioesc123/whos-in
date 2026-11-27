"use client";

import { useActionState } from "react";
import { signInAsTestAccount, signInWithPassword, type LoginState } from "./actions";

const initial: LoginState = {};

export function TestAccountButtons({ emails }: { emails: string[] }) {
  const [state, action, pending] = useActionState(signInAsTestAccount, initial);
  return (
    <section className="card">
      <h2>
        Test accounts <span className="badge">TEST</span>
      </h2>
      <p className="muted">Simulated users for the demo. Tap one to sign in.</p>
      <form action={action} className="stack">
        {emails.map((email) => (
          <button key={email} name="email" value={email} disabled={pending} className="button secondary">
            {email}
          </button>
        ))}
      </form>
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </section>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(signInWithPassword, initial);
  return (
    <section className="card">
      <h2>Sign in with email</h2>
      <form action={action} className="stack">
        <label>
          Email
          <input name="email" type="email" autoComplete="email" inputMode="email" required />
        </label>
        <label>
          Password
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        <button className="button" disabled={pending}>
          {pending ? "Signing in..." : "Sign in"}
        </button>
      </form>
      {state.error && <p className="error" role="alert">{state.error}</p>}
    </section>
  );
}
