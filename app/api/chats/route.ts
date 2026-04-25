import { auth } from "@clerk/nextjs/server";
import { listChats } from "@/lib/chats";

export const runtime = "nodejs";

export async function GET() {
  const { userId } = await auth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const chats = await listChats(userId);
  return Response.json({ chats });
}
