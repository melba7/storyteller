// LOFI-FORK: the podcasts section's links (see FORK.md).
import { normalizeFeedUrl } from "./feedUrl"

/**
 * Whether the text typed into search is a link to follow, not words to search for: one web
 * address in any spelling `normalizeFeedUrl` reads (https, http, feed://, itpc://, pcast://,
 * or no scheme at all), as a feed or an Apple Podcasts link. The same reading `followLink`
 * applies, so what passes here can be followed. Words with a space always search.
 */
export function isFollowLink(text: string): boolean {
  const trimmed = text.trim()
  if (trimmed === "" || /\s/.test(trimmed)) return false
  try {
    normalizeFeedUrl(trimmed)
    return true
  } catch {
    return false
  }
}

/**
 * Whether the typed text is also searched for. A bare dotted word ("node.js", "Mr.Beast",
 * "3.14") reads as an address with no scheme, but is far more often words: it is searched
 * for, with the link to follow shown as well. A link with a scheme or a path is only followed.
 */
export function searchesToo(text: string): boolean {
  if (!isFollowLink(text)) return true
  const trimmed = text.trim()
  return !/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !trimmed.includes("/")
}
