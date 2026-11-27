import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { fetchPlan } from "@/lib/plans";
import { PlanDetail } from "./plan-detail";

export const metadata: Metadata = { title: "Plan | Who's In?" };

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect("/login");

  // Not a UUID: skip the query, Postgres would reject it anyway.
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { plan, error, fetchedAt } = await fetchPlan(supabase, id);
  if (error) throw new Error(error);
  if (!plan) notFound();

  return (
    <main className="page">
      <PlanDetail initialPlan={plan} userId={claims.claims.sub} serverNow={fetchedAt} />
    </main>
  );
}
