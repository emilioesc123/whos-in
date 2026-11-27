import {
  CATEGORY_LABEL,
  STATE_LABEL,
  formatCountdown,
  formatHkTime,
  joinedCount,
  statusInfo,
  waitlistCount,
  type ParticipationState,
  type Plan,
} from "@/lib/plans";

type Props = {
  plan: Plan;
  now: number;
  mine?: ParticipationState | null;
  hosting?: boolean;
  compact?: boolean;
};

export function PlanCard({ plan, now, mine, hosting, compact }: Props) {
  const joined = joinedCount(plan);
  const waiting = waitlistCount(plan);
  const status = statusInfo(plan, now);
  const pct = Math.min(100, Math.round((joined / plan.capacity) * 100));

  return (
    <article className={`plan-card${compact ? " compact" : ""}`}>
      <div className="row plan-top">
        <span className="chip">{CATEGORY_LABEL[plan.category] ?? plan.category}</span>
        <span className={`status ${status.tone}`}>{status.label}</span>
      </div>

      <h3 className="plan-title">{plan.activity}</h3>

      <dl className="facts">
        <div>
          <dt>When</dt>
          <dd>{formatHkTime(plan.starts_at, now)}</dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>
            {plan.area}
            {plan.venue_note ? ` · ${plan.venue_note}` : ""}
          </dd>
        </div>
        {plan.level && (
          <div>
            <dt>Level</dt>
            <dd>{plan.level}</dd>
          </div>
        )}
        <div>
          <dt>Join by</dt>
          <dd>
            {formatHkTime(plan.deadline, now)} ({formatCountdown(plan.deadline, now)})
          </dd>
        </div>
        {!compact && plan.host && (
          <div>
            <dt>Host</dt>
            <dd>{plan.host.display_name}</dd>
          </div>
        )}
      </dl>

      <div className="capacity" aria-label={`${joined} of ${plan.capacity} places filled`}>
        <div className="row">
          <strong>
            {joined} of {plan.capacity} places filled
          </strong>
          {waiting > 0 && <span className="muted">{waiting} waiting</span>}
        </div>
        <div className="bar">
          <div className="bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <span className="muted small">
          Confirms at {plan.min_joiners}
          {plan.needs_approval ? " · host approves joiners" : ""}
        </span>
      </div>

      {(hosting || mine) && (
        <div className="row mine">
          {hosting && <span className="pill">Hosting</span>}
          {mine && mine !== "left" && <span className={`pill ${mine}`}>{STATE_LABEL[mine]}</span>}
        </div>
      )}
    </article>
  );
}
