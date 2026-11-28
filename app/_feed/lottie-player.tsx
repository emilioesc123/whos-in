"use client";

import { useEffect, useRef } from "react";
import sent from "./lottie/sent.json";
import success from "./lottie/success.json";
import waiting from "./lottie/waiting.json";

// Our own Lottie animations (app/_feed/lottie/*.json, made for this project).
const ANIMATIONS = { success, waiting, sent } as const;
export type LottieName = keyof typeof ANIMATIONS;

type Props = { name: LottieName; size?: number; loop?: boolean; className?: string };

// Plays a Lottie animation with the light SVG player, loaded only in the browser.
// With "reduce motion" on, it shows the last frame instead of playing.
export function Lottie({ name, size = 120, loop = true, className }: Props) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let destroyed = false;
    let anim: { destroy: () => void } | null = null;
    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (destroyed || !box.current) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const a = lottie.loadAnimation({
        container: box.current,
        renderer: "svg",
        loop: reduce ? false : loop,
        autoplay: !reduce,
        // Copy: the player mutates the data it is given.
        animationData: structuredClone(ANIMATIONS[name]),
      });
      if (reduce) a.addEventListener("DOMLoaded", () => a.goToAndStop(a.totalFrames - 1, true));
      anim = a;
    });
    return () => {
      destroyed = true;
      anim?.destroy();
    };
  }, [name, loop]);

  return <div ref={box} className={`lottie ${className ?? ""}`} style={{ width: size, height: size }} aria-hidden />;
}
