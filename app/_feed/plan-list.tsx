"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  hkDayKey,
  hkDayLabel,
  hkDayOffset,
  isActiveState,
  isExpired,
  joinedCount,
  myState,
  type Category,
  type ParticipationState,
  type Plan,
} from "@/lib/plans";
import { CategoryIcon, IconPlus, IconSearch } from "./icons";
import { LeaveButton } from "./leave-button";
import { Mascot } from "./mascot";
import { PlanRow } from "./plan-card";

type Filters = {
  q: string;
  category: Category | "all";
  day: "any" | "today" | "tomorrow";
  placesLeft: boolean;
  showClosed: boolean;
};

const DEFAULTS: Filters = { q: "", category: "all", day: "any", placesLeft: false, showClosed: false };

type Props = {
  plans: Plan[];
  now: number;
  userId: string;
  busy: Set<string>;
  onLeave: (plan: Plan) => void;
  segment: "upcoming" | "mine";
  onSegment: (s: "upcoming" | "mine") => void;
};

const byStart = (a: Plan, b: Plan) => Date.parse(a.starts_at) - Date.parse(b.starts_at);

export function PlanList({ plans, now, userId, busy, onLeave, segment, onSegment }: Props) {
  const [f, setF] = useState<Filters>(DEFAULTS);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const row = (p: Plan, withLeave = true) => {
    const mine = myState(p, userId);
    return (
      <div key={p.id} className="list-item">
        <Link href={`/plans/${p.id}`} className="plan-link">
          <PlanRow plan={p} now={now} mine={mine} hosting={p.host_id === userId} />
        </Link>
        {withLeave && mine && isActiveState(mine) && Date.parse(p.starts_at) > now && (
          <LeaveButton small state={mine} pending={busy.has(`leave:${p.id}`)} onLeave={() => onLeave(p)} />
        )}
      </div>
    );
  };

  const segmented = (
    <div className="segmented" role="tablist" aria-label="Which plans">
      {(["upcoming", "mine"] as const).map((s) => (
        <button key={s} role="tab" aria-selected={segment === s} className={segment === s ? "on" : ""} onClick={() => onSegment(s)}>
          {s === "upcoming" ? "Upcoming" : "Mine"}
        </button>
      ))}
    </div>
  );

  if (segment === "mine") {
    const sections: { title: string; list: Plan[] }[] = [
      { title: "Hosting", list: plans.filter((p) => p.host_id === userId) },
      ...(["joined", "waitlisted", "requested"] as ParticipationState[]).map((st) => ({
        title: st === "joined" ? "You're in" : st === "waitlisted" ? "Waiting list" : "Requested",
        list: plans.filter((p) => myState(p, userId) === st),
      })),
    ].map((s) => ({ ...s, list: [...s.list].sort(byStart) }));
    const any = sections.some((s) => s.list.length > 0);
    return (
      <div className="tab-page">
        <h1 className="large-title">Plans</h1>
        {segmented}
        {!any && (
          <div className="empty-card">
            <Mascot pose="wave" size={120} />
            <h2>Nothing yet</h2>
            <p className="muted">Swipe right on a plan to join it, or post your own.</p>
            <Link href="/new" className="button grad">
              <IconPlus size={18} />
              Post a plan
            </Link>
          </div>
        )}
        {sections
          .filter((s) => s.list.length > 0)
          .map((s) => (
            <section key={s.title} className="day-group">
              <h2 className="section-title">
                {s.title} <span className="count">{s.list.length}</span>
              </h2>
              {s.list.map((p) => row(p))}
            </section>
          ))}
      </div>
    );
  }

  const q = f.q.trim().toLowerCase();
  const shown = plans.filter((p) => {
    if (q && !`${p.activity} ${p.area} ${p.venue_note ?? ""} ${p.level ?? ""}`.toLowerCase().includes(q)) return false;
    if (f.category !== "all" && p.category !== f.category) return false;
    if (f.day !== "any" && hkDayOffset(p.starts_at, now) !== (f.day === "today" ? 0 : 1)) return false;
    if (f.placesLeft && joinedCount(p) >= p.capacity) return false;
    if (!f.showClosed && (p.status === "cancelled" || (isExpired(p, now) && p.status !== "confirmed"))) return false;
    return true;
  });

  // Group by Hong Kong day, earliest first.
  const byDay = new Map<string, Plan[]>();
  for (const p of [...shown].sort(byStart)) {
    const key = hkDayKey(p.starts_at);
    byDay.set(key, [...(byDay.get(key) ?? []), p]);
  }
  const groups = [...byDay].map(([key, list]) => ({ key, label: hkDayLabel(list[0].starts_at, now), plans: list }));
  const changed = JSON.stringify(f) !== JSON.stringify(DEFAULTS);

  return (
    <div className="tab-page">
      <h1 className="large-title">Plans</h1>
      {segmented}

      <label className="search">
        <IconSearch size={17} />
        <input
          type="search"
          placeholder="Search activity or place"
          value={f.q}
          onChange={(e) => set("q", e.target.value)}
          aria-label="Search plans"
        />
      </label>

      <div className="chip-scroll" role="group" aria-label="Filters">
        {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
          <button
            key={c}
            className={`chip-button${f.category === c ? " on" : ""}`}
            style={{ "--cat": CATEGORY_COLOR[c] } as React.CSSProperties}
            aria-pressed={f.category === c}
            onClick={() => set("category", f.category === c ? "all" : c)}
          >
            <CategoryIcon category={c} size={15} />
            {CATEGORY_LABEL[c]}
          </button>
        ))}
        {(["today", "tomorrow"] as const).map((d) => (
          <button key={d} className={`chip-button${f.day === d ? " on" : ""}`} aria-pressed={f.day === d} onClick={() => set("day", f.day === d ? "any" : d)}>
            {d === "today" ? "Today" : "Tomorrow"}
          </button>
        ))}
        <button className={`chip-button${f.placesLeft ? " on" : ""}`} aria-pressed={f.placesLeft} onClick={() => set("placesLeft", !f.placesLeft)}>
          Places left
        </button>
        <button className={`chip-button${f.showClosed ? " on" : ""}`} aria-pressed={f.showClosed} onClick={() => set("showClosed", !f.showClosed)}>
          Show closed
        </button>
      </div>

      <div className="row list-count">
        <span className="muted small">
          {shown.length} plan{shown.length === 1 ? "" : "s"}
        </span>
        {changed && (
          <button className="text-button" onClick={() => setF(DEFAULTS)}>
            Reset
          </button>
        )}
      </div>

      {shown.length === 0 && (
        <div className="empty-card">
          <h2>No plans match</h2>
          <p className="muted">Try another filter, or post your own plan.</p>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.key} className="day-group">
          <h2 className="section-title">{g.label}</h2>
          {g.plans.map((p) => row(p))}
        </section>
      ))}
    </div>
  );
}
