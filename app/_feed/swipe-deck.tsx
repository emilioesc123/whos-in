"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CATEGORY_COLOR, CATEGORY_LABEL, interestScore, type Category, type Plan } from "@/lib/plans";
import { CategoryIcon, IconCheck, IconInfo, IconPlus, IconRewind, IconX } from "./icons";
import { Mascot } from "./mascot";
import { SwipeCard } from "./swipe-card";
import { play } from "./sounds";
import { useHaptic } from "./use-plan-actions";

const SWIPE_AT = 110; // px of drag that counts as a swipe
const FLICK_SPEED = 0.6; // px/ms: a fast flick also counts
const TAP_SLOP = 8; // px of movement still treated as a tap
const FLY_MS = 280;

type Props = {
  plans: Plan[];
  now: number;
  userId: string;
  interests: string[];
  category: Category | "all";
  onCategory: (c: Category | "all") => void;
  onJoin: (plan: Plan) => void;
  onSkip: (plan: Plan) => void;
  onOpen: (plan: Plan) => void;
  onRewind: () => void;
  canRewind: boolean;
  onReset: () => void;
  skippedCount: number;
};

// Right = join, left = skip, tap = details. The buttons and the arrow keys do
// the same for anyone who cannot or does not want to swipe.
export function SwipeDeck(props: Props) {
  const { plans, now, userId, interests, category, onCategory, onJoin, onSkip, onOpen, onRewind, canRewind, onReset, skippedCount } =
    props;
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const [leaving, setLeaving] = useState<"left" | "right" | null>(null);
  const start = useRef<{ x: number; y: number; id: number; t: number } | null>(null);
  const haptic = useHaptic();

  const top = plans[0];
  const next = plans[1];
  const third = plans[2];

  const decide = (dir: "left" | "right") => {
    if (leaving || !top) return;
    haptic(dir === "right" ? 18 : 10);
    play(dir === "right" ? "pop" : "swoosh");
    setLeaving(dir);
    const plan = top;
    setTimeout(() => {
      setLeaving(null);
      setDrag({ x: 0, y: 0, active: false });
      if (dir === "right") onJoin(plan);
      else onSkip(plan);
    }, FLY_MS);
  };

  // Arrow keys for demos on a laptop.
  const decideRef = useRef(decide);
  useEffect(() => {
    decideRef.current = decide;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA")) return;
      if (e.key === "ArrowRight") decideRef.current("right");
      if (e.key === "ArrowLeft") decideRef.current("left");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onPointerDown = (e: React.PointerEvent) => {
    if (leaving) return;
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId, t: e.timeStamp };
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ x: 0, y: 0, active: true });
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!start.current || start.current.id !== e.pointerId) return;
    setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    const dt = Math.max(1, e.timeStamp - s.t);
    const speed = dx / dt;
    start.current = null;
    if (dx > SWIPE_AT || (speed > FLICK_SPEED && dx > 40)) return decide("right");
    if (dx < -SWIPE_AT || (speed < -FLICK_SPEED && dx < -40)) return decide("left");
    setDrag({ x: 0, y: 0, active: false });
    if (Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP && top) onOpen(top);
  };
  const onPointerCancel = () => {
    start.current = null;
    setDrag({ x: 0, y: 0, active: false });
  };

  const x = leaving === "right" ? 640 : leaving === "left" ? -640 : drag.x;
  const y = leaving ? drag.y + 40 : drag.y * 0.35;
  const progress = Math.max(-1, Math.min(1, x / SWIPE_AT));
  const style: React.CSSProperties = {
    transform: `translate(${x}px, ${y}px) rotate(${x / 16}deg)`,
    transition: drag.active && !leaving ? "none" : `transform ${FLY_MS}ms cubic-bezier(.2,.8,.2,1)`,
  };
  const grow = Math.min(1, Math.abs(progress));

  const chips = (
    <div className="chip-scroll discover-chips" role="group" aria-label="Category">
      <button className={`chip-button${category === "all" ? " on" : ""}`} aria-pressed={category === "all"} onClick={() => onCategory("all")}>
        For you
      </button>
      {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
        <button
          key={c}
          className={`chip-button${category === c ? " on" : ""}`}
          style={{ "--cat": CATEGORY_COLOR[c] } as React.CSSProperties}
          aria-pressed={category === c}
          onClick={() => onCategory(c)}
        >
          <CategoryIcon category={c} size={15} />
          {CATEGORY_LABEL[c]}
        </button>
      ))}
    </div>
  );

  if (!top) {
    return (
      <div className="discover">
        {chips}
        <div className="deck-empty">
          <div className="radar" aria-hidden>
            <span />
            <span />
            <span />
            <div className="radar-mascot">
              <Mascot pose="think" size={120} />
            </div>
          </div>
          <h2>You&apos;re all caught up</h2>
          <p className="muted">New plans pop up here live. Post one and see who&apos;s in.</p>
          <div className="deck-empty-actions">
            <Link href="/new" className="button grad">
              <IconPlus size={18} />
              Post a plan
            </Link>
            {skippedCount > 0 && (
              <button className="button secondary" onClick={onReset}>
                See {skippedCount} skipped again
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="discover">
      {chips}
      <div className="deck-area">
        {third && (
          <div className="deck-card back2" aria-hidden>
            <SwipeCard plan={third} now={now} userId={userId} />
          </div>
        )}
        {next && (
          <div
            className="deck-card back1"
            aria-hidden
            style={{ transform: `scale(${0.94 + 0.06 * grow}) translateY(${14 - 14 * grow}px)` }}
          >
            <SwipeCard plan={next} now={now} userId={userId} />
          </div>
        )}
        <div
          key={top.id}
          className="deck-card front"
          style={style}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          role="group"
          aria-label={`Plan: ${top.activity}. Swipe right to join, left to skip, tap for details.`}
        >
          <div className="stamp join" style={{ opacity: Math.max(0, progress) * 1.2 }} aria-hidden>
            JOIN
          </div>
          <div className="stamp skip" style={{ opacity: Math.max(0, -progress) * 1.2 }} aria-hidden>
            SKIP
          </div>
          <SwipeCard plan={top} now={now} userId={userId} match={interestScore(top, interests) === 2} />
        </div>
      </div>

      <div className="deck-actions">
        <button className="round sm rewind" onClick={onRewind} disabled={!canRewind} aria-label="Undo last skip">
          <IconRewind size={20} />
        </button>
        <button
          className="round lg skip"
          onClick={() => decide("left")}
          disabled={!!leaving}
          aria-label="Skip"
          style={{ transform: progress < 0 ? `scale(${1 + 0.12 * grow})` : undefined }}
        >
          <IconX size={30} />
        </button>
        <button
          className="round lg join"
          onClick={() => decide("right")}
          disabled={!!leaving}
          aria-label="Join"
          style={{ transform: progress > 0 ? `scale(${1 + 0.12 * grow})` : undefined }}
        >
          <IconCheck size={32} />
        </button>
        <button className="round sm info" onClick={() => onOpen(top)} aria-label="Details">
          <IconInfo size={20} />
        </button>
      </div>
    </div>
  );
}
