import { Pinecone } from "@pinecone-database/pinecone";

const INDEX_NAME = "werkflows-vault";
const DIMENSION = 1536; // OpenAI text-embedding-3-small
const METRIC = "cosine";
const CLOUD = "aws";
const REGION = "us-east-1";

const apiKey = process.env.PINECONE_API_KEY;
if (!apiKey) {
  console.error("PINECONE_API_KEY is not set. Run with: node --env-file=.env.local scripts/create-pinecone-index.mjs");
  process.exit(1);
}

const pc = new Pinecone({ apiKey });

console.log(`Creating index "${INDEX_NAME}" (${DIMENSION}d, ${METRIC}, ${CLOUD}/${REGION})...`);

await pc.createIndex({
  name: INDEX_NAME,
  dimension: DIMENSION,
  metric: METRIC,
  spec: { serverless: { cloud: CLOUD, region: REGION } },
  waitUntilReady: true,
  suppressConflicts: true,
});

const description = await pc.describeIndex(INDEX_NAME);
console.log("Index ready:");
console.log(JSON.stringify(description, null, 2));
