"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { dateToHktLocal, hktLocalToDate, isHktLocal } from "@/lib/hkt";
import { CATEGORIES, type Category, type PlanDraft } from "@/lib/plan-fields";
import { CATEGORY_COLOR, CATEGORY_GRADIENT, CATEGORY_LABEL, hkClock, hkDayLabel } from "@/lib/plans";
import {
  IconArrowLeft,
  IconClock,
  IconGame,
  IconMeal,
  IconPin,
  IconSpark,
  IconSport,
  IconStudy,
} from "../_feed/icons";
import { Mascot } from "../_feed/mascot";
import { Scene } from "../_feed/scene";
import { createPlan, type CreatePlanState, type FieldName } from "./actions";

const MAX_MESSAGE_LENGTH = 600;

const CATEGORY_ICON: Record<Category, (p: { size?: number }) => React.ReactNode> = {
  sport: IconSport,
  meal: IconMeal,
  study: IconStudy,
  board_game: IconGame,
};

// Tap to try. Each one is a full message, so the AI has something to read.
const IDEAS = [
  { emoji: "🏀", label: "Basketball", text: "Basketball 3v3 at CUHK Sports Centre tomorrow 7pm, need 3 more, confirm by 5pm" },
  { emoji: "🍲", label: "Hotpot", text: "Hotpot in Tai Wai tonight 8pm, 2 more people, join by 6pm" },
  { emoji: "📚", label: "Study", text: "SEEM3680 study group at the University Library tomorrow 2pm, need 4, confirm by noon" },
  { emoji: "🎲", label: "Board games", text: "Board games night at Chung Chi College common room Friday 8pm, beginners welcome, 5 more" },
  { emoji: "⚽", label: "En español", text: "Fútbol mañana a las 6pm en el campo de CUHK, faltan 3, confirmad antes de las 4" },
];

const THINKING = [
  "Reading your plan…",
  "Working out the time in Hong Kong…",
  "Counting the places…",
  "Translating to English if needed…",
  "Almost there…",
];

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

function isCategory(v: string): v is Category {
  return (CATEGORIES as readonly string[]).includes(v);
}

function whenLabel(local: string, now: number) {
  if (!isHktLocal(local)) return null;
  const iso = hktLocalToDate(local).toISOString();
  return `${hkDayLabel(iso, now)} ${hkClock(iso)}`;
}

export function PlanWriter() {
  const [stage, setStage] = useState<"compose" | "review">("compose");
  const [message, setMessage] = useState("");
  const [fields, setFields] = useState<Fields>(EMPTY);
  const [aiFilled, setAiFilled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [state, action, saving] = useActionState<CreatePlanState, FormData>(createPlan, {});
  const [now] = useState(() => Date.now());
  const top = useRef<HTMLDivElement>(null);

  const go = (next: "compose" | "review") => {
    setStage(next);
    top.current?.scrollIntoView({ block: "start" });
  };

  async function runAi() {
    setLoading(true);
    setAiError("");
    try {
      const res = await fetch("/api/plan-writer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body.draft) throw new Error(body.error ?? "The AI writer failed.");
      setFields(fromDraft(body.draft as PlanDraft));
      setAiFilled(true);
      go("review");
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "The AI writer failed.");
    } finally {
      setLoading(false);
    }
  }

  function manual() {
    setAiFilled(false);
    setAiError("");
    go("review");
  }

  return (
    <div ref={top} className="nw-app">
      {stage === "compose" ? (
        <Compose
          message={message}
          setMessage={setMessage}
          loading={loading}
          error={aiError}
          onAi={runAi}
          onManual={manual}
        />
      ) : (
        <Review
          fields={fields}
          setFields={setFields}
          aiFilled={aiFilled}
          now={now}
          state={state}
          action={action}
          saving={saving}
          onBack={() => go("compose")}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Compose

function Compose({
  message,
  setMessage,
  loading,
  error,
  onAi,
  onManual,
}: {
  message: string;
  setMessage: (v: string) => void;
  loading: boolean;
  error: string;
  onAi: () => void;
  onManual: () => void;
}) {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!loading) return;
    const id = setInterval(() => setTick((t) => t + 1), 1400);
    return () => clearInterval(id);
  }, [loading]);
  const thinking = THINKING[Math.min(tick, THINKING.length - 1)];

  return (
    <>
      <header className="nw-top">
        <Link href="/" className="nw-icon-btn" aria-label="Back to the feed">
          <IconArrowLeft size={20} />
        </Link>
        <span className="nw-top-title">New plan</span>
        <span className="nw-icon-btn ghost" aria-hidden />
      </header>

      <section className="nw-hero">
        <span className="nw-blob b1" aria-hidden />
        <span className="nw-blob b2" aria-hidden />
        <div className={`nw-hero-mascot ${loading ? "busy" : ""}`}>
          <Mascot pose={loading ? "think" : error ? "wait" : "wave"} size={112} colors={["#ffffff", "#ffe3ef"]} />
        </div>
        <h1 className="nw-hero-title">{loading ? thinking : "What's the plan?"}</h1>
        <p className="nw-hero-sub">
          {loading
            ? "Whoz is filling the form for you."
            : "Write it like a text to friends, in any language. AI fills the form, you check it, and it posts in English."}
        </p>
      </section>

      <div className="nw-body">
        <div className={`nw-compose ${loading ? "busy" : ""}`}>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={MAX_MESSAGE_LENGTH}
            rows={5}
            placeholder="e.g. Hotpot in Tai Wai tomorrow 7pm, need 3 more, confirm by 5pm"
            aria-label="Describe your plan"
            disabled={loading}
          />
          <div className="nw-compose-foot">
            <span className="nw-tip">🎤 Tip: use your keyboard&apos;s mic to dictate</span>
            <span className={`nw-count ${message.length > MAX_MESSAGE_LENGTH - 50 ? "warn" : ""}`}>
              {message.length}/{MAX_MESSAGE_LENGTH}
            </span>
          </div>
          {loading && <span className="nw-scan" aria-hidden />}
        </div>

        <div className="nw-ideas" role="list" aria-label="Example plans">
          {IDEAS.map((idea, i) => (
            <button
              key={idea.label}
              type="button"
              role="listitem"
              className="nw-idea"
              style={{ "--i": i } as React.CSSProperties}
              onClick={() => setMessage(idea.text)}
              disabled={loading}
            >
              <span aria-hidden>{idea.emoji}</span> {idea.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="nw-alert" role="alert">
            <strong>{error}</strong>
            <span>You can still fill the plan in yourself.</span>
          </div>
        )}

        <button
          type="button"
          className={`nw-cta ${loading ? "busy" : ""}`}
          onClick={onAi}
          disabled={loading || !message.trim()}
        >
          {loading ? <span className="nw-spinner" aria-hidden /> : <IconSpark size={20} />}
          {loading ? "Writing your plan…" : "Write it with AI"}
        </button>
        <button type="button" className="nw-link" onClick={onManual} disabled={loading}>
          Or fill it in myself
        </button>
      </div>
    </>
  );
}

// ---------------------------------------------------------------- Review

function Review({
  fields,
  setFields,
  aiFilled,
  now,
  state,
  action,
  saving,
  onBack,
}: {
  fields: Fields;
  setFields: React.Dispatch<React.SetStateAction<Fields>>;
  aiFilled: boolean;
  now: number;
  state: CreatePlanState;
  action: (form: FormData) => void;
  saving: boolean;
  onBack: () => void;
}) {
  const set = <K extends keyof Fields>(key: K, value: Fields[K]) =>
    setFields((f) => ({ ...f, [key]: value }));

  const missing = aiFilled ? REQUIRED.filter((k) => fields[k] === "") : [];
  const filledCount = aiFilled
    ? (Object.keys(fields) as (keyof Fields)[]).filter(
        (k) => k !== "needs_approval" && fields[k] !== "",
      ).length
    : 0;
  const err = (k: FieldName) => state.fieldErrors?.[k];
  const cls = (k: FieldName, base = "nw-field") =>
    `${base}${err(k) ? " bad" : ""}${missing.includes(k) ? " missing" : ""}${
      aiFilled && fields[k] !== "" ? " ai" : ""
    }`;

  const category = isCategory(fields.category) ? fields.category : null;
  const [c1, c2] = category ? CATEGORY_GRADIENT[category] : ["#ff4f81", "#7b5cff"];
  const when = whenLabel(fields.starts_at, now);
  const sameAsPlaces = fields.capacity !== "" && fields.min_joiners === fields.capacity;

  const step = (key: "capacity" | "min_joiners", delta: number) => {
    setFields((f) => {
      const current = Number(f[key]) || 0;
      const next = Math.min(50, Math.max(1, current + delta));
      const out = { ...f, [key]: String(next) };
      // Keep "confirm only when full" in sync while places change.
      if (key === "capacity" && f.min_joiners !== "" && f.min_joiners === f.capacity) {
        out.min_joiners = String(next);
      }
      return out;
    });
  };

  const setDeadlineBefore = (minutes: number) => {
    if (!isHktLocal(fields.starts_at)) return;
    const d = new Date(hktLocalToDate(fields.starts_at).getTime() - minutes * 60_000);
    set("deadline", dateToHktLocal(d));
  };

  return (
    <form action={action} noValidate>
      <header className="nw-top">
        <button type="button" className="nw-icon-btn" onClick={onBack} aria-label="Back to your message">
          <IconArrowLeft size={20} />
        </button>
        <span className="nw-top-title">Check your plan</span>
        <span className="nw-icon-btn ghost" aria-hidden />
      </header>

      {/* Live preview: looks like the card people will swipe. */}
      <section
        className="nw-preview"
        style={{ "--c1": c1, "--c2": c2 } as React.CSSProperties}
        aria-label="Preview"
      >
        {category ? (
          <Scene key={category} category={category} className="nw-preview-scene" />
        ) : (
          <div className="nw-preview-scene nw-preview-empty" aria-hidden>
            <Mascot pose="wave" size={96} colors={["#ffffff", "#ffe3ef"]} />
          </div>
        )}
        <div className="nw-preview-info">
          <span className="nw-pill">{category ? CATEGORY_LABEL[category] : "Pick a category"}</span>
          <h2 className={fields.activity ? "" : "placeholder"}>{fields.activity || "Your activity"}</h2>
          <div className="nw-preview-meta">
            <span>
              <IconClock size={14} /> {when ?? "Pick a time"}
            </span>
            <span>
              <IconPin size={14} /> {fields.area || "Pick a place"}
            </span>
          </div>
        </div>
      </section>

      <div className="nw-body">
        {aiFilled && (
          <div className={`nw-ai-note ${missing.length ? "has-missing" : ""}`} role="status">
            <IconSpark size={16} />
            <span>
              AI filled {filledCount} field{filledCount === 1 ? "" : "s"}.{" "}
              {missing.length > 0
                ? `${missing.length} ${missing.length === 1 ? "wasn't" : "weren't"} in your message: fill ${missing.length === 1 ? "it" : "them"} in below.`
                : "Check them before posting."}
            </span>
          </div>
        )}

        <Group title="What" i={0}>
          <label className={cls("activity")}>
            <span className="nw-label">Activity</span>
            <input name="activity" value={fields.activity} maxLength={80}
              placeholder="e.g. Badminton doubles"
              onChange={(e) => set("activity", e.target.value)} />
            <FieldNote error={err("activity")} missing={missing.includes("activity")} />
          </label>

          <div className={cls("category")}>
            <span className="nw-label">Category</span>
            <input type="hidden" name="category" value={fields.category} />
            <div className="nw-cats" role="radiogroup" aria-label="Category">
              {CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICON[c];
                const on = fields.category === c;
                return (
                  <button
                    key={c}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={`nw-cat ${on ? "on" : ""}`}
                    style={{ "--cat": CATEGORY_COLOR[c] } as React.CSSProperties}
                    onClick={() => set("category", c)}
                  >
                    <Icon size={20} />
                    <span>{CATEGORY_LABEL[c]}</span>
                  </button>
                );
              })}
            </div>
            <FieldNote error={err("category")} missing={missing.includes("category")} />
          </div>
        </Group>

        <Group title="When" i={1} note="Hong Kong time">
          <label className={cls("starts_at")}>
            <span className="nw-label">Starts</span>
            <input type="datetime-local" name="starts_at" value={fields.starts_at}
              onChange={(e) => set("starts_at", e.target.value)} />
            <FieldNote error={err("starts_at")} missing={missing.includes("starts_at")} />
          </label>
          <label className={cls("deadline")}>
            <span className="nw-label">Join by</span>
            <input type="datetime-local" name="deadline" value={fields.deadline}
              onChange={(e) => set("deadline", e.target.value)} />
            <FieldNote error={err("deadline")} missing={missing.includes("deadline")} />
          </label>
          {isHktLocal(fields.starts_at) && (
            <div className="nw-quick" aria-label="Quick deadline">
              {[30, 60, 120].map((m) => (
                <button key={m} type="button" className="nw-chip" onClick={() => setDeadlineBefore(m)}>
                  {m < 60 ? `${m} min` : `${m / 60} h`} before
                </button>
              ))}
            </div>
          )}
        </Group>

        <Group title="Where" i={2}>
          <label className={cls("area")}>
            <span className="nw-label">Place</span>
            <input name="area" value={fields.area} maxLength={80}
              placeholder="e.g. CUHK Sports Centre"
              onChange={(e) => set("area", e.target.value)} />
            <FieldNote error={err("area")} missing={missing.includes("area")} />
          </label>
          <label className={cls("venue_note")}>
            <span className="nw-label">Details <em>optional</em></span>
            <input name="venue_note" value={fields.venue_note} maxLength={200}
              placeholder="Court 3, meet at the entrance…"
              onChange={(e) => set("venue_note", e.target.value)} />
            <FieldNote error={err("venue_note")} />
          </label>
        </Group>

        <Group title="Who" i={3} note="Not counting you">
          <div className="nw-steppers">
            <Stepper
              label="Places"
              name="capacity"
              value={fields.capacity}
              className={cls("capacity", "nw-stepper")}
              onChange={(v) => set("capacity", v)}
              onStep={(d) => step("capacity", d)}
              error={err("capacity")}
              missing={missing.includes("capacity")}
            />
            <Stepper
              label="Confirms at"
              name="min_joiners"
              value={fields.min_joiners}
              className={cls("min_joiners", "nw-stepper")}
              onChange={(v) => set("min_joiners", v)}
              onStep={(d) => step("min_joiners", d)}
              error={err("min_joiners")}
              missing={missing.includes("min_joiners")}
            />
          </div>

          <Toggle
            label="Confirm only when it's full"
            sub="Minimum = places"
            checked={sameAsPlaces}
            disabled={fields.capacity === ""}
            onChange={(on) => set("min_joiners", on ? fields.capacity : "")}
          />
          <Toggle
            name="needs_approval"
            label="I approve who joins"
            sub="People send a request first"
            checked={fields.needs_approval}
            onChange={(on) => set("needs_approval", on)}
          />

          <label className={cls("level")}>
            <span className="nw-label">Level <em>optional</em></span>
            <input name="level" value={fields.level} maxLength={40}
              placeholder="Beginners welcome"
              onChange={(e) => set("level", e.target.value)} />
            <FieldNote error={err("level")} />
          </label>
        </Group>
      </div>

      <div className="nw-bar">
        {state.error && <p className="nw-bar-error" role="alert">{state.error}</p>}
        <button className={`nw-cta ${saving ? "busy" : ""}`} disabled={saving}>
          {saving ? <span className="nw-spinner" aria-hidden /> : <span aria-hidden>🚀</span>}
          {saving ? "Posting…" : "Post plan"}
        </button>
      </div>
    </form>
  );
}

function Group({
  title,
  note,
  i,
  children,
}: {
  title: string;
  note?: string;
  i: number;
  children: React.ReactNode;
}) {
  return (
    <section className="nw-group" style={{ "--i": i } as React.CSSProperties}>
      <h3>
        {title}
        {note && <span>{note}</span>}
      </h3>
      <div className="nw-group-body">{children}</div>
    </section>
  );
}

function FieldNote({ error, missing }: { error?: string; missing?: boolean }) {
  if (error) return <span className="nw-note bad">{error}</span>;
  if (missing) return <span className="nw-note missing">Not in your message</span>;
  return null;
}

function Stepper({
  label,
  name,
  value,
  className,
  onChange,
  onStep,
  error,
  missing,
}: {
  label: string;
  name: string;
  value: string;
  className: string;
  onChange: (v: string) => void;
  onStep: (delta: number) => void;
  error?: string;
  missing?: boolean;
}) {
  const n = Number(value) || 0;
  return (
    <div className={className}>
      <span className="nw-label">{label}</span>
      <div className="nw-stepper-row">
        <button type="button" onClick={() => onStep(-1)} disabled={n <= 1} aria-label={`Fewer ${label.toLowerCase()}`}>
          −
        </button>
        <input
          type="number"
          inputMode="numeric"
          name={name}
          min={1}
          max={50}
          value={value}
          placeholder="?"
          aria-label={label}
          onChange={(e) => onChange(e.target.value)}
        />
        <button type="button" onClick={() => onStep(1)} disabled={n >= 50} aria-label={`More ${label.toLowerCase()}`}>
          +
        </button>
      </div>
      <FieldNote error={error} missing={missing} />
    </div>
  );
}

function Toggle({
  name,
  label,
  sub,
  checked,
  disabled,
  onChange,
}: {
  name?: string;
  label: string;
  sub?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <label className={`nw-toggle ${disabled ? "off" : ""}`}>
      <span>
        <span className="nw-toggle-label">{label}</span>
        {sub && <span className="nw-toggle-sub">{sub}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="nw-switch" aria-hidden />
    </label>
  );
}
