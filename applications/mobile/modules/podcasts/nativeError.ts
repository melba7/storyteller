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
  return PLAIN.find(([pattern]) => pattern.test(message))?.[1] ?? message
}

const OFFLINE = "No internet connection. Try again when you're online."

/** iOS's and React Native's own network words, which mean little to a listener. */
const PLAIN: [RegExp, string][] = [
  [
    /cannot decode (raw|content) data|cannot parse response|bad server response/i,
    "The podcast's server sent something that can't be read. Try again later.",
  ],
  [
    /appears to be offline|network connection was lost|network request failed|not connected to the internet/i,
    OFFLINE,
  ],
  [/timed out/i, "The server took too long to answer. Try again later."],
  [
    /hostname could not be found|could not connect to the server/i,
    "The server can't be reached right now.",
  ],
]
