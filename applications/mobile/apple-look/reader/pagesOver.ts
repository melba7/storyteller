// LOFI-FORK: what lies over the reader (see docs/POLISH-DESIGN.md, FORK.md).

interface Stack {
  routes: readonly { name: string; key?: string; state?: Stack | undefined }[]
}

const READER = "read/[uuid]"
const PLAYER = "listen/[uuid]"

/** Pages one comes back from to the same page of the book. It stays as it is behind them. */
const OVER = new Set([
  "navigation-menu",
  "reading-settings",
  "footnote",
  "speed-menu",
  "sleep",
  "sounds",
  "custom-theme/index",
  "custom-theme/new",
  "custom-theme/[name]",
  "custom-fonts",
  PLAYER,
])

/** Sheets that iOS leaves the page bright for (app/(root)/_layout.tsx), so that a finger reaches it. */
const BESIDE = new Set(["reading-settings", "footnote"])

/** The names of the pages under and over the one with this key, or null without it. */
function around(
  stack: Stack | undefined,
  key: string,
): { under: string[]; over: string[] } | null {
  if (!stack) return null
  const names = stack.routes.map(({ name }) => name)
  const at = stack.routes.findIndex((route) => route.key === key)
  if (at >= 0) return { under: names.slice(0, at), over: names.slice(at + 1) }
  for (const { state } of stack.routes) {
    const found = around(state, key)
    if (found) return found
  }
  return null
}

/**
 * Whether the reader's page is drawn: when it is in front, and behind its own sheets and the
 * player. `covered` when the player lies over it: the player has the say then over the speed, the
 * sounds and the place. `closes` when a tap on the page closes the sheet in front of it, and does
 * nothing else. iOS itself does that for a sheet that dims the page.
 */
export function readerBehind(
  stack: Stack | undefined,
  key: string,
): { drawn: boolean; covered: boolean; closes: boolean } {
  const names = around(stack, key)?.over ?? []
  return {
    drawn: names.every((name) => OVER.has(name)),
    covered: names.includes(PLAYER),
    closes: BESIDE.has(names.at(-1) ?? ""),
  }
}

/** Whether the page with this key, a sheet, lies over the reader and not over the player. */
export function isOverReader(stack: Stack | undefined, key: string): boolean {
  const below = around(stack, key)?.under.findLast(
    (name) => name === READER || name === PLAYER,
  )
  return below === READER
}
