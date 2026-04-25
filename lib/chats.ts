import "server-only";
import { sql } from "./db";

export type Message = {
  role: "user" | "assistant";
  content: string;
};

export type Chat = {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
};

type ChatRow = {
  id: string;
  title: string;
  messages: Message[];
  created_at: string;
};

function rowToChat(row: ChatRow): Chat {
  return {
    id: row.id,
    title: row.title,
    messages: row.messages,
    createdAt: Number(row.created_at),
  };
}

export async function listChats(userId: string): Promise<Chat[]> {
  const rows = await sql<ChatRow[]>`
    SELECT id, title, messages, created_at
    FROM chats
    WHERE user_id = ${userId}
    ORDER BY created_at DESC
  `;
  return rows.map(rowToChat);
}

export async function upsertChat(
  userId: string,
  chat: Chat
): Promise<void> {
  await sql`
    INSERT INTO chats (id, user_id, title, messages, created_at, updated_at)
    VALUES (
      ${chat.id},
      ${userId},
      ${chat.title},
      ${sql.json(chat.messages)},
      ${chat.createdAt},
      ${Date.now()}
    )
    ON CONFLICT (id) DO UPDATE SET
      title = EXCLUDED.title,
      messages = EXCLUDED.messages,
      updated_at = EXCLUDED.updated_at
    WHERE chats.user_id = ${userId}
  `;
}

export async function deleteChat(userId: string, id: string): Promise<void> {
  await sql`
    DELETE FROM chats
    WHERE id = ${id} AND user_id = ${userId}
  `;
}
