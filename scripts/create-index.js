import "dotenv/config";
import { Pinecone } from "@pinecone-database/pinecone";

const name = process.argv[2];
const dimensions = Number(process.env.EMBEDDING_DIMENSIONS || 768);
if (!name || !/^[a-z0-9](?:[a-z0-9-]{0,43}[a-z0-9])?$/.test(name)) {
  console.error("Provide a new index name, for example: npm run create-index -- chatbot-rag-vectors");
  process.exit(1);
}
if (!process.env.PINECONE_API_KEY) {
  console.error("Set PINECONE_API_KEY in .env first.");
  process.exit(1);
}
if (!Number.isInteger(dimensions) || dimensions < 1 || dimensions > 20000) {
  console.error("EMBEDDING_DIMENSIONS must be an integer between 1 and 20000.");
  process.exit(1);
}

try {
  const pinecone = new Pinecone({ apiKey: process.env.PINECONE_API_KEY });
  const indexes = await pinecone.listIndexes();
  if (indexes.indexes?.some((index) => index.name === name)) {
    console.error(`Index ${name} already exists. Choose a new name to avoid using an incompatible schema.`);
    process.exit(1);
  }
  await pinecone.createIndex({
    name,
    dimension: dimensions,
    metric: "cosine",
    spec: { serverless: { cloud: "aws", region: "us-east-1" } },
    waitUntilReady: true,
  });
  console.log(`Created dense vector index ${name} with ${dimensions} dimensions.`);
  console.log(`Set PINECONE_INDEX=${name} in .env and restart the app.`);
} catch (error) {
  console.error(`Could not create index: ${error.message}`);
  process.exitCode = 1;
}
