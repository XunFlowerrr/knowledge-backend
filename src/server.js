import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import { ingestFile } from "./ingest.js";
import { getOrCreateCollection } from "./chromadb.js";
import { generateAnswer, getModels } from "./ollama.js";
import { listDocuments, getStats } from "./manifest.js";
import fs from "fs/promises";

const upload = multer({ dest: "uploads/" });
const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (_, res) => res.json({ status: "ok", models: getModels() }));

app.post("/ingest", upload.single("file"), async (req, res) => {
  try {
    const result = await ingestFile(req.file.path, req.file.originalname);
    res.json({ ok: true, ...result });
  } catch (e) {
    console.error(e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.post("/query", async (req, res) => {
  try {
    const { query } = req.body;
    const collection = await getOrCreateCollection();
    const results = await collection.query({
      queryTexts: [query],
      nResults: 5,
    });
    // Compose prompt
    const context = results.documents[0]
      .map((d, i) => `[Chunk ${i + 1}] ${d}`)
      .join("\n");
    const prompt = `You are a helpful assistant. Use the context to answer.\nContext:\n${context}\n\nQuestion: ${query}\nAnswer:`;
    const answer = await generateAnswer(prompt);
    res.json({ answer, results });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e.message });
  }
});

app.get("/docs", async (_req, res) => {
  try {
    res.json({ ok: true, docs: await listDocuments() });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get("/stats", async (_req, res) => {
  try {
    res.json(await getStats());
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Retrieve full document content by index (position in manifest list)
app.get("/doc/:index", async (req, res) => {
  try {
    const idx = parseInt(req.params.index, 10);
    const docs = await listDocuments();
    if (Number.isNaN(idx) || idx < 0 || idx >= docs.length) {
      return res.status(404).json({ ok: false, error: "Document not found" });
    }
    const doc = docs[idx];
    const content = await fs.readFile(doc.storedPath, "utf8");
    res.json({
      ok: true,
      index: idx,
      filename: doc.filename,
      content,
      meta: doc,
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Backend listening on ${PORT}`));
