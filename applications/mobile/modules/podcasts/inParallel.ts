// LOFI-FORK: the podcasts section's limited parallel jobs (see FORK.md).

/**
 * Runs `job` for every item, at most `limit` at a time. The results are in the order of
 * `items`. It never rejects: a job that fails is reported in its own slot and the others carry
 * on.
 */
export async function inParallel<T, R>(
  items: readonly T[],
  limit: number,
  job: (item: T, index: number) => Promise<R>,
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const at = next++
      try {
        results[at] = {
          status: "fulfilled",
          value: await job(items[at] as T, at),
        }
      } catch (reason) {
        results[at] = { status: "rejected", reason }
      }
    }
  }
  const workers = Math.max(1, Math.min(Math.floor(limit), items.length))
  await Promise.all(Array.from({ length: workers }, worker))
  return results
}
