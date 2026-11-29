"use client";

import Link from "next/link";
import { Mascot } from "../_feed/mascot";

const CONFETTI = ["#ff4d8d", "#ffb020", "#21d07a", "#3b82f6", "#a855f7", "#ffffff"];

// Deterministic "random" so server and browser render the same confetti.
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function Posted({ planId }: { planId: string }) {
  const id = UUID.test(planId) ? planId : null;
  return (
    <div className="nw-posted" role="status">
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

      <div className="nw-posted-art" aria-hidden>
        <Mascot pose="cheer" size={130} colors={["#ffffff", "#ffe3ef"]} />
        <span className="nw-posted-plane">🚀</span>
      </div>

      <h1 className="nw-posted-title">Your plan is live!</h1>
      <p className="nw-posted-sub">Everyone can see it in Discover right now. It confirms on its own when enough people join.</p>

      <div className="nw-posted-actions">
        {id && (
          <Link href={`/plans/${id}`} className="button nw-white">
            Open my plan
          </Link>
        )}
        <Link href="/" className="button nw-ghost">
          Back to the feed
        </Link>
        <Link href="/new" className="nw-posted-again">
          Post another plan
        </Link>
      </div>
    </div>
  );
}
