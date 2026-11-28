"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { connectErrorMessage, fetchConnections, isFriend, isMissingSchema, type Connections } from "@/lib/social";
import { createClient } from "@/lib/supabase/client";
import type { Toast } from "./use-plan-actions";

export type FriendMatch = { userId: string; name: string };

const EMPTY: Connections = { available: true, sent: new Set(), received: new Set() };

// My "+"s, live. onMatch fires when a "+" from each side makes a friendship,
// whether I tapped last or the other person did.
export function useConnections(
  userId: string,
  opts: { onMatch: (m: FriendMatch) => void; onToast: (t: Toast) => void; names?: Map<string, string>; offline?: boolean },
) {
  const [conn, setConn] = useState<Connections>(EMPTY);
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const ref = useRef(opts);
  useEffect(() => {
    ref.current = opts;
  });

  useEffect(() => {
    if (opts.offline) return;
    let alive = true;
    const supabase = createClient();
    fetchConnections(supabase, userId).then((c) => alive && setConn(c));
    // Someone gave me a "+": if I had given them one, it's a match.
    const channel = supabase
      .channel(`connections-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "connections", filter: `to_id=eq.${userId}` },
        (payload) => {
          const from = (payload.new as { from_id: string }).from_id;
          setConn((c) => {
            const next = { ...c, received: new Set(c.received).add(from) };
            if (c.sent.has(from) && !c.received.has(from)) {
              ref.current.onMatch({ userId: from, name: ref.current.names?.get(from) ?? "Someone" });
            }
            return next;
          });
        },
      )
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [userId, opts.offline]);

  const connect = useCallback(
    async (planId: string, who: string, name: string) => {
      setBusy((s) => new Set(s).add(who));
      let result: string | null = null;
      if (opts.offline) {
        result = Math.random() < 0.5 ? "friends" : "sent";
      } else {
        const { data, error } = await createClient().rpc("connect_with", { p: planId, who });
        if (error) {
          if (isMissingSchema(error)) setConn((c) => ({ ...c, available: false }));
          ref.current.onToast({
            text: isMissingSchema(error)
              ? "Friends need a one-time database update (supabase/social.sql). Ask Emilio to run it."
              : connectErrorMessage(error.message),
            tone: "bad",
          });
        } else result = String(data);
      }
      setBusy((s) => {
        const n = new Set(s);
        n.delete(who);
        return n;
      });
      if (!result) return;
      setConn((c) => ({
        ...c,
        sent: new Set(c.sent).add(who),
        received: result === "friends" ? new Set(c.received).add(who) : c.received,
      }));
      if (result === "friends") ref.current.onMatch({ userId: who, name });
      else ref.current.onToast({ text: `+ sent to ${name}. If they add you back, you're friends!`, tone: "info" });
    },
    [opts.offline],
  );

  const friendIds = [...conn.sent].filter((id) => conn.received.has(id));
  return { conn, connect, busy, friendIds, isFriend: (id: string) => isFriend(conn, id) };
}
