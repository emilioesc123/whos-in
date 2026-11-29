"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MAX_MESSAGE, MESSAGE_SELECT, canChat, namesFor, type ChatMessage } from "@/lib/chat";
import {
  CATEGORY_GRADIENT,
  hkClock,
  hkDayKey,
  hkDayLabel,
  peopleIn,
  rpcErrorMessage,
  splitTitle,
  statusInfo,
  type Plan,
} from "@/lib/plans";
import { createClient } from "@/lib/supabase/client";
import "../../../_feed/feed.css";
import { CategoryIcon, IconArrowLeft } from "../../../_feed/icons";
import { Avatar } from "../../../_feed/plan-card";
import { useLivePlan, useNow } from "../../../_feed/use-live";
import { Backdrop } from "../../../_feed/backdrop";
import { Mascot } from "../../../_feed/mascot";
import { play } from "../../../_feed/sounds";

type Props = {
  initialPlan: Plan;
  initialMessages: ChatMessage[];
  userId: string;
  initialError: string | null;
  serverNow: number;
  offline?: boolean; // local preview only: never call Supabase
};

const QUICK = ["I'm in! 🙌", "Running 5 min late", "Where exactly do we meet?", "See you there!"];
const GROUP_MS = 5 * 60_000; // bubbles closer than this stack together

export function ChatRoom({ initialPlan, initialMessages, userId, initialError, serverNow, offline }: Props) {
  const router = useRouter();
  const now = useNow(serverNow);
  const { plan } = useLivePlan(initialPlan, { offline });
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(initialError);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true); // keep the view pinned to the newest message
  const input = useRef<HTMLTextAreaElement>(null);
  const tempSeq = useRef(0); // ids for messages that are still sending

  const member = canChat(plan, userId);
  const names = useMemo(() => namesFor(plan), [plan]);
  const { title, isTest } = splitTitle(plan.activity);
  const [c1, c2] = CATEGORY_GRADIENT[plan.category];
  const people = peopleIn(plan, "joined").length + 1;

  // Live messages. Rows come without the profile, so names come from the plan.
  useEffect(() => {
    if (!member || offline) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`chat-${plan.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `plan_id=eq.${plan.id}` },
        (payload) => {
          const row = payload.new as ChatMessage;
          setMessages((list) => (list.some((m) => m.id === row.id) ? list : [...list, row]));
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [member, plan.id, offline]);

  // Scroll to the bottom on load and when new messages arrive (if already near it).
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const onScroll = () => {
    const el = scroller.current;
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const send = async (text: string) => {
    const body = text.trim();
    if (!body || body.length > MAX_MESSAGE) return;
    const tempId = `tmp-${++tempSeq.current}`;
    const temp: ChatMessage = {
      id: tempId,
      plan_id: plan.id,
      user_id: userId,
      body,
      created_at: new Date().toISOString(),
      pending: true,
    };
    stick.current = true;
    setMessages((list) => [...list, temp]);
    play("tick");
    setDraft("");
    setError(null);
    input.current?.focus();
    if (offline) {
      setMessages((list) => list.map((m) => (m.id === tempId ? { ...m, pending: false, id: `local-${tempSeq.current}` } : m)));
      return;
    }
    const { data, error: err } = await createClient()
      .from("messages")
      .insert({ plan_id: plan.id, user_id: userId, body })
      .select(MESSAGE_SELECT)
      .single();
    if (err || !data) {
      setMessages((list) => list.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m)));
      setError(rpcErrorMessage(err?.message ?? "unknown error", "chat"));
      return;
    }
    const saved = data as unknown as ChatMessage;
    // Realtime may already have added it; keep one copy.
    setMessages((list) => {
      const withoutTemp = list.filter((m) => m.id !== tempId);
      return withoutTemp.some((m) => m.id === saved.id) ? withoutTemp : [...withoutTemp, saved];
    });
  };

  const retry = (m: ChatMessage) => {
    setMessages((list) => list.filter((x) => x.id !== m.id));
    void send(m.body);
  };

  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push(`/plans/${plan.id}`);
  };

  // Build rows: day separators + grouped bubbles.
  const rows: React.ReactNode[] = [];
  let lastDay = "";
  messages.forEach((m, i) => {
    const day = hkDayKey(m.created_at);
    if (day !== lastDay) {
      rows.push(
        <div key={`day-${day}`} className="chat-day">
          {hkDayLabel(m.created_at, now)}
        </div>,
      );
      lastDay = day;
    }
    const prev = messages[i - 1];
    const next = messages[i + 1];
    const mine = m.user_id === userId;
    const t = Date.parse(m.created_at);
    const firstOfGroup =
      !prev || prev.user_id !== m.user_id || t - Date.parse(prev.created_at) > GROUP_MS || hkDayKey(prev.created_at) !== day;
    const lastOfGroup =
      !next || next.user_id !== m.user_id || Date.parse(next.created_at) - t > GROUP_MS || hkDayKey(next.created_at) !== day;
    const name = m.profile?.display_name ?? names.get(m.user_id) ?? "Someone";
    const isHost = m.user_id === plan.host_id;
    rows.push(
      <div
        key={m.id}
        className={`msg-row ${mine ? "mine" : "theirs"}${firstOfGroup ? " first" : ""}${lastOfGroup ? " last" : ""}`}
      >
        {!mine && <span className="msg-avatar">{lastOfGroup && <Avatar userId={m.user_id} name={name} size={28} />}</span>}
        <div className="msg-col">
          {!mine && firstOfGroup && (
            <span className="msg-name">
              {name}
              {isHost && <span className="host-tag">Host</span>}
            </span>
          )}
          <div className={`bubble${m.pending ? " pending" : ""}${m.failed ? " failed" : ""}`}>{m.body}</div>
          {lastOfGroup && (
            <span className="msg-time">
              {m.failed ? (
                <button className="retry" onClick={() => retry(m)}>
                  Not sent · Retry
                </button>
              ) : m.pending ? (
                "Sending…"
              ) : (
                hkClock(m.created_at)
              )}
            </span>
          )}
        </div>
      </div>,
    );
  });

  return (
    <div className="chat" style={{ "--c1": c1, "--c2": c2 } as React.CSSProperties}>
      <Backdrop />
      <header className="chat-head">
        <button className="circle-btn plain" onClick={goBack} aria-label="Back">
          <IconArrowLeft size={20} />
        </button>
        <Link href={`/plans/${plan.id}`} className="chat-title">
          <span className="chat-icon">
            <CategoryIcon category={plan.category} size={18} />
          </span>
          <span className="chat-title-text">
            <strong>
              {title}
              {isTest && <span className="test-tag">TEST</span>}
            </strong>
            <span className="muted small">
              {people} {people === 1 ? "person" : "people"} · {statusInfo(plan, now).label}
            </span>
          </span>
        </Link>
      </header>

      {!member ? (
        <div className="chat-locked">
          <Mascot pose="wave" size={150} />
          <h2>Join to unlock the chat</h2>
          <p className="muted">Only the host and people who are in the plan can see and send messages.</p>
          <Link href={`/plans/${plan.id}`} className="button grad">
            Back to the plan
          </Link>
        </div>
      ) : (
        <>
          <div className="chat-scroll" ref={scroller} onScroll={onScroll}>
            <div className="chat-intro">
              <span className="chat-intro-icon">
                <CategoryIcon category={plan.category} size={26} />
              </span>
              <strong>{title}</strong>
              <span className="muted small">
                {hkDayLabel(plan.starts_at, now)} {hkClock(plan.starts_at)} · {plan.area}
              </span>
              <span className="muted small">Only people in this plan can read this chat.</span>
            </div>
            {messages.length === 0 && (
              <div className="chat-empty">
                <Mascot pose="wave" size={110} />
                <p>Say hi to the group!</p>
              </div>
            )}
            {rows}
          </div>

          {messages.length < 3 && (
            <div className="quick-replies chip-scroll">
              {QUICK.map((q) => (
                <button key={q} className="chip-button" onClick={() => send(q)}>
                  {q}
                </button>
              ))}
            </div>
          )}
          {error && <p className="chat-error">{error}</p>}

          <form
            className="composer"
            onSubmit={(e) => {
              e.preventDefault();
              void send(draft);
            }}
          >
            <textarea
              ref={input}
              rows={1}
              value={draft}
              maxLength={MAX_MESSAGE}
              placeholder="Message the group"
              aria-label="Message"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send(draft);
                }
              }}
            />
            {draft.length > MAX_MESSAGE - 60 && (
              <span className="composer-count">{MAX_MESSAGE - draft.length}</span>
            )}
            <button className="send" disabled={!draft.trim()} aria-label="Send">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d="M12 19V5M5 12l7-7 7 7" />
              </svg>
            </button>
          </form>
        </>
      )}
    </div>
  );
}
