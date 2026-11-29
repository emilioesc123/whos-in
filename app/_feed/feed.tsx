"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { interestScore, isActiveState, isExpired, myState, peopleIn, type Category, type Plan } from "@/lib/plans";
import "./feed.css";
import { Backdrop } from "./backdrop";
import { Celebration, type CelebrationKind } from "./celebrate";
import { IconCards, IconList, IconMap, IconPlus, IconUser } from "./icons";
import { MapView } from "./map-view";
import { Onboarding, tutorialSeen } from "./onboarding";
import { markExtrasUnavailable, seedExtras, setExtrasOffline } from "./extras-store";
import { FriendMatchScreen } from "./friend-match";
import { useConnections, type FriendMatch } from "./use-connections";
import type { History } from "@/lib/badges";
import type { ProfileExtras } from "@/lib/social";
import { PlanList } from "./plan-list";
import { ProfileView } from "./profile-view";
import { SoonBanner } from "./soon-banner";
import { SwipeDeck } from "./swipe-deck";
import type { Tab } from "./tabs";
import { usePlanActions, usePromotionNotice, type Promotion } from "./use-plan-actions";
import { useLivePlans, useNow } from "./use-live";


type Props = {
  initialPlans: Plan[];
  userId: string;
  serverNow: number;
  initialError: string | null;
  initialTab: Tab;
  attendancePlans?: Plan[];
  history?: History;
  myExtras?: ProfileExtras | null;
  socialReady?: boolean;
  offline?: boolean; // local preview only
  me: { name: string; email: string; isTest: boolean; hasProfile: boolean; interests: string[] };
};

// The signed-in app: Discover (swipe), Map, Plans, Me, with a bottom tab bar.
export function Feed(props: Props) {
  const { initialPlans, userId, serverNow, initialError, initialTab, me, attendancePlans = [] } = props;
  const { history = { joins: [], hosted: [] }, myExtras = null, socialReady = true, offline } = props;
  const router = useRouter();
  const now = useNow(serverNow);
  const { plans, error, refetch } = useLivePlans(initialPlans);
  const { join, leave, busy, toast, setToast } = usePlanActions(refetch);
  const [tab, setTabState] = useState<Tab>(initialTab);
  const [segment, setSegment] = useState<"upcoming" | "mine">("upcoming");
  const [category, setCategory] = useState<Category | "all">("all");
  const [interests, setInterests] = useState<string[]>(me.interests);
  const [showTutorial, setShowTutorial] = useState(false);
  const [match, setMatch] = useState<FriendMatch | null>(null);
  // Seed the shared photo/song cache with mine (from the server).
  useEffect(() => {
    if (offline) setExtrasOffline(true);
    if (!socialReady) markExtrasUnavailable();
    if (myExtras) seedExtras([myExtras]);
  }, [myExtras, socialReady, offline]);
  // First visit on this browser: show the 3-step intro.
  // (after a short pause, so the app paints first).
  useEffect(() => {
    if (tutorialSeen()) return;
    const t = setTimeout(() => setShowTutorial(true), 350);
    return () => clearTimeout(t);
  }, []);
  const [celebration, setCelebration] = useState<{ kind: CelebrationKind; plan: Plan } | null>(null);
  // Plans swiped away in this visit (most recent last). Skips are not saved anywhere.
  const [skipped, setSkipped] = useState<string[]>([]);
  const [joining, setJoining] = useState<Set<string>>(() => new Set());

  const setTab = (t: Tab) => {
    setTabState(t);
    // Keep the tab in the URL so "back" from a plan returns to it.
    window.history.replaceState(null, "", t === "discover" ? "/" : `/?tab=${t}`);
    window.scrollTo({ top: 0 });
  };

  const onPromoted = useCallback(
    (p: Promotion) => setCelebration({ kind: p.from === "waitlisted" ? "promoted" : "approved", plan: p.plan }),
    [],
  );
  usePromotionNotice(plans, userId, onPromoted);

  const knownNames = new Map<string, string>();
  for (const p of plans) {
    if (p.host) knownNames.set(p.host_id, p.host.display_name);
    p.participations.forEach((x) => x.profile && knownNames.set(x.user_id, x.profile.display_name));
  }
  const friends = useConnections(userId, { onMatch: setMatch, onToast: setToast, names: knownNames, offline });

  // Swipe deck: joinable plans only. Hidden: expired, cancelled, hosted by me,
  // and plans I already joined, requested or am waiting for.
  const deck = plans
    .filter(
      (p) =>
        p.status !== "cancelled" &&
        !isExpired(p, now) &&
        p.host_id !== userId &&
        !isActiveState(myState(p, userId)) &&
        !skipped.includes(p.id) &&
        !joining.has(p.id) &&
        (category === "all" || p.category === category),
    )
    // "For you": plans matching my interests first, then the nearest deadline.
    .sort(
      (a, b) =>
        interestScore(b, interests) - interestScore(a, interests) || Date.parse(a.deadline) - Date.parse(b.deadline),
    );

  const doJoin = async (plan: Plan) => {
    setJoining((s) => new Set(s).add(plan.id));
    const result = await join(plan.id, { quiet: true });
    // join() waits for the refetch, so on success my new state already keeps the
    // card out of the deck. On failure it goes with the skipped ones.
    if (result) setCelebration({ kind: result, plan });
    else setSkipped((s) => [...s, plan.id]);
    setJoining((s) => {
      const n = new Set(s);
      n.delete(plan.id);
      return n;
    });
  };

  const inCount = plans.filter((p) => isActiveState(myState(p, userId))).length;
  const toApprove = plans
    .filter((p) => p.host_id === userId)
    .reduce((n, p) => n + peopleIn(p, "requested").length, 0) + attendancePlans.length;
  const rawError = error ?? initialError;
  const shownError =
    rawError && /failed to fetch|network|load failed/i.test(rawError)
      ? "Can't reach the server right now. Showing the last plans we loaded."
      : rawError && `Could not refresh plans: ${rawError}`;

  const tabs: { key: Tab; label: string; Icon: typeof IconCards; badge?: number }[] = [
    { key: "discover", label: "Discover", Icon: IconCards },
    { key: "map", label: "Map", Icon: IconMap },
    { key: "plans", label: "Plans", Icon: IconList, badge: inCount || undefined },
    { key: "me", label: "Me", Icon: IconUser, badge: toApprove || undefined },
  ];

  return (
    <div className={`app tab-${tab}`}>
      <Backdrop />
      {tab !== "map" && (
        <header className="topbar">
          <span className="brand-mark" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element -- small static SVG logo */}
            <img className="logo-img" src="/whoz.svg" alt="" width={34} height={34} />
          </span>
          <span className="wordmark">Who&apos;s In?</span>
          <Link href="/new" className="icon-button grad-bg" aria-label="Post a plan">
            <IconPlus size={20} />
          </Link>
        </header>
      )}

      <main className="app-main">
        {shownError && <p className="banner-error">{shownError}</p>}
        <SoonBanner plans={plans} userId={userId} now={now} />
        {!me.hasProfile && (
          <p className="banner-error">No profile row for this user yet. Seed profiles (task 2) before the demo.</p>
        )}

        {tab === "discover" && (
          <SwipeDeck
            plans={deck}
            now={now}
            userId={userId}
            interests={interests}
            category={category}
            onCategory={setCategory}
            onJoin={doJoin}
            onSkip={(p) => setSkipped((s) => [...s, p.id])}
            onOpen={(p) => router.push(`/plans/${p.id}`)}
            onRewind={() => setSkipped((s) => s.slice(0, -1))}
            canRewind={skipped.length > 0}
            onReset={() => setSkipped([])}
            skippedCount={skipped.length}
          />
        )}
        {tab === "map" && <MapView plans={plans} now={now} userId={userId} busy={busy} onJoin={doJoin} />}
        {tab === "plans" && (
          <PlanList
            plans={plans}
            now={now}
            userId={userId}
            busy={busy}
            onLeave={(p) => leave(p.id, myState(p, userId))}
            segment={segment}
            onSegment={setSegment}
          />
        )}
        {tab === "me" && (
          <ProfileView
            plans={plans}
            userId={userId}
            name={me.name}
            email={me.email}
            isTest={me.isTest}
            interests={interests}
            onInterests={setInterests}
            attendancePlans={attendancePlans}
            onToast={setToast}
            onTutorial={() => setShowTutorial(true)}
            history={history}
            friendIds={friends.friendIds}
            knownNames={knownNames}
            socialAvailable={socialReady && friends.conn.available}
            offline={offline}
          />
        )}
      </main>

      <nav className="tabbar" aria-label="Main">
        {tabs.map(({ key, label, Icon, badge }) => (
          <button
            key={key}
            className={tab === key ? "on" : ""}
            aria-current={tab === key ? "page" : undefined}
            onClick={() => setTab(key)}
          >
            <span className="tab-icon">
              <Icon size={24} />
              {badge ? <span className="tab-badge">{badge}</span> : null}
            </span>
            <span className="tab-label">{label}</span>
          </button>
        ))}
      </nav>

      {toast && (
        <div className={`toast ${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}

      {showTutorial && <Onboarding onDone={() => setShowTutorial(false)} />}

      {match && (
        <FriendMatchScreen me={userId} myName={me.name} friend={match.userId} friendName={match.name} onClose={() => setMatch(null)} />
      )}

      {celebration && (
        <Celebration
          kind={celebration.kind}
          plan={celebration.plan}
          now={now}
          myName={me.name}
          myId={userId}
          onClose={() => setCelebration(null)}
        />
      )}
    </div>
  );
}
