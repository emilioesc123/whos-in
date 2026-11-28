"use client";

import Link from "next/link";
import { useState } from "react";
import { CATEGORY_GRADIENT, isActiveState, myState, splitTitle, type Plan } from "@/lib/plans";
import { CategoryIcon, IconChat, IconX } from "./icons";

const AHEAD = 60 * 60_000; // show from 60 min before the start
const AFTER = 15 * 60_000; // until 15 min after it

// "Basketball starts in 25 min": my next plan (joined or hosting) about to start.
export function SoonBanner({ plans, userId, now }: { plans: Plan[]; userId: string; now: number }) {
  const [hidden, setHidden] = useState<Set<string>>(() => new Set());
  const next = plans
    .filter((p) => p.status !== "cancelled")
    .filter((p) => p.host_id === userId || myState(p, userId) === "joined")
    .filter((p) => {
      const d = Date.parse(p.starts_at) - now;
      return d <= AHEAD && d >= -AFTER && !hidden.has(p.id);
    })
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))[0];
  if (!next) return null;

  const mins = Math.round((Date.parse(next.starts_at) - now) / 60_000);
  const when = mins > 1 ? `starts in ${mins} min` : mins >= -1 ? "starts now" : `started ${-mins} min ago`;
  const [c1, c2] = CATEGORY_GRADIENT[next.category];
  const { title } = splitTitle(next.activity);
  const inChat = next.host_id === userId || isActiveState(myState(next, userId));

  return (
    <div className="soon" style={{ "--c1": c1, "--c2": c2 } as React.CSSProperties} role="status">
      <span className="soon-icon">
        <CategoryIcon category={next.category} size={20} />
        <span className="soon-dot" />
      </span>
      <Link href={`/plans/${next.id}`} className="soon-text">
        <strong>
          {title} {when}
        </strong>
        <span>{next.area}{next.venue_note ? ` · ${next.venue_note}` : ""}</span>
      </Link>
      {inChat && (
        <Link href={`/plans/${next.id}/chat`} className="soon-btn" aria-label="Open group chat">
          <IconChat size={18} />
        </Link>
      )}
      <button className="soon-x" onClick={() => setHidden((h) => new Set(h).add(next.id))} aria-label="Hide">
        <IconX size={14} />
      </button>
    </div>
  );
}
