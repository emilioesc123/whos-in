"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo } from "react";
import { findPlace } from "@/lib/places";
import {
  CATEGORY_COLOR,
  STATE_LABEL,
  isActiveState,
  isExpired,
  myState,
  peopleIn,
  type Participant,
  type Plan,
} from "@/lib/plans";
import { LeaveButton } from "../../_feed/leave-button";
import "../../_feed/feed.css";
import { IconArrowLeft, IconPin } from "../../_feed/icons";
import { Avatar, PlanCard } from "../../_feed/plan-card";
import { usePlanActions, usePromotionNotice } from "../../_feed/use-plan-actions";
import { useLivePlan, useNow } from "../../_feed/use-live";

const PlanMap = dynamic(() => import("../../_feed/plan-map"), {
  ssr: false,
  loading: () => <div className="map-box small-map map-loading">Loading map…</div>,
});

type Props = { initialPlan: Plan; userId: string; serverNow: number };

const name = (p: Participant) => p.profile?.display_name ?? "Someone";

export function PlanDetail({ initialPlan, userId, serverNow }: Props) {
  const now = useNow(serverNow);
  const { plan, refetch } = useLivePlan(initialPlan);
  const { join, leave, approve, busy, toast, setToast } = usePlanActions(refetch);
  const asList = useMemo(() => [plan], [plan]);
  usePromotionNotice(asList, userId, setToast);

  const mine = myState(plan, userId);
  const hosting = plan.host_id === userId;
  const closed = plan.status === "cancelled" || isExpired(plan, now);
  const started = Date.parse(plan.starts_at) <= now;
  const canJoin = !hosting && !isActiveState(mine) && !closed;

  const joined = peopleIn(plan, "joined");
  const waiting = peopleIn(plan, "waitlisted");
  const requests = peopleIn(plan, "requested");
  const you = (p: Participant) => (p.user_id === userId ? " (you)" : "");
  const place = findPlace(plan.area, plan.venue_note);
  const pin = useMemo(
    () =>
      place
        ? [{ id: plan.id, lat: place.lat, lng: place.lng, color: CATEGORY_COLOR[plan.category], label: "", title: place.name }]
        : [],
    [place, plan.id, plan.category],
  );

  return (
    <>
      <header className="row">
        <Link href="/" className="button secondary small back">
          <IconArrowLeft size={16} />
          Feed
        </Link>
      </header>

      <PlanCard plan={plan} now={now} mine={mine} hosting={hosting} userId={userId} />

      {mine && isActiveState(mine) && (
        <section className={`card my-state ${mine}`}>
          <div className="row">
            <div>
              <p className="muted small">Your status</p>
              <strong className="my-state-label">{STATE_LABEL[mine]}</strong>
            </div>
            {!started && (
              <LeaveButton
                state={mine}
                pending={busy.has(`leave:${plan.id}`)}
                onLeave={() => leave(plan.id, mine)}
              />
            )}
          </div>
          {mine === "waitlisted" && (
            <p className="muted small">
              If someone leaves, a person from the waiting list gets the place automatically.
            </p>
          )}
          {mine === "requested" && <p className="muted small">The host needs to approve you.</p>}
        </section>
      )}

      {place && (
        <section className="card map-card">
          <PlanMap
            className="map-box small-map"
            points={pin}
            center={[place.lat, place.lng]}
            zoom={16}
            interactive={false}
          />
          <p className="map-caption">
            <IconPin size={15} />
            <span>
              <strong>{plan.area}</strong>
              {plan.venue_note ? ` · ${plan.venue_note}` : ""}
              <span className="muted"> · approximate location</span>
            </span>
          </p>
        </section>
      )}

      {hosting && (
        <section className="card">
          <h2>
            Requests to join <span className="count">{requests.length}</span>
          </h2>
          {requests.length === 0 ? (
            <p className="muted">No pending requests.</p>
          ) : (
            <ul className="people-rows">
              {requests.map((p) => {
                const key = `approve:${plan.id}:${p.user_id}`;
                return (
                  <li key={p.user_id} className="row">
                    <span className="person">
                      <Avatar name={name(p)} size={30} />
                      {name(p)}
                    </span>
                    <button
                      className="button small"
                      disabled={busy.has(key) || started || plan.status === "cancelled"}
                      onClick={() => approve(plan.id, p.user_id, name(p))}
                    >
                      {busy.has(key) ? "Approving..." : "Approve"}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
      {!hosting && requests.length > 0 && (
        <p className="muted small center">
          {requests.length} request{requests.length === 1 ? "" : "s"} waiting for the host
        </p>
      )}

      <section className="card">
        <h2>
          Who&apos;s in <span className="count">{joined.length} of {plan.capacity}</span>
        </h2>
        {joined.length === 0 ? (
          <p className="muted">Nobody yet. Be the first.</p>
        ) : (
          <ul className="people">
            {joined.map((p) => (
              <li key={p.user_id}>
                <Avatar name={name(p)} size={30} you={p.user_id === userId} />
                <span>
                  {name(p)}
                  {you(p)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="card">
        <h2>
          Waiting list <span className="count">{waiting.length}</span>
        </h2>
        {waiting.length === 0 ? (
          <p className="muted">Nobody is waiting.</p>
        ) : (
          <>
            <ul className="people">
              {waiting.map((p) => (
                <li key={p.user_id}>
                  <Avatar name={name(p)} size={30} you={p.user_id === userId} />
                  <span>
                    {name(p)}
                    {you(p)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="muted small">
              When someone leaves, a person waiting is moved in automatically (mostly first come, first served).
            </p>
          </>
        )}
      </section>

      {canJoin && (
        <button className="button" disabled={busy.has(`join:${plan.id}`)} onClick={() => join(plan.id)}>
          {busy.has(`join:${plan.id}`) ? "Joining..." : "Join this plan"}
        </button>
      )}

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}
    </>
  );
}
