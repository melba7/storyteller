// LOFI-FORK: what lies over the reader (see docs/POLISH-DESIGN.md, FORK.md).

interface Stack {
  routes: readonly { name: string; key?: string; state?: Stack | undefined }[]
}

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

/** The names of the pages over the one with this key, or null when it is not in the stack. */
function namesOver(stack: Stack | undefined, key: string): string[] | null {
  if (!stack) return null
  const at = stack.routes.findIndex((route) => route.key === key)
  if (at >= 0) return stack.routes.slice(at + 1).map(({ name }) => name)
  for (const { state } of stack.routes) {
    const names = namesOver(state, key)
    if (names) return names
  }
  return null
}

/**
 * Whether the reader's page is drawn: when it is in front, and behind its own sheets and the
 * player. `covered` when the player lies over it: the player has the say then over the speed, the
 * sounds and the place.
 */
export function readerBehind(
  stack: Stack | undefined,
  key: string,
): { drawn: boolean; covered: boolean } {
  const names = namesOver(stack, key) ?? []
  return {
    drawn: names.every((name) => OVER.has(name)),
    covered: names.includes(PLAYER),
  }
}
