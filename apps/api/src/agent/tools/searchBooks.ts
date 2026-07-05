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
      "they enjoyed so you can find similar titles. Returns real, current metadata -- do not " +
      "invent book titles or details yourself.",
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description:
            "Search terms describing what the user wants, e.g. 'cozy mystery small town' " +
            "or 'books like Project Hail Mary' or 'literary fiction grief hopeful ending'.",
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
  maxResults: z.number().int().positive().max(20).optional(),
});

export async function executeSearchBooks(rawInput: unknown): Promise<{
  books: BookResult[];
  toolResultText: string;
}> {
  const input = searchBooksInputSchema.parse(rawInput);
  const books = await searchOpenLibrary(input.query, input.maxResults ?? 8);

  const toolResultText =
      books.length === 0
          ? `No results found for "${input.query}".`
          : books
              .map((b, i) => {
                const rating = b.averageRating
                    ? ` | rating ${b.averageRating.toFixed(1)}/5 (${b.ratingsCount ?? 0} ratings)`
                    : "";
                const subjects = b.categories?.length ? ` | subjects: ${b.categories.join(", ")}` : "";
                return `${i + 1}. "${b.title}" by ${b.authors.join(", ")}${rating}${subjects}`;
              })
              .join("\n");

  return { books, toolResultText };
}