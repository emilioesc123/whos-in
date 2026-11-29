"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CATEGORY_GRADIENT, hkClock, hkDayLabel, splitTitle, type Plan } from "@/lib/plans";
import { IconCalendar, IconShare } from "./icons";
import { Lottie } from "./lottie-player";
import { Mascot } from "./mascot";
import { NotoEmoji } from "./noto-emoji";
import { play } from "./sounds";
import { addToCalendar, sharePlan } from "./plan-links";
import { Avatar } from "./plan-card";

export type CelebrationKind = "joined" | "waitlisted" | "requested" | "promoted" | "approved";

const COPY: Record<CelebrationKind, { title: string; sub: string }> = {
  joined: { title: "You're in!", sub: "Your place is saved. See you there." },
  promoted: { title: "A place opened up!", sub: "Someone left and you moved in from the waiting list." },
  approved: { title: "You're approved!", sub: "The host let you in." },
  waitlisted: { title: "You're on the waiting list", sub: "It's full right now. If someone leaves, you move in automatically." },
  requested: { title: "Request sent", sub: "The host needs to approve you. We'll update this live." },
};

const CONFETTI = ["#ff4d8d", "#ffb020", "#21d07a", "#3b82f6", "#a855f7", "#ffffff"];

// Deterministic "random" so render stays pure.
// Rounded so server and browser render the same numbers.
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

export function Celebration({
  kind,
  plan,
  now,
  myName,
  myId,
  onClose,
  inPlan,
}: {
  kind: CelebrationKind;
  plan: Plan;
  now: number;
  myName: string;
  myId?: string;
  onClose: () => void;
  inPlan?: boolean; // shown on the plan page itself
}) {
  const { title } = splitTitle(plan.activity);
  const [c1, c2] = CATEGORY_GRADIENT[plan.category] ?? ["#6366f1", "#ec4899"];
  const happy = kind === "joined" || kind === "promoted" || kind === "approved";
  const copy = COPY[kind];
  const [note, setNote] = useState<string | null>(null);
  const share = async () => {
    const r = await sharePlan(plan, now);
    setNote(r === "copied" ? "Link copied!" : r === "failed" ? "Could not share" : null);
  };

  useEffect(() => {
    play(happy ? "chime" : "plop");
    // Once per celebration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className={`celebrate ${happy ? "happy" : kind}`}
      style={{ "--c1": c1, "--c2": c2 } as React.CSSProperties}
      role="dialog"
      aria-modal="true"
      aria-labelledby="celebrate-title"
    >
      {happy && (
        <div className="confetti" aria-hidden>
          {Array.from({ length: 42 }, (_, i) => (
            <i
              key={i}
              style={
                {
                  "--x": `${(rnd(i, 1) * 100).toFixed(1)}%`,
                  "--d": `${(rnd(i, 2) * 0.9).toFixed(2)}s`,
                  "--t": `${(2.2 + rnd(i, 3) * 1.6).toFixed(2)}s`,
                  "--r": `${Math.round(rnd(i, 4) * 720 - 360)}deg`,
                  "--s": `${Math.round(rnd(i, 5) * 60 - 30)}px`,
                  background: CONFETTI[i % CONFETTI.length],
                  width: `${(6 + rnd(i, 6) * 6).toFixed(1)}px`,
                  height: `${(10 + rnd(i, 7) * 8).toFixed(1)}px`,
                  borderRadius: i % 3 === 0 ? "50%" : "2px",
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {happy && (
        <div className="celebrate-mascot" aria-hidden>
          <Mascot pose="cheer" size={120} colors={["#ffffff", "#ffe3ef"]} outfit={plan.category} />
        </div>
      )}

      <div className="celebrate-body">
        {happy ? (
          <div className="celebrate-faces" aria-hidden>
            <span className="face left">
              <Avatar userId={myId} name={myName} size={88} you />
            </span>
            <span className="face-icon">
              <Lottie name="success" size={74} loop={false} />
            </span>
            <span className="face right">
              <Avatar userId={plan.host_id} name={plan.host?.display_name} size={88} />
            </span>
          </div>
        ) : (
          <div className="celebrate-duo" aria-hidden>
            <Lottie name={kind === "waitlisted" ? "waiting" : "sent"} size={120} />
            <Mascot pose={kind === "waitlisted" ? "wait" : "sent"} size={130} colors={["#ffffff", "#e9e3ff"]} outfit={plan.category} />
          </div>
        )}

        <h2 id="celebrate-title" className="celebrate-title">
          {copy.title}
          {happy && (
            <span className="title-emoji">
              <NotoEmoji name="party" size={46} />
            </span>
          )}
        </h2>
        <p className="celebrate-plan">
          {title} · {hkDayLabel(plan.starts_at, now)} {hkClock(plan.starts_at)}
        </p>
        <p className="celebrate-sub">{copy.sub}</p>

        <div className="celebrate-mini">
          {happy && (
            <button className="mini-btn" onClick={() => addToCalendar(plan)}>
              <IconCalendar size={18} />
              Add to calendar
            </button>
          )}
          <button className="mini-btn" onClick={share}>
            <IconShare size={18} />
            Invite friends
          </button>
        </div>
        {note && <p className="celebrate-note">{note}</p>}

        <div className="celebrate-actions">
          {inPlan ? (
            <>
              <button className="button white" onClick={onClose} autoFocus>
                Done
              </button>
              <Link href="/" className="button ghost-white">
                Back to Discover
              </Link>
            </>
          ) : (
            <>
              <Link href={`/plans/${plan.id}`} className="button white" onClick={onClose}>
                Open plan
              </Link>
              <button className="button ghost-white" onClick={onClose} autoFocus>
                Keep swiping
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
