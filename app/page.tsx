import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "./login/actions";

export default async function Home() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");

  const userId = claims.claims.sub;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name, is_test")
    .eq("id", userId)
    .maybeSingle();

  return (
    <main className="page">
      <header className="row">
        <h1>Who&apos;s In?</h1>
        <form action={signOut}>
          <button className="button secondary small">Sign out</button>
        </form>
      </header>

      <section className="card">
        <h2>
          Hi, {profile?.display_name ?? claims.claims.email}
          {profile?.is_test && <span className="badge">TEST</span>}
        </h2>
        {error && <p className="error">Could not read profiles: {error.message}</p>}
        {!error && !profile && (
          <p className="error">
            No profile row for this user yet. Seed profiles (task 2) before the demo.
          </p>
        )}
        <p className="muted">The plan feed comes in task 3.</p>
      </section>
    </main>
  );
}
