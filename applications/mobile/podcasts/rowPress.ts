// LOFI-FORK: the podcasts section's player screen (see FORK.md).

/**
 * The classes of a row on the player's sheet: rounded, and lit while pressed in a tint of the
 * sheet's ink. The theme's `bg-secondary` can't be read on a sheet of the artwork's colour.
 */
export function rowPress(ink: "#ffffff" | "#000000"): string {
  return ink === "#ffffff"
    ? "rounded-xl active:bg-white/10"
    : "rounded-xl active:bg-black/10"
}
