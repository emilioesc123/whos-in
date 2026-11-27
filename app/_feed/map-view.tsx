"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { CAMPUS_CENTER, findPlace, spread } from "@/lib/places";
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  isActiveState,
  isExpired,
  joinedCount,
  myState,
  type Category,
  type Plan,
} from "@/lib/plans";
import { CategoryIcon } from "./icons";
import { PlanRow } from "./plan-card";
import type { MapPoint } from "./plan-map";

const PlanMap = dynamic(() => import("./plan-map"), {
  ssr: false,
  loading: () => <div className="map-box map-loading">Loading map…</div>,
});

type Props = {
  plans: Plan[];
  now: number;
  userId: string;
  busy: Set<string>;
  onJoin: (plan: Plan) => void;
};

export function MapView({ plans, now, userId, busy, onJoin }: Props) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Upcoming plans that are still worth showing.
  const live = plans.filter((p) => p.status !== "cancelled" && (!isExpired(p, now) || p.status === "confirmed"));

  const { points, unplaced } = useMemo(() => {
    const points: (MapPoint & { plan: Plan; placeName: string })[] = [];
    const unplaced: Plan[] = [];
    for (const p of live) {
      const place = findPlace(p.area, p.venue_note);
      if (!place) {
        unplaced.push(p);
        continue;
      }
      const [lat, lng] = spread(place, p.id);
      points.push({
        id: p.id,
        lat,
        lng,
        color: CATEGORY_COLOR[p.category] ?? "#64748b",
        label: `${joinedCount(p)}/${p.capacity}`,
        title: `${p.activity}, ${place.name}`,
        muted: p.status === "confirmed" && joinedCount(p) >= p.capacity,
        plan: p,
        placeName: place.name,
      });
    }
    return { points, unplaced };
    // `live` is rebuilt each render; plans and now are what it depends on.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plans, now]);

  const selected = points.find((p) => p.id === selectedId) ?? null;
  const sel = selected?.plan;
  const mine = sel ? myState(sel, userId) : null;
  const canJoin = sel && sel.host_id !== userId && !isActiveState(mine) && !isExpired(sel, now);

  return (
    <div className="map-view">
      <div className="map-wrap">
        <PlanMap
          className="map-box"
          points={points}
          center={CAMPUS_CENTER}
          zoom={15}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
        <div className="map-legend" aria-hidden>
          {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
            <span key={c} style={{ "--cat": CATEGORY_COLOR[c] } as React.CSSProperties}>
              <CategoryIcon category={c} size={13} />
              {CATEGORY_LABEL[c]}
            </span>
          ))}
        </div>
      </div>

      {sel && selected ? (
        <div className="map-sheet">
          <Link href={`/plans/${sel.id}`} className="plan-link">
            <PlanRow plan={sel} now={now} mine={mine} hosting={sel.host_id === userId} />
          </Link>
          <p className="muted small">Near {selected.placeName} (approximate location)</p>
          <div className="sheet-actions">
            <Link href={`/plans/${sel.id}`} className="button secondary">
              Details
            </Link>
            {canJoin && (
              <button className="button" disabled={busy.has(`join:${sel.id}`)} onClick={() => onJoin(sel)}>
                {busy.has(`join:${sel.id}`) ? "Joining..." : "Join"}
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="muted small center">
          {points.length > 0
            ? `${points.length} plan${points.length === 1 ? "" : "s"} on the map. Tap a pin to see it. Locations are approximate.`
            : "No upcoming plans with a known place yet."}
        </p>
      )}

      {unplaced.length > 0 && (
        <section className="day-group">
          <h2 className="day-title">Not on the map</h2>
          {unplaced.map((p) => (
            <Link key={p.id} href={`/plans/${p.id}`} className="plan-link">
              <PlanRow plan={p} now={now} mine={myState(p, userId)} hosting={p.host_id === userId} />
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
