import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { canChat, fetchMessages } from "@/lib/chat";
import { fetchPlan } from "@/lib/plans";
import { createClient } from "@/lib/supabase/server";
import { ChatRoom } from "./chat-room";

export const metadata: Metadata = { title: "Group chat | Who's In?" };

export default async function ChatPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims) redirect(`/login?next=/plans/${id}/chat`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();

  const userId = claims.claims.sub;
  const { plan, error, fetchedAt } = await fetchPlan(supabase, id);
  if (error) throw new Error(error);
  if (!plan) notFound();

  const member = canChat(plan, userId);
  const { messages, error: msgError } = member ? await fetchMessages(supabase, id) : { messages: [], error: null };

  return (
    <main className="chat-main">
      <ChatRoom
        initialPlan={plan}
        initialMessages={messages}
        userId={userId}
        initialError={msgError}
        serverNow={fetchedAt}
      />
    </main>
  );
}
