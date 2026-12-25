// LOFI-FORK: the podcasts section's error messages (see FORK.md).

/**
 * The message to show for a failed call. The Expo module wraps what the Swift side
 * threw ("Call to function ... has been rejected. → Caused by: the message"); the
 * listener should only see the message.
 */
export function readableError(cause: unknown): string {
  const text =
    cause instanceof Error
      ? cause.message
      : typeof cause === "string"
        ? cause
        : String(cause)
  const marker = "Caused by:"
  const at = text.lastIndexOf(marker)
  const message = (at >= 0 ? text.slice(at + marker.length) : text).trim()
  if (message === "") return "Something went wrong."
  return PLAIN.find(([pattern]) => pattern.test(message))?.[1] ?? curly(message)
}

/** The typographic apostrophe, which the app's own words have and Swift's do not. */
function curly(text: string): string {
  return text.replace(/(\w)'(\w)/g, "$1’$2")
}

const OFFLINE = "No internet connection. Try again when you’re online."

/** What `readableError` says when a feed's address leads nowhere. Another try would not help. */
export const FEED_GONE =
  "This show’s feed has moved or ended, so try searching for its name."

/**
 * A server's answer in numbers and iOS's and React Native's own network words, which mean little to
 * a listener: what happened, and what one can do.
 */
const PLAIN: [RegExp, string][] = [
  [/podcast's server answered with status (404|410)/i, FEED_GONE],
  [
    /podcast's server answered with status (401|402|403)/i,
    "This feed is private, and its server doesn’t let the app in.",
  ],
  [
    /podcast's server answered with status/i,
    "The podcast’s server has a problem right now, so try again later.",
  ],
  [
    /(directory|charts) answered with status/i,
    "Apple’s podcast directory has a problem right now, so try again later.",
  ],
  [
    /cannot decode (raw|content) data|cannot parse response|bad server response/i,
    "The podcast’s server sent something that can’t be read. Try again later.",
  ],
  [
    /appears to be offline|network connection was lost|network request failed|not connected to the internet/i,
    OFFLINE,
  ],
  [/timed out/i, "The server took too long to answer. Try again later."],
  [
    /hostname could not be found|could not connect to the server/i,
    "The server can’t be reached right now.",
  ],
]
