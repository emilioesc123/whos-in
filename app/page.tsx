import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fetchUpcomingPlans } from "@/lib/plans";
import { Feed } from "./_feed/feed";
import { IconPlus } from "./_feed/icons";
import { signOut } from "./login/actions";

export default async function Home() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");

  const userId = claims.claims.sub;
  const [{ data: profile, error: profileError }, { plans, error, fetchedAt }] = await Promise.all([
    supabase.from("profiles").select("display_name, is_test").eq("id", userId).maybeSingle(),
    fetchUpcomingPlans(supabase),
  ]);

  return (
    <main className="page">
      <header className="app-bar">
        <div className="brand">
          <span className="logo" aria-hidden>
            W?
          </span>
          <div>
            <h1>Who&apos;s In?</h1>
            <p className="muted small">
              Hi, {profile?.display_name ?? claims.claims.email}
              {profile?.is_test && <span className="badge">TEST</span>}
            </p>
          </div>
        </div>
        <div className="app-bar-actions">
          <Link href="/new" className="button small">
            <IconPlus size={16} />
            Post a plan
          </Link>
          <form action={signOut}>
            <button className="text-button">Sign out</button>
          </form>
        </div>
      </header>

      {profileError && <p className="error">Could not read profiles: {profileError.message}</p>}
      {!profileError && !profile && (
        <p className="error">No profile row for this user yet. Seed profiles (task 2) before the demo.</p>
      )}

      <Feed initialPlans={plans} userId={userId} serverNow={fetchedAt} initialError={error} />
    </main>
  );
}
