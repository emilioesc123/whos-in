"use client";

import type { ParticipationState } from "@/lib/plans";

const CONFIRM: Record<string, string> = {
  joined: "Leave this plan? If someone is on the waiting list, they get your place.",
  waitlisted: "Leave the waiting list?",
  requested: "Withdraw your request?",
};

const LABEL: Record<string, string> = {
  joined: "Leave plan",
  waitlisted: "Leave waiting list",
  requested: "Withdraw request",
};

// Shown only for joined, waitlisted or requested. Asks first, then calls onLeave
// (which goes through supabase.rpc("leave_plan")).
export function LeaveButton({
  state,
  pending,
  onLeave,
  small,
}: {
  state: ParticipationState;
  pending: boolean;
  onLeave: () => void;
  small?: boolean;
}) {
  if (!(state in LABEL)) return null;
  return (
    <button
      type="button"
      className={`button danger${small ? " small" : ""}`}
      disabled={pending}
      onClick={() => {
        if (window.confirm(CONFIRM[state])) onLeave();
      }}
    >
      {pending ? "Leaving..." : LABEL[state]}
    </button>
  );
}
