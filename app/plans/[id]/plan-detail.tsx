"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { canChat } from "@/lib/chat";
import { findPlace } from "@/lib/places";
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  STATE_LABEL,
  formatCountdown,
  hkClock,
  hkDayLabel,
  isActiveState,
  isExpired,
  minutesToDeadline,
  myState,
  peopleIn,
  splitTitle,
  statusInfo,
  type Participant,
  type Plan,
} from "@/lib/plans";
import { Backdrop } from "../../_feed/backdrop";
import { Celebration, type CelebrationKind } from "../../_feed/celebrate";
import "../../_feed/feed.css";
import {
  CategoryIcon,
  IconArrowLeft,
  IconCalendar,
  IconChat,
  IconChevronRight,
  IconShare,
  IconClock,
  IconExternal,
  IconHourglass,
  IconLevel,
  IconPin,
  IconUsers,
} from "../../_feed/icons";
import { LeaveButton } from "../../_feed/leave-button";
import { addToCalendar, shareMessage, sharePlan } from "../../_feed/plan-links";
import { Avatar } from "../../_feed/plan-card";
import { FriendMatchScreen } from "../../_feed/friend-match";
import { PlanMemories } from "../../_feed/memories";
import { Scene } from "../../_feed/scene";
import { useConnections, type FriendMatch } from "../../_feed/use-connections";
import { useWeather } from "../../_feed/weather";
import { usePlanActions, usePromotionNotice, type Promotion } from "../../_feed/use-plan-actions";
import { useLivePlan, useNow } from "../../_feed/use-live";

const PlanMap = dynamic(() => import("../../_feed/plan-map"), {
  ssr: false,
  loading: () => <div className="map-box small-map map-loading">Loading map…</div>,
});

type Props = { initialPlan: Plan; userId: string; myName: string; serverNow: number };

const name = (p: Participant) => p.profile?.display_name ?? "Someone";

export function PlanDetail({ initialPlan, userId, myName, serverNow }: Props) {
  const router = useRouter();
  const now = useNow(serverNow);
  const { plan, refetch } = useLivePlan(initialPlan);
  const { join, leave, approve, markAttendance, busy, toast, setToast } = usePlanActions(refetch);
  const [celebration, setCelebration] = useState<CelebrationKind | null>(null);
  const [match, setMatch] = useState<FriendMatch | null>(null);
  const names = useMemo(() => {
    const m = new Map<string, string>();
    if (plan.host) m.set(plan.host_id, plan.host.display_name);
    plan.participations.forEach((x) => x.profile && m.set(x.user_id, x.profile.display_name));
    return m;
  }, [plan]);
  const friends = useConnections(userId, { onMatch: setMatch, onToast: (t) => setToast(t), names });
  const asList = useMemo(() => [plan], [plan]);
  const onPromoted = useCallback((p: Promotion) => setCelebration(p.from === "waitlisted" ? "promoted" : "approved"), []);
  usePromotionNotice(asList, userId, onPromoted);

  const { isTest, title } = splitTitle(plan.activity);
  const mine = myState(plan, userId);
  const hosting = plan.host_id === userId;
  const closed = plan.status === "cancelled" || isExpired(plan, now);
  const started = Date.parse(plan.starts_at) <= now;
  const canJoin = !hosting && !isActiveState(mine) && !closed;
  const status = statusInfo(plan, now);
  const left = minutesToDeadline(plan, now);
  const urgent = left !== null && left < 60 && plan.status === "open";

  const joined = peopleIn(plan, "joined");
  const waiting = peopleIn(plan, "waitlisted");
  const requests = peopleIn(plan, "requested");
  const full = joined.length >= plan.capacity;
  const pct = Math.min(100, Math.round((joined.length / plan.capacity) * 100));
  const minPct = Math.min(100, (plan.min_joiners / plan.capacity) * 100);
  const toConfirm = Math.max(0, plan.min_joiners - joined.length);

  const weather = useWeather(plan, now);
  const place = findPlace(plan.area, plan.venue_note);
  const pin = useMemo(
    () =>
      place
        ? [{ id: plan.id, lat: place.lat, lng: place.lng, color: CATEGORY_COLOR[plan.category], label: "", title: place.name }]
        : [],
    [place, plan.id, plan.category],
  );

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  const doJoin = async () => {
    const result = await join(plan.id, { quiet: true });
    if (result) setCelebration(result);
  };

  const share = async () => {
    const msg = shareMessage(await sharePlan(plan, now));
    if (msg) setToast(msg);
  };
  const inPlan = hosting || mine === "joined";

  // "+" to become friends: both in this confirmed plan (host or joined).
  const canConnect = plan.status === "confirmed" && inPlan && friends.conn.available;
  const plusFor = (otherId: string, otherName: string) => {
    if (!canConnect || otherId === userId) return null;
    if (friends.isFriend(otherId)) return <span className="pill friend">Friends 🤝</span>;
    if (friends.conn.sent.has(otherId)) return <span className="pill sent">Sent ✓</span>;
    return (
      <button
        className="plus-btn"
        disabled={friends.busy.has(otherId)}
        onClick={() => friends.connect(plan.id, otherId, otherName)}
        aria-label={`Add ${otherName} as a friend`}
        title="Add as friend"
      >
        +
      </button>
    );
  };

  const joinLabel = plan.needs_approval ? "Request to join" : full ? "Join waiting list" : "Join plan";

  return (
    <div className="detail" style={{ "--cat": CATEGORY_COLOR[plan.category] } as React.CSSProperties}>
      <Backdrop />
      <div className="detail-hero">
        <Scene category={plan.category} className="hero-scene" />
        <button className="circle-btn glass back-btn" onClick={goBack} aria-label="Back">
          <IconArrowLeft size={20} />
        </button>
        <button className="circle-btn glass share-btn" onClick={share} aria-label="Share this plan">
          <IconShare size={19} />
        </button>
        <div className="hero-text">
          <span className="hero-pills">
            <span className="glass-pill">
              <CategoryIcon category={plan.category} size={14} />
              {CATEGORY_LABEL[plan.category]}
            </span>
            <span className={`glass-pill status-${status.tone}`}>{status.label}</span>
          </span>
          <h1 className="hero-title">
            {title}
            {isTest && <span className="test-tag">TEST</span>}
          </h1>
          <p className="hero-when">
            {hkDayLabel(plan.starts_at, now)} · {hkClock(plan.starts_at)} · starts {formatCountdown(plan.starts_at, now)}
          </p>
        </div>
      </div>

      <div className="detail-sheet">
        <div className="tiles">
          <div className="tile">
            <IconClock size={18} />
            <span className="tile-label">Starts</span>
            <strong>
              {hkDayLabel(plan.starts_at, now)} {hkClock(plan.starts_at)}
            </strong>
          </div>
          <div className={`tile${urgent ? " urgent" : ""}`}>
            <IconHourglass size={18} />
            <span className="tile-label">Join by</span>
            <strong>{hkClock(plan.deadline)}</strong>
            <span className="tile-sub">
              {left === null ? "closed" : `${formatCountdown(plan.deadline, now).replace("in ", "")} left`}
            </span>
          </div>
          <div className="tile">
            <IconPin size={18} />
            <span className="tile-label">Where</span>
            <strong>{plan.area}</strong>
            {plan.venue_note && <span className="tile-sub">{plan.venue_note}</span>}
          </div>
          <div className="tile">
            <IconLevel size={18} />
            <span className="tile-label">Level</span>
            <strong>{plan.level ?? "Any level"}</strong>
          </div>
        </div>

        {weather && (
          <div className={`weather-card${weather.rainy ? " rainy" : ""}`}>
            <span className="weather-emoji">{weather.emoji}</span>
            <span className="inset-main">
              <strong>
                {weather.label} · {weather.temp}
              </strong>
              <span className="small">
                {weather.today ? "Now in Sha Tin" : `Forecast for ${hkDayLabel(plan.starts_at, now)}`}
                {weather.rain ? ` · ${weather.rain.toLowerCase()} chance of rain` : ""}
                {weather.rainy && plan.category === "sport" ? " · check with the host" : ""}
              </span>
            </span>
            <span className="weather-src">HKO</span>
          </div>
        )}

        <section className="card cap-card" aria-label={`${joined.length} of ${plan.capacity} places filled`}>
          <div className="cap-head">
            <div>
              <span className="tile-label">Headcount</span>
              <p className="cap-big">
                {joined.length} of {plan.capacity} places filled
              </p>
            </div>
            <span className="cap-pct">{pct}%</span>
          </div>
          <div className="sc-bar light">
            <div className="sc-bar-fill" style={{ width: `${pct}%` }} />
            {plan.min_joiners < plan.capacity && <div className="sc-bar-min" style={{ left: `${minPct}%` }} />}
          </div>
          <p className="muted small">
            {plan.status === "confirmed"
              ? "Confirmed: the minimum group size is reached."
              : toConfirm > 0
                ? `${toConfirm} more to confirm (minimum ${plan.min_joiners}).`
                : `Confirms at ${plan.min_joiners}.`}
            {plan.needs_approval ? " The host approves each joiner." : ""}
            {waiting.length > 0 ? ` ${waiting.length} on the waiting list.` : ""}
          </p>
        </section>

        {mine && isActiveState(mine) && (
          <section className={`card my-state ${mine}`}>
            <span className="tile-label">Your status</span>
            <strong className="my-state-label">{STATE_LABEL[mine]}</strong>
            <p className="muted small">
              {mine === "joined" && "Your place is saved."}
              {mine === "waitlisted" && "If someone leaves, a person from the waiting list gets the place automatically."}
              {mine === "requested" && "The host needs to approve you. This page updates live."}
            </p>
          </section>
        )}

        {(inPlan || isActiveState(mine)) && !started && (
          <div className="quick-actions">
            {inPlan && (
              <button className="qa-btn" onClick={() => addToCalendar(plan)}>
                <IconCalendar size={20} />
                Add to calendar
              </button>
            )}
            <button className="qa-btn" onClick={share}>
              <IconShare size={20} />
              Invite friends
            </button>
          </div>
        )}

        {canChat(plan, userId) ? (
          <Link href={`/plans/${plan.id}/chat`} className="chat-card">
            <span className="chat-icon">
              <IconChat size={22} />
            </span>
            <span className="inset-main">
              <strong>Group chat</strong>
              <span className="muted small">Talk to the {joined.length + 1} people in this plan</span>
            </span>
            <IconChevronRight size={16} className="muted" />
          </Link>
        ) : (
          <div className="chat-card locked" aria-disabled>
            <span className="chat-icon">
              <IconChat size={22} />
            </span>
            <span className="inset-main">
              <strong>Group chat 🔒</strong>
              <span className="muted small">
                {mine === "waitlisted" || mine === "requested" ? "Opens when you get a place" : "Join the plan to unlock it"}
              </span>
            </span>
          </div>
        )}

        <PlanMemories
          plan={plan}
          userId={userId}
          member={inPlan}
          started={started}
          names={names}
          onToast={(t) => setToast(t)}
        />

        {hosting && (!started || requests.length > 0) && (
          <section className="group">
            <h2 className="section-title">
              Requests to join <span className="count">{requests.length}</span>
            </h2>
            <div className="inset">
              {requests.length === 0 ? (
                <p className="inset-row muted">No pending requests.</p>
              ) : (
                requests.map((p) => {
                  const key = `approve:${plan.id}:${p.user_id}`;
                  return (
                    <div key={p.user_id} className="inset-row">
                      <Avatar userId={p.user_id} name={name(p)} size={36} />
                      <span className="inset-main">
                        <strong>{name(p)}</strong>
                        <span className="muted small">wants to join</span>
                      </span>
                      <button
                        className="button small grad"
                        disabled={busy.has(key) || started || plan.status === "cancelled"}
                        onClick={() => approve(plan.id, p.user_id, name(p))}
                      >
                        {busy.has(key) ? "Approving…" : "Approve"}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        )}
        {hosting && started && (
          <section className="group attendance">
            <h2 className="section-title">Who showed up?</h2>
            {plan.status !== "confirmed" ? (
              <p className="inset-row muted small inset">Attendance is only kept for confirmed plans.</p>
            ) : (
              <>
                <div className="inset">
                  {joined.length === 0 && <p className="inset-row muted">Nobody joined this plan.</p>}
                  {joined.map((p) => {
                    const key = `attend:${plan.id}:${p.user_id}`;
                    const done = p.attended === true || p.attended === false;
                    return (
                      <div key={p.user_id} className="inset-row">
                        <Avatar userId={p.user_id} name={name(p)} size={36} />
                        <span className="inset-main">
                          <strong>{name(p)}</strong>
                          <span className="muted small">
                            {p.attended === true ? "Came" : p.attended === false ? "No-show" : "Not marked yet"}
                          </span>
                        </span>
                        {done ? (
                          <span className={`pill ${p.attended ? "joined" : "urgent"}`}>{p.attended ? "✓ Came" : "No-show"}</span>
                        ) : (
                          <span className="attend-btns">
                            <button
                              className="attend yes"
                              disabled={busy.has(key)}
                              onClick={() => markAttendance(plan.id, p.user_id, name(p), true)}
                              aria-label={`${name(p)} came`}
                            >
                              ✓
                            </button>
                            <button
                              className="attend no"
                              disabled={busy.has(key)}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Mark ${name(p)} as a no-show? It lowers their private reliability score. A second no-show pauses joining for 2 weeks.`,
                                  )
                                )
                                  markAttendance(plan.id, p.user_id, name(p), false);
                              }}
                              aria-label={`${name(p)} did not come`}
                            >
                              ✕
                            </button>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <p className="muted small fine-print">
                  Reliability scores are private. They only decide who moves up first on waiting lists.
                </p>
              </>
            )}
          </section>
        )}

        {!hosting && requests.length > 0 && (
          <p className="muted small center">
            {requests.length} request{requests.length === 1 ? "" : "s"} waiting for the host
          </p>
        )}

        {place && (
          <section className="card map-card">
            <PlanMap className="map-box small-map" points={pin} center={[place.lat, place.lng]} zoom={16} interactive={false} />
            <div className="map-caption">
              <span>
                <strong>{plan.area}</strong>
                {plan.venue_note ? ` · ${plan.venue_note}` : ""}
                <span className="muted small"> · approximate location</span>
              </span>
              <a
                className="text-link"
                href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                target="_blank"
                rel="noreferrer"
              >
                Open in Maps <IconExternal size={14} />
              </a>
            </div>
          </section>
        )}

        <section className="group">
          <h2 className="section-title">
            <IconUsers size={15} /> Who&apos;s in <span className="count">{joined.length}</span>
          </h2>
          <div className="inset">
            <div className="inset-row">
              <Avatar userId={plan.host_id} name={plan.host?.display_name} size={36} you={hosting} />
              <span className="inset-main">
                <strong>
                  {plan.host?.display_name ?? "Host"}
                  {hosting && " (you)"}
                </strong>
                <span className="muted small">Host</span>
              </span>
              {plusFor(plan.host_id, plan.host?.display_name ?? "the host")}
            </div>
            {joined.map((p) => (
              <div key={p.user_id} className="inset-row">
                <Avatar userId={p.user_id} name={name(p)} size={36} you={p.user_id === userId} />
                <span className="inset-main">
                  <strong>
                    {name(p)}
                    {p.user_id === userId && " (you)"}
                  </strong>
                  <span className="muted small">Joined</span>
                </span>
                {plusFor(p.user_id, name(p))}
              </div>
            ))}
            {Array.from({ length: Math.min(3, Math.max(0, plan.capacity - joined.length)) }, (_, i) => (
              <div key={`free-${i}`} className="inset-row free-seat">
                <span className="seat-empty" />
                <span className="muted">Open place</span>
              </div>
            ))}
            {plan.capacity - joined.length > 3 && (
              <p className="inset-row free-seat muted small">+{plan.capacity - joined.length - 3} more open places</p>
            )}
          </div>
        </section>

        <section className="group">
          <h2 className="section-title">
            Waiting list <span className="count">{waiting.length}</span>
          </h2>
          <div className="inset">
            {waiting.length === 0 ? (
              <p className="inset-row muted">Nobody is waiting.</p>
            ) : (
              waiting.map((p, i) => (
                <div key={p.user_id} className="inset-row">
                  <span className="queue-no">{i + 1}</span>
                  <Avatar userId={p.user_id} name={name(p)} size={36} you={p.user_id === userId} />
                  <span className="inset-main">
                    <strong>
                      {name(p)}
                      {p.user_id === userId && " (you)"}
                    </strong>
                  </span>
                </div>
              ))
            )}
          </div>
          {waiting.length > 0 && (
            <p className="muted small fine-print">Moves in automatically when someone leaves (mostly first come, first served).</p>
          )}
        </section>
      </div>

      <div className="action-bar">
        {hosting ? (
          <div className="action-info">
            <strong>You&apos;re hosting</strong>
            <span className="muted small">
              {joined.length}/{plan.capacity} in{requests.length ? ` · ${requests.length} to approve` : ""}
            </span>
          </div>
        ) : mine && isActiveState(mine) ? (
          <>
            <div className="action-info">
              <span className={`pill ${mine}`}>{STATE_LABEL[mine]}</span>
            </div>
            {!started && (
              <LeaveButton state={mine} pending={busy.has(`leave:${plan.id}`)} onLeave={() => leave(plan.id, mine)} />
            )}
          </>
        ) : canJoin ? (
          <button className="button grad block" disabled={busy.has(`join:${plan.id}`)} onClick={doJoin}>
            {busy.has(`join:${plan.id}`) ? "Joining…" : joinLabel}
          </button>
        ) : (
          <div className="action-info">
            <strong>{plan.status === "cancelled" ? "This plan was cancelled" : "Joining is closed"}</strong>
            <Link href="/" className="text-link">
              Find another plan
            </Link>
          </div>
        )}
      </div>

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}

      {match && (
        <FriendMatchScreen me={userId} myName={myName} friend={match.userId} friendName={match.name} onClose={() => setMatch(null)} />
      )}

      {celebration && (
        <Celebration
          kind={celebration}
          plan={plan}
          now={now}
          myName={myName}
          myId={userId}
          onClose={() => setCelebration(null)}
          inPlan
        />
      )}
    </div>
  );
}
