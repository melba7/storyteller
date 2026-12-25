// LOFI-FORK: what an import of shows says when it is done (see FORK.md).
import { type ImportSummary, summaryLine } from "@/modules/podcasts/opmlImport"

/** How many failed shows are named before "and 3 more". */
const NAMED_FAILURES = 5

/** "12 added, 1 failed" and a line for each show that failed, the first five by name. */
export function importResult(summary: ImportSummary): string {
  const named = summary.failed
    .slice(0, NAMED_FAILURES)
    .map(({ title, reason }) => `${title}: ${reason}`)
  const more = summary.failed.length - named.length
  return [
    summaryLine(summary),
    ...named,
    ...(more > 0 ? [`and ${more} more failed`] : []),
  ].join("\n")
}
