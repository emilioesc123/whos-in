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
  type Plan,
} from "@/lib/plans";
import { CategoryIcon, IconSearch } from "./icons";
import { LeaveButton } from "./leave-button";
import { PlanRow } from "./plan-card";

type Filters = {
  q: string;
  category: Category | "all";
  day: "any" | "today" | "tomorrow";
  placesLeft: boolean;
  hideClosed: boolean;
  mineOnly: boolean;
};

const DEFAULTS: Filters = {
  q: "",
  category: "all",
  day: "any",
  placesLeft: false,
  hideClosed: true,
  mineOnly: false,
};

type Props = {
  plans: Plan[];
  now: number;
  userId: string;
  busy: Set<string>;
  onLeave: (plan: Plan) => void;
};

export function PlanList({ plans, now, userId, busy, onLeave }: Props) {
  const [f, setF] = useState<Filters>(DEFAULTS);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => setF((prev) => ({ ...prev, [k]: v }));

  const q = f.q.trim().toLowerCase();
  const shown = plans.filter((p) => {
    if (q && !`${p.activity} ${p.area} ${p.venue_note ?? ""} ${p.level ?? ""}`.toLowerCase().includes(q)) return false;
    if (f.category !== "all" && p.category !== f.category) return false;
    if (f.day !== "any" && hkDayOffset(p.starts_at, now) !== (f.day === "today" ? 0 : 1)) return false;
    if (f.placesLeft && joinedCount(p) >= p.capacity) return false;
    if (f.hideClosed && isExpired(p, now) && p.status !== "confirmed") return false;
    if (f.mineOnly && p.host_id !== userId && !isActiveState(myState(p, userId))) return false;
    return true;
  });

  // Group by Hong Kong day, earliest first.
  const byDay = new Map<string, Plan[]>();
  for (const p of [...shown].sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))) {
    const key = hkDayKey(p.starts_at);
    byDay.set(key, [...(byDay.get(key) ?? []), p]);
  }
  const groups = [...byDay].map(([key, list]) => ({ key, label: hkDayLabel(list[0].starts_at, now), plans: list }));

  const changed = JSON.stringify(f) !== JSON.stringify(DEFAULTS);

  return (
    <div className="stack">
      <div className="filters">
        <label className="search">
          <IconSearch size={18} />
          <input
            type="search"
            placeholder="Search activity or place"
            value={f.q}
            onChange={(e) => set("q", e.target.value)}
            aria-label="Search plans"
          />
        </label>
        <div className="chip-scroll" role="group" aria-label="Category">
          <button className={`chip-button${f.category === "all" ? " on" : ""}`} aria-pressed={f.category === "all"} onClick={() => set("category", "all")}>
            All
          </button>
          {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
            <button
              key={c}
              className={`chip-button${f.category === c ? " on" : ""}`}
              style={{ "--cat": CATEGORY_COLOR[c] } as React.CSSProperties}
              aria-pressed={f.category === c}
              onClick={() => set("category", c)}
            >
              <CategoryIcon category={c} size={15} />
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
        <div className="chip-scroll" role="group" aria-label="More filters">
          {(["today", "tomorrow"] as const).map((d) => (
            <button
              key={d}
              className={`chip-button${f.day === d ? " on" : ""}`}
              aria-pressed={f.day === d}
              onClick={() => set("day", f.day === d ? "any" : d)}
            >
              {d === "today" ? "Today" : "Tomorrow"}
            </button>
          ))}
          <button className={`chip-button${f.placesLeft ? " on" : ""}`} aria-pressed={f.placesLeft} onClick={() => set("placesLeft", !f.placesLeft)}>
            Places left
          </button>
          <button className={`chip-button${f.mineOnly ? " on" : ""}`} aria-pressed={f.mineOnly} onClick={() => set("mineOnly", !f.mineOnly)}>
            My plans
          </button>
          <button className={`chip-button${!f.hideClosed ? " on" : ""}`} aria-pressed={!f.hideClosed} onClick={() => set("hideClosed", !f.hideClosed)}>
            Show closed
          </button>
        </div>
      </div>

      <div className="row list-count">
        <span className="muted small">
          {shown.length} plan{shown.length === 1 ? "" : "s"}
        </span>
        {changed && (
          <button className="text-button" onClick={() => setF(DEFAULTS)}>
            Reset filters
          </button>
        )}
      </div>

      {shown.length === 0 && (
        <div className="card empty">
          <h2>No plans match</h2>
          <p className="muted">Try another filter, or post your own plan.</p>
        </div>
      )}

      {groups.map((g) => (
        <section key={g.key} className="day-group">
          <h2 className="day-title">{g.label}</h2>
          {g.plans.map((p) => {
            const mine = myState(p, userId);
            return (
              <div key={p.id} className="list-item">
                <Link href={`/plans/${p.id}`} className="plan-link">
                  <PlanRow plan={p} now={now} mine={mine} hosting={p.host_id === userId} />
                </Link>
                {mine && isActiveState(mine) && (
                  <LeaveButton small state={mine} pending={busy.has(`leave:${p.id}`)} onLeave={() => onLeave(p)} />
                )}
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}
