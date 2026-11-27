import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  STATE_LABEL,
  formatCountdown,
  hkClock,
  hkDayLabel,
  initials,
  minutesToDeadline,
  peopleIn,
  statusInfo,
  type ParticipationState,
  type Plan,
} from "@/lib/plans";
import { CategoryIcon, IconClock, IconHourglass, IconLevel, IconPin } from "./icons";

type Props = {
  plan: Plan;
  now: number;
  mine?: ParticipationState | null;
  hosting?: boolean;
};

const catStyle = (plan: Plan) =>
  ({ "--cat": CATEGORY_COLOR[plan.category] ?? "#64748b" }) as React.CSSProperties;

export function Avatar({ name, size = 32, you }: { name: string | null | undefined; size?: number; you?: boolean }) {
  return (
    <span
      className={`avatar${you ? " you" : ""}`}
      style={{ width: size, height: size, fontSize: size * 0.38 }}
      title={name ?? undefined}
    >
      {initials(name)}
    </span>
  );
}

function MineBadges({ mine, hosting }: { mine?: ParticipationState | null; hosting?: boolean }) {
  if (!hosting && (!mine || mine === "left")) return null;
  return (
    <span className="badges">
      {hosting && <span className="pill hosting">Hosting</span>}
      {mine && mine !== "left" && <span className={`pill ${mine}`}>{STATE_LABEL[mine]}</span>}
    </span>
  );
}

// Places as seats: a filled avatar per joined person, an empty seat per free
// place. Big plans fall back to a bar.
function Seats({ plan, userId }: { plan: Plan; userId?: string }) {
  const joined = peopleIn(plan, "joined");
  const waiting = peopleIn(plan, "waitlisted").length;
  const pct = Math.min(100, Math.round((joined.length / plan.capacity) * 100));
  const minPct = Math.min(100, (plan.min_joiners / plan.capacity) * 100);
  const showSeats = plan.capacity <= 10;

  return (
    <div className="seats" aria-label={`${joined.length} of ${plan.capacity} places filled`}>
      <div className="seats-head">
        <strong>
          {joined.length} of {plan.capacity} places filled
        </strong>
        {waiting > 0 && <span className="waiting-tag">{waiting} waiting</span>}
      </div>
      {showSeats ? (
        <div className="seat-row">
          {Array.from({ length: plan.capacity }, (_, i) => {
            const p = joined[i];
            const isMin = i === plan.min_joiners - 1 && plan.min_joiners < plan.capacity;
            return (
              <span key={i} className={`seat${isMin ? " min" : ""}`}>
                {p ? (
                  <Avatar name={p.profile?.display_name} size={30} you={p.user_id === userId} />
                ) : (
                  <span className="seat-empty" />
                )}
              </span>
            );
          })}
        </div>
      ) : (
        <div className="bar">
          <div className="bar-fill" style={{ width: `${pct}%` }} />
          <div className="bar-min" style={{ left: `${minPct}%` }} />
        </div>
      )}
      <span className="muted small">
        Confirms at {plan.min_joiners}
        {plan.needs_approval ? " · host approves joiners" : ""}
      </span>
    </div>
  );
}

export function PlanCard({ plan, now, mine, hosting, userId }: Props & { userId?: string }) {
  const status = statusInfo(plan, now);
  const left = minutesToDeadline(plan, now);
  const urgent = left !== null && left < 60 && plan.status === "open";

  return (
    <article className="pc" style={catStyle(plan)}>
      <header className="pc-hero">
        <div className="pc-hero-top">
          <span className="pc-cat">
            <CategoryIcon category={plan.category} size={16} />
            {CATEGORY_LABEL[plan.category] ?? plan.category}
          </span>
          <span className={`status ${status.tone}`}>{status.label}</span>
        </div>
        <h3 className="pc-title">{plan.activity}</h3>
        <div className="pc-when">
          <IconClock size={16} />
          <span>
            {hkDayLabel(plan.starts_at, now)} · {hkClock(plan.starts_at)}
          </span>
          <span className="pc-when-sub">starts {formatCountdown(plan.starts_at, now)}</span>
        </div>
        <CategoryIcon category={plan.category} size={120} className="pc-watermark" />
      </header>

      <div className="pc-body">
        <ul className="pc-facts">
          <li>
            <IconPin size={17} />
            <span>
              <strong>{plan.area}</strong>
              {plan.venue_note && <span className="muted"> · {plan.venue_note}</span>}
            </span>
          </li>
          {plan.level && (
            <li>
              <IconLevel size={17} />
              <span>{plan.level}</span>
            </li>
          )}
          <li className={urgent ? "urgent" : ""}>
            <IconHourglass size={17} />
            <span>
              Join by {hkClock(plan.deadline)}
              {hkDayLabel(plan.deadline, now) !== "Today" && ` ${hkDayLabel(plan.deadline, now)}`}
              <span className={urgent ? "" : "muted"}> · {left === null ? "closed" : formatCountdown(plan.deadline, now).replace("in ", "") + " left"}</span>
            </span>
          </li>
        </ul>

        <Seats plan={plan} userId={userId} />

        <footer className="pc-foot">
          <span className="host">
            <Avatar name={plan.host?.display_name} size={26} />
            <span className="muted small">
              Hosted by <strong>{plan.host?.display_name ?? "someone"}</strong>
            </span>
          </span>
          <MineBadges mine={mine} hosting={hosting} />
        </footer>
      </div>
    </article>
  );
}

// Progress ring with "3/5" inside.
export function CapacityRing({ plan, size = 48 }: { plan: Plan; size?: number }) {
  const joined = peopleIn(plan, "joined").length;
  const r = 20;
  const c = 2 * Math.PI * r;
  const frac = Math.min(1, joined / plan.capacity);
  return (
    <span className="ring" style={{ width: size, height: size }} aria-label={`${joined} of ${plan.capacity} places filled`}>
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

// Compact row for the list and the map sheet.
export function PlanRow({ plan, now, mine, hosting }: Props) {
  const status = statusInfo(plan, now);
  const left = minutesToDeadline(plan, now);
  const urgent = left !== null && left < 60 && plan.status === "open";
  return (
    <article className="pr" style={catStyle(plan)}>
      <span className="pr-icon">
        <CategoryIcon category={plan.category} size={22} />
      </span>
      <div className="pr-main">
        <h3 className="pr-title">{plan.activity}</h3>
        <p className="pr-meta">
          <strong>{hkClock(plan.starts_at)}</strong> · {plan.area}
        </p>
        <p className="pr-tags">
          <span className={`status ${status.tone}`}>{status.label}</span>
          {urgent && <span className="pill urgent">{left} min to join</span>}
          <MineBadges mine={mine} hosting={hosting} />
        </p>
      </div>
      <CapacityRing plan={plan} />
    </article>
  );
}
