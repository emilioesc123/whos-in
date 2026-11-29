import type { Metadata } from "next";
import { connection } from "next/server";
import { safeNext } from "@/lib/safe-next";
import { testAccountEmails } from "@/lib/test-accounts";
import "./login.css";
import { EmailAuth, TestAccountButtons } from "./login-forms";

export const metadata: Metadata = { title: "Sign in | Who's In?" };

// Rendered per request so env var changes apply without a rebuild.
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await connection();
  const target = safeNext((await searchParams).next);
  const next = target === "/" ? undefined : target;
  const emails = testAccountEmails();
  return (
    <main className="login">
      <section className="login-hero" aria-hidden>
        <span className="float-card f1">
          <span className="fc-icon sport" />Basketball 3v3<em>2/5</em>
        </span>
        <span className="float-card f2">
          <span className="fc-icon meal" />Hotpot dinner<em>3/4</em>
        </span>
        <span className="float-card f3">
          <span className="fc-icon study" />Study group<em>1/4</em>
        </span>
        <span className="float-card f4">
          <span className="fc-icon game" />Board games<em>4/6</em>
        </span>
      </section>

      <section className="login-brand">
        {/* eslint-disable-next-line @next/next/no-img-element -- Whoz logo (static SVG) */}
        <img className="login-logo" src="/whoz.svg" alt="" style={{ background: "none" }} />
        <h1>Who&apos;s In?</h1>
        <p>Short-notice plans on campus. Swipe right, you&apos;re in.</p>
      </section>

      <section className="login-sheet">
        {next?.startsWith("/plans/") && <p className="login-invite">Sign in to see the plan you were invited to.</p>}
        <EmailAuth next={next} />
        {emails.length > 0 && (
          <>
            <div className="login-divider">
              <span>or use a team account</span>
            </div>
            <TestAccountButtons emails={emails} next={next} />
          </>
        )}
        <p className="login-fine">SEEM3680 Group 02 prototype.</p>
      </section>
    </main>
  );
}
