// LOFI-FORK: the podcasts section's GitHub backup of the Mac (see FORK.md).
//
// When the Mac is closed, a GitHub job marks the new episodes instead and leaves the phone's file
// in a private repository (libraries/PodcastKit/Tools/mac/teach_github_backup.py writes
// `phone/ahead-ads.json` there: the Mac's last file with the job's new entries). The phone reads it
// with a token kept in the keychain, and takes whichever of the two files, the iCloud one or the
// backup's, was written last. The rules are here, so they are tested; githubBackupSync.ts does the
// reading.

export const BACKUP_FILE = "phone/ahead-ads.json"
export const DEFAULT_BACKUP_REPO = "melba7/storyteller-podcast-backup"
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/

/** The repository as owner/name, trimmed, or null when it is not one. */
export function backupRepo(text: string): string | null {
  const repo = text.trim()
  return REPO.test(repo) ? repo : null
}

/** The address that reads a file of the backup repository as it is (GitHub's contents API). */
export function backupFileUrl(
  repo: string,
  path: string = BACKUP_FILE,
): string {
  return `https://api.github.com/repos/${repo}/contents/${path}`
}

/** The writtenAt (seconds) of an ahead-ads.json text, or null when it has none or is not one. */
export function writtenAt(text: string | null): number | null {
  if (text === null) return null
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value !== "object" || value === null) return null
    const at = (value as Record<string, unknown>)["writtenAt"]
    const episodes = (value as Record<string, unknown>)["episodes"]
    if ((value as Record<string, unknown>)["version"] !== 1) return null
    if (!Array.isArray(episodes)) return null
    return typeof at === "number" && Number.isFinite(at) ? at : null
  } catch {
    return null
  }
}

/**
 * Whether the backup's file is the one to install: it is readable and was written after the
 * iCloud one (or there is no readable iCloud one). On a tie the Mac's own file wins.
 */
export function backupIsNewer(
  icloudText: string | null,
  backupText: string | null,
): boolean {
  const backup = writtenAt(backupText)
  if (backup === null) return false
  const icloud = writtenAt(icloudText)
  return icloud === null || backup > icloud
}
