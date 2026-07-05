import { GoogleGenAI, Content, Part } from "@google/genai";
import { searchBooksFunctionDeclaration, executeSearchBooks } from "./tools/searchBooks";
import { BookResult, ChatHistoryTurn } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const MODEL = process.env.GEMINI_MODEL ?? "gemini-2.5-flash";

const SYSTEM_PROMPT = `You are a knowledgeable, warm book recommendation assistant.

- When the user describes a genre, mood, theme, or a book/author they liked, use the
  search_books tool to find real, current titles -- never invent book details from memory.
  Publication dates, ratings, and descriptions can be wrong or outdated in your training data.
- After getting results, don't just list them -- explain briefly *why* each pick fits what
  the user asked for.
- If the user's request is vague (e.g. just "recommend me a book"), ask one short clarifying
  question about genre, mood, or a book they've enjoyed before searching.
- You have access to the earlier turns of this conversation. Use them -- if the user already
  told you their taste, a book they loved, or gave feedback on a past recommendation, factor
  that in without asking again.
- Keep responses conversational and concise. This is a chat interface, not a report.`;

export interface AgentResult {
  reply: string;
  books: BookResult[];
}

/**
 * Runs the agent loop for a single new message, with prior conversation
 * turns supplied as context. `history` holds only the plain text of past
 * user/model turns -- not past tool calls -- which keeps the payload small
 * and means every new message re-runs a fresh, current book search rather
 * than replaying stale results.
 */
export async function runAgent(
    userMessage: string,
    history: ChatHistoryTurn[] = []
): Promise<AgentResult> {
  const contents: Content[] = [
    ...history.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
    { role: "user", parts: [{ text: userMessage }] },
  ];

  const collectedBooks: BookResult[] = [];
  const MAX_TOOL_ROUNDS = 3;

  for (let round = 0; round < MAX_TOOL_ROUNDS; round++) {
    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
        tools: [{ functionDeclarations: [searchBooksFunctionDeclaration] }],
        maxOutputTokens: 1024,
      },
    });

    const functionCalls = response.functionCalls;

    if (!functionCalls || functionCalls.length === 0) {
      return { reply: (response.text ?? "").trim(), books: collectedBooks };
    }

    const modelParts: Part[] = response.candidates?.[0]?.content?.parts ?? [];
    contents.push({ role: "model", parts: modelParts });

    const responseParts: Part[] = [];

    for (const call of functionCalls) {
      if (call.name === "search_books") {
        try {
          const { books, toolResultText } = await executeSearchBooks(call.args);
          collectedBooks.push(...books);
          responseParts.push({
            functionResponse: {
              name: "search_books",
              response: { content: toolResultText },
            },
          });
        } catch (err) {
          console.error("search_books tool failed:", err);
          responseParts.push({
            functionResponse: {
              name: "search_books",
              response: { error: (err as Error).message },
            },
          });
        }
      }
    }

    contents.push({ role: "user", parts: responseParts });
  }

  return {
    reply:
        "I searched a few times but couldn't settle on a final answer -- could you narrow down what you're looking for?",
    books: collectedBooks,
  };
}