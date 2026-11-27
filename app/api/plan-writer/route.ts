import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { extractPlan, MAX_MESSAGE_LENGTH, PlanWriterError } from "@/lib/plan-writer";

// Vercel: allow the model call (15 s timeout + 1 retry) to finish.
export const maxDuration = 60;

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) {
    return NextResponse.json({ error: "Sign in first." }, { status: 401 });
  }

  let text: unknown;
  try {
    ({ text } = await request.json());
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  if (typeof text !== "string" || !text.trim()) {
    return NextResponse.json({ error: "Write your plan first." }, { status: 400 });
  }
  if (text.length > MAX_MESSAGE_LENGTH) {
    return NextResponse.json(
      { error: `Keep it under ${MAX_MESSAGE_LENGTH} characters.` },
      { status: 400 },
    );
  }

  try {
    const draft = await extractPlan(text.trim());
    return NextResponse.json({ draft });
  } catch (err) {
    const e =
      err instanceof PlanWriterError
        ? err
        : new PlanWriterError("unavailable", "The AI service is not available right now.", 502);
    return NextResponse.json({ error: e.message, code: e.code }, { status: e.httpStatus });
  }
}
