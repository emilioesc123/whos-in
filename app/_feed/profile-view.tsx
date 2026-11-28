"use client";

import Link from "next/link";
import { myState, peopleIn, splitTitle, type Plan } from "@/lib/plans";
import { signOut } from "../login/actions";
import { IconBell, IconChevronRight, IconLogout, IconPlus } from "./icons";
import { Avatar } from "./plan-card";

type Props = {
  plans: Plan[];
  userId: string;
  name: string;
  email: string;
  isTest: boolean;
};

export function ProfileView({ plans, userId, name, email, isTest }: Props) {
  const count = (st: string) => plans.filter((p) => myState(p, userId) === st).length;
  const hosting = plans.filter((p) => p.host_id === userId);
  const pending = hosting
    .map((p) => ({ plan: p, n: peopleIn(p, "requested").length }))
    .filter((x) => x.n > 0);

  return (
    <div className="tab-page">
      <section className="profile-hero">
        <Avatar name={name} size={84} you />
        <h1 className="profile-name">
          {name}
          {isTest && <span className="badge">TEST</span>}
        </h1>
        <p className="profile-sub">{isTest ? `Test account · ${email}` : email}</p>
        <div className="profile-stats">
          <div>
            <strong>{count("joined")}</strong>
            <span>You&apos;re in</span>
          </div>
          <div>
            <strong>{count("waitlisted") + count("requested")}</strong>
            <span>Waiting</span>
          </div>
          <div>
            <strong>{hosting.length}</strong>
            <span>Hosting</span>
          </div>
        </div>
      </section>

      {pending.length > 0 && (
        <section className="group">
          <h2 className="section-title">
            <IconBell size={15} /> Requests to approve
          </h2>
          <div className="inset">
            {pending.map(({ plan, n }) => (
              <Link key={plan.id} href={`/plans/${plan.id}`} className="inset-row">
                <span className="inset-main">
                  <strong>{splitTitle(plan.activity).title}</strong>
                  <span className="muted small">
                    {n} request{n === 1 ? "" : "s"} waiting for you
                  </span>
                </span>
                <span className="dot-badge">{n}</span>
                <IconChevronRight size={16} className="muted" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="group">
        <div className="inset">
          <Link href="/new" className="inset-row">
            <span className="inset-icon grad-bg">
              <IconPlus size={18} />
            </span>
            <span className="inset-main">
              <strong>Post a plan</strong>
              <span className="muted small">Describe it in plain English, we fill the form</span>
            </span>
            <IconChevronRight size={16} className="muted" />
          </Link>
          <form action={signOut} className="inset-form">
            <button className="inset-row danger-row">
              <span className="inset-icon danger-bg">
                <IconLogout size={18} />
              </span>
              <span className="inset-main">
                <strong>Sign out</strong>
              </span>
            </button>
          </form>
        </div>
      </section>

      <p className="muted small center fine-print">
        Who&apos;s In? · SEEM3680 Group 02 prototype.
        {isTest && " Plans and people marked TEST are simulated."}
      </p>
    </div>
  );
}
