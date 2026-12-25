// LOFI-FORK: the podcasts section's screens (see FORK.md).
//
// Small sizes that depend on the room and on the text size, and the turns every window may take.
// How the player itself is laid out is in apple-look/player/playerPlan.ts.

/** How much rows that can be dragged grow with the text: up to 1.5 times. */
function wordScale(fontScale: number): number {
  return Math.min(1.5, Math.max(1, fontScale))
}

/** A drag row's height for the text size: it grows with large text, up to 1.5 times. */
export function rowHeightFor(base: number, fontScale: number): number {
  return Math.ceil(base * wordScale(fontScale))
}

/** The gap between the episode page's round buttons (48 pt): 16, or less if the row is narrow. */
export function actionGap(available: number | null, count: number): number {
  if (available === null || count < 2) return 16
  const room = Math.floor((available - count * 48) / (count - 1))
  return Math.max(4, Math.min(16, room))
}

/** Every orientation, for the modals: React Native's Modal allows only portrait on iOS without it. */
export const ALL_ORIENTATIONS: (
  | "portrait"
  | "portrait-upside-down"
  | "landscape"
  | "landscape-left"
  | "landscape-right"
)[] = [
  "portrait",
  "portrait-upside-down",
  "landscape",
  "landscape-left",
  "landscape-right",
]
