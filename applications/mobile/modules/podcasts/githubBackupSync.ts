// LOFI-FORK: the podcasts section's GitHub backup of the Mac (see FORK.md).
//
// Keeps the backup repository and its token in the keychain and reads the backup's
// `phone/ahead-ads.json` from GitHub. The rules are in githubBackup.ts. Not imported by any test,
// because the native modules are not there.
import { CryptoDigestAlgorithm, digestStringAsync } from "expo-crypto"
import * as SecureStore from "expo-secure-store"

import { backupFileUrl, backupRepo } from "./githubBackup"

const REPO_KEY = "podcasts.backup.repo"
const TOKEN_KEY = "podcasts.backup.token"
const TIMEOUT_MS = 20_000

export type BackupSettings = { repo: string; token: string }

/** The saved repository and token, or null when the backup is not set up. */
export async function loadBackup(): Promise<BackupSettings | null> {
  const repo = await SecureStore.getItemAsync(REPO_KEY)
  const token = await SecureStore.getItemAsync(TOKEN_KEY)
  return repo && token ? { repo, token } : null
}

/** Saves them; answers false (nothing saved) when the repository is not owner/name or no token. */
export async function saveBackup(
  repoText: string,
  token: string,
): Promise<boolean> {
  const repo = backupRepo(repoText)
  if (repo === null || token.trim() === "") return false
  await SecureStore.setItemAsync(REPO_KEY, repo)
  await SecureStore.setItemAsync(TOKEN_KEY, token.trim())
  return true
}

export async function clearBackup(): Promise<void> {
  await SecureStore.deleteItemAsync(REPO_KEY)
  await SecureStore.deleteItemAsync(TOKEN_KEY)
}

/**
 * The backup's file as text, or null when the backup is not set up, the file is not there or
 * GitHub did not answer. A refused token is said once in the log and changes nothing.
 */
export async function readBackupAhead(): Promise<string | null> {
  const settings = await loadBackup()
  if (settings === null) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const answer = await fetch(backupFileUrl(settings.repo), {
      headers: {
        Accept: "application/vnd.github.raw+json",
        Authorization: `Bearer ${settings.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
      },
      signal: controller.signal,
    })
    if (answer.status === 401 || answer.status === 403)
      console.warn("GitHub refused the backup's token")
    return answer.ok ? await answer.text() : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** The SHA-256 of a text as the native side checks it (its UTF-8 bytes), in hex. */
export function sha256Of(text: string): Promise<string> {
  return digestStringAsync(CryptoDigestAlgorithm.SHA256, text)
}
