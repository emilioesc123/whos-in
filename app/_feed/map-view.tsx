"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CAMPUS_CENTER, findPlace, spread } from "@/lib/places";
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  hkClock,
  hkDayLabel,
  isActiveState,
  isExpired,
  joinedCount,
  myState,
  splitTitle,
  statusInfo,
  type Category,
  type Plan,
} from "@/lib/plans";
import { CategoryIcon, IconLocate, IconPin } from "./icons";
import { Mascot } from "./mascot";
import { CapacityRing } from "./plan-card";
import type { MapPoint } from "./plan-map";

const PlanMap = dynamic(() => import("./plan-map"), {
  ssr: false,
  loading: () => <div className="map-full map-loading">Loading map…</div>,
});

const CAROUSEL_PAD = 190; // px of map hidden behind the cards

type Props = {
  plans: Plan[];
  now: number;
  userId: string;
  busy: Set<string>;
  onJoin: (plan: Plan) => void;
};

type Point = MapPoint & { plan: Plan; placeName: string };

export function MapView({ plans, now, userId, busy, onJoin }: Props) {
  const [category, setCategory] = useState<Category | "all">("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [recenter, setRecenter] = useState(0);
  const rail = useRef<HTMLDivElement>(null);
  const scrollingTo = useRef<string | null>(null);

  const { points, unplaced } = useMemo(() => {
    const points: Point[] = [];
    const unplaced: Plan[] = [];
    const live = plans
      .filter((p) => p.status !== "cancelled" && (!isExpired(p, now) || p.status === "confirmed"))
      .filter((p) => category === "all" || p.category === category)
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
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
        muted: joinedCount(p) >= p.capacity,
        plan: p,
        placeName: place.name,
      });
    }
    return { points, unplaced };
  }, [plans, now, category]);

  // Keep a valid selection: default to the first card.
  const selected = points.find((p) => p.id === selectedId) ?? points[0] ?? null;

  // Pin tapped -> bring its card to the middle of the rail.
  const selectPin = (id: string) => {
    setSelectedId(id);
    const card = rail.current?.querySelector<HTMLElement>(`[data-id="${id}"]`);
    if (card) {
      scrollingTo.current = id;
      card.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }
  };

  // Card swiped into the middle -> select its pin.
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      clearTimeout(t);
      t = setTimeout(() => {
        const mid = el.scrollLeft + el.clientWidth / 2;
        let best: { id: string; d: number } | null = null;
        for (const c of Array.from(el.children) as HTMLElement[]) {
          const id = c.dataset.id;
          if (!id) continue;
          const d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - mid);
          if (!best || d < best.d) best = { id, d };
        }
        if (!best) return;
        if (scrollingTo.current && scrollingTo.current !== best.id) return;
        scrollingTo.current = null;
        setSelectedId(best.id);
      }, 90);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(t);
      el.removeEventListener("scroll", onScroll);
    };
  }, [points.length]);

  return (
    <div className="map-screen">
      <PlanMap
        className="map-full"
        points={points}
        center={CAMPUS_CENTER}
        zoom={15}
        selectedId={selected?.id ?? null}
        onSelect={selectPin}
        recenter={recenter}
        bottomPad={CAROUSEL_PAD}
      />

      <div className="map-top">
        <div className="chip-scroll map-chips" role="group" aria-label="Category">
          <button className={`chip-button glass${category === "all" ? " on" : ""}`} aria-pressed={category === "all"} onClick={() => setCategory("all")}>
            All
          </button>
          {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
            <button
              key={c}
              className={`chip-button glass${category === c ? " on" : ""}`}
              style={{ "--cat": CATEGORY_COLOR[c] } as React.CSSProperties}
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
            >
              <CategoryIcon category={c} size={15} />
              {CATEGORY_LABEL[c]}
            </button>
          ))}
        </div>
      </div>

      <button className="map-fab" onClick={() => setRecenter((n) => n + 1)} aria-label="Show all plans">
        <IconLocate size={20} />
      </button>

      <div className="map-bottom">
        {points.length === 0 ? (
          <div className="map-card-empty">
            <Mascot pose="think" size={64} className="map-empty-mascot" />
            <strong>No plans on the map</strong>
            <span className="muted small">
              {unplaced.length > 0
                ? `${unplaced.length} plan${unplaced.length === 1 ? " has" : "s have"} a place we can't pin yet. See them in Plans.`
                : "Try another category or post a plan."}
            </span>
          </div>
        ) : (
          <div className="rail" ref={rail}>
            {points.map((pt) => {
              const p = pt.plan;
              const { isTest, title } = splitTitle(p.activity);
              const mine = myState(p, userId);
              const canJoin = p.host_id !== userId && !isActiveState(mine) && !isExpired(p, now);
              const status = statusInfo(p, now);
              const on = pt.id === selected?.id;
              return (
                <article
                  key={pt.id}
                  data-id={pt.id}
                  className={`rail-card${on ? " on" : ""}`}
                  style={{ "--cat": pt.color } as React.CSSProperties}
                  onClick={() => selectPin(pt.id)}
                >
                  <div className="rail-head">
                    <span className="rail-icon">
                      <CategoryIcon category={p.category} size={20} />
                    </span>
                    <div className="rail-text">
                      <h3>
                        {title}
                        {isTest && <span className="test-tag">TEST</span>}
                      </h3>
                      <p className="muted small">
                        <strong>
                          {hkDayLabel(p.starts_at, now)} {hkClock(p.starts_at)}
                        </strong>{" "}
                        · {status.tone === "open" ? status.label.replace(/^Open · /, "") : status.label}
                      </p>
                      <p className="muted small rail-place">
                        <IconPin size={13} /> {pt.placeName} · approx.
                      </p>
                    </div>
                    <CapacityRing plan={p} size={46} />
                  </div>
                  <div className="rail-actions">
                    <Link href={`/plans/${p.id}`} className="button secondary small" onClick={(e) => e.stopPropagation()}>
                      Details
                    </Link>
                    {canJoin ? (
                      <button
                        className="button small grad"
                        disabled={busy.has(`join:${p.id}`)}
                        onClick={(e) => {
                          e.stopPropagation();
                          onJoin(p);
                        }}
                      >
                        {busy.has(`join:${p.id}`) ? "Joining…" : "Join"}
                      </button>
                    ) : (
                      <span className={`pill ${mine ?? (p.host_id === userId ? "hosting" : "")}`}>
                        {p.host_id === userId
                          ? "Hosting"
                          : mine === "joined"
                            ? "You're in"
                            : mine === "waitlisted"
                              ? "Waiting list"
                              : mine === "requested"
                                ? "Requested"
                                : "Closed"}
                      </span>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
