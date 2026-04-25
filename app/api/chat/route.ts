import { Pinecone } from "@pinecone-database/pinecone";
import OpenAI from "openai";
import { auth } from "@clerk/nextjs/server";

export const runtime = "nodejs";

const INDEX_NAME = "werkflows-vault";
const EMBED_MODEL = "text-embedding-3-small";
const CHAT_MODEL = "gpt-4o-mini";
const TOP_K = 5;

type ChatMessage = { role: "user" | "assistant"; content: string };

type VaultMetadata = {
  filename?: string;
  path?: string;
  title?: string;
  source?: string;
  last_updated?: string;
  text?: string;
};

export async function POST(req: Request) {
  const { userId } = await auth();
  if (!userId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { messages } = (await req.json()) as { messages: ChatMessage[] };

  if (!process.env.OPENAI_API_KEY) {
    return new Response("OPENAI_API_KEY is not set", { status: 500 });
  }
  if (!process.env.PINECONE_API_KEY) {
    return new Response("PINECONE_API_KEY is not set", { status: 500 });
  }

  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  if (!lastUser) {
    return new Response("No user message in request", { status: 400 });
  }

  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const pc = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });

  const embedRes = await openai.embeddings.create({
    model: EMBED_MODEL,
    input: lastUser.content,
  });
  const queryVector = embedRes.data[0].embedding;

  const index = pc.index<VaultMetadata>(INDEX_NAME);
  const queryRes = await index.query({
    vector: queryVector,
    topK: TOP_K,
    includeMetadata: true,
  });

  const matches = queryRes.matches ?? [];
  const context = matches
    .map((m) => `--- FILE: ${m.metadata?.filename ?? m.id} ---\n${m.metadata?.text ?? ""}`)
    .join("\n\n");
  const filenames = matches
    .map((m) => m.metadata?.filename)
    .filter((f): f is string => Boolean(f));

  const systemPrompt = `You are the Werkflows knowledge assistant. Answer only based on the provided vault context. At the end of your response, cite which files you used as: Sources: filename1.md, filename2.md. Cite only from these filenames: ${filenames.join(", ") || "(none retrieved)"}. If the answer isn't in the provided context, say so honestly.`;

  const completion = await openai.chat.completions.create({
    model: CHAT_MODEL,
    stream: true,
    messages: [
      { role: "system", content: systemPrompt },
      {
        role: "system",
        content: `Vault context (${matches.length} files):\n\n${context}`,
      },
      ...messages,
    ],
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of completion) {
          const delta = chunk.choices[0]?.delta?.content;
          if (delta) controller.enqueue(encoder.encode(delta));
        }
      } catch (err) {
        controller.error(err);
        return;
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
