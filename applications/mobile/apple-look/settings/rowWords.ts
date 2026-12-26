// LOFI-FORK: what VoiceOver reads for a row of the settings (see FORK.md).
import { type ReactNode } from "react"

/**
 * A row is one element for VoiceOver, which then reads these words and nothing else of it: the title
 * or what stands for it, the value and the quiet line. What is drawn and not written is left out.
 */
export function rowWords(...parts: readonly ReactNode[]): string {
  return parts
    .filter((part) => typeof part === "string" && part !== "")
    .join(", ")
}
