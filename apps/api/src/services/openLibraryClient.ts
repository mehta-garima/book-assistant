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

export interface SearchOpenLibraryOptions {
  maxResults?: number;
  /** Only return books first published in or after this year (inclusive). */
  publishedAfter?: number;
  /** Only return books first published in or before this year (inclusive). */
  publishedBefore?: number;
}

/**
 * Searches Open Library for a free-text query (title, author, genre, mood
 * keywords, etc), with an optional publish-year range. No API key or quota
 * to manage -- this is a public, unauthenticated endpoint.
 *
 * Date filtering uses Open Library's fielded range syntax embedded directly
 * in the query string, e.g. `first_publish_year:[2021 TO *]`. Free-text
 * relevance search alone (just typing "after 2020" into `q`) does not
 * reliably filter by date -- this is why that syntax is required.
 */
export async function searchOpenLibrary(
  query: string,
  options: SearchOpenLibraryOptions = {}
): Promise<BookResult[]> {
  const { maxResults = 8, publishedAfter, publishedBefore } = options;

  let q = query;
  if (publishedAfter !== undefined || publishedBefore !== undefined) {
    const lower = publishedAfter !== undefined ? publishedAfter : "*";
    const upper = publishedBefore !== undefined ? publishedBefore : "*";
    q = `${query} AND first_publish_year:[${lower} TO ${upper}]`;
  }

  const params = new URLSearchParams({
    q,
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
