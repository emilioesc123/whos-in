"use client";

// Small shared pieces: avatar, capacity ring and the compact plan row.
import {
  CATEGORY_COLOR,
  STATE_LABEL,
  hkClock,
  initials,
  minutesToDeadline,
  peopleIn,
  splitTitle,
  statusInfo,
  type ParticipationState,
  type Plan,
} from "@/lib/plans";
import { useExtras } from "./extras-store";
import { CategoryIcon, IconChevronRight } from "./icons";

export function Avatar({
  name,
  size = 32,
  you,
  userId,
}: {
  name: string | null | undefined;
  size?: number;
  you?: boolean;
  userId?: string | null; // shows the profile photo when there is one
}) {
  const extras = useExtras(userId);
  const photo = extras?.avatar_url;
  return (
    <span
      className={`avatar${you ? " you" : ""}${photo ? " photo" : ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
      title={name ?? undefined}
    >
      {photo ? (
        // eslint-disable-next-line @next/next/no-img-element -- small remote avatar from Supabase Storage
        <img src={photo} alt="" width={size} height={size} loading="lazy" />
      ) : (
        initials(name)
      )}
    </span>
  );
}

export function MineBadges({ mine, hosting }: { mine?: ParticipationState | null; hosting?: boolean }) {
  if (!hosting && (!mine || mine === "left")) return null;
  return (
    <span className="badges">
      {hosting && <span className="pill hosting">Hosting</span>}
      {mine && mine !== "left" && <span className={`pill ${mine}`}>{STATE_LABEL[mine]}</span>}
    </span>
  );
}

// Progress ring with "3/5" inside.
export function CapacityRing({ plan, size = 48 }: { plan: Plan; size?: number }) {
  const joined = peopleIn(plan, "joined").length;
  const r = 20;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, joined / plan.capacity);
  return (
    <span
      className={`ring${frac >= 1 ? " full" : ""}`}
      style={{ width: size, height: size, "--cat": CATEGORY_COLOR[plan.category] } as React.CSSProperties}
      aria-label={`${joined} of ${plan.capacity} places filled`}
    >
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>
        <circle cx="24" cy="24" r={r} className="ring-bg" />
        {frac > 0 && (
          <circle
            cx="24"
            cy="24"
            r={r}
            className="ring-fg"
            strokeDasharray={`${c * frac} ${c}`}
            transform="rotate(-90 24 24)"
          />
        )}
      </svg>
      <span className="ring-label">
        {joined}/{plan.capacity}
      </span>
    </span>
  );
}

// Compact iOS-style row for lists.
export function PlanRow({
  plan,
  now,
  mine,
  hosting,
}: {
  plan: Plan;
  now: number;
  mine?: ParticipationState | null;
  hosting?: boolean;
}) {
  const { isTest, title } = splitTitle(plan.activity);
  const status = statusInfo(plan, now);
  const left = minutesToDeadline(plan, now);
  const urgent = left !== null && left < 60 && plan.status === "open";
  return (
    <article className="pr" style={{ "--cat": CATEGORY_COLOR[plan.category] } as React.CSSProperties}>
      <span className="pr-icon">
        <CategoryIcon category={plan.category} size={22} />
      </span>
      <div className="pr-main">
        <h3 className="pr-title">
          {title}
          {isTest && <span className="test-tag">TEST</span>}
        </h3>
        <p className="pr-meta">
          <strong>{hkClock(plan.starts_at)}</strong> · {plan.area}
        </p>
        <p className="pr-tags">
          <span className={`status ${status.tone}`}>{status.label}</span>
          {urgent && <span className="pill urgent">{left} min to join</span>}
          <MineBadges mine={mine} hosting={hosting} />
        </p>
      </div>
      <CapacityRing plan={plan} size={46} />
      <IconChevronRight size={16} className="pr-chev" />
    </article>
  );
}
