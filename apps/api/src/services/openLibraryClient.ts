import { BookResult } from "../types";

const OPEN_LIBRARY_ENDPOINT = "https://openlibrary.org/search.json";

interface OpenLibraryDoc {
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  subject?: string[];
  cover_i?: number;
  ratings_average?: number;
  ratings_count?: number;
  key?: string;
}

interface OpenLibraryResponse {
  docs?: OpenLibraryDoc[];
}

/**
 * Searches Open Library for a free-text query (title, author, genre, mood
 * keywords, etc). No API key or quota to manage -- this is a public,
 * unauthenticated endpoint. Trade-off vs Google Books: no book descriptions
 * in search results (Open Library only returns those via a separate
 * per-book call), so we lean on subjects/categories instead.
 */
export async function searchOpenLibrary(
    query: string,
    maxResults = 8
): Promise<BookResult[]> {
  const params = new URLSearchParams({
    q: query,
    limit: String(Math.min(maxResults, 20)),
    fields: "title,author_name,first_publish_year,subject,cover_i,ratings_average,ratings_count,key",
  });

  const response = await fetch(`${OPEN_LIBRARY_ENDPOINT}?${params.toString()}`);

  if (!response.ok) {
    const bodyText = await response.text().catch(() => "<no body>");
    console.error(`Open Library API error: ${response.status} ${response.statusText}\n${bodyText}`);
    throw new Error(`Open Library API error: ${response.status} ${response.statusText}`);
  }

  const data = (await response.json()) as OpenLibraryResponse;

  if (!data.docs) {
    return [];
  }

  return data.docs
      .filter((doc) => doc.title)
      .map((doc) => ({
        title: doc.title!,
        authors: doc.author_name ?? ["Unknown author"],
        categories: doc.subject?.slice(0, 5),
        averageRating: doc.ratings_average,
        ratingsCount: doc.ratings_count,
        publishedDate: doc.first_publish_year ? String(doc.first_publish_year) : undefined,
        thumbnail: doc.cover_i
            ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
            : undefined,
        infoLink: doc.key ? `https://openlibrary.org${doc.key}` : undefined,
      }));
}