import fs from "fs/promises";
import path from "path";

const MANIFEST_PATH = path.join(process.cwd(), "data", "docs.json");

async function load() {
  try {
    return JSON.parse(await fs.readFile(MANIFEST_PATH, "utf8"));
  } catch {
    return [];
  }
}

async function save(docs) {
  await fs.mkdir(path.dirname(MANIFEST_PATH), { recursive: true });
  await fs.writeFile(MANIFEST_PATH, JSON.stringify(docs, null, 2));
}

export async function recordDocument(doc) {
  const docs = await load();
  docs.push(doc);
  await save(docs);
}

export async function listDocuments() {
  return await load();
}

export async function getStats() {
  const docs = await load();
  const totalChunks = docs.reduce((a, d) => a + (d.chunks || 0), 0);
  const totalSize = docs.reduce((a, d) => a + (d.size || 0), 0);
  return { documents: docs.length, chunks: totalChunks, characters: totalSize };
}
