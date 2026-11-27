"use client";

import { useRef, useState } from "react";
import type { Plan } from "@/lib/plans";
import { IconCheck, IconInfo, IconX } from "./icons";
import { PlanCard } from "./plan-card";

const SWIPE_AT = 100; // px of horizontal drag that counts as a swipe
const TAP_SLOP = 8; // px of movement still treated as a tap
const FLY_MS = 220;

type Props = {
  plans: Plan[];
  now: number;
  userId: string;
  onJoin: (plan: Plan) => void;
  onSkip: (plan: Plan) => void;
  onOpen: (plan: Plan) => void;
  onReset: () => void;
  skippedCount: number;
};

// Right = join, left = skip, tap = details. Buttons do the same for anyone
// who cannot or does not want to swipe.
export function SwipeDeck({ plans, now, userId, onJoin, onSkip, onOpen, onReset, skippedCount }: Props) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<"left" | "right" | null>(null);
  const start = useRef<{ x: number; y: number; id: number } | null>(null);

  const top = plans[0];
  const next = plans[1];
  const third = plans[2];

  if (!top) {
    return (
      <div className="card empty">
        <div className="empty-art" aria-hidden>
          <IconCheck size={34} />
        </div>
        <h2>You&apos;re all caught up</h2>
        <p className="muted">New plans appear here live. Try the list or the map too.</p>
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

  const progress = Math.max(-1, Math.min(1, x / SWIPE_AT));

  return (
    <div className="deck">
      <div className="deck-stack">
        {third && (
          <div className="deck-card behind2" aria-hidden>
            <PlanCard plan={third} now={now} userId={userId} />
          </div>
        )}
        {next && (
          <div className="deck-card behind" aria-hidden>
            <PlanCard plan={next} now={now} userId={userId} />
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
          <div className="swipe-hint join" style={{ opacity: Math.max(0, progress) }} aria-hidden>
            JOIN
          </div>
          <div className="swipe-hint skip" style={{ opacity: Math.max(0, -progress) }} aria-hidden>
            SKIP
          </div>
          <PlanCard plan={top} now={now} userId={userId} />
        </div>
      </div>

      <div className="deck-actions">
        <button className="round skip" onClick={() => decide("left")} disabled={!!leaving} aria-label="Skip">
          <IconX size={26} />
        </button>
        <button className="round info" onClick={() => onOpen(top)} aria-label="Details">
          <IconInfo size={22} />
        </button>
        <button className="round join" onClick={() => decide("right")} disabled={!!leaving} aria-label="Join">
          <IconCheck size={28} />
        </button>
      </div>
      <p className="muted small center">
        {plans.length} plan{plans.length === 1 ? "" : "s"} to go · swipe right to join, left to skip, tap for details
      </p>
    </div>
  );
}
