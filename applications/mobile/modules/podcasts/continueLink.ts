// LOFI-FORK: the link behind the Home Screen widget (see FORK.md).
//
// The widget shows the book and the podcast episode that played last. A tap on one opens the app
// with a link that names it, and the app plays it on from its place (lofi/continueListening.ts).

export type ContinueBook = {
  book: string
  format: "readaloud" | "audiobook"
}

/** What a tap on the widget continues. */
export type Continue = ContinueBook | { episode: string }

/** The link the widget opens the app with. */
export function continueLink(what: Continue): string {
  const asked =
    "episode" in what
      ? `episode=${encodeURIComponent(what.episode)}`
      : `book=${encodeURIComponent(what.book)}&format=${what.format}`
  return `storyteller://continue?${asked}`
}

const LINK =
  /^(?:(?!file:|content:)[a-z][a-z0-9+.-]*:\/{2,3}|\/)continue\/?\?([^#]*)/i

/** What the link asks for, or null when it is another link (or a shared file). */
export function readContinueLink(link: string): Continue | null {
  const query = LINK.exec(link)?.[1]
  if (query === undefined) return null
  const asked = new URLSearchParams(query)
  const episode = asked.get("episode")
  if (episode) return { episode }
  const book = asked.get("book")
  if (!book) return null
  const format = asked.get("format") === "audiobook" ? "audiobook" : "readaloud"
  return { book, format }
}
