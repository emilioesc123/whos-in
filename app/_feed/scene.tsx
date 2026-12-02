// Animated illustration per category (SVG + CSS, no image files).
// Used as the "photo" of a swipe card and as the plan page hero.
// Motion stops when the user prefers reduced motion (see feed.css).
import { CATEGORY_GRADIENT, type Category } from "@/lib/plans";
import { Mascot, type MascotPose } from "./mascot";

// Whoz's pose next to each category's scene.
const POSE: Record<Category, MascotPose> = { sport: "wave", meal: "wave", study: "think", board_game: "cheer" };

const W = "rgba(255,255,255,0.95)";
const W2 = "rgba(255,255,255,0.35)";

function Sport() {
  return (
    <g>
      {/* court */}
      <g stroke={W2} strokeWidth="2.5" fill="none">
        <path d="M18 150 L182 150 L160 112 L40 112 Z" />
        <path d="M100 112 L100 150" />
        <ellipse cx="100" cy="131" rx="18" ry="6" />
      </g>
      <ellipse className="anim-shadow" cx="100" cy="146" rx="22" ry="5" fill="rgba(0,0,0,0.18)" />
      <g className="anim-bounce">
        <circle cx="100" cy="74" r="24" fill={W} />
        <g stroke="var(--c1)" strokeWidth="3" fill="none" strokeLinecap="round">
          <path d="M76 74 H124" />
          <path d="M100 50 C88 62 88 86 100 98" />
          <path d="M100 50 C112 62 112 86 100 98" />
        </g>
      </g>
      <g className="anim-lines" stroke={W2} strokeWidth="3" strokeLinecap="round">
        <path d="M52 62 H66" />
        <path d="M46 74 H64" />
        <path d="M52 86 H66" />
      </g>
    </g>
  );
}

function Meal() {
  return (
    <g>
      <g className="anim-steam" stroke={W} strokeWidth="4" strokeLinecap="round" fill="none">
        <path d="M80 70 C72 60 88 52 80 40" />
        <path d="M100 66 C92 54 108 46 100 32" />
        <path d="M120 70 C112 60 128 52 120 40" />
      </g>
      {/* chopsticks */}
      <g className="anim-chop" stroke={W} strokeWidth="5" strokeLinecap="round">
        <path d="M128 60 L162 34" />
        <path d="M134 66 L170 44" />
      </g>
      {/* bowl */}
      <path d="M46 92 H154 C154 124 130 146 100 146 C70 146 46 124 46 92 Z" fill={W} />
      <ellipse cx="100" cy="92" rx="54" ry="10" fill="var(--c2)" opacity="0.55" />
      <g stroke="var(--c1)" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8">
        <path d="M66 108 C80 116 120 116 134 108" />
      </g>
      <rect x="84" y="146" width="32" height="7" rx="3.5" fill={W} />
    </g>
  );
}

function Study() {
  return (
    <g>
      {/* book */}
      <path d="M100 66 C84 58 62 58 40 64 V138 C62 132 84 132 100 140 Z" fill={W} />
      <path d="M100 66 C116 58 138 58 160 64 V138 C138 132 116 132 100 140 Z" fill={W} opacity="0.85" />
      <g stroke="var(--c1)" strokeWidth="2.5" strokeLinecap="round" opacity="0.5">
        <path d="M54 80 H88" />
        <path d="M54 92 H88" />
        <path d="M54 104 H80" />
        <path d="M112 80 H146" />
        <path d="M112 92 H140" />
      </g>
      <path className="anim-page" d="M100 66 C116 58 138 58 160 64 V138 C138 132 116 132 100 140 Z" fill="rgba(255,255,255,0.7)" />
      {/* sparkles */}
      <g fill={W}>
        <path className="anim-twinkle t1" d="M50 36 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z" />
        <path className="anim-twinkle t2" d="M150 30 l2.4 6 6 2.4 -6 2.4 -2.4 6 -2.4 -6 -6 -2.4 6 -2.4 z" />
        <path className="anim-twinkle t3" d="M168 100 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 z" />
      </g>
    </g>
  );
}

function Dice({ pips }: { pips: [number, number][] }) {
  return (
    <>
      <rect x="-22" y="-22" width="44" height="44" rx="10" fill={W} />
      {pips.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="4.2" fill="var(--c1)" />
      ))}
    </>
  );
}

function Games() {
  return (
    <g>
      <ellipse cx="100" cy="148" rx="70" ry="8" fill="rgba(0,0,0,0.15)" />
      <g transform="translate(72 104)">
        <g className="anim-dice d1">
          <Dice pips={[[-10, -10], [0, 0], [10, 10]]} />
        </g>
      </g>
      <g transform="translate(128 96)">
        <g className="anim-dice d2">
          <Dice pips={[[-10, -10], [10, -10], [-10, 10], [10, 10]]} />
        </g>
      </g>
      {/* pawn */}
      <g className="anim-pawn">
        <circle cx="100" cy="44" r="11" fill={W} />
        <path d="M90 60 H110 L116 82 H84 Z" fill={W} />
      </g>
    </g>
  );
}

export function Scene({ category, className, mascot = true }: { category: Category; className?: string; mascot?: boolean }) {
  const [c1, c2] = CATEGORY_GRADIENT[category] ?? ["#6366f1", "#ec4899"];
  return (
    <div
      className={`scene${mascot ? " has-mascot" : ""} ${className ?? ""}`}
      style={{ "--c1": c1, "--c2": c2 } as React.CSSProperties}
      aria-hidden
    >
      <span className="bokeh b1" />
      <span className="bokeh b2" />
      <span className="bokeh b3" />
      <svg viewBox="0 0 200 170" className="scene-art">
        {category === "sport" && <Sport />}
        {category === "meal" && <Meal />}
        {category === "study" && <Study />}
        {category === "board_game" && <Games />}
      </svg>
      {mascot && (
        <span className="scene-mascot">
          <Mascot pose={POSE[category]} outfit={category} size={140} colors={["#ffffff", "#f3e8f2"]} />
        </span>
      )}
    </div>
  );
}
