// Loading screens: shimmering placeholders shaped like the real content.
import "./feed.css";
import { Backdrop } from "./backdrop";
import { Mascot } from "./mascot";

const Sk = ({ w, h, r = 12, className }: { w?: string | number; h: string | number; r?: number; className?: string }) => (
  <span className={`sk ${className ?? ""}`} style={{ width: w ?? "100%", height: h, borderRadius: r }} />
);

// App-launch style splash (root loading: also shows for /login and /new).
export function Splash() {
  return (
    <div className="splash" aria-busy="true" aria-label="Loading">
      <Backdrop />
      {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG logo */}
      <img className="logo-img splash-logo" src="/whoz.svg" alt="" width={72} height={72} />
      <Mascot pose="cheer" size={140} />
      <strong className="wordmark">Who&apos;s In?</strong>
      <span className="splash-dots" aria-hidden>
        <i />
        <i />
        <i />
      </span>
    </div>
  );
}

export function PlanSkeleton() {
  return (
    <div className="detail" aria-busy="true" aria-label="Loading plan">
      <Backdrop />
      <div className="detail-hero sk-hero">
        <div className="sk-hero-inner">
          <Mascot pose="wave" size={130} colors={["#ffffff", "#ece6ff"]} />
        </div>
      </div>
      <div className="detail-sheet">
        <div className="tiles">
          {[0, 1, 2, 3].map((i) => (
            <Sk key={i} h={92} r={16} />
          ))}
        </div>
        <Sk h={120} r={18} />
        <Sk h={56} r={18} />
        <Sk h={190} r={18} />
      </div>
    </div>
  );
}

export function ChatSkeleton() {
  return (
    <div className="chat" aria-busy="true" aria-label="Loading chat">
      <Backdrop />
      <header className="chat-head">
        <Sk w={40} h={40} r={20} />
        <Sk w={38} h={38} r={19} />
        <span style={{ display: "flex", flexDirection: "column", gap: 6, flex: 1 }}>
          <Sk w="55%" h={14} r={6} />
          <Sk w="35%" h={10} r={5} />
        </span>
      </header>
      <div className="chat-scroll">
        {[
          [0, "62%", 38],
          [0, "44%", 38],
          [1, "52%", 38],
          [0, "70%", 56],
          [1, "38%", 38],
        ].map(([mine, w, h], i) => (
          <div key={i} className={`msg-row ${mine ? "mine" : "theirs"} first last`}>
            {!mine && <Sk w={28} h={28} r={14} />}
            <Sk w={w as string} h={h as number} r={20} />
          </div>
        ))}
      </div>
    </div>
  );
}
