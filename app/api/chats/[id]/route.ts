import { auth } from "@clerk/nextjs/server";
import { upsertChat, deleteChat, type Chat } from "@/lib/chats";

export const runtime = "nodejs";

export async function PUT(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await ctx.params;
  const body = (await req.json()) as Partial<Chat>;

  if (!body.title || !Array.isArray(body.messages) || !body.createdAt) {
    return new Response("Invalid body", { status: 400 });
  }

  await upsertChat(userId, {
    id,
    title: body.title,
    messages: body.messages,
    createdAt: body.createdAt,
  });

  return Response.json({ ok: true });
}

export async function DELETE(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { id } = await ctx.params;
  await deleteChat(userId, id);
  return Response.json({ ok: true });
}
