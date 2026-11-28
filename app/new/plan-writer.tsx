"use client";

import { useActionState, useState } from "react";
import { CATEGORIES, type PlanDraft } from "@/lib/plan-fields";
import { createPlan, type CreatePlanState, type FieldName } from "./actions";

const MAX_MESSAGE_LENGTH = 600;

const CATEGORY_LABELS: Record<(typeof CATEGORIES)[number], string> = {
  sport: "Sport",
  meal: "Meal",
  study: "Study",
  board_game: "Board game",
};

type Fields = {
  activity: string;
  category: string;
  starts_at: string;
  deadline: string;
  area: string;
  venue_note: string;
  level: string;
  capacity: string;
  min_joiners: string;
  needs_approval: boolean;
};

const EMPTY: Fields = {
  activity: "",
  category: "",
  starts_at: "",
  deadline: "",
  area: "",
  venue_note: "",
  level: "",
  capacity: "",
  min_joiners: "",
  needs_approval: false,
};

const REQUIRED: FieldName[] = [
  "activity", "category", "starts_at", "deadline", "area", "capacity", "min_joiners",
];

// Missing values stay empty: the host fills them, nothing is invented.
function fromDraft(d: PlanDraft): Fields {
  return {
    activity: d.activity ?? "",
    category: d.category ?? "",
    starts_at: d.starts_at ?? "",
    deadline: d.deadline ?? "",
    area: d.area ?? "",
    venue_note: d.venue_note ?? "",
    level: d.level ?? "",
    capacity: d.capacity?.toString() ?? "",
    min_joiners: d.min_joiners?.toString() ?? "",
    needs_approval: d.needs_approval ?? false,
  };
}

export function PlanWriter() {
  const [message, setMessage] = useState("");
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [aiState, setAiState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [aiError, setAiError] = useState("");
  const [state, action, saving] = useActionState<CreatePlanState, FormData>(createPlan, {});

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((f) => ({ ...f, [key]: value }));

  async function runAi() {
    setAiState("loading");
    setAiError("");
    try {
      const res = await fetch("/api/plan-writer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.draft) {
        throw new Error(body.error ?? "The AI writer failed.");
      }
      setFields(fromDraft(body.draft as PlanDraft));
      setAiState("done");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "The AI writer failed.");
      setAiState("error");
    }
  }

  const missing = aiState === "done" ? REQUIRED.filter((k) => fields[k] === "") : [];
  const fieldError = (k: FieldName) => state.fieldErrors?.[k];
  const cls = (k: FieldName) =>
    fieldError(k) || missing.includes(k) ? "field needs-input" : "field";

  return (
    <>
      <section className="card stack writer">
        <h2>Describe your plan</h2>
        <label>
          <span className="muted">
            Any language, e.g. &quot;Badminton at the Sports Centre tomorrow 7pm, need 3 more,
            beginners welcome, confirm by 5pm&quot;. The plan is posted in English.
          </span>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={MAX_MESSAGE_LENGTH}
            rows={4}
          />
        </label>
        <button
          type="button"
          className="button"
          onClick={runAi}
          disabled={aiState === "loading" || !message.trim()}
        >
          {aiState === "loading" ? "Reading your plan..." : "Fill the form with AI"}
        </button>
        {aiState === "error" && (
          <p className="error" role="alert">
            {aiError} You can still fill the form below yourself.
          </p>
        )}
        {aiState === "done" && (
          <p className="muted" role="status">
            Check every field before posting.
            {missing.length > 0 && " Empty fields were not in your message: fill them in."}
          </p>
        )}
      </section>

      <form action={action} className="card stack writer" noValidate>
        <h2>Review and post</h2>
        <p className="muted">Times are Hong Kong time (HKT).</p>

        <label className={cls("activity")}>
          Activity
          <input name="activity" value={fields.activity} maxLength={80}
            onChange={(e) => set("activity", e.target.value)} />
          {fieldError("activity") && <span className="error">{fieldError("activity")}</span>}
        </label>

        <label className={cls("category")}>
          Category
          <select name="category" value={fields.category}
            onChange={(e) => set("category", e.target.value)}>
            <option value="">Choose...</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
          {fieldError("category") && <span className="error">{fieldError("category")}</span>}
        </label>

        <label className={cls("starts_at")}>
          Starts
          <input type="datetime-local" name="starts_at" value={fields.starts_at}
            onChange={(e) => set("starts_at", e.target.value)} />
          {fieldError("starts_at") && <span className="error">{fieldError("starts_at")}</span>}
        </label>

        <label className={cls("deadline")}>
          Sign-up deadline
          <input type="datetime-local" name="deadline" value={fields.deadline}
            onChange={(e) => set("deadline", e.target.value)} />
          {fieldError("deadline") && <span className="error">{fieldError("deadline")}</span>}
        </label>

        <label className={cls("area")}>
          Area
          <input name="area" value={fields.area} maxLength={80}
            onChange={(e) => set("area", e.target.value)} />
          {fieldError("area") && <span className="error">{fieldError("area")}</span>}
        </label>

        <label className={cls("venue_note")}>
          <span>Venue details <span className="muted">(optional)</span></span>
          <input name="venue_note" value={fields.venue_note} maxLength={200}
            onChange={(e) => set("venue_note", e.target.value)} />
          {fieldError("venue_note") && <span className="error">{fieldError("venue_note")}</span>}
        </label>

        <label className={cls("level")}>
          <span>Level <span className="muted">(optional)</span></span>
          <input name="level" value={fields.level} maxLength={40}
            onChange={(e) => set("level", e.target.value)} />
          {fieldError("level") && <span className="error">{fieldError("level")}</span>}
        </label>

        <div className="two-cols">
          <label className={cls("capacity")}>
            Places
            <input type="number" inputMode="numeric" name="capacity" min={1} max={50}
              value={fields.capacity} onChange={(e) => set("capacity", e.target.value)} />
            {fieldError("capacity") && <span className="error">{fieldError("capacity")}</span>}
          </label>
          <label className={cls("min_joiners")}>
            Minimum to go ahead
            <input type="number" inputMode="numeric" name="min_joiners" min={1} max={50}
              value={fields.min_joiners} onChange={(e) => set("min_joiners", e.target.value)} />
            {fieldError("min_joiners") && <span className="error">{fieldError("min_joiners")}</span>}
          </label>
        </div>
        <p className="muted">Both count people besides you.</p>

        <label className="checkbox">
          <input type="checkbox" name="needs_approval" checked={fields.needs_approval}
            onChange={(e) => set("needs_approval", e.target.checked)} />
          I approve who joins
        </label>

        <button className="button" disabled={saving}>
          {saving ? "Posting..." : "Post plan"}
        </button>
        {state.error && <p className="error" role="alert">{state.error}</p>}
      </form>
    </>
  );
}
