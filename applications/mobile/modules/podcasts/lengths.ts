// LOFI-FORK: how the app writes a length of time (see docs/POLISH-DESIGN.md, FORK.md).
//
// One form for episodes, books, lists and listening stats, so that a page never says "1 h 5 min"
// beside a row that says "1h 5m". VoiceOver would read those as metres, so it gets whole words.

function clock(seconds: number): { hours: number; minutes: number } {
  const minutes = Math.max(1, Math.round(seconds / 60))
  return { hours: Math.floor(minutes / 60), minutes: minutes % 60 }
}

function isLength(seconds: number | null | undefined): seconds is number {
  return typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0
}

/** "24m", "1h 5m", "2h". Empty when the length is not known. */
export function shortLength(seconds: number | null | undefined): string {
  if (!isLength(seconds)) return ""
  const { hours, minutes } = clock(seconds)
  return [hours > 0 && `${hours}h`, minutes > 0 && `${minutes}m`]
    .filter(Boolean)
    .join(" ")
}

/** The same length as VoiceOver says it: "1 hour 5 minutes". Empty when it is not known. */
export function spokenLength(seconds: number | null | undefined): string {
  if (!isLength(seconds)) return ""
  const { hours, minutes } = clock(seconds)
  const count = (amount: number, unit: string) =>
    amount > 0 && `${amount} ${unit}${amount === 1 ? "" : "s"}`
  return [count(hours, "hour"), count(minutes, "minute")]
    .filter(Boolean)
    .join(" ")
}

/** A sum that can also be nothing, as the listening stats have it: "3h 12m", "under 1m", "0m". */
export function summedLength(seconds: number): string {
  if (!isLength(seconds)) return "0m"
  return seconds < 30 ? "under 1m" : shortLength(seconds)
}
