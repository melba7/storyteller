// LOFI-FORK: the podcasts section's note for Up Next episodes passed over with no signal.

/**
 * The words for the player when Up Next started an episode that is on the phone and passed over
 * `count` queued ones that are not (they stay in Up Next). Null when none were passed over.
 */
export function passedOverNotice(count: number | undefined): string | null {
  if (!count || !Number.isFinite(count) || count < 1) return null
  const whole = Math.floor(count)
  return whole === 1
    ? "1 episode isn't on your phone. It stays in Up Next."
    : `${whole} episodes aren't on your phone. They stay in Up Next.`
}
