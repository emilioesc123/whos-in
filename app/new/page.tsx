import type { Metadata } from "next";
import Link from "next/link";
import { PlanWriter } from "./plan-writer";

export const metadata: Metadata = { title: "New plan | Who's In?" };

export default async function NewPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ posted?: string }>;
}) {
  const { posted } = await searchParams;
  return (
    <main className="page">
      <header className="row">
        <h1>New plan</h1>
        <Link href="/" className="button secondary small link-button">Home</Link>
      </header>
      {posted && (
        <p className="card success" role="status">
          Plan posted. It will show in the feed.
        </p>
      )}
      <PlanWriter key={posted ?? "new"} />
    </main>
  );
}
