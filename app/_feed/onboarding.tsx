"use client";

import { useEffect, useRef, useState } from "react";
import { Mascot } from "./mascot";

const KEY = "whosin.tutorial.v1";

// Remembers (per browser) that the intro was seen. Storage can be blocked in
// private mode; then the intro simply shows again next time.
export function tutorialSeen() {
  try {
    return window.localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}
function markSeen() {
  try {
    window.localStorage.setItem(KEY, "1");
  } catch {
    // Ignore: nothing to persist to.
  }
}

function MiniCard({ dir }: { dir: "right" | "left" }) {
  return (
    <div className={`tut-phone`}>
      <div className="tut-card-back" />
      <div className={`tut-card ${dir}`}>
        <span className={`tut-stamp ${dir === "right" ? "join" : "skip"}`}>{dir === "right" ? "JOIN" : "SKIP"}</span>
        <span className="tut-card-art" />
        <span className="tut-line w70" />
        <span className="tut-line w45" />
        <span className="tut-bar" />
      </div>
    </div>
  );
}

function Queue() {
  return (
    <div className="tut-queue" aria-hidden>
      <div className="tut-slots">
        <span className="tut-seat s1">A</span>
        <span className="tut-seat s2 leaver">B</span>
        <span className="tut-seat s3">C</span>
      </div>
      <span className="tut-queue-label">3 / 3 full</span>
      <span className="tut-waiter">You</span>
    </div>
  );
}

const SLIDES = [
  {
    title: "Swipe right to join",
    text: "See a plan you like? Swipe right (or tap ✓) and your place is saved instantly.",
    art: (
      <div className="tut-art">
        <Mascot pose="swipe-right" size={150} colors={["#2ee59d", "#0bb07b"]} />
        <MiniCard dir="right" />
      </div>
    ),
  },
  {
    title: "Swipe left to skip",
    text: "Not for you? Swipe left. Changed your mind? Tap ↺ to bring it back.",
    art: (
      <div className="tut-art">
        <MiniCard dir="left" />
        <Mascot pose="swipe-left" size={150} colors={["#ff6b8b", "#ff3d6e"]} />
      </div>
    ),
  },
  {
    title: "Full? You'll wait in line",
    text: "If a plan is full you join the waiting list. When someone leaves, you move in automatically.",
    art: (
      <div className="tut-art column">
        <Queue />
        <Mascot pose="wait" size={120} colors={["#a37cff", "#6d4aff"]} />
      </div>
    ),
  },
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const [i, setI] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  const finish = () => {
    markSeen();
    onDone();
  };
  const go = (n: number) => {
    const el = track.current;
    if (el) el.scrollTo({ left: n * el.clientWidth, behavior: "smooth" });
  };

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const onScroll = () => setI(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") go(Math.min(SLIDES.length - 1, i + 1));
      if (e.key === "ArrowLeft") go(Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const last = i === SLIDES.length - 1;

  return (
    <div className="tut" role="dialog" aria-modal="true" aria-label="How Who's In? works">
      <button className="tut-skip" onClick={finish}>
        Skip
      </button>
      <div className="tut-track" ref={track}>
        {SLIDES.map((s, n) => (
          <section key={s.title} className={`tut-slide${n === i ? " on" : ""}`} aria-hidden={n !== i}>
            {s.art}
            <h2>{s.title}</h2>
            <p>{s.text}</p>
          </section>
        ))}
      </div>
      <div className="tut-foot">
        <div className="tut-dots" role="tablist" aria-label="Step">
          {SLIDES.map((s, n) => (
            <button
              key={s.title}
              className={n === i ? "on" : ""}
              aria-label={`Step ${n + 1}`}
              aria-selected={n === i}
              role="tab"
              onClick={() => go(n)}
            />
          ))}
        </div>
        <button className="button grad tut-next" onClick={() => (last ? finish() : go(i + 1))}>
          {last ? "Let's go" : "Next"}
        </button>
      </div>
    </div>
  );
}
