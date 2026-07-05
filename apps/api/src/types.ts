export interface BookResult {
  title: string;
  authors: string[];
  description?: string;
  categories?: string[];
  averageRating?: number;
  ratingsCount?: number;
  publishedDate?: string;
  thumbnail?: string;
  infoLink?: string;
}

export interface ChatHistoryTurn {
  role: "user" | "model";
  text: string;
}

export interface ChatRequestBody {
  message: string;
  history?: ChatHistoryTurn[];
}

export interface ChatResponseBody {
  reply: string;
  books: BookResult[];
}
