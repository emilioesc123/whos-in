"use client";

import { useId, useState } from "react";
import { TIER_NAMES, tierOf, type Badge, type BadgeIcon } from "@/lib/badges";

// Line icons drawn inside the medal (24x24, white stroke).
const ICONS: Record<BadgeIcon, React.ReactNode> = {
  flag: <path d="M6 21V4M6 4h11l-2 4 2 4H6" />,
  repeat: (
    <>
      <path d="M17 2l3 3-3 3" />
      <path d="M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3" />
      <path d="M20 13v2a4 4 0 0 1-4 4H4" />
    </>
  ),
  home: <path d="M3 11l9-7 9 7M5 10v10h5v-6h4v6h5V10" />,
  star: <path d="M12 3l2.7 5.6 6.2.9-4.5 4.3 1 6.1L12 17l-5.5 2.9 1-6.1L3 9.5l6.2-.9z" />,
  check: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8 12.3l2.7 2.7L16.5 9" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7 3v5c0 4.6-3 8.3-7 10-4-1.7-7-5.4-7-10V6z" />
      <path d="M9 12l2 2 4-4" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </>
  ),
  bolt: <path d="M13 2L4 14h7l-1 8 9-12h-7z" />,
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M3 19a6 6 0 0 1 12 0M16 4.6a3.2 3.2 0 0 1 0 6.3M17.5 13.5A6 6 0 0 1 21 19" />
    </>
  ),
};

// Metal colours per tier: locked, bronze, silver, gold.
const METAL: [string, string, string][] = [
  ["#d9d6e2", "#a9a4b8", "#8d879e"],
  ["#f0b27a", "#b8692e", "#8a4a1c"],
  ["#f4f6f9", "#b9c1cc", "#8892a0"],
  ["#ffe9a3", "#f2b705", "#c27c00"],
];

export function Medal({ badge, size = 58 }: { badge: Badge; size?: number }) {
  const id = useId().replace(/:/g, "");
  const tier = tierOf(badge);
  const [light, mid, dark] = METAL[tier];
  const hex = "M50 4 L90 27 L90 73 L50 96 L10 73 L10 27 Z";
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={`medal tier-${tier}`} aria-hidden>
      <defs>
        <linearGradient id={`m${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={hex} fill={`url(#m${id})`} />
      <path d={hex} fill="none" stroke={dark} strokeWidth="3" />
      <path d="M50 14 L81 32 L81 68 L50 86 L19 68 L19 32 Z" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2" />
      <path d="M50 4 L90 27 L90 50 L10 50 L10 27 Z" fill={`url(#s${id})`} />
      <g transform="translate(26 26) scale(2)" fill="none" stroke={tier ? "#fff" : "#f3f1f7"} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        {ICONS[badge.icon]}
      </g>
      {tier > 0 && <path className="medal-glint" d="M18 30 L34 21 L40 24 L24 33 Z" fill="rgba(255,255,255,0.6)" />}
    </svg>
  );
}

export function BadgesCard({ badges }: { badges: Badge[] }) {
  const [open, setOpen] = useState<Badge | null>(null);
  const earned = badges.filter((b) => tierOf(b) > 0).length;
  return (
    <section className="group">
      <h2 className="section-title">
        Badges <span className="count">{earned}/{badges.length}</span>
      </h2>
      <div className="inset badges-card">
        <div className="badge-grid">
          {badges.map((b) => {
            const tier = tierOf(b);
            const next = b.tiers.find((t) => b.have < t);
            return (
              <button
                key={b.id}
                className={`badge-tile${tier ? " got" : ""}${open?.id === b.id ? " sel" : ""}`}
                onClick={() => setOpen(open?.id === b.id ? null : b)}
                aria-label={`${b.name}: ${tier ? (b.tiers.length > 1 ? TIER_NAMES[tier - 1] : "earned") : "locked"}`}
              >
                <Medal badge={b} />
                <span className="badge-name">{b.name}</span>
                {next !== undefined && (
                  <span className="badge-progress">
                    <span style={{ width: `${Math.min(100, (b.have / next) * 100)}%` }} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {open && (
          <p className="badge-how">
            <strong>{open.name}</strong>
            {tierOf(open) > 0 && open.tiers.length > 1 && <span className={`tier-tag t${tierOf(open)}`}>{TIER_NAMES[tierOf(open) - 1]}</span>}
            {" · "}
            {open.how}.{" "}
            {(() => {
              const next = open.tiers.find((t) => open.have < t);
              return next === undefined ? "Complete." : `${Math.min(open.have, next)}/${next} to ${open.tiers.length > 1 ? TIER_NAMES[open.tiers.indexOf(next)] : "unlock"}.`;
            })()}
          </p>
        )}
      </div>
    </section>
  );
}
