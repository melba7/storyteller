// LOFI-FORK: what the page Sounds says after a folder was read (see FORK.md).
import {
  type LofiImportSummary,
  type LofiSyncSummary,
} from "@/modules/lofi-score"

/** "Imported 12 sounds from “LofiMusic”. 3 book scores." and what iCloud still has to send. */
export function importedWords(summary: LofiImportSummary): string {
  const {
    recordings,
    folderName,
    scores,
    atmosphereTracks: tracks,
    notDownloaded,
  } = summary
  return [
    `Imported ${recordings} ${recordings === 1 ? "sound" : "sounds"} from “${folderName}”.`,
    scores > 0 ? `${scores} book ${scores === 1 ? "score" : "scores"}.` : "",
    tracks > 0
      ? `${tracks} book atmosphere ${tracks === 1 ? "track" : "tracks"}.`
      : "",
    notDownloaded > 0
      ? `${notDownloaded} ${notDownloaded === 1 ? "file is" : "files are"} still coming from iCloud. Check for new files in a while to copy them.`
      : "",
  ]
    .filter((words) => words !== "")
    .join(" ")
}

export function syncedWords({
  description,
  notDownloaded,
}: LofiSyncSummary): string {
  return notDownloaded > 0
    ? `${description}. Files still in iCloud are downloading. Check again in a while.`
    : `${description}.`
}
