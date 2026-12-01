// LOFI-FORK: the podcasts section's show colours (see FORK.md).
//
// A show's artwork colour is measured once, by the native module, and kept in the shows
// table (`artwork_color`). The player asks when an episode starts, and a show page asks when
// it opens without a colour.
import type { Show } from "./library"

export interface ArtworkColorDeps {
  /** The artwork's main colour as "#rrggbb", or null when it has none. */
  measure(url: string): Promise<string | null>
  save(showId: string, color: string): Promise<void>
}

// Shows being measured right now, so two screens asking together measure once.
const pending = new Map<string, Promise<string | null>>()

// Colours measured so far, by image address, so a cover that is drawn again (a card on a page
// that opens again) has its colour on the first frame. Kept in memory only. Each also names
// the measurer that made it: a later call with that same measurer is not measured again.
// (Another measurer is another source of colours and measures for itself.)
const measured = new Map<
  string,
  { color: string; by: ArtworkColorDeps["measure"] }
>()

/** The colour already measured for this image address, or null. */
export function keptArtworkColor(
  url: string | null | undefined,
): string | null {
  return (url ? measured.get(url)?.color : undefined) ?? null
}

/** For tests: forget every measured colour. */
export function forgetArtworkColors(): void {
  measured.clear()
}

/**
 * The show's artwork colour: the one it already has, a colour this measurer made before for
 * this image address, or one measured and saved now. Null
 * when there is no native module, no artwork or no colour. A failure rejects, and the
 * next call tries again.
 */
export async function ensureArtworkColor(
  show: Pick<Show, "id" | "imageUrl" | "artworkColor">,
  deps: ArtworkColorDeps | null,
): Promise<string | null> {
  if (show.artworkColor) return show.artworkColor
  if (!show.imageUrl) return null
  if (!deps) return null
  const before = measured.get(show.imageUrl)
  if (before && before.by === deps.measure) return before.color
  const running = pending.get(show.id)
  if (running) return running
  const url = show.imageUrl
  const job = (async () => {
    const color = await deps.measure(url)
    if (!color) return null
    await deps.save(show.id, color)
    measured.set(url, { color, by: deps.measure })
    return color
  })()
  pending.set(show.id, job)
  try {
    return await job
  } finally {
    pending.delete(show.id)
  }
}
