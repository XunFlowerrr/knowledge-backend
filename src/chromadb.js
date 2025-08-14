import { ChromaClient } from "chromadb";
import { embed } from "./ollama.js";
import fs from "fs/promises";
import path from "path";

// Allow specifying a real Chroma server via env CHROMA_URL (ex: http://localhost:8000)
// If not provided or connection fails, fallback to local JSON store.
const CHROMA_URL = process.env.CHROMA_URL; // e.g. http://localhost:8000
let chromaAvailable = false;
let client;
if (CHROMA_URL) {
  try {
    client = new ChromaClient({ path: CHROMA_URL });
    chromaAvailable = true;
    console.log(`[Chroma] Using remote server at ${CHROMA_URL}`);
  } catch (e) {
    console.warn(
      "[Chroma] Failed connecting to remote server, will fallback.",
      e.message
    );
  }
} else {
  console.log(
    "[Chroma] CHROMA_URL not set -> using local JSON fallback store."
  );
}

// -------- Local JSON Vector Store Fallback --------
const STORE_PATH = path.join(process.cwd(), "data", "vectors.json");
let localCacheLoaded = false;
let localItems = []; // {id, embedding, document, metadata}

async function loadLocal() {
  if (localCacheLoaded) return;
  try {
    const raw = await fs.readFile(STORE_PATH, "utf8");
    localItems = JSON.parse(raw);
  } catch (_) {
    // ignore if file absent
  }
  localCacheLoaded = true;
}

async function saveLocal() {
  await fs.mkdir(path.dirname(STORE_PATH), { recursive: true });
  await fs.writeFile(STORE_PATH, JSON.stringify(localItems, null, 2));
}

function cosine(a, b) {
  let dot = 0,
    na = 0,
    nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / (Math.sqrt(na) * Math.sqrt(nb) + 1e-8);
}

class LocalCollection {
  constructor(name) {
    this.name = name;
  }
  async add({ ids, embeddings, documents, metadatas }) {
    await loadLocal();
    for (let i = 0; i < ids.length; i++) {
      localItems.push({
        id: ids[i],
        embedding: embeddings[i],
        document: documents[i],
        metadata: metadatas[i],
      });
    }
    await saveLocal();
  }
  async query({ queryTexts, nResults = 5 }) {
    await loadLocal();
    const qEmb = (await embed(queryTexts))[0];
    const scored = localItems.map((it) => ({
      ...it,
      score: cosine(qEmb, it.embedding),
    }));
    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, nResults);
    return {
      ids: [top.map((t) => t.id)],
      documents: [top.map((t) => t.document)],
      distances: [top.map((t) => 1 - t.score)],
      metadatas: [top.map((t) => t.metadata)],
    };
  }
}

// Custom embedding function adapter for Chroma (only if server reachable)
class OllamaEmbeddingFunction {
  async generate(texts) {
    return await embed(texts);
  }
}
const embeddingFunction = new OllamaEmbeddingFunction();

export async function getOrCreateCollection(name = "knowledge_base") {
  if (chromaAvailable) {
    try {
      return await client.getOrCreateCollection({ name, embeddingFunction });
    } catch (e) {
      console.warn(
        "[Chroma] Unreachable at runtime, using fallback:",
        e.message
      );
      chromaAvailable = false;
    }
  }
  return new LocalCollection(name);
}

export async function addDocuments(collection, docs) {
  await collection.add(docs);
}

export async function queryCollection(collection, query, topK = 5) {
  return collection.query({ queryTexts: [query], nResults: topK });
}
