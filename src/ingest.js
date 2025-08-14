import fs from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { getOrCreateCollection } from "./chromadb.js";
import { embed } from "./ollama.js";
import { chunkText } from "./util.js";
import { recordDocument } from "./manifest.js";

const DATA_DIR = path.join(process.cwd(), "data");

export async function ingestFile(filePath, originalName) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const destPath = path.join(DATA_DIR, `${Date.now()}-${originalName}`);
  await fs.copyFile(filePath, destPath);
  const raw = await fs.readFile(destPath, "utf8");
  const chunks = chunkText(raw, 800, 100);
  const embeddings = await embed(chunks);
  const collection = await getOrCreateCollection();
  await collection.add({
    ids: chunks.map(() => uuidv4()),
    metadatas: chunks.map((_, i) => ({ source: originalName, chunk_index: i })),
    documents: chunks,
    embeddings,
  });
  await recordDocument({
    filename: originalName,
    storedPath: destPath,
    chunks: chunks.length,
    size: raw.length,
    ingestedAt: new Date().toISOString(),
  });
  return { chunks: chunks.length };
}
