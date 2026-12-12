import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { allowRequest, clientKey } from "../ai/rateLimit";
import { synthesize, ttsStatus } from "../ai/tts";
import { transcribe } from "../ai/transcribe";
import { serveStatic, setupVite } from "./vite";

const BASE64 = /^[A-Za-z0-9+/=\s]+$/;

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "25mb" }));
  app.use(express.urlencoded({ limit: "25mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });

  // Runtime text-to-speech. Audio is generated server-side and streamed back;
  // identical confirmed phrases are cached so the same sentence is billed once.
  app.post("/api/tts", async (req, res) => {
    if (!allowRequest(clientKey(req.ip, "tts"), 90, 60_000)) {
      res.status(429).json({ error: "Too many speech requests. Please wait a moment." });
      return;
    }
    const text = typeof req.body?.text === "string" ? req.body.text.trim().slice(0, 500) : "";
    const lang = typeof req.body?.lang === "string" && ["en", "ml", "hi"].includes(req.body.lang) ? req.body.lang : "en";
    if (!text) {
      res.status(400).json({ error: "Nothing to say" });
      return;
    }
    const result = await synthesize(text, lang);
    if ("error" in result) {
      res.status(result.code === "UNAVAILABLE" ? 503 : 502).json({ error: result.error, code: result.code });
      return;
    }
    res.set("Cache-Control", "private, max-age=86400").type(result.contentType).send(result.audio);
  });

  app.get("/api/tts/status", async (_req, res) => {
    res.json({ enabled: await ttsStatus() });
  });

  // Speech recognition for RESPOND. The recording is forwarded once to the
  // speech service and never written to disk.
  app.post("/api/transcribe", async (req, res) => {
    if (!allowRequest(clientKey(req.ip, "transcribe"), 40, 60_000)) {
      res.status(429).json({ error: "Too many recordings. Please wait a moment." });
      return;
    }
    const raw = typeof req.body?.audio === "string" ? req.body.audio : "";
    const mimeType = typeof req.body?.mimeType === "string" ? req.body.mimeType : "audio/webm";
    const lang = typeof req.body?.lang === "string" ? req.body.lang : "en";
    if (!raw || raw.length > 20_000_000 || !BASE64.test(raw)) {
      res.status(400).json({ error: "The recording could not be read" });
      return;
    }
    const result = await transcribe(Buffer.from(raw, "base64"), mimeType, lang);
    if (!result.ok) {
      res.status(result.code === "UNAVAILABLE" ? 503 : 422).json({ error: result.error, code: result.code });
      return;
    }
    res.json({ text: result.text, language: result.language });
  });

  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
