"use client";

import Link from "next/link";
import { useState } from "react";
import {
  CATEGORY_LABEL,
  hkDayOffset,
  isExpired,
  joinedCount,
  isActiveState,
  myState,
  type Category,
  type Plan,
} from "@/lib/plans";
import { LeaveButton } from "./leave-button";
import { PlanCard } from "./plan-card";

type Filters = {
  category: Category | "all";
  day: "any" | "today" | "tomorrow";
  placesLeft: boolean;
  hideClosed: boolean;
  hideMine: boolean;
};

const DEFAULTS: Filters = {
  category: "all",
  day: "any",
  placesLeft: false,
  hideClosed: true,
  hideMine: false,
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

  const shown = plans.filter((p) => {
    if (f.category !== "all" && p.category !== f.category) return false;
    if (f.day !== "any" && hkDayOffset(p.starts_at, now) !== (f.day === "today" ? 0 : 1)) return false;
    if (f.placesLeft && joinedCount(p) >= p.capacity) return false;
    if (f.hideClosed && isExpired(p, now) && p.status !== "confirmed") return false;
    if (f.hideMine && p.host_id === userId) return false;
    return true;
  });

  return (
    <div className="stack">
      <div className="filters card">
        <div className="filter-row" role="group" aria-label="Category">
          {(["all", ...Object.keys(CATEGORY_LABEL)] as (Category | "all")[]).map((c) => (
            <button
              key={c}
              className={`chip-button${f.category === c ? " on" : ""}`}
              aria-pressed={f.category === c}
              onClick={() => set("category", c)}
            >
              {c === "all" ? "All" : CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
        <div className="filter-row" role="group" aria-label="Day">
          {(["any", "today", "tomorrow"] as const).map((d) => (
            <button
              key={d}
              className={`chip-button${f.day === d ? " on" : ""}`}
              aria-pressed={f.day === d}
              onClick={() => set("day", d)}
            >
              {d === "any" ? "Any day" : d === "today" ? "Today" : "Tomorrow"}
            </button>
          ))}
        </div>
        <div className="filter-row">
          <label className="check">
            <input type="checkbox" checked={f.placesLeft} onChange={(e) => set("placesLeft", e.target.checked)} />
            Places left
          </label>
          <label className="check">
            <input type="checkbox" checked={f.hideClosed} onChange={(e) => set("hideClosed", e.target.checked)} />
            Hide closed
          </label>
          <label className="check">
            <input type="checkbox" checked={f.hideMine} onChange={(e) => set("hideMine", e.target.checked)} />
            Hide my plans
          </label>
        </div>
      </div>

      {shown.length === 0 && <p className="muted center">No plans match these filters.</p>}
      {shown.map((p) => {
        const mine = myState(p, userId);
        return (
          <div key={p.id} className="list-item">
            <Link href={`/plans/${p.id}`} className="plan-link">
              <PlanCard plan={p} now={now} compact mine={mine} hosting={p.host_id === userId} />
            </Link>
            {mine && isActiveState(mine) && (
              <LeaveButton small state={mine} pending={busy.has(`leave:${p.id}`)} onLeave={() => onLeave(p)} />
            )}
          </div>
        );
      })}
    </div>
  );
}
