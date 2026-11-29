import type { Metadata } from "next";
import "../_feed/feed.css";
import "./new.css";
import { PlanWriter } from "./plan-writer";
import { Posted } from "./posted";

export const metadata: Metadata = { title: "New plan | Who's In?" };

export default async function NewPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ posted?: string }>;
}) {
  const { posted } = await searchParams;
  return (
    <main className="nw">
      {posted ? <Posted planId={posted} /> : <PlanWriter />}
    </main>
  );
}
