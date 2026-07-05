import "dotenv/config";
import express from "express";
import cors from "cors";
import { chatRouter } from "./routes/chat";

const app = express();
const PORT = process.env.PORT ? Number(process.env.PORT) : 4000;
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? "http://localhost:3000";

app.use(cors({ origin: CORS_ORIGIN.split(",") }));
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.use("/api/chat", chatRouter);

if (!process.env.GEMINI_API_KEY) {
  console.warn(
    "Warning: GEMINI_API_KEY is not set. Copy .env.example to .env and add your key " +
      "(get one free at https://aistudio.google.com/apikey)."
  );
}

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
