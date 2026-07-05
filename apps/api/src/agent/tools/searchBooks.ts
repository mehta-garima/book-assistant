import { FunctionDeclaration, Type } from "@google/genai";
import { z } from "zod";
import { searchOpenLibrary } from "../../services/openLibraryClient";
import { BookResult } from "../../types";

export const searchBooksFunctionDeclaration: FunctionDeclaration = {
  name: "search_books",
  description:
    "Search for books by genre, mood, theme, author, or title using a live book catalog. " +
    "Use this whenever the user asks for a recommendation, mentions a genre or mood " +
    "(e.g. 'something cozy', 'dark academia', 'hard sci-fi'), or references a book/author " +
    "they enjoyed so you can find similar titles. If the user mentions any publication date " +
    "constraint (e.g. 'published after 2020', 'from the last few years', 'before 2000'), " +
    "always set publishedAfter and/or publishedBefore -- do not rely on the query text alone " +
    "to express dates. Returns real, current metadata -- do not invent book titles or details.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description:
          "Search terms describing what the user wants, e.g. 'feminist literature' " +
          "or 'books like Project Hail Mary' or 'literary fiction grief hopeful ending'. " +
          "Do not put years or date phrases here -- use publishedAfter/publishedBefore instead.",
      },
      publishedAfter: {
        type: Type.NUMBER,
        description: "Only return books first published in or after this year (inclusive).",
      },
      publishedBefore: {
        type: Type.NUMBER,
        description: "Only return books first published in or before this year (inclusive).",
      },
      maxResults: {
        type: Type.NUMBER,
        description: "Number of results to return (default 8, max 20).",
      },
    },
    required: ["query"],
  },
};

const searchBooksInputSchema = z.object({
  query: z.string().min(1),
  publishedAfter: z.number().int().optional(),
  publishedBefore: z.number().int().optional(),
  maxResults: z.number().int().positive().max(20).optional(),
});

export async function executeSearchBooks(rawInput: unknown): Promise<{
  books: BookResult[];
  toolResultText: string;
}> {
  const input = searchBooksInputSchema.parse(rawInput);
  const books = await searchOpenLibrary(input.query, {
    maxResults: input.maxResults,
    publishedAfter: input.publishedAfter,
    publishedBefore: input.publishedBefore,
  });

  const toolResultText =
    books.length === 0
      ? `No results found for "${input.query}"${
          input.publishedAfter ? ` published after ${input.publishedAfter}` : ""
        }.`
      : books
          .map((b, i) => {
            const rating = b.averageRating
              ? ` | rating ${b.averageRating.toFixed(1)}/5 (${b.ratingsCount ?? 0} ratings)`
              : "";
            const subjects = b.categories?.length ? ` | subjects: ${b.categories.join(", ")}` : "";
            const year = b.publishedDate ? ` | published ${b.publishedDate}` : "";
            return `${i + 1}. "${b.title}" by ${b.authors.join(", ")}${year}${rating}${subjects}`;
          })
          .join("\n");

  return { books, toolResultText };
}
