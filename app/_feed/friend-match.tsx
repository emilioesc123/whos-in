"use client";

import { useEffect } from "react";
import { useExtras } from "./extras-store";
import { Mascot } from "./mascot";
import { play } from "./sounds";
import { Avatar } from "./plan-card";
import { Vinyl } from "./vinyl";

const CONFETTI = ["#ff4d8d", "#ffb020", "#21d07a", "#3b82f6", "#a855f7", "#ffffff"];
const rnd = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return Math.round((x - Math.floor(x)) * 1000) / 1000;
};

// Shown when a "+" from each side makes two people friends.
export function FriendMatchScreen({
  me,
  myName,
  friend,
  friendName,
  onClose,
}: {
  me: string;
  myName: string;
  friend: string;
  friendName: string;
  onClose: () => void;
}) {
  const extras = useExtras(friend);
  useEffect(() => {
    play("match");
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="celebrate happy friends" role="dialog" aria-modal="true" aria-labelledby="match-title">
      <div className="confetti" aria-hidden>
        {Array.from({ length: 36 }, (_, i) => (
          <i
            key={i}
            style={
              {
                "--x": `${(rnd(i, 1) * 100).toFixed(1)}%`,
                "--d": `${(rnd(i, 2) * 0.9).toFixed(2)}s`,
                "--t": `${(2.2 + rnd(i, 3) * 1.6).toFixed(2)}s`,
                "--r": `${Math.round(rnd(i, 4) * 720 - 360)}deg`,
                "--s": `${Math.round(rnd(i, 5) * 60 - 30)}px`,
                background: CONFETTI[i % CONFETTI.length],
                width: `${(6 + rnd(i, 6) * 6).toFixed(1)}px`,
                height: `${(10 + rnd(i, 7) * 8).toFixed(1)}px`,
                borderRadius: i % 3 === 0 ? "50%" : "2px",
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="celebrate-mascot" aria-hidden>
        <Mascot pose="cheer" size={110} colors={["#ffffff", "#f6e9f5"]} />
      </div>
      <div className="celebrate-body">
        <div className="celebrate-faces" aria-hidden>
          <span className="face left">
            <Avatar userId={me} name={myName} size={88} you />
          </span>
          <span className="face-icon heart">🤝</span>
          <span className="face right">
            <Avatar userId={friend} name={friendName} size={88} />
          </span>
        </div>
        <h2 id="match-title" className="celebrate-title">
          You&apos;re friends!
        </h2>
        <p className="celebrate-sub">You and {friendName} both tapped +. Find them in Me → Friends.</p>
        {extras?.favorite_song && (
          <div className="match-song">
            <Vinyl song={extras.favorite_song} size={86} autoSpin />
            <span>
              <span className="small">{friendName}&apos;s song</span>
              <strong>{extras.favorite_song.title}</strong>
              <span className="small">{extras.favorite_song.artist}</span>
            </span>
          </div>
        )}
        <div className="celebrate-actions">
          <button className="button white" onClick={onClose} autoFocus>
            Nice!
          </button>
        </div>
      </div>
    </div>
  );
}
