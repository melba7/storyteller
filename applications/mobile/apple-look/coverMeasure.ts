// LOFI-FORK: measures the main colours of covers, each once (see FORK.md).
import { type createCoverMemory } from "./coverMemory"
import { type MainColor } from "./coverPalette"

type Memory = Pick<ReturnType<typeof createCoverMemory>, "load" | "get" | "put">

/**
 * `measure` reads the picture at an address and is null where the app can't. The answer goes into
 * the memory, which tells the pages.
 */
export function createCoverMeasurer(
  memory: Memory,
  measure: ((address: string) => Promise<MainColor | null>) | null,
) {
  const running = new Map<string, Promise<void>>()

  /**
   * Measures this cover unless its colour is known or on its way. `locate` finds the picture, or
   * gives null when it is not on the phone. After a failure the next page that asks tries again.
   */
  return function measureCover(
    cover: string,
    locate: () => Promise<string | null>,
  ): Promise<void> {
    if (measure === null || memory.get(cover)) return Promise.resolve()
    const before = running.get(cover)
    if (before) return before
    const job = (async () => {
      try {
        await memory.load()
        if (memory.get(cover)) return
        const address = await locate()
        const color = address === null ? null : await measure(address)
        if (color) memory.put(cover, color)
      } catch (cause) {
        console.warn("Couldn't measure a cover's colour", cause)
      } finally {
        running.delete(cover)
      }
    })()
    running.set(cover, job)
    return job
  }
}
