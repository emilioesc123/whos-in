import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fetchUpcomingPlans } from "@/lib/plans";
import { Feed } from "./_feed/feed";
import { TABS, type Tab } from "./_feed/tabs";

export default async function Home({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");

  const userId = claims.claims.sub;
  const email = String(claims.claims.email ?? "");
  const [{ tab }, { data: profile, error: profileError }, { plans, error, fetchedAt }] = await Promise.all([
    searchParams,
    supabase.from("profiles").select("display_name, is_test").eq("id", userId).maybeSingle(),
    fetchUpcomingPlans(supabase),
  ]);
  const initialTab: Tab = TABS.includes(tab as Tab) ? (tab as Tab) : "discover";

  return (
    <Feed
      initialPlans={plans}
      userId={userId}
      serverNow={fetchedAt}
      initialError={error ?? (profileError ? `profiles: ${profileError.message}` : null)}
      initialTab={initialTab}
      me={{
        name: profile?.display_name ?? email,
        email,
        isTest: Boolean(profile?.is_test),
        hasProfile: Boolean(profile) || Boolean(profileError),
      }}
    />
  );
}
