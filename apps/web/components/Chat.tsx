"use client";

import { useRef, useState } from "react";
import styles from "./Chat.module.css";

interface BookResult {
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

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
const SPINE_COLORS = [
  "var(--spine-1)",
  "var(--spine-2)",
  "var(--spine-3)",
  "var(--spine-4)",
  "var(--spine-5)",
  "var(--spine-6)",
];

function spineColorFor(title: string): string {
  let hash = 0;
  for (let i = 0; i < title.length; i++) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return SPINE_COLORS[hash % SPINE_COLORS.length];
}

export function Chat() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [books, setBooks] = useState<BookResult[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<number | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    // Snapshot the history *before* adding the new message -- this is what
    // gets sent as prior context, separate from the new message itself.
    const history = messages.map((m) => ({
      role: m.role === "user" ? ("user" as const) : ("model" as const),
      text: m.text,
    }));

    setMessages((prev) => [...prev, { role: "user", text: trimmed }]);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed, history }),
      });

      if (!res.ok) {
        throw new Error(`Request failed (${res.status})`);
      }

      const data = (await res.json()) as { reply: string; books: BookResult[] };
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
      if (data.books?.length) {
        setBooks(data.books);
      }
    } catch (err) {
      setError(
          "Couldn't reach the assistant. Check that the API server is running and try again."
      );
    } finally {
      setLoading(false);
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
      });
    }
  }

  return (
      <div className={styles.page}>
        <header className={styles.header}>
          <span className={styles.eyebrow}>your reading companion</span>
          <h1 className={styles.title}>Endpaper</h1>
        </header>

        <div className={styles.layout}>
          <section className={styles.chatColumn} aria-label="Conversation">
            <div className={styles.messageList} ref={listRef}>
              {messages.length === 0 && (
                  <div className={styles.emptyState}>
                    <p>Tell me what you're in the mood for.</p>
                    <p className={styles.emptyHint}>
                      A genre, a feeling, a book you loved recently — anything works.
                    </p>
                  </div>
              )}

              {messages.map((m, i) => (
                  <div
                      key={i}
                      className={`${styles.bubble} ${
                          m.role === "user" ? styles.bubbleUser : styles.bubbleAssistant
                      }`}
                  >
                    {m.text}
                  </div>
              ))}

              {loading && (
                  <div className={`${styles.bubble} ${styles.bubbleAssistant} ${styles.thinking}`}>
                    <span className={styles.dot} />
                    <span className={styles.dot} />
                    <span className={styles.dot} />
                  </div>
              )}

              {error && <div className={styles.errorBanner}>{error}</div>}
            </div>

            <form className={styles.inputRow} onSubmit={handleSend}>
              <input
                  className={styles.input}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Something atmospheric for autumn evenings..."
                  aria-label="Message"
              />
              <button className={styles.sendButton} type="submit" disabled={loading}>
                Send
              </button>
            </form>
          </section>

          <aside className={styles.shelf} aria-label="Recommended books">
            <h2 className={styles.shelfTitle}>The shelf</h2>
            {books.length === 0 ? (
                <p className={styles.shelfEmpty}>Recommendations will line up here.</p>
            ) : (
                <>
                  <ul className={styles.spineList}>
                    {books.map((book, i) => (
                        <li key={`${book.title}-${i}`} className={styles.spineItem}>
                          <button
                              className={styles.spine}
                              style={{
                                background: spineColorFor(book.title),
                                height: `${190 + (book.title.length % 5) * 10}px`,
                              }}
                              onClick={() => setExpanded(expanded === i ? null : i)}
                              aria-expanded={expanded === i}
                              aria-label={`${book.title} by ${book.authors.join(", ")}`}
                          >
                            <span className={styles.spineTitle}>{book.title}</span>
                          </button>
                        </li>
                    ))}
                  </ul>
                  <div className={styles.shelfBoard} aria-hidden="true" />

                  {expanded !== null && books[expanded] && (
                      <div className={styles.spineDetails}>
                        <p className={styles.detailTitle}>{books[expanded].title}</p>
                        <p className={styles.detailMeta}>{books[expanded].authors.join(", ")}</p>
                        {books[expanded].averageRating && (
                            <p className={styles.detailMeta}>
                              {books[expanded].averageRating!.toFixed(1)} / 5 ·{" "}
                              {books[expanded].ratingsCount ?? 0} ratings
                            </p>
                        )}
                        {books[expanded].description && <p>{books[expanded].description}</p>}
                        {books[expanded].infoLink && (
                            <a href={books[expanded].infoLink} target="_blank" rel="noreferrer">
                              More details
                            </a>
                        )}
                      </div>
                  )}
                </>
            )}
          </aside>
        </div>
      </div>
  );
}