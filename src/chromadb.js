import { ChromaClient } from "chromadb";

const client = new ChromaClient();

export async function getOrCreateCollection(name = "knowledge_base") {
  return client.getOrCreateCollection({ name });
}

export async function addDocuments(collection, docs) {
  await collection.add(docs);
}

export async function queryCollection(collection, query, topK = 5) {
  return collection.query({ queryTexts: [query], nResults: topK });
}
