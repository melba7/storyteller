// LOFI-FORK: which books have scene sounds, and asking the Mac for more (see FORK.md).
//
// The phone and the Mac share the linked sounds folder. The Mac writes `Books/status.json`
// (libraries/LofiScoreKit/Tools/mac/book_status.py): every book it knows, ready, being made,
// waiting or stuck, and its own last check and problem. The phone writes
// `Books/phone-requests.json`: the books the listener asked sounds for. These are the rules for
// reading the one and writing the other, and the words the app shows. Nothing here touches the
// folder (useSceneSounds.ts does).
import type { LinkedFileRead, LofiLinkedFolder } from "@/modules/lofi-score"
import { timeAgo } from "@/modules/lofi-score/status"

export const STATUS_FILE = "Books/status.json"
export const REQUESTS_FILE = "Books/phone-requests.json"

/** iCloud takes a little while to bring a new score to the phone after the Mac writes it. */
export const ARRIVAL_MARGIN = 5 * 60

export type MacBookState = "ready" | "making" | "waiting" | "stuck"

export type MacBook = {
  uuid: string
  title: string
  state: MacBookState
  requested: boolean
  /** 0 to 1, while it is being made (or how far a stopped run got). */
  progress?: number | undefined
  /** Seconds since 1970, when the score was written. */
  scoredAt?: number | undefined
  version?: string | undefined
  missingScenes?: number | undefined
  problem?: string | undefined
}

export type MacStatus = {
  /** Seconds since 1970 of the Mac's last check, if it ever checked. */
  checkedAt?: number | undefined
  problem?: string | undefined
  working: boolean
  checksEveryMinutes: number
  books: MacBook[]
}

function seconds(value: unknown): number | undefined {
  if (typeof value !== "string") return undefined
  const ms = Date.parse(value)
  return Number.isFinite(ms) ? Math.floor(ms / 1000) : undefined
}

function text(value: unknown, most = 400): string | undefined {
  return typeof value === "string" && value.trim() !== ""
    ? value.trim().slice(0, most)
    : undefined
}

const STATES: readonly MacBookState[] = ["ready", "making", "waiting", "stuck"]

/** The Mac's status file, or null when it is not one (another version, broken). */
export function parseMacStatus(raw: string): MacStatus | null {
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  if (typeof data !== "object" || data === null) return null
  const record = data as Record<string, unknown>
  if (record["version"] !== 1) return null
  const mac = (
    typeof record["mac"] === "object" && record["mac"] !== null
      ? record["mac"]
      : {}
  ) as Record<string, unknown>
  const books: MacBook[] = []
  for (const item of Array.isArray(record["books"]) ? record["books"] : []) {
    if (typeof item !== "object" || item === null) continue
    const b = item as Record<string, unknown>
    const state = b["state"] as MacBookState
    if (!STATES.includes(state)) continue
    const progress = b["progress"]
    const missing = b["missingScenes"]
    books.push({
      uuid: typeof b["uuid"] === "string" ? b["uuid"] : "",
      title: (text(b["title"], 300) ?? "").replace(/_ /g, ": "),
      state,
      requested: b["requested"] === true,
      progress:
        typeof progress === "number" && Number.isFinite(progress)
          ? Math.min(1, Math.max(0, progress))
          : undefined,
      scoredAt: seconds(b["scoredAt"]),
      version: text(b["version"], 20),
      missingScenes:
        typeof missing === "number" && missing > 0 ? missing : undefined,
      problem: text(b["problem"]),
    })
  }
  const every = mac["checksEveryMinutes"]
  return {
    checkedAt: seconds(mac["checkedAt"]),
    problem: text(mac["problem"]),
    working: mac["working"] === true,
    checksEveryMinutes: typeof every === "number" && every > 0 ? every : 30,
    books,
  }
}

// MARK: Requests

export type BookRequest = { uuid: string; title: string; askedAt: number }

/** The phone's own request file as it was read: a broken or missing one is no requests. */
export function parseRequests(read: LinkedFileRead): BookRequest[] {
  if (read.status !== "found") return []
  try {
    const data = JSON.parse(read.text) as { books?: unknown }
    if (!Array.isArray(data.books)) return []
    return data.books.flatMap((b: unknown) => {
      if (typeof b !== "object" || b === null) return []
      const r = b as Record<string, unknown>
      if (typeof r["uuid"] !== "string" || r["uuid"] === "") return []
      return [
        {
          uuid: r["uuid"],
          title: typeof r["title"] === "string" ? r["title"] : "",
          askedAt: typeof r["askedAt"] === "number" ? r["askedAt"] : 0,
        },
      ]
    })
  } catch {
    return []
  }
}

/** The requests with this book added (once) or taken out. */
export function changeRequests(
  requests: readonly BookRequest[],
  book: { uuid: string; title: string },
  want: boolean,
  now: number,
): BookRequest[] {
  const others = requests.filter((r) => r.uuid !== book.uuid)
  if (!want) return others
  const old = requests.find((r) => r.uuid === book.uuid)
  return [...others, old ?? { ...book, askedAt: now }]
}

/** Requests the Mac has answered (the book is ready) are dropped. */
export function openRequests(
  requests: readonly BookRequest[],
  status: MacStatus | null,
): BookRequest[] {
  const ready = new Set(
    status?.books.filter((b) => b.state === "ready").map((b) => b.uuid) ?? [],
  )
  return requests.filter((r) => !ready.has(r.uuid))
}

export function requestsText(requests: readonly BookRequest[]): string {
  return JSON.stringify({ version: 1, books: requests }, null, 1)
}

// MARK: What a book shows

export type SceneSounds =
  | { kind: "ready"; label: string; detail?: string | undefined }
  | { kind: "arriving"; label: string }
  | { kind: "making"; label: string; progress: number }
  | { kind: "waiting"; label: string; detail: string }
  | { kind: "stuck"; label: string; detail: string }
  | { kind: "none"; label: string }

/** Whether the phone has taken everything from the folder since a score was written and reached it. */
export function onPhone(
  scoredAt: number | undefined,
  folder: LofiLinkedFolder | null | undefined,
): boolean {
  if (scoredAt === undefined) return true
  return (folder?.lastFullSync ?? 0) >= scoredAt + ARRIVAL_MARGIN
}

/** "Your Mac checked 5 minutes ago." or a nudge when it has been quiet too long. */
export function macLine(status: MacStatus | null, now: number): string {
  if (!status?.checkedAt) {
    return "Your Mac hasn't reported yet. It does after its next check."
  }
  const quietFor = now / 1000 - status.checkedAt
  const when = timeAgo(status.checkedAt * 1000, now)
  if (quietFor > status.checksEveryMinutes * 60 * 4) {
    return `Your Mac last checked ${when}. Is it on and awake?`
  }
  return status.working
    ? "Your Mac is making scene sounds now."
    : `Your Mac checked ${when}.`
}

/**
 * What one book's page says about its sounds. `hasTrack` is the phone's own answer for the
 * open book (its sounds are on this phone whatever the Mac says).
 */
export function sceneSoundsFor(
  uuid: string,
  status: MacStatus | null,
  requests: readonly BookRequest[],
  folder: LofiLinkedFolder | null | undefined,
  hasTrack = false,
  now = Date.now(),
): SceneSounds {
  const mac = status?.books.find((b) => b.uuid === uuid)
  if (mac?.state === "ready" && !onPhone(mac.scoredAt, folder)) {
    return hasTrack
      ? { kind: "arriving", label: "Newer Scene Sounds on Their Way" }
      : { kind: "arriving", label: "Scene Sounds on Their Way" }
  }
  if (hasTrack || mac?.state === "ready") {
    const detail = mac?.missingScenes
      ? `${mac.missingScenes} ${mac.missingScenes === 1 ? "scene is" : "scenes are"} still quiet; your Mac tries again.`
      : mac?.scoredAt
        ? `Made ${timeAgo(mac.scoredAt * 1000, now)}.`
        : undefined
    return { kind: "ready", label: "Scene Sounds", detail }
  }
  if (mac?.state === "making") {
    const progress = mac.progress ?? 0
    return {
      kind: "making",
      label: `Making Scene Sounds, ${Math.round(progress * 100)}%`,
      progress,
    }
  }
  if (mac?.state === "stuck") {
    return {
      kind: "stuck",
      label: "Scene Sounds Stopped",
      detail: mac.problem ?? "Your Mac could not finish them.",
    }
  }
  if (mac?.state === "waiting" || requests.some((r) => r.uuid === uuid)) {
    const detail = mac?.problem ?? status?.problem ?? macLine(status, now)
    return { kind: "waiting", label: "Waiting for Your Mac", detail }
  }
  return { kind: "none", label: "No Scene Sounds Yet" }
}

/** Whether the folder should be looked at now: a book is ready that the phone has not got. */
export function needsLook(
  status: MacStatus | null,
  folder: LofiLinkedFolder | null | undefined,
): boolean {
  if (!folder || folder.syncing) return false
  return (
    status?.books.some(
      (b) => b.state === "ready" && !onPhone(b.scoredAt, folder),
    ) ?? false
  )
}

/** One line for the top of the sounds settings. */
export function soundsSummary(
  status: MacStatus | null,
  folder: LofiLinkedFolder | null | undefined,
): string {
  if (!folder) return "Pick the sounds folder your Mac fills to get started."
  if (!status) return "Kept up to date with your sounds folder."
  const ready = status.books.filter((b) => b.state === "ready").length
  const making = status.books.filter((b) => b.state === "making").length
  const books = `${ready} ${ready === 1 ? "book has" : "books have"} scene sounds`
  if (needsLook(status, folder) || folder.syncing)
    return `${books}. New sounds are coming in.`
  if (making > 0) return `${books}. ${making} more on the way.`
  if (status.problem) return `${books}. Your Mac needs a hand.`
  return `${books}. All up to date.`
}
