// "Whoz", the app's mascot: a round character drawn in SVG and animated with CSS
// (blinking eyes, waving, jumping...). Original artwork for this project.
import { useId } from "react";
import type { Category } from "@/lib/plans";

export type MascotPose = "wave" | "cheer" | "swipe-right" | "swipe-left" | "wait" | "sent" | "think";

type Props = {
  pose?: MascotPose;
  // Dress-up per plan category: sport headband, chef hat, study glasses, party hat.
  outfit?: Category | null;
  size?: number;
  colors?: [string, string];
  className?: string;
};

export function Mascot({ pose = "wave", size = 140, colors = ["#8e2f8a", "#4a1446"], className, outfit }: Props) {
  const hatOn = outfit === "meal" || outfit === "board_game"; // hats hide the antenna
  const id = useId().replace(/:/g, "");
  const grad = `mg-${id}`;
  const mirrored = pose === "swipe-left";

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={`mascot pose-${pose}${outfit ? ` outfit-${outfit}` : ""} ${className ?? ""}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={grad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>

      {/* Props behind the body */}
      {pose === "cheer" && (
        <g className="m-sparks" fill="#ffc53d">
          <path d="M40 40 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 z" />
          <path d="M160 34 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3 z" />
          <path d="M170 96 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 z" />
          <path d="M28 104 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 z" />
        </g>
      )}

      <ellipse className="m-shadow" cx="100" cy="184" rx="46" ry="8" fill="rgba(0,0,0,0.14)" />

      <g className="m-body-wrap" transform={mirrored ? "translate(200 0) scale(-1 1)" : undefined}>
        <g className="m-body">
          {/* feet */}
          <ellipse cx="78" cy="174" rx="14" ry="8" fill={colors[1]} />
          <ellipse cx="122" cy="174" rx="14" ry="8" fill={colors[1]} />

          {/* left arm (viewer's left) */}
          <g className="m-arm-l">
            <path d="M52 118 C34 122 28 136 32 146" stroke={`url(#${grad})`} strokeWidth="14" strokeLinecap="round" fill="none" />
          </g>

          {/* body */}
          <path
            d="M100 46 C140 46 160 78 160 116 C160 152 136 176 100 176 C64 176 40 152 40 116 C40 78 60 46 100 46 Z"
            fill={`url(#${grad})`}
          />
          <ellipse cx="100" cy="134" rx="36" ry="30" fill="rgba(255,255,255,0.22)" />
          {/* antenna */}
          {!hatOn && (
            <>
              <path d="M100 46 C100 34 108 28 114 26" stroke={colors[0]} strokeWidth="5" strokeLinecap="round" fill="none" />
              <circle className="m-antenna" cx="116" cy="25" r="7" fill="#ffc53d" />
            </>
          )}

          {/* face */}
          <g className="m-eyes">
            <ellipse cx="82" cy="100" rx="11" ry="13" fill="#fff" />
            <ellipse cx="118" cy="100" rx="11" ry="13" fill="#fff" />
            <g className="m-pupils">
              <circle cx="84" cy="102" r="6" fill="#1f1235" />
              <circle cx="120" cy="102" r="6" fill="#1f1235" />
              <circle cx="86" cy="99" r="2" fill="#fff" />
              <circle cx="122" cy="99" r="2" fill="#fff" />
            </g>
          </g>
          <ellipse cx="68" cy="120" rx="8" ry="5" fill="#ff9ec4" opacity="0.8" />
          <ellipse cx="132" cy="120" rx="8" ry="5" fill="#ff9ec4" opacity="0.8" />
          {pose === "think" || pose === "wait" ? (
            <path d="M92 126 Q100 122 108 126" stroke="#1f1235" strokeWidth="4" strokeLinecap="round" fill="none" />
          ) : (
            <path d="M88 122 Q100 136 112 122" stroke="#1f1235" strokeWidth="4" strokeLinecap="round" fill={pose === "cheer" ? "#1f1235" : "none"} />
          )}

          <Outfit outfit={outfit} />

          {/* right arm + what it holds */}
          <g className="m-arm-r">
            <path d="M148 118 C166 112 172 98 170 86" stroke={`url(#${grad})`} strokeWidth="14" strokeLinecap="round" fill="none" />
            {(pose === "swipe-right" || pose === "swipe-left") && (
              <g className="m-card">
                <rect x="156" y="52" width="30" height="40" rx="6" fill="#fff" stroke="rgba(0,0,0,0.08)" />
                <rect x="160" y="57" width="22" height="14" rx="3" fill={colors[0]} opacity="0.8" />
                <rect x="160" y="75" width="18" height="3" rx="1.5" fill="#c9c3dd" />
                <rect x="160" y="81" width="12" height="3" rx="1.5" fill="#c9c3dd" />
              </g>
            )}
            {pose === "wait" && (
              <g className="m-hourglass">
                <path d="M158 62 H182 M158 98 H182 M162 62 C162 76 178 76 178 80 C178 84 162 84 162 98 M178 62 C178 76 162 76 162 80" stroke="#fff" strokeWidth="4" strokeLinecap="round" fill="none" />
                <path d="M165 66 H175 L170 74 Z" fill="#ffc53d" />
                <path d="M164 96 H176 L170 88 Z" fill="#ffc53d" />
              </g>
            )}
            {pose === "sent" && (
              <g className="m-plane">
                <path d="M152 66 L192 50 L178 90 L170 74 Z" fill="#fff" />
                <path d="M170 74 L192 50" stroke="#c9c3dd" strokeWidth="2" />
              </g>
            )}
          </g>
        </g>
      </g>

      {/* Swipe arrow */}
      {(pose === "swipe-right" || pose === "swipe-left") && (
        <g className={`m-arrow ${mirrored ? "left" : "right"}`} stroke={mirrored ? "#ff4d6d" : "#12b76a"} strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none">
          {mirrored ? <path d="M58 40 H18 M32 26 L18 40 L32 54" /> : <path d="M142 40 H182 M168 26 L182 40 L168 54" />}
        </g>
      )}
      {pose === "think" && (
        <g className="m-dots" fill="#a59dc4">
          <circle cx="150" cy="40" r="5" />
          <circle cx="166" cy="30" r="6" />
          <circle cx="184" cy="18" r="7" />
        </g>
      )}
    </svg>
  );
}

// Accessories drawn in the mascot's 200x200 space; they move with the body.
function Outfit({ outfit }: { outfit?: Category | null }) {
  if (outfit === "sport")
    return (
      <g className="m-outfit">
        <path d="M44 84 C66 64 134 64 156 84 L154 97 C132 79 68 79 46 97 Z" fill="#ef4444" />
        <path d="M46 90 C68 72 132 72 154 90" stroke="#fff" strokeWidth="3" fill="none" opacity="0.9" />
        <path d="M150 88 l14 -6 -4 12 z" fill="#ef4444" />
        <path className="m-sweat" d="M146 108 c-5 7 -5 12 0 13 c5 -1 5 -6 0 -13z" fill="#7dd3fc" />
      </g>
    );
  if (outfit === "meal")
    return (
      <g className="m-outfit m-hat">
        <path d="M66 58 L134 58 L131 44 L69 44 Z" fill="#fff" stroke="#d9d3ea" strokeWidth="2" />
        <circle cx="76" cy="36" r="15" fill="#fff" stroke="#d9d3ea" strokeWidth="2" />
        <circle cx="124" cy="36" r="15" fill="#fff" stroke="#d9d3ea" strokeWidth="2" />
        <circle cx="100" cy="27" r="20" fill="#fff" stroke="#d9d3ea" strokeWidth="2" />
        <path d="M66 46 L134 46 L134 50 L66 50 Z" fill="#fff" />
        <path d="M74 52 H126" stroke="#e7e2f3" strokeWidth="2" />
      </g>
    );
  if (outfit === "study")
    return (
      <g className="m-outfit">
        <circle cx="82" cy="100" r="16" fill="rgba(255,255,255,0.18)" stroke="#2a1f4a" strokeWidth="4" />
        <circle cx="118" cy="100" r="16" fill="rgba(255,255,255,0.18)" stroke="#2a1f4a" strokeWidth="4" />
        <path d="M98 99 Q100 95 102 99" stroke="#2a1f4a" strokeWidth="4" fill="none" strokeLinecap="round" />
        <path d="M66 98 L48 92 M134 98 L152 92" stroke="#2a1f4a" strokeWidth="4" strokeLinecap="round" />
        <path d="M72 92 l6 -4" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      </g>
    );
  if (outfit === "board_game")
    return (
      <g className="m-outfit m-hat">
        <path d="M80 54 L122 50 L106 4 Z" fill="#ffc53d" />
        <path d="M86 40 L114 37 M93 24 L110 22" stroke="#8e2f8a" strokeWidth="5" strokeLinecap="round" />
        <path d="M80 54 L122 50" stroke="#e0a400" strokeWidth="3" strokeLinecap="round" />
        <circle className="m-pompom" cx="106" cy="5" r="7" fill="#4a1446" />
      </g>
    );
  return null;
}
