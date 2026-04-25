import { Pinecone } from "@pinecone-database/pinecone";
import OpenAI from "openai";
import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";

const INDEX_NAME = "werkflows-vault";
const EMBED_MODEL = "text-embedding-3-small";

const { PINECONE_API_KEY, OPENAI_API_KEY, VAULT_PATH } = process.env;
if (!PINECONE_API_KEY || !OPENAI_API_KEY || !VAULT_PATH) {
  console.error("Missing env vars. Need PINECONE_API_KEY, OPENAI_API_KEY, VAULT_PATH.");
  console.error("Run with: node --env-file=.env.local scripts/upsert-vault.mjs");
  process.exit(1);
}

const vaultRoot = path.isAbsolute(VAULT_PATH)
  ? VAULT_PATH
  : path.resolve(process.cwd(), VAULT_PATH);

async function collectFiles(root) {
  const out = [];
  async function walk(dir, relDir) {
    const entries = await readdir(dir, { withFileTypes: true });
    for (const entry of entries) {
      const abs = path.join(dir, entry.name);
      const rel = relDir ? `${relDir}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        if (entry.name === "raw") continue;
        await walk(abs, rel);
        continue;
      }
      if (!entry.isFile()) continue;
      if (!entry.name.toLowerCase().endsWith(".md")) continue;
      if (entry.name.startsWith("old-")) continue;

      const raw = await readFile(abs, "utf8");
      const { content, data } = matter(raw);
      const text = content.trim();
      if (!text) continue;

      const stats = await stat(abs);
      out.push({
        id: rel,
        filename: entry.name,
        path: rel,
        title: data.title ?? entry.name.replace(/\.md$/i, ""),
        source: data.source ?? "internal",
        last_updated: data.last_updated ?? stats.mtime.toISOString().slice(0, 10),
        text,
      });
    }
  }
  await walk(root, "");
  return out;
}

const t0 = Date.now();
console.log(`Walking vault at ${vaultRoot}...`);
const files = await collectFiles(vaultRoot);
console.log(`Found ${files.length} files to index.`);
if (files.length === 0) process.exit(0);

const openai = new OpenAI({ apiKey: OPENAI_API_KEY });
console.log(`Embedding with ${EMBED_MODEL}...`);
const embedRes = await openai.embeddings.create({
  model: EMBED_MODEL,
  input: files.map((f) => f.text),
});

const vectors = files.map((f, i) => ({
  id: f.id,
  values: embedRes.data[i].embedding,
  metadata: {
    filename: f.filename,
    path: f.path,
    title: f.title,
    source: f.source,
    last_updated: f.last_updated,
    text: f.text,
  },
}));

const pc = new Pinecone({ apiKey: PINECONE_API_KEY });
const index = pc.index(INDEX_NAME);
console.log(`Upserting ${vectors.length} vectors to "${INDEX_NAME}"...`);
await index.upsert({ records: vectors });

const stats = await index.describeIndexStats();
const ms = Date.now() - t0;
console.log(`Done in ${ms}ms. Index stats:`);
console.log(JSON.stringify(stats, null, 2));
console.log("\nIndexed files:");
for (const f of files) console.log(`  - ${f.id}`);
