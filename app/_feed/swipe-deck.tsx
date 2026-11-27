"use client";

import { useRef, useState } from "react";
import type { Plan } from "@/lib/plans";
import { PlanCard } from "./plan-card";

const SWIPE_AT = 100; // px of horizontal drag that counts as a swipe
const TAP_SLOP = 8; // px of movement still treated as a tap
const FLY_MS = 220;

type Props = {
  plans: Plan[];
  now: number;
  onJoin: (plan: Plan) => void;
  onSkip: (plan: Plan) => void;
  onOpen: (plan: Plan) => void;
  onReset: () => void;
  skippedCount: number;
};

// Right = join, left = skip, tap = details. Buttons do the same for anyone
// who cannot or does not want to swipe.
export function SwipeDeck({ plans, now, onJoin, onSkip, onOpen, onReset, skippedCount }: Props) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<"left" | "right" | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);

  const top = plans[0];
  const next = plans[1];

  if (!top) {
    return (
      <div className="card empty">
        <h2>No more plans to swipe</h2>
        <p className="muted">New plans appear here live. You can also browse the list.</p>
        {skippedCount > 0 && (
          <button className="button secondary" onClick={onReset}>
            Show {skippedCount} skipped again
          </button>
        )}
      </div>
    );
  }

  const decide = (dir: "left" | "right") => {
    if (leaving) return;
    setLeaving(dir);
    setTimeout(() => {
      setLeaving(null);
      setDrag({ x: 0, y: 0, active: false });
      if (dir === "right") onJoin(top);
      else onSkip(top);
    }, FLY_MS);
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (leaving) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    const dx = e.clientX - start.current.x;
    const dy = e.clientY - start.current.y;
    start.current = null;
    if (dx > SWIPE_AT) return decide("right");
    if (dx < -SWIPE_AT) return decide("left");
    setDrag({ x: 0, y: 0, active: false });
    if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) onOpen(top);
  };
  const onPointerCancel = () => {
    start.current = null;
    setDrag({ x: 0, y: 0, active: false });
  };

  const x = leaving === "right" ? 600 : leaving === "left" ? -600 : drag.x;
  const style: React.CSSProperties = {
    transform: `translateX(${x}px) rotate(${x / 20}deg)`,
    transition: drag.active && !leaving ? "none" : `transform ${FLY_MS}ms ease-out`,
  };
  const hint = x > 40 ? "join" : x < -40 ? "skip" : null;

  return (
    <div className="deck">
      <div className="deck-stack">
        {next && (
          <div className="deck-card behind" aria-hidden>
            <PlanCard plan={next} now={now} />
          </div>
        )}
        <div
          key={top.id}
          className="deck-card top"
          style={style}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          role="group"
          aria-label={`Plan: ${top.activity}. Swipe right to join, left to skip, tap for details.`}
        >
          {hint && <div className={`swipe-hint ${hint}`}>{hint === "join" ? "JOIN" : "SKIP"}</div>}
          <PlanCard plan={top} now={now} />
        </div>
      </div>

      <div className="deck-actions">
        <button className="button secondary" onClick={() => decide("left")} disabled={!!leaving}>
          Skip
        </button>
        <button className="button secondary" onClick={() => onOpen(top)}>
          Details
        </button>
        <button className="button" onClick={() => decide("right")} disabled={!!leaving}>
          Join
        </button>
      </div>
      <p className="muted small center">
        {plans.length} plan{plans.length === 1 ? "" : "s"} left · swipe right to join, left to skip
      </p>
    </div>
  );
}
