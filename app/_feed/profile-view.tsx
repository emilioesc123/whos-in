"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  CATEGORY_COLOR,
  INTERESTS,
  hkClock,
  hkDate,
  myState,
  peopleIn,
  rpcErrorMessage,
  splitTitle,
  type Plan,
} from "@/lib/plans";
import { createClient } from "@/lib/supabase/client";
import { signOut } from "../login/actions";
import { CategoryIcon, IconBell, IconCheck, IconChevronRight, IconHeart, IconLogout, IconPlus, IconSpark } from "./icons";
import { BadgesCard } from "./badges-card";
import { play, setSoundsOn, soundsOn } from "./sounds";
import { FriendsList } from "./friends-list";
import { MemoryAlbums } from "./memories";
import { Avatar } from "./plan-card";
import { FavoriteSongCard, PhotoButton } from "./profile-media";
import { computeBadges, type History } from "@/lib/badges";
import type { Toast } from "./use-plan-actions";

type Props = {
  plans: Plan[];
  userId: string;
  name: string;
  email: string;
  isTest: boolean;
  interests: string[];
  onInterests: (list: string[]) => void;
  attendancePlans: Plan[];
  onToast: (t: Toast) => void;
  onTutorial?: () => void;
  offline?: boolean; // local preview only
  history: History;
  friendIds: string[];
  knownNames: Map<string, string>;
  socialAvailable: boolean;
};

function SoundToggle() {
  // Read the saved choice after mount (localStorage is browser-only).
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setOn(soundsOn()), 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <button
      className="inset-row"
      role="switch"
      aria-checked={on ?? true}
      onClick={() => {
        const next = !(on ?? true);
        setSoundsOn(next);
        setOn(next);
        if (next) play("pop");
      }}
    >
      <span className="inset-icon sound-bg">{on === false ? "🔇" : "🔊"}</span>
      <span className="inset-main">
        <strong>Sounds</strong>
        <span className="muted small">Little pops when you join, match or send</span>
      </span>
      <span className={`switch${on === false ? "" : " on"}`} aria-hidden>
        <span />
      </span>
    </button>
  );
}

export function ProfileView(props: Props) {
  const { plans, userId, name, email, isTest, interests, onInterests, attendancePlans, onToast, onTutorial, offline } = props;
  const { history, friendIds, knownNames, socialAvailable } = props;
  const badges = computeBadges(history, friendIds.length);
  const [draft, setDraft] = useState<string[]>(interests);
  const [saving, setSaving] = useState(false);
  const dirty = [...draft].sort().join() !== [...interests].sort().join();

  const toggle = (n: string) => setDraft((d) => (d.includes(n) ? d.filter((x) => x !== n) : [...d, n]));
  const save = async () => {
    setSaving(true);
    const { error } = offline
      ? { error: null }
      : await createClient().from("profiles").update({ interests: draft }).eq("id", userId);
    setSaving(false);
    if (error) {
      onToast({ text: rpcErrorMessage(error.message, "profile"), tone: "bad" });
      return;
    }
    onInterests(draft);
    onToast({ text: "Interests saved. \"For you\" now puts matching plans first.", tone: "good" });
  };
  const count = (st: string) => plans.filter((p) => myState(p, userId) === st).length;
  const hosting = plans.filter((p) => p.host_id === userId);
  const pending = hosting
    .map((p) => ({ plan: p, n: peopleIn(p, "requested").length }))
    .filter((x) => x.n > 0);

  return (
    <div className="tab-page">
      <section className="profile-hero">
        <span className="hero-avatar">
          <Avatar userId={userId} name={name} size={84} you />
          {socialAvailable && <PhotoButton userId={userId} onToast={onToast} offline={offline} />}
        </span>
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

      <FavoriteSongCard userId={userId} onToast={onToast} offline={offline} />

      <MemoryAlbums offline={offline} />

      <BadgesCard badges={badges} />

      {socialAvailable && <FriendsList ids={friendIds} known={knownNames} offline={offline} />}

      {attendancePlans.length > 0 && (
        <section className="group">
          <h2 className="section-title">
            <IconCheck size={15} /> Mark attendance
          </h2>
          <div className="inset">
            {attendancePlans.map((plan) => {
              const n = plan.participations.filter((x) => x.state === "joined" && (x.attended === null || x.attended === undefined)).length;
              return (
                <Link key={plan.id} href={`/plans/${plan.id}`} className="inset-row">
                  <span className="inset-main">
                    <strong>{splitTitle(plan.activity).title}</strong>
                    <span className="muted small">
                      Started {hkDate(plan.starts_at)} {hkClock(plan.starts_at)} · {n} to mark
                    </span>
                  </span>
                  <span className="dot-badge">{n}</span>
                  <IconChevronRight size={16} className="muted" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="group">
        <h2 className="section-title">
          <IconHeart size={15} /> Interests
        </h2>
        <div className="inset interests-card">
          <p className="muted small">Pick what you like. Matching plans show first in &quot;For you&quot;.</p>
          <div className="interest-grid">
            {INTERESTS.map((it) => {
              const on = draft.includes(it.name);
              return (
                <button
                  key={it.name}
                  className={`interest${on ? " on" : ""}`}
                  style={{ "--cat": CATEGORY_COLOR[it.category] } as React.CSSProperties}
                  aria-pressed={on}
                  onClick={() => toggle(it.name)}
                >
                  <CategoryIcon category={it.category} size={14} />
                  {it.name}
                </button>
              );
            })}
          </div>
          {dirty && (
            <button className="button grad block" onClick={save} disabled={saving}>
              {saving ? "Saving…" : `Save interests (${draft.length})`}
            </button>
          )}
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
          <SoundToggle />
          {onTutorial && (
            <button className="inset-row" onClick={onTutorial}>
              <span className="inset-icon tut-bg">
                <IconSpark size={18} />
              </span>
              <span className="inset-main">
                <strong>How it works</strong>
                <span className="muted small">Watch the 3-step intro again</span>
              </span>
              <IconChevronRight size={16} className="muted" />
            </button>
          )}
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
        <br />
        Animated emoji by Google (Noto Emoji), CC BY 4.0. Song search by Apple. Weather by the Hong Kong Observatory.
      </p>
    </div>
  );
}
