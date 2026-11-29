import { ChatSkeleton } from "../../../_feed/skeletons";

export default function Loading() {
  return (
    <main className="chat-main">
      <ChatSkeleton />
    </main>
  );
}
