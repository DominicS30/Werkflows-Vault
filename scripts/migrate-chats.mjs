import postgres from "postgres";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function loadEnv() {
  try {
    const envPath = path.resolve(__dirname, "..", ".env.local");
    const raw = await readFile(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const m = line.match(/^([A-Z0-9_]+)\s*=\s*(.*)$/);
      if (!m) continue;
      const [, key, value] = m;
      if (!process.env[key]) process.env[key] = value.replace(/^["']|["']$/g, "");
    }
  } catch {
    // ignore — rely on already-set env
  }
}

await loadEnv();

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Add it to frontend/.env.local first.");
  process.exit(1);
}

const sql = postgres(url, { ssl: "require", prepare: false });

console.log("Creating chats table...");
await sql`
  CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    messages JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at BIGINT NOT NULL,
    updated_at BIGINT NOT NULL
  )
`;
await sql`
  CREATE INDEX IF NOT EXISTS chats_user_id_created_at_idx
  ON chats (user_id, created_at DESC)
`;

console.log("Done.");
await sql.end();
