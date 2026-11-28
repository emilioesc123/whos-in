"use client";

import {
  CATEGORY_LABEL,
  formatCountdown,
  hkClock,
  hkDayLabel,
  minutesToDeadline,
  peopleIn,
  splitTitle,
  statusInfo,
  type Plan,
} from "@/lib/plans";
import { CategoryIcon, IconClock, IconHeart, IconHourglass, IconLevel, IconPin } from "./icons";
import { Avatar } from "./plan-card";
import { Scene } from "./scene";
import { useWeather } from "./weather";

// Full-bleed card for the Discover deck: animated scene on top, details on a
// dark scrim at the bottom, like a photo card.
export function SwipeCard({ plan, now, userId, match }: { plan: Plan; now: number; userId: string; match?: boolean }) {
  const { isTest, title } = splitTitle(plan.activity);
  const status = statusInfo(plan, now);
  const joined = peopleIn(plan, "joined");
  const waiting = peopleIn(plan, "waitlisted").length;
  const left = minutesToDeadline(plan, now);
  const urgent = left !== null && left < 60 && plan.status === "open";
  const pct = Math.min(100, Math.round((joined.length / plan.capacity) * 100));
  const minPct = Math.min(100, (plan.min_joiners / plan.capacity) * 100);
  const free = Math.max(0, plan.capacity - joined.length);
  const weather = useWeather(plan, now);

  return (
    <article className="sc">
      <Scene category={plan.category} className="sc-scene" />

      <div className="sc-top">
        <span className="glass-pill">
          <CategoryIcon category={plan.category} size={14} />
          {CATEGORY_LABEL[plan.category]}
        </span>
        {weather && (
          <span className="glass-pill weather-pill" title={`${weather.label} (Hong Kong Observatory)`}>
            {weather.emoji} {weather.today ? weather.temp : weather.temp.split("–")[1] ?? weather.temp}
          </span>
        )}
        <span className={`glass-pill status-${status.tone}`}>
          {status.tone === "open" ? status.label.replace(/^Open · /, "") : status.label}
        </span>
      </div>

      <div className="sc-info">
        {match && (
          <span className="match-tag">
            <IconHeart size={13} /> Matches your interests
          </span>
        )}
        <div className="sc-title-row">
          <h2 className="sc-title">{title}</h2>
          {isTest && <span className="test-tag">TEST</span>}
        </div>

        <p className="sc-line">
          <IconClock size={16} />
          <strong>
            {hkDayLabel(plan.starts_at, now)} {hkClock(plan.starts_at)}
          </strong>
          <span className="sc-dim">· starts {formatCountdown(plan.starts_at, now)}</span>
        </p>
        <p className="sc-line">
          <IconPin size={16} />
          <span>
            {plan.area}
            {plan.venue_note && <span className="sc-dim"> · {plan.venue_note}</span>}
          </span>
        </p>
        {plan.level && (
          <p className="sc-line">
            <IconLevel size={16} />
            <span>{plan.level}</span>
          </p>
        )}
        <p className={`sc-line${urgent ? " sc-urgent" : ""}`}>
          <IconHourglass size={16} />
          <span>
            Join by {hkClock(plan.deadline)}
            <span className={urgent ? "" : "sc-dim"}>
              {" "}
              · {left === null ? "closed" : `${formatCountdown(plan.deadline, now).replace("in ", "")} left`}
            </span>
          </span>
        </p>

        <div className="sc-cap" aria-label={`${joined.length} of ${plan.capacity} places filled`}>
          <div className="sc-cap-head">
            <span className="avatar-stack">
              {joined.slice(0, 5).map((p) => (
                <Avatar key={p.user_id} userId={p.user_id} name={p.profile?.display_name} size={28} you={p.user_id === userId} />
              ))}
              {joined.length > 5 && <span className="avatar more">+{joined.length - 5}</span>}
            </span>
            <span className="sc-cap-text">
              <strong>
                {joined.length} of {plan.capacity} places filled
              </strong>
              <span className="sc-dim">
                {free > 0 ? `${free} left` : "full"}
                {waiting > 0 ? ` · ${waiting} waiting` : ""}
              </span>
            </span>
          </div>
          <div className="sc-bar">
            <div className="sc-bar-fill" style={{ width: `${pct}%` }} />
            {plan.min_joiners < plan.capacity && <div className="sc-bar-min" style={{ left: `${minPct}%` }} />}
          </div>
          <span className="sc-dim small">
            Confirms at {plan.min_joiners}
            {plan.needs_approval ? " · host approves joiners" : ""} · hosted by {plan.host?.display_name ?? "someone"}
          </span>
        </div>
      </div>
    </article>
  );
}
