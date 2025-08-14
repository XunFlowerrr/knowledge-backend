import "dotenv/config";
import ollama from "ollama";

// Allow overriding models through env variables
const EMBED_MODEL = process.env.EMBED_MODEL || "nomic-embed-text"; // embedding model
// const GEN_MODEL = process.env.LLM_MODEL || "gpt-oss:20b"; // generation model
const GEN_MODEL = "gemma3:4b"; // generation model

export async function embed(texts) {
  const embeddings = [];
  for (const t of texts) {
    const res = await ollama.embeddings({ model: EMBED_MODEL, prompt: t });
    embeddings.push(res.embedding);
  }
  return embeddings;
}

export async function generateAnswer(prompt) {
  const result = await ollama.generate({ model: GEN_MODEL, prompt });
  return result.response;
}

export function getModels() {
  return { embed: EMBED_MODEL, generate: GEN_MODEL };
}
