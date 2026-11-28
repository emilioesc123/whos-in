"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useExtras } from "./extras-store";
import { Avatar } from "./plan-card";

function FriendRow({ id, name }: { id: string; name: string }) {
  const extras = useExtras(id);
  const song = extras?.favorite_song;
  return (
    <div className="inset-row">
      <Avatar userId={id} name={name} size={40} />
      <span className="inset-main">
        <strong>{name}</strong>
        <span className="muted small">{song ? `🎵 ${song.title} · ${song.artist}` : "No song yet"}</span>
      </span>
      {song && (
        // eslint-disable-next-line @next/next/no-img-element -- album art from Apple's CDN
        <img className="mini-disc" src={song.artwork} alt="" width={34} height={34} />
      )}
    </div>
  );
}

// Friends = people who gave me a "+" and got one back.
export function FriendsList({ ids, known, offline }: { ids: string[]; known: Map<string, string>; offline?: boolean }) {
  const [names, setNames] = useState<Map<string, string>>(known);
  const missing = ids.filter((id) => !names.has(id)).join(",");

  useEffect(() => {
    if (!missing || offline) return;
    let alive = true;
    createClient()
      .from("profiles")
      .select("id, display_name")
      .in("id", missing.split(","))
      .then(({ data }) => {
        if (!alive || !data) return;
        setNames((m) => {
          const n = new Map(m);
          for (const p of data as { id: string; display_name: string }[]) n.set(p.id, p.display_name);
          return n;
        });
      });
    return () => {
      alive = false;
    };
  }, [missing, offline]);

  return (
    <section className="group">
      <h2 className="section-title">
        🤝 Friends <span className="count">{ids.length}</span>
      </h2>
      <div className="inset">
        {ids.length === 0 ? (
          <p className="inset-row muted small">
            After a plan, tap + next to someone. If they tap + on you too, you&apos;re friends.
          </p>
        ) : (
          ids.map((id) => <FriendRow key={id} id={id} name={names.get(id) ?? "Friend"} />)
        )}
      </div>
    </section>
  );
}
