import { Router, Request, Response } from "express";
import { z } from "zod";
import { runAgent } from "../agent/agent";

export const chatRouter = Router();

const chatRequestSchema = z.object({
  message: z.string().min(1, "message must not be empty").max(2000),
  history: z
      .array(
          z.object({
            role: z.enum(["user", "model"]),
            text: z.string(),
          })
      )
      .max(40) // roughly 20 turns back and forth -- keeps token usage bounded
      .optional(),
});

chatRouter.post("/", async (req: Request, res: Response) => {
  const parsed = chatRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  try {
    const result = await runAgent(parsed.data.message, parsed.data.history);
    res.json(result);
  } catch (err) {
    console.error("Agent error:", err);
    res.status(500).json({ error: "Something went wrong talking to the assistant." });
  }
});