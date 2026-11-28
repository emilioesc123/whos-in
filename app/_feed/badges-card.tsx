"use client";

import { useState } from "react";
import type { Badge } from "@/lib/badges";

export function BadgesCard({ badges }: { badges: Badge[] }) {
  const [open, setOpen] = useState<Badge | null>(null);
  const earned = badges.filter((b) => b.have >= b.need).length;
  return (
    <section className="group">
      <h2 className="section-title">
        🏅 Badges <span className="count">{earned}/{badges.length}</span>
      </h2>
      <div className="inset badges-card">
        <div className="badge-grid">
          {badges.map((b) => {
            const got = b.have >= b.need;
            return (
              <button
                key={b.id}
                className={`badge-tile${got ? " got" : ""}${open?.id === b.id ? " sel" : ""}`}
                onClick={() => setOpen(open?.id === b.id ? null : b)}
                aria-label={`${b.name}: ${got ? "earned" : `${b.have} of ${b.need}`}`}
              >
                <span className="badge-emoji">{b.emoji}</span>
                <span className="badge-name">{b.name}</span>
                {!got && (
                  <span className="badge-progress">
                    <span style={{ width: `${(b.have / b.need) * 100}%` }} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {open && (
          <p className="badge-how">
            <strong>
              {open.emoji} {open.name}
            </strong>{" "}
            · {open.how}.{" "}
            {open.have >= open.need ? "Earned! 🎉" : `${open.have}/${open.need} so far.`}
          </p>
        )}
      </div>
    </section>
  );
}
